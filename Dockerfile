# Overdue game server: the built game, the accounts API and online co-op on one port.
#   docker build -t overdue .
#   docker run -p 8787:8787 -v overdue-data:/data overdue
# See docs/DEPLOY.md for the QNAP setup.

# ---- build: typecheck and bundle the game into dist/
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---- run: only what the server needs
FROM node:22-slim
ENV NODE_ENV=production \
    PORT=8787 \
    OVERDUE_DB=/data/accounts.db
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY server ./server
COPY src ./src
COPY --from=build /app/dist ./dist
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://localhost:'+process.env.PORT+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "--experimental-strip-types", "--disable-warning=ExperimentalWarning", "server/main.ts"]
