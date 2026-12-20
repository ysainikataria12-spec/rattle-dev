# Rattle.dev

**Write code. Prove correctness. Compile with Rattle.**

An interactive web playground, online compiler studio, native calculator, and 72-program learning platform inspired by [Anthropic’s Rattle](https://github.com/anthropics/rattle) — running **100% client-side in your browser** with zero backend server and zero API keys.

---

## Live Demo URLs (GitHub Pages)

- **Live Website**: https://ysainikataria12-spec.github.io/rattle-dev/
- **Compiler & Contract Studio**: https://ysainikataria12-spec.github.io/rattle-dev/#compiler
- **Native Rattle Calculator**: https://ysainikataria12-spec.github.io/rattle-dev/#calculator
- **72 Native Rattle Programs**: https://ysainikataria12-spec.github.io/rattle-dev/#programs
- **Data Structures**: https://ysainikataria12-spec.github.io/rattle-dev/#datastructures
- **Formal Verification Explorer**: https://ysainikataria12-spec.github.io/rattle-dev/#verification
- **Learn Rattle (22 Lessons)**: https://ysainikataria12-spec.github.io/rattle-dev/#learn
- **Performance Telemetry**: https://ysainikataria12-spec.github.io/rattle-dev/#performance
- **Standalone Cinematic Prototype**: https://ysainikataria12-spec.github.io/rattle-dev/standalone.html
- **GitHub Repository**: https://github.com/ysainikataria12-spec/rattle-dev

---

## Key Features

- **Real Client-Side Rattle Engine (`rattleEngine.js`)**: Custom Lexer, Recursive-Descent Parser, AST Evaluator, and runtime AnTT Contract Checker (`requires`, `ensures`, `ghost` invariants, `prove!`) running directly in the browser with `performance.now()` timing.
- **72 Native Rattle Programs**: Covers Basic, Number Programs, Loops, Arrays, Data Structures, and Advanced Rattle (Plain Rattle contracts + `#![dialect(Rust)]`), all verified executable.
- **Native Rattle Calculator**: 11 operations (`+`, `−`, `×`, `÷`, `%`, `% of`, `x²`, `√x`, `xʸ`, `n!`, `|x|`) that generate real `.rt` Rattle source and execute it through the live Rattle AST engine.
- **Monaco Editor Studio**: Custom Rattle syntax highlighting, Upload/Download `.rt`, Copy, Reset, Compile, Run, and Verify Controls with 5 result panels.
- **Interactive Lio Studio–Inspired UI**:
  - Cobalt sky canvas with animated halftone dot clouds that morph into a spaced, multi-stop gradient **`Y O G E N D R A`** on hover or touch.
  - Water-balloon wobble & 22-droplet splash burst CTA buttons.
  - Full History API (`pushState`, `replaceState`, `popstate`) Back/Forward navigation with per-page scroll, search, filter, and tab state preservation.
  - Responsive design optimized for Mobile, Tablet, and Desktop.

---

## Project Structure

```text
├── index.html                 # Main GitHub Pages entry point
├── styles.css                 # Responsive Lio Studio cobalt-sky design system
├── app.js                     # SPA History router, Monaco IDE, Calculator, Halftone morph
├── rattleEngine.js            # Client-side Rattle Lexer, Parser, AST Evaluator & Contract Checker
├── data/
│   ├── programs.js            # Bundled 72 native Rattle programs + 11 calculator templates
│   └── tutorials.js           # 22 beginner-to-advanced Rattle & AnTT lessons
├── rattle-programs/           # Individual .rt source files & catalog.json
├── documentation/             # Repository analysis, setup, testing & limitations reports
├── tests/
│   ├── engine.test.mjs        # Automated test verifying all 72 programs + 12 calculator cases
│   └── acceptance.test.mjs    # Optional local Node backend acceptance tests
└── standalone.html            # Standalone 7-scene cinematic prototype
```

---

## Local Verification & Testing

Run the automated Rattle engine test suite (verifies all 72 programs, all 12 calculator cases, syntax error reporting, and contract violation detection):

```bash
node tests/engine.test.mjs
```

To preview locally:

```bash
node backend/server.js
# Open http://127.0.0.1:3000/
```

---

## Attribution & License

- Built as an independent educational platform exploring [Anthropic Rattle](https://github.com/anthropics/rattle) (Apache License 2.0, Copyright 2026 Anthropic PBC). Not affiliated with Anthropic.
- Licensed under the **Apache License 2.0**.
