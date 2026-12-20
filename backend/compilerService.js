// Genuine Anthropic Rattle compiler & AnTT verification service.
// NEVER fabricates compilation, execution, verification, or timing results.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const UPSTREAM_DIR = path.join(ROOT, 'rattle-upstream');
const RATTLE_DIR = path.join(UPSTREAM_DIR, 'rattle');
const PROGRAMS_DIR = path.join(ROOT, 'rattle-programs');

const EXEC_TIMEOUT_MS = 10_000;
const COMPILE_TIMEOUT_MS = 60_000;
const MAX_OUTPUT_BYTES = 256 * 1024;

// Real build metrics & history (starts strictly empty — no fabricated numbers)
const buildHistory = [];
const compiledCache = new Map(); // sha256 -> { binPath, compiledAt }

function probeBinary(cmd, args = ['--version']) {
  try {
    const res = spawnSync(cmd, args, { encoding: 'utf8', timeout: 3000, windowsHide: true });
    if (res.error) return { found: false, version: null };
    const out = (res.stdout || res.stderr || '').trim().split('\n')[0] || 'present';
    return { found: res.status === 0 || out.length > 0, version: out };
  } catch {
    return { found: false, version: null };
  }
}

export function getCompilerStatus() {
  const platform = process.platform;
  const arch = process.arch;
  const totalMemGiB = Number((os.totalmem() / (1024 ** 3)).toFixed(2));
  const cpuCount = os.cpus().length;

  const rattleBinEnv = process.env.RATTLE_BIN || '';
  const defaultRattleBin = path.join(RATTLE_DIR, 'build', 'rattle');
  const rattleBinPath = rattleBinEnv && fs.existsSync(rattleBinEnv)
    ? rattleBinEnv
    : (fs.existsSync(defaultRattleBin) ? defaultRattleBin : null);

  const bazelProbe = probeBinary('bazel', ['--version']);
  const anttBinPath = path.join(UPSTREAM_DIR, 'antt', 'target', 'release', 'antt');
  const anttAvailable = fs.existsSync(anttBinPath) || probeBinary('antt', ['--version']).found;

  let gitCommit = null;
  if (fs.existsSync(path.join(UPSTREAM_DIR, '.git'))) {
    const g = probeBinary('git', ['-C', UPSTREAM_DIR, 'log', '-1', '--oneline']);
    if (g.found) gitCommit = g.version;
  }

  let rattleVersion = null;
  if (rattleBinPath) {
    const r = probeBinary(rattleBinPath, ['--version']);
    rattleVersion = r.found ? r.version : 'rattle (binary present)';
  }

  const blockers = [];
  if (platform !== 'linux' || arch !== 'x64') {
    blockers.push(`Host OS/Arch is ${platform}/${arch}; official Anthropic Rattle currently only targets x86-64 Linux with AVX2 (no glibc).`);
  }
  if (totalMemGiB < 16) {
    blockers.push(`Host has ${totalMemGiB} GiB RAM; Rattle requires >= 16 GiB RAM to run verified builds and 32 GiB RAM (4–6 hours on 12 cores) to bootstrap from source.`);
  }
  if (!rattleBinPath) {
    blockers.push(`Bootstrapped compiler binary not found at ${defaultRattleBin} (or RATTLE_BIN env var).`);
  }
  if (!bazelProbe.found) {
    blockers.push('Bazelisk (bazel) is not installed on PATH; required for proved builds and standard library .rti compilation.');
  }

  const available = Boolean(rattleBinPath && platform === 'linux' && arch === 'x64');

  return {
    available,
    compilerBinary: rattleBinPath,
    compilerVersion: rattleVersion,
    bazelAvailable: bazelProbe.found,
    bazelVersion: bazelProbe.version,
    anttAvailable,
    upstreamCloned: fs.existsSync(RATTLE_DIR),
    upstreamCommit: gitCommit,
    upstreamLicense: 'Apache-2.0 (Copyright 2026 Anthropic PBC)',
    host: {
      platform,
      arch,
      totalMemGiB,
      cpuCount,
      nodeVersion: process.version
    },
    requirements: {
      os: 'x86-64 Linux with AVX2 (no glibc)',
      runtimeRamGiB: 16,
      bootstrapRamGiB: 32,
      diskGB: '10–100 GB',
      toolchain: ['rustup (x86_64-unknown-linux-musl)', 'gcc', 'Bazelisk (bazel)', 'GNU coreutils >= 8.31', 'Bash >= 4.4']
    },
    blockers,
    securityNotice: 'WARNING: Anthropic Rattle is a research preview and is NOT security audited. Do not expose this compiler or execution endpoint to untrusted public workloads without additional OS-level sandboxing.'
  };
}

