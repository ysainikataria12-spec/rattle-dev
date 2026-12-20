import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from '../backend/server.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function runTests() {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  let passed = 0;
  const test = async (name, fn) => {
    await fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  };

  try {
    console.log('\nRATTLE.DEV Acceptance Test Suite\n');

    await test('Official Anthropic Rattle repository cloned intact with LICENSE', async () => {
      assert.ok(fs.existsSync(path.join(ROOT, 'rattle-upstream', 'rattle', 'README.md')));
      assert.ok(fs.existsSync(path.join(ROOT, 'rattle-upstream', 'antt', 'README.md')));
      assert.ok(fs.existsSync(path.join(ROOT, 'rattle-upstream', 'x86-model', 'README.md')));
      const license = fs.readFileSync(path.join(ROOT, 'rattle-upstream', 'LICENSE'), 'utf8');
      assert.ok(license.includes('Apache License'));
    });

    await test('GET /api/compiler/status reports honest host info and blockers', async () => {
      const res = await fetch(`${base}/api/compiler/status`);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
      const data = await res.json();
      assert.equal(data.upstreamCloned, true);
      assert.ok(data.upstreamCommit && data.upstreamCommit.includes('3237c1496'));
      assert.ok(data.securityNotice.includes('NOT security audited'));
      if (process.platform !== 'linux') {
        assert.equal(data.available, false);
        assert.ok(data.blockers.length >= 2);
      }
    });

    await test('GET /api/programs returns all 72 native Rattle programs and 11 calculator ops', async () => {
      const res = await fetch(`${base}/api/programs`);
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.totalPrograms, 72);
      assert.equal(data.programs.length, 72);
      assert.equal(data.calculatorOps.length, 11);
      for (const p of data.programs) {
        assert.ok(fs.existsSync(path.join(ROOT, p.file)), `Missing file ${p.file}`);
      }
    });

    await test('POST /api/compile rejects empty/invalid payload with 400', async () => {
      const res = await fetch(`${base}/api/compile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: '' })
      });
      assert.equal(res.status, 400);
    });

    await test('POST /api/compile does NOT fabricate results when compiler is unavailable', async () => {
      const res = await fetch(`${base}/api/compile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: '#![dialect(Rust)]\nfn main() { println!("hi"); }' })
      });
      const data = await res.json();
      if (process.platform !== 'linux') {
        assert.equal(res.status, 503);
        assert.equal(data.status, 'compiler_unavailable');
        assert.equal(data.timings.compilationMs, null);
        assert.equal(data.programOutput, '');
      }
    });

    await test('POST /api/verify returns honest verification status without faking proofs', async () => {
      const res = await fetch(`${base}/api/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: '#![targets("x86_64-linux")]\n#[total]\npub fn f(x: u8) -> u8 { x }' })
      });
      const data = await res.json();
      if (process.platform !== 'linux') {
        assert.equal(res.status, 503);
        assert.equal(data.verification.checked, false);
        assert.equal(data.verification.status, 'unavailable');
      }
    });

    await test('POST /api/calculator generates genuine native Rattle source for all ops & rejects injection', async () => {
      // Injection attempt rejected
      const bad = await fetch(`${base}/api/calculator`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ op: 'add', a: '1; rm -rf /', b: '2' })
      });
      assert.equal(bad.status, 400);

      // Valid addition generates native Rattle source with requires/ensures
      const good = await fetch(`${base}/api/calculator`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ op: 'add', a: '14', b: '28' })
      });
      const data = await good.json();
      assert.ok(data.generatedSource.includes('pub fn calc_add'));
      assert.ok(data.generatedSource.includes('let a: i64 = 14;'));
      assert.ok(data.generatedSource.includes('let b: i64 = 28;'));
      assert.ok(data.generatedSource.includes('requires {'));

      // Division by zero generates safe Rattle check
      const divZero = await fetch(`${base}/api/calculator`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ op: 'div', a: '10', b: '0' })
      });
      const divData = await divZero.json();
      assert.ok(divData.generatedSource.includes('Error: division by zero'));
    });

    await test('GET /api/compiler/metrics & /api/history report real counts without fake timings', async () => {
      const mRes = await fetch(`${base}/api/compiler/metrics`);
      const m = await mRes.json();
      assert.equal(m.measuredBuilds, 0);
      assert.equal(m.fastestMs, null);
      assert.ok(m.totalRequests >= 4);

      const hRes = await fetch(`${base}/api/history`);
      const h = await hRes.json();
      assert.ok(Array.isArray(h.items) && h.items.length >= 4);
    });

    console.log(`\nAll ${passed} backend acceptance tests PASSED.\n`);
  } finally {
    server.close();
  }
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
