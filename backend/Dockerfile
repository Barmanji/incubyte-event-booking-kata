FROM node:26.15.0-bookworm-slim AS base

ENV PNPM_HOME="/pnpm"
ENV PATH="${PNPM_HOME}:${PATH}"
WORKDIR /workspace

RUN npm install --global pnpm@12.28.0

FROM base AS build

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY backend/package.json backend/package.json
RUN pnpm install --filter backend... --frozen-lockfile

COPY backend backend
RUN pnpm --filter backend build

FROM base AS production-dependencies

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY backend/package.json backend/package.json
RUN pnpm install --filter backend --prod --frozen-lockfile

FROM node:26.15.0-bookworm-slim AS runtime

ENV NODE_ENV=production
ENV PORT=8000
WORKDIR /workspace

COPY --from=production-dependencies --chown=node:node /workspace/node_modules ./node_modules
COPY --from=production-dependencies --chown=node:node /workspace/backend/node_modules ./backend/node_modules
COPY --from=build --chown=node:node /workspace/backend/dist ./backend/dist
COPY --chown=node:node backend/package.json ./backend/package.json

USER node
EXPOSE 8000
CMD ["node", "backend/dist/index.js"]
