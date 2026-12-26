# Build the web app, then run the bridge server with only production deps.
FROM node:22-alpine AS base
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

FROM base AS build
RUN corepack pnpm install --frozen-lockfile
COPY web ./web
RUN corepack pnpm run build

FROM base AS production-deps
RUN corepack pnpm install --prod --frozen-lockfile

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json ./
COPY --from=production-deps /app/node_modules ./node_modules
COPY server ./server
COPY --from=build /app/web/dist ./web/dist
EXPOSE 3000
CMD ["node", "server/index.js"]
