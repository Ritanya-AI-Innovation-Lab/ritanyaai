FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-fund --no-audit
COPY tsconfig.json index.html ./
COPY src/ src/
COPY server/ server/
COPY public/*.webp public/*.svg public/
RUN npm run build && npm prune --omit=dev --no-audit --no-fund
FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production RQC_CONTAINER=1 PORT=4181 RQC_DATA=/var/lib/ritanya
RUN mkdir -p /var/lib/ritanya && chown node:node /var/lib/ritanya
COPY --from=build /app/node_modules node_modules/
COPY --from=build /app/dist dist/
COPY --from=build /app/server server/
COPY package.json THIRD-PARTY.txt ./
USER node
EXPOSE 4181
HEALTHCHECK --interval=20s --timeout=5s --start-period=5s CMD node -e "fetch('http://127.0.0.1:4181/').then(r=>{if(!r.ok)process.exit(1)})"
CMD ["node","server/main.mjs"]
