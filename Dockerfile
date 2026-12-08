FROM node:24.22.2-bookworm-slim AS build

WORKDIR /app

RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm run build

FROM nginx:1.30.1-alpine
COPY --from=build /app/apps/web/dist/ /usr/share/nginx/html/
