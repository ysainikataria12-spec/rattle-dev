# Anthropic Rattle — Official Repository Analysis Report

- **Source Repository**: `https://github.com/anthropics/rattle`
- **Local Clone Path**: `rattle-upstream/` (preserved intact)
- **Pinned Commit**: `3237c1496 Initial release`
- **License**: Apache License 2.0 (`Copyright 2026 Anthropic PBC`; see `rattle-upstream/LICENSE` and `rattle-upstream/NOTICE`)

## 1. Repository Structure
| Directory | Purpose |
|---|---|
| `rattle/compiler/` | Self-hosted Rattle compiler written in Rattle (syntax, resolve, typeck, borrowck, elaborate, proving, verified O3 backend) |
| `rattle/library/` | Standard libraries (`core`, `os`, `access`, `heap`, `global`, `alloc`, `std`) with AnTT specs and proofs |
| `rattle/logic/` | Formal MIR semantics and separation-logic program logic in AnTT |
| `rattle/bootstrap/`, `rattle/reference/` | Reference frontend & verified bootstrap backend written in AnTT |
| `rattle/examples/` | Verified flagship demos: `exprc` (verified compiler), `zlib` (AVX-512 verified decompression), `ray_tracer`, `chunks`, `rounding` |
| `rattle/tests/` | `first_programs/` (26 Rust-dialect apps), `programs/` (60+ verified/contracted crates), `dialect/` |
| `rattle/docs/` | `GUIDE.md`, `REFERENCE.md`, `THREAT_MODEL.md`, `THREAT_MODEL_DETAILS.md`, `BY_HAND.md`, `MACROS.md` |
| `antt/` | AnTT proof assistant (Cartesian cubical type theory, Rust workspace, fast kernel + Aeneas-verified slow kernel `antt-core`, Mathlib port) |
| `x86-model/` | Executable Lean 4 and AnTT formal model of x86-64-v3 (x86-TSO) and Linux 6.18 syscalls |
| `skills/` | Official Agent Skills (`rattle/SKILL.md`, `antt/SKILL.md`) |

## 2. Language Dialects & Verification Model
1. **Plain Rattle (`.rt`)**:
   - Linear types by default (`#[derive(Drop)]` for affine, `Copy` for duplicable).
   - Arithmetic (`+`, `-`, `*`, `/`, `%`), shifts, indexing (`a[i]`), casts, and floats generate compile-time AnTT proof obligations rather than runtime checks.
   - Contracts (`requires { ... }`, `ensures { ... }`, `always`, `#[total]`, `#[never_panics]`, `#[unconfined]`), `ghost` fields, `impl Model`, and inline `prove! { ... }`.
   - Crate structure separates `src/`, `specs/*.antt`, `proofs/*.antt`, `lemmas/`, and `BUILD.bazel`.
2. **Rust Compatibility Dialect (`#![dialect(Rust)]` or `.rs`)**:
   - Desugared in the frontend to ordinary Rattle with `implicit_drop`, `checked_operations` (panics/aborts on overflow/OOB), `lossy_casts`, `loose_comparisons`, and `unconfined_by_default`.
   - Receives memory safety proofs without handwritten contracts.

## 3. Windows Host Findings (Blockers)
- **NTFS Reserved/Wildcard Paths**: Four upstream files (`antt/crates/antt-refiner/src/con.rs`, `antt/mathlib/third_party/mathlib/src/Names/Con.antt`, and two `pushout_iso*.antt` files) cannot be checked out natively on Windows NTFS; sparse-checkout was used to keep the full git object database intact while checking out all other files cleanly.
- **Target & Hardware Requirements**: Rattle only targets **x86-64 Linux with AVX2 (no glibc)**, requiring 16 GiB RAM for verified builds and 32 GiB RAM (4–6 hours on 12 cores) for `./bootstrap.sh`. The current Windows host (`win32/x64`, `3.89 GiB RAM`, no Bazelisk/WSL2) cannot bootstrap or execute the x86-64 Linux binary. Per specification, compiler availability is never faked.
