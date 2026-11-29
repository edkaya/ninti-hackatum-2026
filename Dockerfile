# One service for Railway: the API serves the Angular build and /api. Build context: the repo root.
FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN npm ci
COPY packages/shared packages/shared
COPY apps/api apps/api
COPY apps/web apps/web
RUN npm run build -w @ninti/api \
  && (cd apps/web && node prepare-talkinghead.mjs && npx ng build) \
  && npm prune --omit=dev

FROM node:26-alpine
WORKDIR /app
ENV NODE_ENV=production WEB_DIST=/app/apps/web/dist/web/browser
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/packages/shared packages/shared
COPY --from=build /app/apps/api/package.json apps/api/
COPY --from=build /app/apps/api/dist apps/api/dist
COPY --from=build /app/apps/web/dist/web/browser apps/web/dist/web/browser
# Seed cases (data/cases/planned) are inserted into Postgres at startup when missing.
COPY data data
EXPOSE 3000
CMD ["node", "apps/api/dist/main.js"]
