// Security utilities: rate limiting, input validation, path confinement, and headers.

const rateBuckets = new Map();
const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 60;

export function checkRateLimit(ip) {
  const now = Date.now();
  const key = ip || 'local';
  let bucket = rateBuckets.get(key);
  if (!bucket || now - bucket.start > WINDOW_MS) {
    bucket = { start: now, count: 0 };
    rateBuckets.set(key, bucket);
  }
  bucket.count += 1;
  return {
    allowed: bucket.count <= MAX_REQUESTS_PER_WINDOW,
    remaining: Math.max(0, MAX_REQUESTS_PER_WINDOW - bucket.count),
    resetMs: Math.max(0, WINDOW_MS - (now - bucket.start))
  };
}

export function validateSourcePayload(body) {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }
  if (typeof body.code !== 'string' || body.code.trim().length === 0) {
    return { ok: false, error: 'Field "code" must be a non-empty Rattle source string.' };
  }
  if (Buffer.byteLength(body.code, 'utf8') > 200_000) {
    return { ok: false, error: 'Source code exceeds maximum allowed size (200 KB).' };
  }
  const crateName = typeof body.crateName === 'string' && body.crateName.trim()
    ? body.crateName.trim()
    : 'playground';
  if (!/^[a-z][a-z0-9_]{0,31}$/.test(crateName)) {
    return { ok: false, error: 'Field "crateName" must match /^[a-z][a-z0-9_]{0,31}$/.' };
  }
  return { ok: true, crateName };
}

export function validateCalculatorPayload(body) {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }
  const allowedOps = new Set(['add', 'sub', 'mul', 'div', 'mod', 'pct', 'square', 'sqrt', 'pow', 'fact', 'abs']);
  if (typeof body.op !== 'string' || !allowedOps.has(body.op)) {
    return { ok: false, error: `Unsupported operation "${body.op}".` };
  }
  const parseStrictNumber = (val, label) => {
    if (val === undefined || val === null || val === '') return { ok: false, error: `Missing operand "${label}".` };
    const str = String(val).trim();
    if (!/^-?\d+(\.\d+)?$/.test(str)) {
      return { ok: false, error: `Operand "${label}" must be a valid finite number.` };
    }
    const num = Number(str);
    if (!Number.isFinite(num) || Math.abs(num) > 1e15) {
      return { ok: false, error: `Operand "${label}" is out of safe bounds.` };
    }
    // Integer operations use i64 literals in Rattle; float ops (pct, sqrt) cast to f64
    const isFloatOp = body.op === 'pct' || body.op === 'sqrt';
    if (!isFloatOp && str.includes('.')) {
      return { ok: false, error: `Operation "${body.op}" requires integer operands in Rattle i64.` };
    }
    return { ok: true, literal: str };
  };

  const aRes = parseStrictNumber(body.a, 'a');
  if (!aRes.ok) return aRes;

  const unaryOps = new Set(['square', 'sqrt', 'fact', 'abs']);
  if (unaryOps.has(body.op)) {
    return { ok: true, op: body.op, a: aRes.literal, b: '0' };
  }
  const bRes = parseStrictNumber(body.b, 'b');
  if (!bRes.ok) return bRes;

  return { ok: true, op: body.op, a: aRes.literal, b: bRes.literal };
}

export function applySecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
}

export function isPathInside(parent, candidate) {
  const rel = candidate.startsWith(parent);
  return rel && !candidate.includes('..');
}
