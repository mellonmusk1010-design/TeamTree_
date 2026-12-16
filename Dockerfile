FROM node:24-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
COPY prisma.config.ts ./
COPY prisma ./prisma
COPY scripts/editor-assets.mjs ./scripts/editor-assets.mjs
RUN npm ci --no-fund --no-audit && npm cache clean --force
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build && rm -rf /app/.next/cache && mkdir -p /app/.teamtree && chown node:node /app/.teamtree
USER node
EXPOSE 3000
CMD ["npm","start"]
