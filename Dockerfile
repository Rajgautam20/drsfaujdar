# Runs the website, chat and bookings on any host that takes a Dockerfile.
# Attach a permanent disk at /data, or bookings are lost at every restart. Set the keys from .env.example on the host.
FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server.mjs *.html ./
COPY api ./api
COPY assets ./assets
COPY treatments ./treatments
ENV HOST=0.0.0.0 PORT=8080 DATA_DIR=/data
EXPOSE 8080
CMD ["node", "server.mjs"]
