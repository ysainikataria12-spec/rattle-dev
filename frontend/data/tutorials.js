export const TUTORIALS = [
  {
    id: 1, title: 'Introduction to Rattle', level: 'Beginner',
    summary: 'Anthropic Rattle is a Rust-like, dependently-typed systems language built for end-to-end verification from MIR down to x86-64 Linux machine code.',
    body: 'Rattle combines familiar Rust ownership and borrowing with formal contracts written in AnTT (Anthropic Type Theory). It targets three goals: end-to-end correctness (memory safety by default, scaling to functional correctness), fast incremental builds, and a verified self-hosted O3 backend competitive with LLVM O3.',
    code: `#![targets("x86_64-linux")]\n\n#[total]\npub fn max(x: u8, y: u8) -> u8\n    ensures { (x ≤ result) × (y ≤ result) }\n{\n    if x < y { y } else { x }\n}`
  },
  {
    id: 2, title: 'Rattle vs Rust', level: 'Beginner',
    summary: 'How Plain Rattle differs from Rust — and how `#![dialect(Rust)]` bridges the two.',
    body: 'In Plain Rattle (`.rt`), types are linear by default (requiring `#[derive(Drop)]` or `Copy` to go out of scope), arithmetic/indexing/casts generate compile-time proof obligations instead of runtime checks, panics abort via `SIGILL` (no unwinding), and monomorphization is optional (Swift-style witness passing). Using `#![dialect(Rust)]` or `.rs` files enables Rust-like implicit `Drop`, checked panicking arithmetic, and unconfined I/O while still receiving memory-safety proofs.',
    code: `// Rust Compatibility Dialect (.rs or #![dialect(Rust)])\n#![dialect(Rust)]\n\nfn main() {\n    let v = vec![1, 2, 3];\n    println!("len = {}", v.len()); // checked arithmetic & implicit Drop\n}`
  },
  {
    id: 3, title: 'Installation & Toolchain', level: 'Beginner',
    summary: 'Hardware, OS, Bazelisk, and 5-stage bootstrap requirements from rattle/README.md.',
    body: 'Rattle currently targets x86-64 Linux with AVX2 (no glibc). Running verified builds requires 16 GiB RAM, ~10 GB disk, gcc, and Bazelisk (`bazel`). Bootstrapping the compiler from source via `./bootstrap.sh` takes 4–6 hours on 12 cores with 32 GiB RAM and `rustup target add x86_64-unknown-linux-musl`.',
    code: `# On x86-64 Linux (32 GiB RAM):\ncd rattle-upstream/antt && rustup target add x86_64-unknown-linux-musl\ncd ../rattle && ./bootstrap.sh\n# Run verified cat example:\necho hello | bazel run //tests/programs/cat`
  },
  {
    id: 4, title: 'First Program', level: 'Beginner',
    summary: 'Crate layout (`src/`, `specs/`, `proofs/`, `BUILD.bazel`) and running your first binary.',
    body: 'A Rattle crate separates code (`src/main.rt` or `src/lib.rt`), AnTT specifications (`specs/`), AnTT proofs (`proofs/`), shared lemmas (`lemmas/`), and Bazel rules (`BUILD.bazel`). For fast unproved iteration without Bazel, use `build/rattle build --unproved`.',
    code: `#![dialect(Rust)]\nuse std::io::{self, Write};\n\nfn main() -> io::Result<()> {\n    io::stdout().write_all(b"Hello from Rattle!\\n")?;\n    Ok(())\n}`
  },
  {
    id: 5, title: 'Variables & Mutability', level: 'Beginner',
    summary: 'Immutable-by-default bindings with `let` and mutable bindings with `let mut`.',
    body: 'Like Rust, bindings are immutable by default. Add `mut` to reassign or take `&mut` references. In Plain Rattle, every non-`Drop` linear variable must be consumed before leaving scope.',
    code: `#![targets("x86_64-linux")]\n\n#[total]\npub fn counter_step(start: u64) -> u64\n    requires { start < 1000 }\n    ensures { result ≡ start + 2 }\n{\n    let mut n = start;\n    n = n + 1;\n    n = n + 1;\n    n\n}`
  },
  {
    id: 6, title: 'Data Types & Mathematical Models', level: 'Beginner',
    summary: 'How Rattle primitive types map to AnTT mathematical types in contracts.',
    body: 'In contracts and specs, unsigned integers (`u8`..`u64`, `usize`) are natural numbers `ℕ`, signed integers (`i8`..`i64`) are `ℤ` (using `+ℤ`, `<ℤ`, `pos`, `neg`), `bool` is `Bool`, `Vec<T>` and `[T; N]` are `List T`, `&str`/`String` are byte lists, and `Box<T>` models directly as `T`.',
    code: `#![targets("x86_64-linux")]\n\n#[total]\npub fn signed_inc(x: i32) -> i32\n    requires { x <ℤ pos 1000 }\n    ensures { result ≡ x +ℤ pos 1 }\n{\n    x + 1\n}`
  },
  {
    id: 7, title: 'Functions & Purity Attributes', level: 'Beginner',
    summary: '`#[total]`, `#[never_panics]`, `#[partial]`, and `#[unconfined]`.',
    body: 'A function with no contract has no UB and does no hidden I/O, but may panic or diverge. `#[never_panics]` rules out panics; `#[total]` proves termination and no panics (hence no blocking I/O); `#[unconfined]` permits arbitrary I/O such as `println!`.',
    code: `#![targets("x86_64-linux")]\n\n#[total]\npub fn double(x: u32) -> u64\n    ensures { result ≡ x + x }\n{\n    (x as u64) + (x as u64)\n}`
  },
  {
    id: 8, title: 'Conditions & Pattern Matching', level: 'Beginner',
    summary: 'Branching with `if`/`else` and exhaustive `match` expressions.',
    body: 'Every `if` or `match` branch adds branch hypotheses (`known.if-...branch` or `known.match-...branch`) into the AnTT proof context so downstream proof obligations know which arm was taken.',
    code: `#![targets("x86_64-linux")]\n\n#[total]\npub fn abs_diff(a: u64, b: u64) -> u64\n{\n    if a >= b { a - b } else { b - a }\n}`
  },
  {
    id: 9, title: 'Loops, Invariants & Measures', level: 'Intermediate',
    summary: '`for` and `while` loops with `proofs/Invariants.antt` and termination measures.',
    body: 'To prove properties across a loop in Plain Rattle, supply a loop invariant in `proofs/Invariants.antt`. In `#[total]` code, `while` and `loop` constructs also require a strictly decreasing natural-number `measure` to guarantee termination.',
    code: `#![dialect(Rust)]\n\nfn sum_to(n: u64) -> u64 {\n    let mut total = 0;\n    for i in 1..=n { total += i; }\n    total\n}`
  },
  {
    id: 10, title: 'Arrays & Slices', level: 'Intermediate',
    summary: 'Zero-runtime-check indexing in Plain Rattle via `idx < length xs.now`.',
    body: 'Rattle has no unsized `[T]` type; `&[T]` is a two-word library struct. In Plain Rattle, `xs[i]` requires a compile-time proof that `i < length xs.now`, eliminating runtime bounds checks.',
    code: `#![targets("x86_64-linux")]\n\n#[total]\npub fn first(xs: &[u32]) -> u32\n    requires { 0 < length xs.now }\n{\n    xs[0]\n}`
  },
  {
    id: 11, title: 'Structs, Ghost Fields & Models', level: 'Intermediate',
    summary: 'Attaching type invariants (`ghost` fields) and mathematical models (`impl Model`).',
    body: 'A `ghost` field exists solely in proofs and is erased before codegen. Any code constructing the struct must prove the invariant; any code receiving it may assume it.',
    code: `#![targets("x86_64-linux")]\nuse std::marker::Model;\n\n#[derive(Drop)]\npub struct Even { n: u8, ghost even: { n % 2 ≡ 0 } }\n\nimpl Model for Even {\n    ghost Value = { ℕ };\n    ghost Even = { λ n. n };\n}`
  },
  {
    id: 12, title: 'Enums & Algebraic Data Types', level: 'Intermediate',
    summary: 'Defining sum types and matching variants in code and AnTT clauses.',
    body: 'Enums work like Rust ADTs. Remember that in Plain Rattle an enum is linear unless it derives `Drop` or `Copy`. In contracts, variants are referenced via `types.VariantName`.',
    code: `#![targets("x86_64-linux")]\n\n#[derive(Drop)]\npub enum Status { Ready(u32), Failed }\n\n#[total]\npub fn code(s: &Status) -> u32 {\n    match s { Status::Ready(c) => *c, Status::Failed => 0 }\n}`
  },
  {
    id: 13, title: 'Generics & Trait Laws', level: 'Intermediate',
    summary: 'Swift-style optional monomorphization and lawful `PartialEq`/`Ord` traits.',
    body: 'Rattle verifies generic functions once against their trait bounds. Unlike Rust, Plain Rattle type parameters are linear by default (`T: Drop` is needed to drop a `T`), and `Ord`/`PartialEq` require proofs of transitivity and reflexivity.',
    code: `#![targets("x86_64-linux")]\n\n#[total]\npub fn identity<T>(x: T) -> T\n    ensures { result ≡ x }\n{\n    x\n}`
  },
  {
    id: 14, title: 'Ownership & Linear Types', level: 'Intermediate',
    summary: 'Three resource disciplines: Linear (default), Affine (`Drop`), and Duplicable (`Copy`).',
    body: 'Linear values must be consumed exactly once by moving or destructuring all fields. Adding `#[derive(Drop)]` makes a type affine; adding `#[derive(Copy, Clone)]` allows bitwise duplication.',
    code: `#![targets("x86_64-linux")]\n\npub struct Token { id: u64 } // Linear: cannot be silently dropped\n\n#[total]\npub fn consume(t: Token) -> u64 { let Token { id } = t; id }`
  },
  {
    id: 15, title: 'Borrowing & Prophecies', level: 'Intermediate',
    summary: 'Polonius-based borrow checking and `.now` / `.old` / `.new` reference contracts.',
    body: 'Rattle borrow checking follows Polonius, tracking loans separately along each control-flow path. In contracts, shared `&T` exposes `x.now`, while mutable `&mut T` exposes `x.old` (entry value) and `x.new` (final prophecy value when the borrow ends).',
    code: `#![targets("x86_64-linux")]\n\n#[total]\npub fn set_zero(x: &mut u64)\n    ensures { x.new ≡ 0 }\n{\n    *x = 0;\n}`
  },
  {
    id: 16, title: 'Contracts Overview', level: 'Advanced',
    summary: 'How `requires`, `ensures`, `always`, and `specs/` form the trusted specification boundary.',
    body: 'Per Rattle threat model, a reviewer only needs to audit a crate’s contracts, `specs/`, and `BUILD.bazel` axioms — never `proofs/` — because AnTT checks that every proof obligation is discharged without holes.',
    code: `// specs/Lib.antt\nfrom Prim.Native.Nat use ℕ\nfrom native.Bool use ltb\nfrom std.Bool use cond\n\nabbrev pub larger : ℕ → ℕ → ℕ\nlarger x y = cond (ltb x y) y x`
  },
  {
    id: 17, title: 'requires & ensures in Depth', level: 'Advanced',
    summary: 'Writing caller preconditions and named postconditions without misleading patterns.',
    body: 'Multiple `requires` or `ensures` clauses can be named (e.g. `ensures hit { ... }`). Warning from THREAT_MODEL.md: a bare identifier in a pattern like `Some LIMIT` binds a fresh variable; always write `Some types.LIMIT`.',
    code: `#![targets("x86_64-linux")]\n\n#[total]\npub fn clamp_hi(x: u64, hi: u64) -> u64\n    ensures bounded { result ≤ hi }\n    ensures mono { result ≤ x }\n{\n    if x > hi { hi } else { x }\n}`
  },
  {
    id: 18, title: 'AnTT (Anthropic Type Theory)', level: 'Advanced',
    summary: 'Predicative Cartesian cubical type theory with controlled unfolding and a verified slow kernel.',
    body: 'AnTT (pronounced "ant") powers Rattle’s specs and proofs. It features higher inductive types, parallel declaration-level caching, bidirectional tactics (`omega`, `grind`, `grind_qf`, `simp`, `rw`), and a minimal kernel (`antt-core`) verified via Aeneas.',
    code: `-- AnTT example from antt/README.md\nfrom std.Nat use zero, ℕ, ◌+◌\nfrom std.Path use refl, ◌≡◌\n\ntotal : (7 + 8 + 9) ≡ 24\ntotal = refl`
  },
  {
    id: 19, title: 'Proofs & Tactics', level: 'Advanced',
    summary: 'Filling `needs.<fn>-needs` records with `default_tactic`, `grind_qf`, `omega`, and `prove!`.',
    body: 'The compiler generates a record type of open proof obligations for each function. Set `pub from Rattle.core.specs.Lemmas.Auto use auto as default_tactic` in `proofs/Lib.antt`, use `?` holes to inspect goals with `bazel run //PKG:NAME.dev`, and use `prove! { ... };` for inline hints.',
    code: `-- proofs/Lib.antt\nfrom RattleGenerated.Prelude use ThisTarget\nmod proofs ⦃this_target : ThisTarget⦄ where\n\npub from Rattle.core.specs.Lemmas.Auto use auto as default_tactic`
  },
  {
    id: 20, title: 'Compiler Architecture & Bootstrapping', level: 'Advanced',
    summary: 'Self-hosted 5-stage bootstrap from AnTT with reproducible Stage 4 == Stage 5 O3 builds.',
    body: 'Stage 0 builds AnTT with Cargo. Stage 1 runs a reference compiler written in AnTT to compile the Rattle compiler. Stages 2–5 self-host the compiler, ending with two O3 builds (`stage4` and `stage5`) verified to match byte for byte.',
    code: `// Pipeline:\n// Rattle Source (.rt) -> Parser & Resolver -> Typeck & Borrowck (Polonius)\n// -> MIR -> Proof Obligation Generator -> AnTT Checker\n// -> Verified Optimizing Backend (O3) -> x86-64 Linux ELF`
  },
  {
    id: 21, title: 'MIR & Program Logic', level: 'Advanced',
    summary: 'Formal MIR operational semantics grounded in Iris, RustBelt, RustHornBelt, and MiniRust.',
    body: 'Rattle’s formal semantics live on MIR (Mid-level Intermediate Representation). Contracts are lifted into separation-logic proof obligations over MIR. Because the surface language has no formal semantics yet, frontend lowering from `.rt` to MIR is part of the trusted computing base.',
    code: `// Formal lineage documented in rattle-upstream/README.md:\n// - Borrow checker: Polonius\n// - Program logic: Iris, RustBelt, RustHornBelt, RefinedRust, Nola\n// - MIR semantics: MiniRust, Miri, Interaction Trees, Choice Trees`
  },
  {
    id: 22, title: 'Verified Backend & x86-64 Model', level: 'Advanced',
    summary: 'CompCert-inspired refinement down to an executable x86-64 + Linux 6.18 formal model.',
    body: 'Every optimization pass in Rattle’s backend proves semantic refinement from MIR down to x86-64 machine bytes running under the formal x86-TSO processor and Linux 6.18 syscall model in `x86-model/`. Even inline `asm fn` blocks (like AVX-512 in verified zlib) are proved against contracts.',
    code: `// Threat model boundaries (rattle/docs/THREAT_MODEL.md):\n// - Verified: no UB, meets main's contract, terminates if #[total]\n// - Not ruled out: stack/heap exhaustion, timing side channels\n// - Unproved builds (--unproved): zero safety guarantees`
  }
];
