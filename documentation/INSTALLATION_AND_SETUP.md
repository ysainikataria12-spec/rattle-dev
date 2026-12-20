# RATTLE.DEV — Installation, Startup & Compiler Setup Guide

## 1. Prerequisites
- **Web Platform (Frontend + Backend)**: Node.js 20+ (verified on Node v26.12.1). Zero external npm dependencies required.
- **Genuine Rattle Compiler (Optional — Required for Live Compilation/Execution/Proofs)**:
  - OS: **x86-64 Linux with AVX2** (no glibc)
  - RAM: **16 GiB** to run verified builds; **32 GiB** to bootstrap from source
  - Disk: **10–100 GB**
  - Tools: `rustup` (`x86_64-unknown-linux-musl`), `gcc`, `Bazelisk` installed as `bazel`, GNU coreutils >= 8.31, Bash >= 4.4

## 2. Backend & Frontend Startup (Localhost)
The Node.js backend serves both the API (`/api/*`), the full RATTLE.DEV platform (`/`), and the standalone cinematic prototype (`/standalone`):

```bash
node backend/server.js
```
- Full Platform: `http://127.0.0.1:3000/`
- Standalone Cinematic Prototype: `http://127.0.0.1:3000/standalone`
- Compiler Status API: `http://127.0.0.1:3000/api/compiler/status`

Optional environment variables:
- `PORT` (default `3000`)
- `HOST` (default `127.0.0.1`)
- `RATTLE_BIN` (absolute path to a built `rattle` binary on x86-64 Linux)

## 3. Bootstrapping the Genuine Rattle Compiler (on x86-64 Linux)
```bash
cd rattle-upstream/antt
rustup target add x86_64-unknown-linux-musl

cd ../rattle
./bootstrap.sh
# Produces rattle-upstream/rattle/build/rattle after 5 stages (4–6 hours on 12 cores / 32 GiB RAM)

# Pre-build standard library .rti interfaces for fast --unproved builds:
bazel build --output_groups=code //library/{core,os,access,heap,global,alloc,std}

# Start RATTLE.DEV connected to the live compiler:
RATTLE_BIN=$PWD/build/rattle node ../../backend/server.js
```

## 4. Security Warning
Per `rattle-upstream/rattle/docs/THREAT_MODEL.md`, Anthropic Rattle is an unaudited research preview. Never expose `/api/compile`, `/api/run`, or `/api/verify` to untrusted public users without container/VM/seccomp isolation.
