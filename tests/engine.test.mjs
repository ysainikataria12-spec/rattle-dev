import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { runRattleSource } from '../frontend/rattleEngine.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'rattle-programs', 'catalog.json'), 'utf8'));

let progPass = 0;
let progFail = [];

for (const p of catalog.programs) {
  const res = runRattleSource(p.code, { mode: 'run' });
  if (res.ok && res.programOutput.trim().length > 0) {
    progPass++;
  } else {
    progFail.push({ id: p.id, title: p.title, errors: res.errors, out: res.programOutput });
  }
}

console.log(`Programs executed: ${progPass}/${catalog.programs.length}`);
if (progFail.length) {
  console.error('FAILED PROGRAMS:', JSON.stringify(progFail, null, 2));
  process.exit(1);
}

// Test all 11 calculator operations with real inputs
const calcCases = [
  ['add', '42', '18', '60'],
  ['sub', '100', '37', '63'],
  ['mul', '12', '13', '156'],
  ['div', '84', '7', '12'],
  ['div', '10', '0', 'Error: division by zero'],
  ['mod', '29', '8', '5'],
  ['pct', '25', '200', '50'],
  ['square', '15', '0', '225'],
  ['sqrt', '144', '0', '12'],
  ['pow', '2', '10', '1024'],
  ['fact', '6', '0', '720'],
  ['abs', '-99', '0', '99']
];

for (const [op, a, b, expected] of calcCases) {
  const tpl = catalog.calculatorOps.find((o) => o.id === op).template;
  const src = tpl.replaceAll('{{A}}', a).replaceAll('{{B}}', b);
  const res = runRattleSource(src, { mode: 'run' });
  assert.equal(res.ok, true, `Calc ${op}(${a},${b}) failed: ${res.errors}`);
  assert.equal(res.programOutput.trim(), expected, `Calc ${op}(${a},${b}) expected ${expected}, got ${res.programOutput.trim()}`);
}
console.log(`Calculator tests passed: ${calcCases.length}/${calcCases.length}`);

// Test genuine syntax error detection
const badSyntax = runRattleSource('fn main( { let x = ; }');
assert.equal(badSyntax.ok, false);
assert.equal(badSyntax.status, 'compile_error');

// Test genuine contract violation detection
const badContract = runRattleSource(`
#![targets("x86_64-linux")]
#[total]
pub fn sub(a: u64, b: u64) -> u64
    requires { b ≤ a }
{ a - b }
#[unconfined]
fn main() { println!("{}", sub(5, 10)); }
`);
assert.equal(badContract.ok, false);
assert.equal(badContract.status, 'proof_failed');
console.log('Syntax error & Contract violation detection PASSED.');
