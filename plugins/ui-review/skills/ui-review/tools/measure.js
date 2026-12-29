/*
 * ui-review measure.js — zero-dependency DOM measurement for the ui-review skill.
 *
 * Browser (DevTools): paste this file, then run `uiReviewMeasure.run()`.
 * Playwright:
 *   await page.addScriptTag({ path: 'ui-review/tools/measure.js' });
 *   const report = await page.evaluate(() => uiReviewMeasure.run());
 *   // Pages with a strict CSP: page.evaluate(source + ';uiReviewMeasure.run()')
 * Node: const m = require('./measure.js'); pure helpers are unit-testable,
 *   and m.run({ document, window }) accepts an injected DOM.
 *
 * Report fields map to checklist items in ../core/checklist.md (C02, C06, C08,
 * C13, C14, C17, C18, C19, C25) and ../profiles/mobile.md (MOB-01, MOB-02).
 * The script only reads the page; it never modifies it.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module && module.exports) {
    module.exports = api;
  } else if (root) {
    root.uiReviewMeasure = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = '1.0.0';
  var SPACING_PROPS = [
    'marginTop', 'marginRight', 'marginBottom', 'marginLeft',
    'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
    'rowGap', 'columnGap',
  ];
  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEMPLATE: 1, HEAD: 1, META: 1, LINK: 1, TITLE: 1, BR: 1 };
  var INTERACTIVE_ROLES = { button: 1, link: 1, checkbox: 1, radio: 1, tab: 1, switch: 1, menuitem: 1, option: 1 };
  var NON_LABELLED_INPUTS = { hidden: 1, submit: 1, button: 1, reset: 1, image: 1 };

  // ---------------------------------------------------------------- colors

  function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }

  function parseChannel(token, max) {
    if (token === undefined || token === 'none') return 0;
    if (/%$/.test(token)) return (parseFloat(token) / 100) * max;
    return parseFloat(token);
  }

  /** Parse a CSS color (hex, rgb[a](), color(srgb …), transparent) into {r,g,b,a}. Returns null if unsupported. */
  function parseColor(input) {
    if (input && typeof input === 'object' && 'r' in input) return input;
    if (typeof input !== 'string') return null;
    var s = input.trim().toLowerCase();
    if (!s) return null;
    if (s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
    if (s === 'black') return { r: 0, g: 0, b: 0, a: 1 };
    if (s === 'white') return { r: 255, g: 255, b: 255, a: 1 };

    var hex = /^#([0-9a-f]{3,8})$/.exec(s);
    if (hex) {
      var h = hex[1];
      if (h.length === 3 || h.length === 4) {
        h = h.split('').map(function (c) { return c + c; }).join('');
      }
      if (h.length !== 6 && h.length !== 8) return null;
      return {
        r: parseInt(h.slice(0, 2), 16),
        g: parseInt(h.slice(2, 4), 16),
        b: parseInt(h.slice(4, 6), 16),
        a: h.length === 8 ? Math.round((parseInt(h.slice(6, 8), 16) / 255) * 1000) / 1000 : 1,
      };
    }

    var fn = /^(rgba?|color)\(\s*([^)]*)\)$/.exec(s);
    if (!fn) return null;
    var parts = fn[2].split(/[\s,\/]+/).filter(Boolean);
    if (fn[1] === 'color') {
      if (parts[0] !== 'srgb') return null;
      parts = parts.slice(1);
      if (parts.length < 3) return null;
      return {
        r: clamp(parseChannel(parts[0], 1) * 255, 0, 255),
        g: clamp(parseChannel(parts[1], 1) * 255, 0, 255),
        b: clamp(parseChannel(parts[2], 1) * 255, 0, 255),
        a: parts[3] === undefined ? 1 : clamp(parseChannel(parts[3], 1), 0, 1),
      };
    }
    if (parts.length < 3) return null;
    var c = {
      r: clamp(parseChannel(parts[0], 255), 0, 255),
      g: clamp(parseChannel(parts[1], 255), 0, 255),
      b: clamp(parseChannel(parts[2], 255), 0, 255),
      a: parts[3] === undefined ? 1 : clamp(parseChannel(parts[3], 1), 0, 1),
    };
    if ([c.r, c.g, c.b, c.a].some(function (v) { return isNaN(v); })) return null;
    return c;
  }

  /** Composite `top` over `bottom` (bottom treated as opaque). */
  function blend(top, bottom) {
    var t = parseColor(top);
    var b = parseColor(bottom);
    if (!t || !b) return null;
    var a = t.a === undefined ? 1 : t.a;
    return {
      r: t.r * a + b.r * (1 - a),
      g: t.g * a + b.g * (1 - a),
      b: t.b * a + b.b * (1 - a),
      a: 1,
    };
  }

  /** WCAG relative luminance (0–1) of an sRGB color. */
  function relativeLuminance(color) {
    var c = parseColor(color);
    if (!c) return null;
    function lin(v) {
      var x = v / 255;
      return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
    }
    return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
  }

  /** WCAG contrast ratio (1–21). Translucent fg is blended over bg; translucent bg over white. */
  function contrastRatio(fg, bg) {
    var b = parseColor(bg);
    var f = parseColor(fg);
    if (!b || !f) return null;
    if (b.a < 1) b = blend(b, { r: 255, g: 255, b: 255, a: 1 });
    if (f.a < 1) f = blend(f, b);
    var l1 = relativeLuminance(f);
    var l2 = relativeLuminance(b);
    var hi = Math.max(l1, l2);
    var lo = Math.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
  }

  function roundRatio(r) { return r === null ? null : Math.round(r * 100) / 100; }

  /** WCAG "large text": ≥24px, or ≥18.66px (14pt) with weight ≥700. */
  function isLargeText(fontSizePx, fontWeight) {
    var size = Number(fontSizePx);
    var weight = Number(fontWeight) || 400;
    return size >= 24 || (size >= 18.66 && weight >= 700);
  }

  /** Minimum AA contrast for text of this size/weight (4.5 or 3). */
  function requiredContrast(fontSizePx, fontWeight) {
    return isLargeText(fontSizePx, fontWeight) ? 3 : 4.5;
  }

  /** Is the color a neutral (gray) tone? HSL saturation < 0.25 or near-zero chroma. */
  function isNeutral(color) {
    var c = parseColor(color);
    if (!c) return false;
    var max = Math.max(c.r, c.g, c.b);
    var min = Math.min(c.r, c.g, c.b);
    if (max - min <= 8) return true;
    var l = (max + min) / 2 / 255;
    var d = (max - min) / 255;
    var s = d / (1 - Math.abs(2 * l - 1));
    return s < 0.25;
  }

  function colorKey(color) {
    var c = parseColor(color);
    if (!c) return null;
    function hx(v) { var s = Math.round(v).toString(16); return s.length === 1 ? '0' + s : s; }
    return '#' + hx(c.r) + hx(c.g) + hx(c.b) + (c.a < 1 ? hx(c.a * 255) : '');
  }

  // ---------------------------------------------------------------- spacing / sizes

  /** "16px" → 16, 0 → 0, "auto"/"normal"/"" → null. */
  function parsePx(value) {
    if (typeof value === 'number') return isFinite(value) ? value : null;
    if (typeof value !== 'string') return null;
    var s = value.trim();
    if (s === '0') return 0;
    var m = /^(-?\d*\.?\d+)px$/.exec(s);
    return m ? parseFloat(m[1]) : null;
  }

  /** Is a px value a multiple of `base` (default 4), within `tolerance` px (rem rounding)? null if not a length. */
  function isOnGrid(px, base, tolerance) {
    var v = parsePx(px);
    if (v === null) return null;
    var b = base || 4;
    var tol = tolerance === undefined ? 0.5 : tolerance;
    var rem = Math.abs(v) % b;
    return Math.min(rem, b - rem) <= tol;
  }

  /** Tap target check against `min` (default 44) and WCAG 2.2 minimum (24). */
  function checkTapTarget(rect, min) {
    var m = min || 44;
    var w = rect && rect.width ? rect.width : 0;
    var h = rect && rect.height ? rect.height : 0;
    return {
      width: Math.round(w * 10) / 10,
      height: Math.round(h * 10) / 10,
      ok: w >= m && h >= m,
      meetsWcagMinimum: w >= 24 && h >= 24,
    };
  }

  function hasHorizontalOverflow(scrollWidth, clientWidth, tolerance) {
    var tol = tolerance === undefined ? 1 : tolerance;
    return Number(scrollWidth) - Number(clientWidth) > tol;
  }

  /** line-height ÷ font-size; null when line-height is "normal" or unparseable. */
  function lineHeightRatio(lineHeight, fontSize) {
    var fs = parsePx(fontSize);
    if (!fs) return null;
    if (typeof lineHeight === 'string' && /^\d*\.?\d+$/.test(lineHeight.trim())) {
      return parseFloat(lineHeight);
    }
    var lh = parsePx(lineHeight);
    if (lh === null) return null;
    return Math.round((lh / fs) * 100) / 100;
  }

  // ---------------------------------------------------------------- typography

  function firstFamily(fontFamily) {
    if (typeof fontFamily !== 'string') return null;
    var first = fontFamily.split(',')[0];
    return first ? first.trim().replace(/^["']|["']$/g, '').toLowerCase() : null;
  }

  var MONO_FAMILIES = /^(monospace|ui-monospace|menlo|monaco|consolas|courier( new)?|sf mono|jetbrains mono|fira code|source code pro)$/;

  /**
   * Summarize text samples [{size, weight, family, lineHeight, chars}].
   * Monospace families are reported separately (code blocks do not count for C19).
   */
  function summarizeTypography(samples) {
    var sizes = {};
    var weights = {};
    var families = {};
    var mono = {};
    var byChars = {};
    (samples || []).forEach(function (s) {
      var size = Math.round(Number(s.size) * 10) / 10;
      var weight = Number(s.weight) || 400;
      var chars = s.chars || 1;
      sizes[size] = (sizes[size] || 0) + chars;
      weights[weight] = (weights[weight] || 0) + chars;
      var fam = firstFamily(s.family);
      if (fam) {
        if (MONO_FAMILIES.test(fam)) mono[fam] = 1;
        else families[fam] = (families[fam] || 0) + chars;
      }
      var key = String(size);
      if (!byChars[key]) byChars[key] = { chars: 0, ratios: [] };
      byChars[key].chars += chars;
      var r = lineHeightRatio(s.lineHeight, s.size);
      if (r !== null) byChars[key].ratios.push(r);
    });
    function keysNum(o) { return Object.keys(o).map(Number).sort(function (a, b) { return a - b; }); }
    var bodySize = null;
    var best = -1;
    Object.keys(byChars).forEach(function (k) {
      if (byChars[k].chars > best) { best = byChars[k].chars; bodySize = Number(k); }
    });
    var bodyRatios = bodySize === null ? [] : byChars[String(bodySize)].ratios;
    var bodyLineHeightRatio = bodyRatios.length
      ? Math.round((bodyRatios.reduce(function (a, b) { return a + b; }, 0) / bodyRatios.length) * 100) / 100
      : null;
    return {
      sizes: keysNum(sizes),
      weights: keysNum(weights),
      families: Object.keys(families),
      monospaceFamilies: Object.keys(mono),
      bodySize: bodySize,
      bodyLineHeightRatio: bodyLineHeightRatio,
    };
  }

  var NUMERIC_RE = /^[+\-−]?[$€£¥]?\d[\d,]*(\.\d+)?\s*%?$/;
  function isNumericText(text) {
    return typeof text === 'string' && NUMERIC_RE.test(text.trim());
  }

  function hasTabularNums(fontVariantNumeric, fontFeatureSettings) {
    return /tabular-nums/.test(fontVariantNumeric || '') || /["']tnum["']\s*(1|on)?/.test(fontFeatureSettings || '');
  }

  // ---------------------------------------------------------------- scoring / gate

  /**
   * Score checklist items: {C01: 1, C02: 0.5, C03: 'N/A', C04: '?'}.
   * '?' (unknown) counts as 0.5 and increments `unknown`. N/A is excluded from the denominator.
   */
  function scoreItems(items) {
    var earned = 0;
    var applicable = 0;
    var unknown = 0;
    Object.keys(items || {}).forEach(function (id) {
      var v = items[id];
      if (v === 'N/A' || v === null || v === undefined) return;
      applicable += 1;
      if (v === '?') { unknown += 1; earned += 0.5; return; }
      var n = Number(v);
      if (n !== 0 && n !== 0.5 && n !== 1) throw new Error('invalid score for ' + id + ': ' + v);
      earned += n;
    });
    return {
      earned: earned,
      applicable: applicable,
      score: applicable ? Math.round((earned / applicable) * 100) : null,
      unknown: unknown,
    };
  }

  function itemValue(v) {
    if (v === '?') return 0.5;
    if (v === 'N/A' || v === null || v === undefined) return null;
    return Number(v);
  }

  /**
   * Track B merge gate for one viewport (run once for desktop and once for mobile).
   * opts: { before?: items, after: items, redesigned?: bool, safetyIssues?: n, taskIssues?: n,
   *         passScore?: 80, maxUnknown?: 3 }
   */
  function evaluateGate(opts) {
    var o = opts || {};
    var passScore = o.passScore === undefined ? 80 : o.passScore;
    var maxUnknown = o.maxUnknown === undefined ? 3 : o.maxUnknown;
    var after = scoreItems(o.after);
    var before = o.before ? scoreItems(o.before) : null;
    var regressions = [];
    if (o.before) {
      Object.keys(o.after || {}).forEach(function (id) {
        var b = itemValue(o.before[id]);
        var a = itemValue(o.after[id]);
        if (b !== null && a !== null && a < b) regressions.push({ id: id, before: o.before[id], after: o.after[id] });
      });
    }
    var totalDropped = before !== null && before.score !== null && after.score !== null && after.score < before.score;
    var checks = {
      noRegression: regressions.length === 0 && !totalDropped,
      redesignedScore: o.redesigned ? after.score !== null && after.score >= passScore : null,
      unknownLimit: o.redesigned ? after.unknown <= maxUnknown : null,
      noSafety: !(o.safetyIssues > 0),
      noTaskIssues: !(o.taskIssues > 0),
    };
    var pass = Object.keys(checks).every(function (k) { return checks[k] !== false; });
    return {
      pass: pass,
      checks: checks,
      regressions: regressions,
      totalDropped: totalDropped,
      before: before,
      after: after,
    };
  }

  /** Suggested checklist scores from a run() report. Suggestions only: reviewer confirms. */
  function suggestScores(report) {
    var t = report.typography;
    var s = {};
    var sizeOver = Math.max(0, t.sizes.length - 4);
    var weightOver = Math.max(0, t.weights.length - 3);
    s.C02 = sizeOver === 0 && weightOver === 0 ? 1 : sizeOver + weightOver <= 1 ? 0.5 : 0;

    var off = report.spacing.offGrid.total;
    s.C06 = off === 0 ? 1 : off <= 5 ? 0.5 : 0;

    var small = report.spacing.containerPadding.below16;
    s.C08 = report.spacing.containerPadding.checked === 0 ? 'N/A'
      : small.length === 0 ? 1
      : small.every(function (x) { return x.minPadding >= 12; }) ? 0.5 : 0;

    var fails = report.contrast.failures;
    s.C14 = report.contrast.total === 0 ? 1
      : report.contrast.total <= 2 && fails.every(function (f) { return f.ratio >= f.required * 0.9; }) ? 0.5 : 0;

    var grays = report.colors.neutralTextColors.length;
    var black = report.colors.pureBlackTextChars;
    s.C17 = black === 0 && grays <= 4 ? 1 : black < 200 && grays <= 6 ? 0.5 : 0;

    var body = t.bodySize;
    var ratio = t.bodyLineHeightRatio;
    var sizeOk = body !== null && body >= 14 && body <= 16;
    var ratioOk = ratio !== null && ratio >= 1.4 && ratio <= 1.7;
    s.C18 = body !== null && body < 12 ? 0 : sizeOk && ratioOk ? 1 : sizeOk || ratioOk ? 0.5 : 0;

    var fam = t.families.length;
    s.C19 = fam <= 1 ? 1 : fam === 2 ? 0.5 : 0;

    var targets = report.tapTargets.small;
    s['MOB-01'] = report.tapTargets.total === 0 ? 1
      : targets.every(function (x) { return x.meetsWcagMinimum; }) ? 0.5 : 0;
    s['MOB-02'] = report.overflow.horizontal ? 0 : 1;
    return s;
  }

  /** Short human-readable summary lines for a run() report. */
  function formatSummary(report) {
    var t = report.typography;
    var lines = [
      'ui-review measure ' + report.meta.version + ' @ ' + report.meta.viewport.width + 'x' + report.meta.viewport.height,
      'C02 font sizes (' + t.sizes.length + '): ' + t.sizes.join(', ') + ' | weights (' + t.weights.length + '): ' + t.weights.join(', '),
      'C06 off-4px spacing values: ' + report.spacing.offGrid.total,
      'C08 containers with padding <16px: ' + report.spacing.containerPadding.below16.length + ' / ' + report.spacing.containerPadding.checked,
      'C13 numeric text without tabular-nums: ' + report.numbers.total,
      'C14 contrast failures: ' + report.contrast.total + ' (unknown backgrounds: ' + report.contrast.unknown + ')',
      'C17 neutral text colors: ' + report.colors.neutralTextColors.length + ' | pure-black chars: ' + report.colors.pureBlackTextChars,
      'C18 body ' + t.bodySize + 'px, line-height ratio ' + t.bodyLineHeightRatio,
      'C19 font families: ' + (t.families.join(', ') || '(none)'),
      'C25 :focus rules removing outline: ' + report.a11y.focusOutlineRemoved.length,
      'MOB-01 tap targets <44px: ' + report.tapTargets.total,
      'MOB-02 horizontal overflow: ' + (report.overflow.horizontal ? 'YES' : 'no'),
      'a11y: img without alt ' + report.a11y.imagesWithoutAlt.length +
        ', unlabeled controls ' + report.a11y.unlabeledControls.length +
        ', unnamed buttons/links ' + report.a11y.unnamedInteractive.length +
        ', h1 count ' + report.a11y.headings.h1Count +
        ', skipped heading levels ' + report.a11y.headings.skipped.length,
    ];
    return lines;
  }

  // ---------------------------------------------------------------- DOM walk

  function attr(el, name) {
    return el && typeof el.getAttribute === 'function' ? el.getAttribute(name) : null;
  }

  function tagOf(el) { return String(el.tagName || '').toUpperCase(); }

  function describe(el) {
    var parts = [];
    var node = el;
    for (var i = 0; i < 3 && node && node.nodeType === 1 && tagOf(node) !== 'BODY'; i++) {
      var p = tagOf(node).toLowerCase();
      var id = attr(node, 'id');
      if (id) { parts.unshift(p + '#' + id); break; }
      var cls = (attr(node, 'class') || '').trim().split(/\s+/).filter(Boolean).slice(0, 2);
      if (cls.length) p += '.' + cls.join('.');
      parts.unshift(p);
      node = node.parentElement;
    }
    return parts.join(' > ');
  }

  function ownText(el) {
    var out = '';
    var nodes = el.childNodes || [];
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].nodeType === 3) out += nodes[i].textContent || '';
    }
    return out.replace(/\s+/g, ' ').trim();
  }

  function isInteractive(el) {
    var tag = tagOf(el);
    if (tag === 'A') return attr(el, 'href') !== null;
    if (tag === 'BUTTON' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'SUMMARY') return true;
    if (tag === 'INPUT') return (attr(el, 'type') || 'text').toLowerCase() !== 'hidden';
    var role = (attr(el, 'role') || '').toLowerCase();
    if (INTERACTIVE_ROLES[role]) return true;
    var ti = attr(el, 'tabindex');
    return ti !== null && ti !== '-1';
  }

  function isFormControl(el) {
    var tag = tagOf(el);
    if (tag === 'SELECT' || tag === 'TEXTAREA') return true;
    if (tag !== 'INPUT') return false;
    return !NON_LABELLED_INPUTS[(attr(el, 'type') || 'text').toLowerCase()];
  }

  function hasAncestorTag(el, tag) {
    for (var n = el.parentElement; n; n = n.parentElement) if (tagOf(n) === tag) return true;
    return false;
  }

  function accessibleText(el) {
    if (attr(el, 'aria-label') || attr(el, 'aria-labelledby') || attr(el, 'title')) return true;
    if ((el.textContent || '').trim()) return true;
    if (tagOf(el) === 'INPUT' && attr(el, 'value')) return true;
    var stack = Array.prototype.slice.call(el.children || []);
    while (stack.length) {
      var c = stack.shift();
      if (tagOf(c) === 'IMG' && attr(c, 'alt')) return true;
      if (attr(c, 'aria-label')) return true;
      stack = stack.concat(Array.prototype.slice.call(c.children || []));
    }
    return false;
  }

  function cappedPush(list, item, limit) {
    if (list.length < limit) list.push(item);
  }

  function focusRulesRemovingOutline(doc, limit) {
    var out = [];
    var sheets = (doc && doc.styleSheets) || [];
    function walk(rules) {
      for (var i = 0; rules && i < rules.length; i++) {
        var r = rules[i];
        if (r.cssRules && !r.selectorText) { walk(r.cssRules); continue; }
        var sel = r.selectorText || '';
        if (!/:focus(?!-within)/.test(sel) || !r.style) continue;
        var outline = (r.style.outline || '') + ' ' + (r.style.outlineStyle || '') + ' ' + (r.style.outlineWidth || '');
        var removes = /\bnone\b|(^|\s)0(px)?(\s|$)/.test(outline);
        var replaced = (r.style.boxShadow && r.style.boxShadow !== 'none') || r.style.borderColor;
        if (removes && !replaced) cappedPush(out, sel, limit);
      }
    }
    for (var i = 0; i < sheets.length; i++) {
      try { walk(sheets[i].cssRules); } catch (e) { /* cross-origin sheet: skip */ }
    }
    return out;
  }

  /**
   * Measure the current page. opts: { document, window, limit = 50, tapMin = 44, grid = 4 }.
   * Returns a JSON-serializable report.
   */
  function run(opts) {
    var o = opts || {};
    var doc = o.document || (typeof document !== 'undefined' ? document : null);
    var win = o.window || (typeof window !== 'undefined' ? window : null);
    if (!doc || !win) throw new Error('uiReviewMeasure.run needs a document and window');
    var limit = o.limit || 50;
    var tapMin = o.tapMin || 44;
    var grid = o.grid || 4;

    var csCache = typeof Map !== 'undefined' ? new Map() : null;
    function cs(el) {
      if (csCache && csCache.has(el)) return csCache.get(el);
      var s = win.getComputedStyle(el);
      if (csCache) csCache.set(el, s);
      return s;
    }

    var all = Array.prototype.slice.call(doc.querySelectorAll('body *'));
    var ids = {};
    var labelFor = {};
    all.forEach(function (el) {
      var id = attr(el, 'id');
      if (id) ids[id] = true;
      if (tagOf(el) === 'LABEL' && attr(el, 'for')) labelFor[attr(el, 'for')] = true;
    });

    function bgLayers(el) {
      var layers = [];
      for (var n = el; n && n.nodeType === 1; n = n.parentElement) {
        var s = cs(n);
        if (s.backgroundImage && s.backgroundImage !== 'none') return null;
        var c = parseColor(s.backgroundColor);
        if (c && c.a > 0) {
          layers.push(c);
          if (c.a >= 1) break;
        }
      }
      var base = { r: 255, g: 255, b: 255, a: 1 };
      for (var i = layers.length - 1; i >= 0; i--) base = blend(layers[i], base);
      return base;
    }

    var vw = win.innerWidth || (doc.documentElement && doc.documentElement.clientWidth) || 0;
    var vh = win.innerHeight || 0;

    var samples = [];
    var offGrid = [];
    var offGridTotal = 0;
    var containers = 0;
    var containerBelow = [];
    var contrastFails = [];
    var contrastTotal = 0;
    var contrastChecked = 0;
    var contrastUnknown = [];
    var textColors = {};
    var pureBlackChars = 0;
    var numbers = [];
    var numbersTotal = 0;
    var tapSmall = [];
    var tapTotal = 0;
    var imagesWithoutAlt = [];
    var unlabeledControls = [];
    var unnamedInteractive = [];
    var headingLevels = [];
    var offenders = [];

    all.forEach(function (el) {
      var tag = tagOf(el);
      if (SKIP_TAGS[tag]) return;
      var s = cs(el);
      if (!s || s.display === 'none' || s.visibility === 'hidden' || s.visibility === 'collapse') return;
      if (parseFloat(s.opacity) === 0) return;
      var rect = el.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) return;
      var name = describe(el);

      // C06 spacing on a 4px grid
      SPACING_PROPS.forEach(function (prop) {
        var v = parsePx(s[prop]);
        if (v === null || v === 0) return;
        if (!isOnGrid(v, grid)) {
          offGridTotal += 1;
          cappedPush(offGrid, { element: name, property: prop, value: v }, limit);
        }
      });

      // C08 container padding: elements with their own surface (background, border or shadow) and children
      var bg = parseColor(s.backgroundColor);
      var hasSurface = (bg && bg.a > 0) || (parsePx(s.borderTopWidth) || 0) > 0 || (s.boxShadow && s.boxShadow !== 'none');
      var isBlockish = s.display !== 'inline' && s.display !== 'inline-block' && s.display !== 'contents';
      var hasChildren = el.children && el.children.length > 0;
      if (hasSurface && isBlockish && hasChildren && !isInteractive(el) && tag !== 'BODY' && tag !== 'HTML' && tag !== 'TABLE' && tag !== 'TR' && tag !== 'THEAD' && tag !== 'TBODY') {
        var pads = ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'].map(function (p) { return parsePx(s[p]) || 0; });
        var minPad = Math.min.apply(null, pads);
        containers += 1;
        if (minPad < 16) cappedPush(containerBelow, { element: name, minPadding: minPad }, limit);
      }

      // Text: typography, contrast, colors, numbers
      var text = ownText(el);
      if (text) {
        var size = parsePx(s.fontSize);
        var weight = Number(s.fontWeight) || (s.fontWeight === 'bold' ? 700 : 400);
        samples.push({ size: size, weight: weight, family: s.fontFamily, lineHeight: s.lineHeight, chars: text.length });

        var fg = parseColor(s.color);
        if (fg) {
          var key = colorKey(fg);
          textColors[key] = (textColors[key] || 0) + text.length;
          if (fg.r === 0 && fg.g === 0 && fg.b === 0 && fg.a >= 1) pureBlackChars += text.length;
        }
        var back = bgLayers(el);
        if (!back || !fg) {
          cappedPush(contrastUnknown, { element: name, text: text.slice(0, 40) }, limit);
        } else {
          contrastChecked += 1;
          var ratio = contrastRatio(fg, back);
          var required = requiredContrast(size, weight);
          if (ratio < required) {
            contrastTotal += 1;
            cappedPush(contrastFails, {
              element: name, text: text.slice(0, 40), fg: colorKey(fg), bg: colorKey(back),
              ratio: roundRatio(ratio), required: required, fontSize: size, fontWeight: weight,
            }, limit);
          }
        }

        if (isNumericText(text) && !hasTabularNums(s.fontVariantNumeric, s.fontFeatureSettings)) {
          numbersTotal += 1;
          cappedPush(numbers, { element: name, text: text.slice(0, 20), textAlign: s.textAlign }, limit);
        }
      }

      // MOB-01 tap targets (inline links inside running text are exempt, as in WCAG 2.5.8)
      if (isInteractive(el)) {
        var parent = el.parentElement;
        var inlineInText = tag === 'A' && s.display === 'inline' && parent && ownText(parent).length > 0;
        if (!inlineInText) {
          var t = checkTapTarget(rect, tapMin);
          if (!t.ok) {
            tapTotal += 1;
            cappedPush(tapSmall, { element: name, width: t.width, height: t.height, meetsWcagMinimum: t.meetsWcagMinimum }, limit);
          }
        }
        if ((tag === 'BUTTON' || tag === 'A' || attr(el, 'role') === 'button') && !accessibleText(el)) {
          cappedPush(unnamedInteractive, { element: name }, limit);
        }
      }

      // a11y
      if (tag === 'IMG' && attr(el, 'alt') === null && attr(el, 'role') !== 'presentation' && attr(el, 'aria-hidden') !== 'true') {
        cappedPush(imagesWithoutAlt, { element: name, src: String(attr(el, 'src') || '').slice(0, 80) }, limit);
      }
      if (isFormControl(el)) {
        var id = attr(el, 'id');
        var labelledby = attr(el, 'aria-labelledby');
        var labelled = attr(el, 'aria-label') || attr(el, 'title') ||
          (labelledby && labelledby.split(/\s+/).some(function (x) { return ids[x]; })) ||
          (id && labelFor[id]) || hasAncestorTag(el, 'LABEL');
        if (!labelled) cappedPush(unlabeledControls, { element: name }, limit);
      }
      var hm = /^H([1-6])$/.exec(tag);
      if (hm) headingLevels.push({ level: Number(hm[1]), element: name });

      // MOB-02 overflow offenders (not clipped by a scrolling/hidden ancestor)
      if (vw && (rect.right > vw + 1 || rect.left < -1)) {
        var clipped = false;
        for (var n = el.parentElement; n && tagOf(n) !== 'BODY'; n = n.parentElement) {
          var ox = cs(n).overflowX;
          if (ox === 'auto' || ox === 'scroll' || ox === 'hidden' || ox === 'clip') { clipped = true; break; }
        }
        if (!clipped) cappedPush(offenders, { element: name, left: Math.round(rect.left), right: Math.round(rect.right) }, limit);
      }
    });

    var skipped = [];
    var h1Count = 0;
    headingLevels.forEach(function (h, i) {
      if (h.level === 1) h1Count += 1;
      if (i > 0 && h.level > headingLevels[i - 1].level + 1) {
        skipped.push({ from: headingLevels[i - 1].level, to: h.level, element: h.element });
      }
    });

    var de = doc.documentElement || {};
    var body = doc.body || {};
    var scrollWidth = Math.max(de.scrollWidth || 0, body.scrollWidth || 0);
    var clientWidth = de.clientWidth || vw;

    var colorList = Object.keys(textColors).sort(function (a, b) { return textColors[b] - textColors[a]; });
    var report = {
      meta: {
        version: VERSION,
        url: win.location ? String(win.location.href) : null,
        viewport: { width: vw, height: vh },
        elementsScanned: all.length,
        measuredAt: new Date().toISOString(),
      },
      typography: summarizeTypography(samples),
      spacing: {
        grid: grid,
        offGrid: { total: offGridTotal, items: offGrid },
        containerPadding: { checked: containers, below16: containerBelow },
      },
      contrast: { checked: contrastChecked, total: contrastTotal, failures: contrastFails, unknown: contrastUnknown.length, unknownItems: contrastUnknown },
      colors: {
        textColors: colorList,
        neutralTextColors: colorList.filter(function (c) { return isNeutral(c); }),
        pureBlackTextChars: pureBlackChars,
      },
      numbers: { total: numbersTotal, withoutTabular: numbers },
      tapTargets: { min: tapMin, total: tapTotal, small: tapSmall },
      overflow: {
        horizontal: hasHorizontalOverflow(scrollWidth, clientWidth),
        scrollWidth: scrollWidth,
        clientWidth: clientWidth,
        offenders: offenders,
      },
      a11y: {
        imagesWithoutAlt: imagesWithoutAlt,
        unlabeledControls: unlabeledControls,
        unnamedInteractive: unnamedInteractive,
        headings: { h1Count: h1Count, skipped: skipped },
        focusOutlineRemoved: focusRulesRemovingOutline(doc, limit),
      },
    };
    report.suggested = suggestScores(report);
    if (o.log && typeof console !== 'undefined') console.log(formatSummary(report).join('\n'));
    return report;
  }

  return {
    VERSION: VERSION,
    parseColor: parseColor,
    blend: blend,
    relativeLuminance: relativeLuminance,
    contrastRatio: contrastRatio,
    isLargeText: isLargeText,
    requiredContrast: requiredContrast,
    isNeutral: isNeutral,
    parsePx: parsePx,
    isOnGrid: isOnGrid,
    checkTapTarget: checkTapTarget,
    hasHorizontalOverflow: hasHorizontalOverflow,
    lineHeightRatio: lineHeightRatio,
    firstFamily: firstFamily,
    summarizeTypography: summarizeTypography,
    isNumericText: isNumericText,
    hasTabularNums: hasTabularNums,
    scoreItems: scoreItems,
    evaluateGate: evaluateGate,
    suggestScores: suggestScores,
    formatSummary: formatSummary,
    run: run,
  };
});
