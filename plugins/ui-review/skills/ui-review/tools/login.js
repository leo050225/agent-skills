/*
 * ui-review login.js — log the test account in with Playwright's fill API.
 *
 * Library:
 *   const { login } = require('./ui-review/tools/login.js');
 *   const report = await login(page, { url, selectors });   // credentials from env / secrets file
 *
 * CLI (credentials only from env or secrets/ui-review.json, never argv):
 *   node ui-review/tools/login.js --url <login url> [--state output/ui-review-state.json]
 *   node ui-review/tools/login.js --dry-run [--out output/login-report.json]
 *
 * --dry-run drives a recording stub page instead of a browser, so the whole
 * output path (stdout, stderr, report JSON, errors) can be checked without a site.
 * Playwright is only loaded for a real login; this file has no other dependencies.
 */
'use strict';

const secrets = require('./secrets.js');

const DEFAULT_SELECTORS = {
  user: 'input[name="username"], input[name="email"], input[type="email"]',
  password: 'input[type="password"]',
  submit: 'button[type="submit"], input[type="submit"]',
};

/**
 * Fill and submit the login form. Values go only to page.fill(); the returned
 * report and any thrown error are redacted.
 */
/** Throws (value-free messages) unless url is present and free of the password. */
function assertLoginUrl(url, secretList) {
  if (!url) throw new Error('ui-review: login needs a url (UI_REVIEW_LOGIN_URL or --url)');
  if (secrets.containsSecret(url, secretList)) throw new Error('ui-review: login url must not contain the password');
}

async function login(page, opts = {}) {
  // Always normalized: the password is in creds.secrets even if the caller omitted it.
  const creds = secrets.normalizeCredentials(opts.credentials || secrets.loadCredentials(opts));
  const sel = { ...DEFAULT_SELECTORS, ...(opts.selectors || {}) };
  const steps = [];
  const step = async (action, target, fn) => {
    steps.push({ action, target: secrets.redactString(target, creds.secrets) });
    await fn();
  };
  try {
    assertLoginUrl(opts.url, creds.secrets);
    await step('goto', opts.url, () => page.goto(opts.url));
    await step('fill', sel.user, () => page.fill(sel.user, creds.user));
    await step('fill', sel.password, () => page.fill(sel.password, creds.password));
    await step('click', sel.submit, () => page.click(sel.submit));
    if (typeof page.waitForLoadState === 'function') {
      await step('waitForLoadState', 'networkidle', () => page.waitForLoadState('networkidle'));
    }
  } catch (err) {
    throw secrets.redactError(err, creds.secrets);
  }
  return secrets.redact({
    ok: true,
    url: opts.url,
    user: creds.user,
    password: secrets.MASK,
    source: creds.source,
    steps,
  }, creds.secrets);
}

/** Stub page that records calls; fill values are kept only in memory for assertions. */
function recordingPage(behavior = {}) {
  const calls = [];
  const run = async (name, args) => {
    calls.push({ name, args });
    if (behavior[name]) await behavior[name](...args);
  };
  return {
    calls,
    goto: (...a) => run('goto', a),
    fill: (...a) => run('fill', a),
    click: (...a) => run('click', a),
    waitForLoadState: (...a) => run('waitForLoadState', a),
  };
}

function parseArgs(argv) {
  const out = { dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') {
      out.dryRun = true;
    } else if (a === '--url' || a === '--out' || a === '--state') {
      const value = argv[i + 1];
      if (value === undefined || value === '' || value.startsWith('--')) throw new Error(`ui-review: ${a} needs a value`);
      out[a.slice(2)] = value;
      i++;
    } else {
      throw new Error(`ui-review: unknown argument ${a}`);
    }
  }
  return out;
}

/**
 * Write the browser storage state through the redacting writer (cookies /
 * localStorage may echo the password) and record the path actually written.
 */
async function saveState(ctx, file, secretList, report) {
  const state = await ctx.storageState();
  // Session cookies / tokens: owner-only.
  report.state = secrets.writeJsonRedacted(file, state, secretList, 0o600);
  return report.state;
}

async function main(argv = process.argv.slice(2), env = process.env) {
  let creds;
  try {
    creds = secrets.loadCredentials({ env });
  } catch (err) {
    console.error(err.message);
    return 1;
  }
  const restore = secrets.installStdioRedaction(creds.secrets);
  try {
    const args = parseArgs(argv);
    const url = args.url || env.UI_REVIEW_LOGIN_URL || (args.dryRun ? 'https://staging.example.test/login' : undefined);
    let report;
    if (!args.dryRun) assertLoginUrl(url, creds.secrets); // before any browser start
    if (args.dryRun) {
      report = await login(recordingPage(), { url, credentials: creds });
      report.dryRun = true;
    } else {
      const { chromium } = require('playwright');
      const browser = await chromium.launch();
      try {
        const ctx = await browser.newContext();
        const page = await ctx.newPage();
        report = await login(page, { url, credentials: creds });
        if (args.state) await saveState(ctx, args.state, creds.secrets, report);
      } finally {
        await browser.close();
      }
    }
    const out = secrets.writeJsonRedacted(args.out || 'output/login-report.json', report, creds.secrets);
    console.log(`ui-review login: ok (user ${report.user}, password ${secrets.MASK}, ${report.steps.length} steps) -> ${out}`);
    return 0;
  } catch (err) {
    console.error(`ui-review login failed: ${secrets.redactError(err, creds.secrets).message}`);
    return 1;
  } finally {
    restore();
  }
}

if (require.main === module) {
  main().then((code) => { process.exitCode = code; });
}

module.exports = { DEFAULT_SELECTORS, assertLoginUrl, login, recordingPage, parseArgs, saveState, main };
