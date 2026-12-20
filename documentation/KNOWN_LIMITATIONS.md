# RATTLE.DEV — Known Limitations

1. **Host OS & Hardware Blocker (Current Machine)**:
   - Official Anthropic Rattle only supports **x86-64 Linux with AVX2** (no glibc) and requires 16–32 GiB RAM plus Bazelisk and `rustup` (`x86_64-unknown-linux-musl`).
   - Because this machine runs Windows (`win32/x64`) with `3.89 GiB` RAM, the Rattle compiler binary cannot be bootstrapped locally. Live compilation, execution, and AnTT proof checking automatically activate when deployed on a compatible x86-64 Linux host with `build/rattle` and `bazel`.
2. **Windows NTFS Checkout Exclusions**:
   - Four upstream files (`con.rs`, `Con.antt`, and two `pushout_iso*.antt` files) use Windows-reserved device names or wildcards and are excluded from the Windows working tree via `.git/info/sparse-checkout` (they remain intact inside `.git` and check out normally on Linux).
3. **Internal Compiler Phase Timings**:
   - The official `rattle build` CLI does not expose per-phase (parsing, typeck, MIR, codegen) JSON timings; therefore, the Performance Dashboard reports only genuine end-to-end monotonic compilation, execution, and request durations.
4. **Rattle Research Preview Caveats**:
   - Rattle is unaudited, not maintained, and unproved builds (`--unproved`) carry zero memory-safety guarantees.
   - Some Plain Rattle programs with loops or non-trivial arithmetic require accompanying `proofs/Invariants.antt` or `proofs/Lib.antt` tactics to pass full Bazel verification (`bazel build`).
