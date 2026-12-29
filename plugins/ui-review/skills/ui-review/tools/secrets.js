/*
 * ui-review secrets.js — Node-side credential loading and redaction.
 *
 * measure.js runs inside the page and never sees credentials; everything that
 * touches the test account (env, local file, stdout/stderr, JSON, file names,
 * errors) goes through this module instead.
 *
 *   const s = require('./ui-review/tools/secrets.js');
 *   const creds = s.loadCredentials();          // env or gitignored local file
 *   const restore = s.installStdioRedaction(creds.secrets);
 *   s.writeJsonRedacted('output/x.json', report, creds.secrets);
 *
 * Rule: a secret value is never interpolated into argv, a shell string, a URL,
 * a log line, a JSON field or a file name. Anything that might contain one is
 * passed through redact() first; a secret is replaced with MASK.
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const MASK = '***';
// File-name safe replacement (`*` is invalid on Windows).
const FILENAME_MASK = 'redacted';
const ENV_USER = 'UI_REVIEW_USER';
const ENV_PASSWORD = 'UI_REVIEW_PASSWORD';
const ENV_FILE = 'UI_REVIEW_CREDENTIALS_FILE';
// secrets/ is in the repo .gitignore.
const DEFAULT_FILE = path.join('secrets', 'ui-review.json');

/**
 * Every textual form a secret may take in output: raw, URL-encoded (upper- and
 * lower-case hex; with and without !'()*~ escaped), form-encoded (`+` for
 * space, as URLSearchParams writes it) and JSON-escaped. A lone string is accepted as a one-element list.
 */
