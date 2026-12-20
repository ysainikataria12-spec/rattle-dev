import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getCompilerStatus,
  compileRattle,
  compileAndRunRattle,
  verifyRattle,
  generateCalculatorSource,
  getProgramsCatalog,
  getMetrics,
  getHistory
} from './compilerService.js';
import {
  checkRateLimit,
  validateSourcePayload,
  validateCalculatorPayload,
  applySecurityHeaders
} from './security.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FRONTEND_DIR = path.join(ROOT, 'frontend');
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.rt': 'text/plain; charset=utf-8',
  '.antt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8'
};

function sendJson(res, status, data) {
  applySecurityHeaders(res);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk.toString('utf8');
      if (raw.length > 262_144) {
        reject(new Error('Payload too large (limit 256 KB).'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON request body.'));
      }
    });
    req.on('error', reject);
  });
}

function serveFile(res, filePath) {
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    applySecurityHeaders(res);
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  applySecurityHeaders(res);
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': 'no-store, no-cache, must-revalidate'
  });
  fs.createReadStream(filePath).pipe(res);
}

export function createServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;
    const method = req.method || 'GET';

    // API Routes
    if (pathname.startsWith('/api/')) {
      if (method === 'POST') {
        const rl = checkRateLimit(req.socket.remoteAddress);
        if (!rl.allowed) {
          return sendJson(res, 429, { ok: false, error: 'Rate limit exceeded. Try again shortly.' });
        }
      }

      if (method === 'GET' && pathname === '/api/compiler/status') {
        return sendJson(res, 200, getCompilerStatus());
      }
      if (method === 'GET' && pathname === '/api/compiler/metrics') {
        return sendJson(res, 200, getMetrics());
      }
      if (method === 'GET' && pathname === '/api/history') {
        return sendJson(res, 200, { items: getHistory() });
      }
      if (method === 'GET' && pathname === '/api/programs') {
        const catalog = getProgramsCatalog();
        const cat = url.searchParams.get('category');
        const q = (url.searchParams.get('q') || '').toLowerCase();
        let list = catalog.programs;
        if (cat && cat !== 'All') list = list.filter((p) => p.category.toLowerCase() === cat.toLowerCase());
        if (q) list = list.filter((p) => p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q));
        return sendJson(res, 200, {
          totalPrograms: catalog.totalPrograms,
          filteredCount: list.length,
          programs: list,
          calculatorOps: catalog.calculatorOps
        });
      }

      if (method === 'POST' && (pathname === '/api/compile' || pathname === '/api/run' || pathname === '/api/verify')) {
        try {
          const body = await readJsonBody(req);
          const v = validateSourcePayload(body);
          if (!v.ok) return sendJson(res, 400, { ok: false, error: v.error });

          if (pathname === '/api/compile') {
            const out = await compileRattle({ code: body.code, crateName: v.crateName, mode: body.mode || 'unproved', programId: body.programId || null });
            return sendJson(res, out.httpStatus, out.body);
          }
          if (pathname === '/api/run') {
            const out = await compileAndRunRattle({ code: body.code, crateName: v.crateName, programId: body.programId || null });
            return sendJson(res, out.httpStatus, out.body);
          }
          if (pathname === '/api/verify') {
            const out = await verifyRattle({ code: body.code, crateName: v.crateName, specs: body.specs || '', proofs: body.proofs || '' });
            return sendJson(res, out.httpStatus, out.body);
          }
        } catch (err) {
          return sendJson(res, 400, { ok: false, error: err.message });
        }
      }

      if (method === 'POST' && pathname === '/api/calculator') {
        try {
          const body = await readJsonBody(req);
          const v = validateCalculatorPayload(body);
          if (!v.ok) return sendJson(res, 400, { ok: false, error: v.error });
          const source = generateCalculatorSource(v.op, v.a, v.b);
          if (!source) return sendJson(res, 404, { ok: false, error: 'Calculator Rattle template not found.' });

          const out = await compileAndRunRattle({ code: source, crateName: `calc_${v.op}`, programId: `calc_${v.op}` });
          return sendJson(res, out.httpStatus, {
            ...out.body,
            operation: v.op,
            operands: { a: v.a, b: v.b },
            generatedSource: source
          });
        } catch (err) {
          return sendJson(res, 400, { ok: false, error: err.message });
        }
      }

      return sendJson(res, 404, { ok: false, error: 'API route not found.' });
    }

    // Standalone Alpine-inspired prototype route
    if (pathname === '/standalone' || pathname === '/standalone.html') {
      return serveFile(res, path.join(ROOT, 'index.html'));
    }

    // Documentation raw files
    if (pathname.startsWith('/docs-raw/')) {
      const safeName = path.basename(pathname);
      return serveFile(res, path.join(ROOT, 'documentation', safeName));
    }

    // Frontend static assets
    const target = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const resolved = path.resolve(FRONTEND_DIR, target);
    if (!resolved.startsWith(FRONTEND_DIR)) {
      res.writeHead(403);
      return res.end('Forbidden');
    }
    if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
      return serveFile(res, resolved);
    }
    // SPA fallback
    return serveFile(res, path.join(FRONTEND_DIR, 'index.html'));
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const server = createServer();
  server.listen(PORT, HOST, () => {
    console.log(`RATTLE.DEV server running at http://${HOST}:${PORT}`);
    console.log(`Standalone cinematic prototype: http://${HOST}:${PORT}/standalone`);
  });
}
