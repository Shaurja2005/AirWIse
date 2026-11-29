# ADR 0001: Framework-free browser client + Express TypeScript server

## Status
Accepted (2026-11-30)

## Context
AirWise targets low-bandwidth winter-smog conditions with strict bundle budgets (JS ≤ 60 KB gzip, CSS ≤ 15 KB gzip) and WCAG 2.2 AA accessibility.

## Decision
Use Node.js 22 + Express + strict TypeScript on the server, and framework-free TypeScript + semantic HTML + hand-written CSS bundled with `esbuild` on the client (including a hand-rolled SVG forecast chart).

## Consequences
- Client bundle stays at ~12 KB gzip (`public/assets/client-*.js`) with zero third-party UI or chart runtime dependencies.
- Full control over ARIA attributes, focus management, and CSP (`script-src 'self'`, zero `unsafe-inline`).