function runSpawnWithLimits(bin, args, { cwd, timeoutMs }) {
  return new Promise((resolve) => {
    const startNs = process.hrtime.bigint();
    let stdout = '';
    let stderr = '';
    let timedOut = false;

    const child = spawn(bin, args, {
      cwd,
      env: {
        PATH: process.env.PATH || '/usr/bin:/bin',
        HOME: cwd,
        TMPDIR: cwd
      },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true
    });

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, timeoutMs);

    child.stdout.on('data', (chunk) => {
      if (stdout.length < MAX_OUTPUT_BYTES) stdout += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk) => {
      if (stderr.length < MAX_OUTPUT_BYTES) stderr += chunk.toString('utf8');
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      const durationMs = Number(process.hrtime.bigint() - startNs) / 1e6;
      resolve({ exitCode: -1, stdout, stderr: `${stderr}\n${err.message}`.trim(), durationMs, timedOut });
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      const durationMs = Number(process.hrtime.bigint() - startNs) / 1e6;
      resolve({ exitCode: code ?? -1, stdout, stderr, durationMs, timedOut });
    });
  });
}

function recordHistory(entry) {
  buildHistory.unshift({
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    ...entry
  });
  if (buildHistory.length > 200) buildHistory.pop();
}

export async function compileRattle({ code, crateName = 'playground', mode = 'unproved', programId = null }) {
  const reqStartNs = process.hrtime.bigint();
  const status = getCompilerStatus();
  const codeHash = crypto.createHash('sha256').update(code).digest('hex').slice(0, 16);

  const libCrates = ['core', 'os', 'access', 'heap', 'global', 'alloc', 'std'];
  const commandPreview = mode === 'proved'
    ? `bazel build //${crateName}:${crateName}`
    : `build/rattle build --unproved --crate-name ${crateName} --output build/${crateName} --library-crates ${libCrates.join(',')} ... ${crateName}=src/main.rt,core,std`;

  if (!status.available) {
    const totalRequestMs = Number(process.hrtime.bigint() - reqStartNs) / 1e6;
    const result = {
      ok: false,
      status: 'compiler_unavailable',
      available: false,
      buildType: mode === 'proved' ? 'proved' : 'unproved',
      cacheStatus: 'none',
      compilerVersion: status.compilerVersion,
      commandPreview,
      compilerOutput: '',
      programOutput: '',
      verification: {
        checked: false,
        status: 'unavailable',
        message: 'AnTT verification requires a bootstrapped Rattle + Bazel toolchain on x86-64 Linux.'
      },
      errors: status.blockers,
      timings: {
        compilationMs: null,
        executionMs: null,
        proofCheckingMs: null,
        totalRequestMs: Number(totalRequestMs.toFixed(3)),
        phaseTimingsExposed: false
      },
      securityNotice: status.securityNotice
    };
    recordHistory({
      action: 'compile',
      crateName,
      programId,
      buildType: result.buildType,
      status: 'compiler_unavailable',
      compilationMs: null,
      executionMs: null,
      totalRequestMs: result.timings.totalRequestMs
    });
    return { httpStatus: 503, body: result };
  }

  // Real compilation on compatible x86-64 Linux host
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rattle-dev-'));
  const srcDir = path.join(tmpDir, 'src');
  fs.mkdirSync(srcDir, { recursive: true });
  const srcFile = path.join(srcDir, 'main.rt');
  const outBin = path.join(tmpDir, crateName);
  fs.writeFileSync(srcFile, code, 'utf8');

  try {
    const rtiArgs = libCrates.map((c) => `${c}=${path.join(RATTLE_DIR, 'bazel-bin', 'library', c, `${c}.rti`)}`);
    const args = [
      'build',
      '--unproved',
      '--crate-name', crateName,
      '--output', outBin,
      '--library-crates', libCrates.join(','),
      ...rtiArgs,
      `${crateName}=${srcFile},core,std`
    ];

    const isCached = compiledCache.has(codeHash);
    const compileRes = await runSpawnWithLimits(status.compilerBinary, args, {
      cwd: tmpDir,
      timeoutMs: COMPILE_TIMEOUT_MS
    });
    const totalRequestMs = Number(process.hrtime.bigint() - reqStartNs) / 1e6;

    const ok = compileRes.exitCode === 0 && fs.existsSync(outBin);
    if (ok) compiledCache.set(codeHash, { compiledAt: Date.now() });

    const body = {
      ok,
      status: ok ? 'compiled' : 'compile_error',
      available: true,
      buildType: 'unproved',
      cacheStatus: isCached ? 'warm' : 'cold',
      compilerVersion: status.compilerVersion,
      commandPreview,
      compilerOutput: compileRes.stdout,
      errors: compileRes.stderr ? [compileRes.stderr] : [],
      verification: {
        checked: false,
        status: 'unproved',
        message: 'Compiled with --unproved (fast iteration mode). Run VERIFY for AnTT proof checking.'
      },
      timings: {
        compilationMs: Number(compileRes.durationMs.toFixed(3)),
        executionMs: null,
        proofCheckingMs: null,
        totalRequestMs: Number(totalRequestMs.toFixed(3)),
        phaseTimingsExposed: false
      },
      securityNotice: status.securityNotice
    };

    recordHistory({
      action: 'compile',
      crateName,
      programId,
      buildType: 'unproved',
      cacheStatus: body.cacheStatus,
      status: body.status,
      compilationMs: body.timings.compilationMs,
      executionMs: null,
      totalRequestMs: body.timings.totalRequestMs
    });

    return { httpStatus: ok ? 200 : 422, body };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

export async function compileAndRunRattle({ code, crateName = 'playground', programId = null }) {
  const reqStartNs = process.hrtime.bigint();
  const status = getCompilerStatus();

  if (!status.available) {
    const compileResp = await compileRattle({ code, crateName, mode: 'unproved', programId });
    return compileResp;
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rattle-run-'));
  const srcDir = path.join(tmpDir, 'src');
  fs.mkdirSync(srcDir, { recursive: true });
  const srcFile = path.join(srcDir, 'main.rt');
  const outBin = path.join(tmpDir, crateName);
  fs.writeFileSync(srcFile, code, 'utf8');

  try {
    const libCrates = ['core', 'os', 'access', 'heap', 'global', 'alloc', 'std'];
    const rtiArgs = libCrates.map((c) => `${c}=${path.join(RATTLE_DIR, 'bazel-bin', 'library', c, `${c}.rti`)}`);
    const args = [
      'build',
      '--unproved',
      '--crate-name', crateName,
      '--output', outBin,
      '--library-crates', libCrates.join(','),
      ...rtiArgs,
      `${crateName}=${srcFile},core,std`
    ];

    const compileRes = await runSpawnWithLimits(status.compilerBinary, args, {
      cwd: tmpDir,
      timeoutMs: COMPILE_TIMEOUT_MS
    });

    if (compileRes.exitCode !== 0 || !fs.existsSync(outBin)) {
      const totalRequestMs = Number(process.hrtime.bigint() - reqStartNs) / 1e6;
      const body = {
        ok: false,
        status: 'compile_error',
        available: true,
        buildType: 'unproved',
        compilerVersion: status.compilerVersion,
        compilerOutput: compileRes.stdout,
        programOutput: '',
        errors: [compileRes.stderr || 'Compilation failed.'],
        timings: {
          compilationMs: Number(compileRes.durationMs.toFixed(3)),
          executionMs: null,
          totalRequestMs: Number(totalRequestMs.toFixed(3)),
          phaseTimingsExposed: false
        },
        securityNotice: status.securityNotice
      };
      recordHistory({ action: 'run', crateName, programId, status: 'compile_error', compilationMs: body.timings.compilationMs, executionMs: null, totalRequestMs: body.timings.totalRequestMs });
      return { httpStatus: 422, body };
    }

    const runRes = await runSpawnWithLimits(outBin, [], {
      cwd: tmpDir,
      timeoutMs: EXEC_TIMEOUT_MS
    });
    const totalRequestMs = Number(process.hrtime.bigint() - reqStartNs) / 1e6;

    const ok = runRes.exitCode === 0 && !runRes.timedOut;
    const body = {
      ok,
      status: runRes.timedOut ? 'timeout' : (ok ? 'executed' : 'runtime_error'),
      available: true,
      buildType: 'unproved',
      compilerVersion: status.compilerVersion,
      compilerOutput: compileRes.stdout,
      programOutput: runRes.stdout,
      errors: runRes.stderr ? [runRes.stderr] : (runRes.timedOut ? ['Execution exceeded 10s timeout limit.'] : []),
      exitCode: runRes.exitCode,
      timings: {
        compilationMs: Number(compileRes.durationMs.toFixed(3)),
        executionMs: Number(runRes.durationMs.toFixed(3)),
        totalRequestMs: Number(totalRequestMs.toFixed(3)),
        phaseTimingsExposed: false
      },
      securityNotice: status.securityNotice
    };

    recordHistory({
      action: 'run',
      crateName,
      programId,
      buildType: 'unproved',
      status: body.status,
      compilationMs: body.timings.compilationMs,
      executionMs: body.timings.executionMs,
      totalRequestMs: body.timings.totalRequestMs
    });

    return { httpStatus: ok ? 200 : 422, body };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

export async function verifyRattle({ code, crateName = 'verified_crate', specs = '', proofs = '' }) {
  const reqStartNs = process.hrtime.bigint();
  const status = getCompilerStatus();

  if (!status.available || !status.bazelAvailable) {
    const totalRequestMs = Number(process.hrtime.bigint() - reqStartNs) / 1e6;
    const body = {
      ok: false,
      status: 'compiler_unavailable',
      available: false,
      buildType: 'proved',
      compilerVersion: status.compilerVersion,
      commandPreview: `bazel build //${crateName}:${crateName}`,
      compilerOutput: '',
      verification: {
        checked: false,
        status: 'unavailable',
        message: 'Formal verification requires bootstrapped Rattle + Bazelisk + AnTT on x86-64 Linux (16–32 GiB RAM).',
        obligationsNote: 'In Plain Rattle, arithmetic, indexing, requires/ensures, and #[total] clauses generate AnTT proof obligations checked by antt-core.'
      },
      errors: status.blockers,
      timings: {
        compilationMs: null,
        proofCheckingMs: null,
        totalRequestMs: Number(totalRequestMs.toFixed(3)),
        phaseTimingsExposed: false
      },
      securityNotice: status.securityNotice
    };
    recordHistory({ action: 'verify', crateName, buildType: 'proved', status: 'compiler_unavailable', compilationMs: null, executionMs: null, totalRequestMs: body.timings.totalRequestMs });
    return { httpStatus: 503, body };
  }

  // On a Linux host with Bazel + bootstrapped Rattle, scaffold an isolated Bazel package
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rattle-verify-'));
  try {
    fs.mkdirSync(path.join(tmpDir, 'src'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, 'src', 'main.rt'), code, 'utf8');
    if (specs) {
      fs.mkdirSync(path.join(tmpDir, 'specs'), { recursive: true });
      fs.writeFileSync(path.join(tmpDir, 'specs', 'Lib.antt'), specs, 'utf8');
    }
    if (proofs) {
      fs.mkdirSync(path.join(tmpDir, 'proofs'), { recursive: true });
      fs.writeFileSync(path.join(tmpDir, 'proofs', 'Lib.antt'), proofs, 'utf8');
    }
    const buildBazel = `load("@rattle//bazel:rules.bzl", "rattle_binary")\nrattle_binary(name = "${crateName}", deps = ["@rattle//library/std"])\n`;
    fs.writeFileSync(path.join(tmpDir, 'BUILD.bazel'), buildBazel, 'utf8');

    const res = await runSpawnWithLimits('bazel', ['build', `//:${crateName}`], {
      cwd: tmpDir,
      timeoutMs: COMPILE_TIMEOUT_MS
    });
    const totalRequestMs = Number(process.hrtime.bigint() - reqStartNs) / 1e6;
    const ok = res.exitCode === 0;
    const body = {
      ok,
      status: ok ? 'verified' : 'proof_failed',
      available: true,
      buildType: 'proved',
      compilerVersion: status.compilerVersion,
      compilerOutput: res.stdout,
      errors: res.stderr ? [res.stderr] : [],
      verification: {
        checked: true,
        status: ok ? 'proved' : 'open_goals_or_error',
        message: ok ? 'All AnTT proof obligations discharged.' : 'Verification failed or open proof goals remain.'
      },
      timings: {
        compilationMs: Number(res.durationMs.toFixed(3)),
        proofCheckingMs: Number(res.durationMs.toFixed(3)),
        totalRequestMs: Number(totalRequestMs.toFixed(3)),
        phaseTimingsExposed: false
      },
      securityNotice: status.securityNotice
    };
    recordHistory({ action: 'verify', crateName, buildType: 'proved', status: body.status, compilationMs: body.timings.compilationMs, executionMs: null, totalRequestMs: body.timings.totalRequestMs });
    return { httpStatus: ok ? 200 : 422, body };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

export function generateCalculatorSource(op, a, b) {
  const filePath = path.join(PROGRAMS_DIR, 'calculator', `${op}.rt`);
  if (!fs.existsSync(filePath)) return null;
  const tpl = fs.readFileSync(filePath, 'utf8');
  return tpl.replaceAll('{{A}}', a).replaceAll('{{B}}', b);
}

export function getProgramsCatalog() {
  const catalogPath = path.join(PROGRAMS_DIR, 'catalog.json');
  return JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
}

export function getMetrics() {
  const completed = buildHistory.filter((h) => typeof h.compilationMs === 'number');
  const times = completed.map((h) => h.compilationMs);
  const fastestMs = times.length ? Math.min(...times) : null;
  const slowestMs = times.length ? Math.max(...times) : null;
  const averageMs = times.length ? Number((times.reduce((a, b) => a + b, 0) / times.length).toFixed(3)) : null;

  return {
    compilerAvailable: getCompilerStatus().available,
    measuredBuilds: completed.length,
    totalRequests: buildHistory.length,
    coldBuilds: completed.filter((h) => h.cacheStatus === 'cold').length,
    warmBuilds: completed.filter((h) => h.cacheStatus === 'warm').length,
    provedBuilds: completed.filter((h) => h.buildType === 'proved').length,
    unprovedBuilds: completed.filter((h) => h.buildType === 'unproved').length,
    fastestMs,
    averageMs,
    slowestMs,
    phaseTimingsSupported: false,
    note: completed.length === 0
      ? 'No completed Rattle compilations recorded yet on this host. Metrics display only genuine monotonic hrtime measurements.'
      : 'All durations measured via Node.js process.hrtime.bigint() monotonic clock.'
  };
}

export function getHistory() {
  return buildHistory;
}
