# Stage 1: Build React + Vite production bundle
FROM node:22-alpine AS builder
WORKDIR /app

COPY apps/playpal-webapp/package*.json ./
RUN npm ci

COPY apps/playpal-webapp/ ./
RUN npm run build

# Stage 2: Minimal Nginx runtime for horizontal scaling
FROM nginx:1.27-alpine AS runtime

COPY --from=builder /app/dist /usr/share/nginx/html
COPY infra/webapp/default.conf /etc/nginx/conf.d/default.conf

EXPOSE 8080

HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
