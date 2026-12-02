# zeroSecond – Website + API (Node.js, Express, Better Auth)
FROM node:22-alpine

ENV NODE_ENV=production
WORKDIR /app

# Abhängigkeiten zuerst, damit Docker den Layer cachen kann.
# Tipp: package-lock.json einchecken und hier "npm ci --omit=dev" verwenden.
COPY package*.json ./
RUN if [ -f package-lock.json ]; then npm ci --omit=dev --no-audit --no-fund; \
    else npm install --omit=dev --no-audit --no-fund; fi \
 && npm cache clean --force

COPY server ./server
COPY public ./public

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1

CMD ["node", "server/index.js"]