function variants(secrets) {
  const list = typeof secrets === 'string' ? [secrets] : secrets || [];
  const out = new Set();
  for (const s of list) {
    if (typeof s !== 'string' || s === '') continue;
    const pct = encodeURIComponent(s);
    // encodeURIComponent leaves !'()*~ alone; URLSearchParams / strict RFC 3986 encode them.
    const strict = pct.replace(/[!'()*~]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
    const forms = [s, pct, strict, new URLSearchParams([['x', s]]).toString().slice(2)];
    for (const f of [pct, strict]) forms.push(f.replace(/%20/g, '+'));
    for (const f of forms) {
      out.add(f);
      out.add(f.replace(/%[0-9A-F]{2}/g, (m) => m.toLowerCase()));
    }
    out.add(JSON.stringify(s).slice(1, -1));
  }
  // Longest first so a longer form is masked before a substring of it.
  return [...out].filter(Boolean).sort((a, b) => b.length - a.length);
}

/** Replace every occurrence of every secret in a string. */
function redactString(str, secrets, mask = MASK) {
  let out = String(str);
  for (const v of variants(secrets)) out = out.split(v).join(mask);
  return out;
}

/**
 * Deep-redact a JSON-like value (keys and values). Returns a new value.
 * Objects with toJSON() (Date, …) are redacted in their JSON form; a cycle
 * becomes '[Circular]' instead of overflowing the stack.
 */
function redact(value, secrets, mask = MASK, ancestors = new WeakSet()) {
  if (typeof value === 'string') return redactString(value, secrets, mask);
  if (!value || typeof value !== 'object') return value;
  if (ancestors.has(value)) return '[Circular]';
  ancestors.add(value);
  try {
    if (typeof value.toJSON === 'function') return redact(value.toJSON(), secrets, mask, ancestors);
    if (Array.isArray(value)) return value.map((v) => redact(v, secrets, mask, ancestors));
    const out = {};
    for (const [k, v] of Object.entries(value)) out[redactString(k, secrets, mask)] = redact(v, secrets, mask, ancestors);
    return out;
  } finally {
    ancestors.delete(value);
  }
}

function containsSecret(value, secrets) {
  const text = typeof value === 'string' ? value : JSON.stringify(value) || '';
  return variants(secrets).some((v) => text.includes(v));
}

/** Copy of an error whose message and stack carry no secret (the original is not exposed). */
function redactError(err, secrets) {
  const src = err instanceof Error ? err : new Error(String(err));
  const safe = new Error(redactString(src.message, secrets));
  safe.name = src.name;
  safe.stack = redactString(src.stack || `${src.name}: ${src.message}`, secrets);
  if (src.code !== undefined) safe.code = src.code;
  return safe;
}

/**
 * Load the test account. Order: env UI_REVIEW_USER / UI_REVIEW_PASSWORD, then
 * the JSON file in UI_REVIEW_CREDENTIALS_FILE or secrets/ui-review.json
 * ({ "user": "…", "password": "…" }). Throws without echoing any value.
 */
function loadCredentials(opts = {}) {
  const env = opts.env || process.env;
  const cwd = opts.cwd || process.cwd();
  let user = env[ENV_USER];
  let password = env[ENV_PASSWORD];
  let source = 'env';
  if (!user || !password) {
    const explicit = opts.file || env[ENV_FILE];
    const file = path.resolve(cwd, explicit || DEFAULT_FILE);
    const rel = path.relative(cwd, file);
    if (explicit && !fs.existsSync(file)) {
      throw new Error(`ui-review: credentials file not found: ${rel}`);
    }
    if (fs.existsSync(file)) {
      let text;
      try {
        text = fs.readFileSync(file, 'utf8');
      } catch (err) {
        // Only the errno code: the message is not needed and must stay value-free.
        throw new Error(`ui-review: cannot read credentials file (${err.code || 'error'}): ${rel}`);
      }
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        // Do not include the parse error: it can quote file content.
        throw new Error(`ui-review: credentials file is not valid JSON: ${rel}`);
      }
      if (data === null || typeof data !== 'object' || Array.isArray(data)) {
        throw new Error(`ui-review: credentials file must be a JSON object { "user", "password" }: ${rel}`);
      }
      user = user || data.user;
      password = password || data.password;
      source = 'file';
    }
  }
  // Field types of a file that was read are checked by normalizeCredentials.
  if (source === 'env' && (!user || !password)) {
    throw new Error(`ui-review: set ${ENV_USER} and ${ENV_PASSWORD}, or create ${DEFAULT_FILE} (gitignored)`);
  }
  return normalizeCredentials({ user, password, source });
}

/**
 * Validate a credentials object and make sure the password is always in its
 * redaction list. Non-string / empty values would make every redaction a
 * silent no-op, so they are rejected (the error never carries a value).
 */
function normalizeCredentials(creds) {
  if (!creds || typeof creds !== 'object') throw new Error('ui-review: credentials must be an object { user, password }');
  for (const key of ['user', 'password']) {
    if (typeof creds[key] !== 'string' || creds[key] === '') {
      throw new Error(`ui-review: credentials.${key} must be a non-empty string`);
    }
  }
  const extra = Array.isArray(creds.secrets) ? creds.secrets : [];
  const list = [...new Set([...extra, creds.password].filter((s) => typeof s === 'string' && s !== ''))];
  return { ...creds, secrets: list };
}

/** Env for a child process: credentials travel in env, never in argv. */
function childEnv(creds, base = process.env) {
  return { ...base, [ENV_USER]: creds.user, [ENV_PASSWORD]: creds.password };
}

/**
 * Build argv for a child process. Refuses (without echoing the value) if any
 * argument would embed a secret; pass credentials with childEnv() instead.
 */
function buildArgv(args, secrets) {
  const argv = args.map(String);
  argv.forEach((a, i) => {
    if (containsSecret(a, secrets)) throw new Error(`ui-review: argv[${i}] would contain a secret; pass it via env`);
  });
  return argv;
}

/**
 * Screenshot / report path: any secret in the path is replaced, and the file
 * name (not the directory) is reduced to [A-Za-z0-9._-].
 */
function safeFilename(file, secrets) {
  const clean = redactString(file, secrets, FILENAME_MASK);
  const base = path.basename(clean).replace(/[^A-Za-z0-9._-]+/g, '-');
  return path.join(path.dirname(clean), base);
}

/** `mode` (e.g. 0o600) is applied on create and to an existing file. */
function writeJsonRedacted(file, data, secrets, mode) {
  const target = safeFilename(file, secrets);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, JSON.stringify(redact(data, secrets), null, 2) + '\n', mode === undefined ? undefined : { mode });
  if (mode !== undefined) fs.chmodSync(target, mode);
  return target;
}

/**
 * Redact everything written to process.stdout / process.stderr (console.*,
 * error printing in our handlers). Returns a function that restores them.
 */
function installStdioRedaction(secrets, streams = [process.stdout, process.stderr]) {
  const originals = streams.map((stream) => {
    const write = stream.write;
    stream.write = function (chunk, encoding, cb) {
      if (ArrayBuffer.isView(chunk)) {
        // Buffer / Uint8Array: decode as UTF-8; the caller's encoding applied to
        // bytes (Node ignores it), so only the callback is forwarded.
        const text = Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength).toString('utf8');
        return write.call(stream, redactString(text, secrets), typeof encoding === 'function' ? encoding : cb);
      }
      const text = redactString(chunk, secrets);
      if (typeof encoding === 'function') return write.call(stream, text, encoding);
      return write.call(stream, text, encoding, cb);
    };
    return [stream, write];
  });
  return () => originals.forEach(([stream, write]) => { stream.write = write; });
}

module.exports = {
  MASK,
  FILENAME_MASK,
  ENV_USER,
  ENV_PASSWORD,
  ENV_FILE,
  DEFAULT_FILE,
  redactString,
  redact,
  containsSecret,
  redactError,
  loadCredentials,
  normalizeCredentials,
  childEnv,
  buildArgv,
  safeFilename,
  writeJsonRedacted,
  installStdioRedaction,
};
