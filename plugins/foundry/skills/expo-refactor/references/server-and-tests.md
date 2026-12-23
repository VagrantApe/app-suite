# Server & Test Audit Checklist

Audit target: `src/server/`, `src/app/api/`, `src/app/+middleware.ts`, and all `*.test.*` / `tests/` files.

## 1. Server boilerplate & correctness

- Scan `+api.ts` routes and `src/server/*.server.ts` for repeated request-gating logic: auth token verification, rate limiting, JSON body parsing/size checks, QStash signature verification, and error response formatting. Consolidate into shared helpers (e.g., `gateRequest`, `parseJsonBody`, `qstashRoute`).
- Check crypto, encoding, and env helpers (`sha256`, `base64Url`, Redis/Upstash client construction) duplicated across server files.
- Look for **double database reads** inside a single request flow (fetching the same document once in a route/gate and again in a service helper — pass the loaded snapshot or merge the read).
- Remove unused methods on REST/storage/DB clients and unused server exports (while respecting the keep-list for older-client routes).

## 2. Test suite hygiene

Keep every test that asserts real behavior, edge cases, invariants, security rules, or regressions. Cut or tighten:

- **Tautological tests:** tests that only assert a constant equals itself, re-implement the exact formula under test, or assert a mock returned the value the test just stubbed.
- **Static prose-grep tests:** tests asserting exact marketing/copy sentences or UI wording that break on harmless copy edits without testing logic.
- **Redundant fixture files:** oversized static fixture tables duplicated from or barely used by a single test file.
- **Copy-pasted test harnesses:** repeated `fetch` mock queues, fake token verifiers, or in-memory service builders across `*.server.test.ts` files — extract into `src/server/testing/` so each test file focuses on behavior.

Never delete security-rule tests, emulator integration tests, or regression tests for fixed bugs.
