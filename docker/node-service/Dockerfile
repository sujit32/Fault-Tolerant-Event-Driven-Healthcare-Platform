FROM node:20-alpine AS manifests
WORKDIR /src
COPY docker/node-service/extract-manifests.js /extract-manifests.js
COPY . .
RUN node /extract-manifests.js /out

FROM node:20-alpine
ENV NODE_ENV=production \
    NPM_CONFIG_FETCH_RETRIES=5 \
    NPM_CONFIG_FETCH_RETRY_MINTIMEOUT=20000 \
    NPM_CONFIG_FETCH_RETRY_MAXTIMEOUT=120000 \
    NPM_CONFIG_AUDIT=false \
    NPM_CONFIG_FUND=false
WORKDIR /app
COPY --from=manifests /out ./
ARG SERVICE_PATH
RUN --mount=type=cache,target=/root/.npm \
    npm ci --omit=dev --workspace=shared --workspace=${SERVICE_PATH} --include-workspace-root
COPY . .
WORKDIR /app/${SERVICE_PATH}
CMD ["node", "src/index.js"]