# CV editor

Read [docs/REA-REPORT.md](docs/REA-REPORT.md) first: VisualCV research findings, design decisions,
current state, commands, gotchas and next steps. Architecture: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

- pnpm + Turborepo monorepo; run `pnpm lint`, `pnpm typecheck`, `pnpm test` before committing.
- API runs `.ts` directly on Node 24: relative imports end in `.ts`, no enums/namespaces, no JSX in
  anything `apps/api` imports.
- Reuse VisualCV's patterns only; never copy its look, template names or designs.
