# RATTLE.DEV — Testing Report

## 1. Automated Backend Acceptance Tests (`node tests/acceptance.test.mjs`)
All 8 automated acceptance tests passed:
- **Repository Integrity**: Verified `rattle-upstream/` contains `rattle/`, `antt/`, `x86-model/`, and Apache 2.0 `LICENSE` at commit `3237c1496`.
- **Honest Compiler Status (`GET /api/compiler/status`)**: Verified host detection (`win32/x64`, `3.89 GiB RAM`), security headers (`X-Content-Type-Options: nosniff`), official unaudited security notice, and explicit blockers.
- **72 Programs & 11 Calculator Ops (`GET /api/programs`)**: Verified all 72 `.rt` files exist on disk in `rattle-programs/programs/` and all 11 calculator `.rt` templates exist in `rattle-programs/calculator/`.
- **Validation & Security (`POST /api/compile`, `POST /api/calculator`)**: Verified empty source rejected with `400`, shell-injection operand (`1; rm -rf /`) rejected with `400`.
- **Zero Fabrication Guarantee**: Verified `POST /api/compile`, `POST /api/verify`, and `POST /api/calculator` return HTTP `503` (`compiler_unavailable`) with `compilationMs: null` and empty `programOutput` on Windows instead of simulating execution in JavaScript.
- **Real Monotonic Metrics (`GET /api/compiler/metrics`, `GET /api/history`)**: Verified `measuredBuilds: 0` and `fastestMs: null` when no real Linux compilation has run, while accurately logging request counts and API overhead.

## 2. Live Localhost & UI Verification
- Verified `http://127.0.0.1:3000/` and `http://127.0.0.1:3000/standalone` render cleanly on desktop and mobile viewports with zero horizontal overflow, working navigation across all 9 views, Monaco Editor with Rattle syntax highlighting, 7-scene 10-second scroll timeline, and honest compiler blocker banners.
