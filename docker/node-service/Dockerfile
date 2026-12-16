FROM node:20-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY . .
ARG SERVICE_PATH
RUN npm ci --omit=dev --workspace=shared --workspace=${SERVICE_PATH} --include-workspace-root
WORKDIR /app/${SERVICE_PATH}
CMD ["node", "src/index.js"]