# Security — AirWise

## 1. Security controls summary

| Control | Implementation | Verification |
|---|---|---|
| Input validation | Strict zod schemas (`.strict()`) on all query/body inputs; unknown keys rejected | `tests/integration/routes.test.ts` (400 on extra keys & `__proto__`) |
| HTTP headers | `helmet` CSP (`default-src 'self'`, no `unsafe-inline`), HSTS, `nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy` | `tests/integration/routes.test.ts` |
| Rate limiting | `express-rate-limit` on `/api` (60/min default) and stricter limiter on `/api/plan`, `/api/chat` (10/min default) with `Retry-After` | `tests/integration/routes.test.ts` (429 check) |
| Body limits | `express.json({ limit: '16kb' })` mapped to HTTP 413 | `tests/integration/routes.test.ts` |
| XSS prevention | Client uses `textContent` / `createElement` only; zero `innerHTML` | `tests/unit/security/hygiene.test.ts`, `tests/a11y/basic.test.ts` |
| SSRF prevention | Outbound HTTP restricted to allow-listed Open-Meteo hosts + `@google/genai` SDK | `tests/unit/adapters/openMeteo.test.ts` |
| Secret handling | Env-only config validated at boot (`parseConfig`); `.env` git-ignored; errors never echo secrets | `tests/unit/configLoggerPrompts.test.ts`, `hygiene.test.ts` |
| Log redaction | `pino` redacts `authorization`, `cookie`, `req.body`; coordinates rounded to 1 decimal | `src/server/logger.ts`, `src/server/routes/air.ts` |
| Container | Multi-stage `Dockerfile` on `node:22-slim`, non-root `appuser`, `HEALTHCHECK` | `Dockerfile`, `.github/workflows/ci.yml` |
| Dependencies | Lockfile committed; `npm audit --omit=dev --audit-level=high` clean; Dependabot configured | `npm run audit:ci`, `.github/dependabot.yml` |

## 2. STRIDE-lite threat table

| Threat | Target | Mitigation |
|---|---|---|
| Spoofing / abuse | Public `/api/plan`, `/api/chat` | Per-IP rate limiting + `trust proxy` for Cloud Run |
| Tampering | Request bodies, query params | Strict zod validation, body size cap (16 KB) |
| Information disclosure | Logs, error responses, secrets | Central `errorHandler` hides stacks; pino redaction; env-only secrets |
| Denial of service | Upstream APIs, LLM calls | `AbortSignal` timeouts, 1 MB upstream cap, LRU+TTL cache with coalescing |

## 3. OWASP Top 10 for LLM Applications mapping

| Risk | Mitigation in AirWise |
|---|---|
| **LLM01 Prompt Injection** | `sanitize()` strips control/bidi chars, neutralises `<user_input>` & role prefixes; chat turns wrapped in `<user_input>` data tags; plan prompt takes zero free-text |
| **LLM02 Insecure Output Handling** | JSON parsed → zod schema checked → `actionId` allow-listed against candidates → `containsUngroundedNumbers()` strips ungrounded figures → rendered via `textContent` |
| **LLM06 Sensitive Info Disclosure** | System prompt contains no secrets; `ChatService` checks output for prompt leak markers |
| **LLM08 Excessive Agency** | LLM has zero tools, zero DB access, zero network calls, zero file writes |
| **LLM04 Model Denial of Service** | `GEMINI_MAX_OUTPUT_TOKENS` cap, 6-turn chat cap, 500-char message cap, plan cache, strict LLM rate limiter |
