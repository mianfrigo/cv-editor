# One container: the API, serving the built web app, with the Chromium that PDF export drives.
# The tag is the playwright version in pnpm-lock.yaml; the build fails if the two drift apart.
FROM mcr.microsoft.com/playwright:v1.66.1-noble AS base
WORKDIR /app
RUN npm install --global pnpm@12.30.1
# Fetched from the lockfile alone, so a code change does not download the packages again.
COPY pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch

FROM base AS web
# The browser's two settings are written into the build. Both are public values.
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_PUBLISHABLE_KEY
RUN test -n "$VITE_SUPABASE_URL" && test -n "$VITE_SUPABASE_PUBLISHABLE_KEY" \
  || { echo "Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY"; exit 1; }
COPY . .
RUN pnpm install --offline --frozen-lockfile && pnpm --filter @cv/web build

FROM base
ENV NODE_ENV=production WEB_DIST=/app/apps/web/dist
COPY . .
RUN pnpm install --offline --frozen-lockfile --prod --filter "@cv/api..."
# Stops here if this image's browsers are for another playwright version.
RUN cd apps/api && node -e "require('node:fs').accessSync(require('playwright').chromium.executablePath())"
COPY --from=web /app/apps/web/dist apps/web/dist
# Group 1000 may read the host's secret files, such as the database certificate.
RUN usermod --append --groups 1000 pwuser
# Not root: Chromium's sandbox needs that.
USER pwuser
# Migrations first: if one fails the server does not start, and the host keeps the previous deploy.
# exec, so that node still receives the host's stop signal.
# ponytail: no lock between instances; add one if the service ever runs more than one.
CMD ["sh", "-c", "node packages/db/src/migrate.ts && exec node apps/api/src/index.ts"]
