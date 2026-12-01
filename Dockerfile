# Single-container deploy: Next.js (public port) proxies /api/* to FastAPI on localhost.
# Works on any free container host (Render, Koyeb, Fly.io, Railway, Hugging Face Spaces...).

# ---------- build the Next.js app ----------
FROM node:20-bookworm-slim AS web-build
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
ENV NEXT_TELEMETRY_DISABLED=1 BACKEND_URL=http://127.0.0.1:8000
RUN npm run build

# ---------- runtime ----------
FROM node:20-bookworm-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 python3-venv \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app

COPY backend/requirements.txt backend/requirements.txt
RUN python3 -m venv /app/venv && /app/venv/bin/pip install --no-cache-dir -r backend/requirements.txt
COPY backend/app backend/app

COPY --from=web-build /app/frontend/.next/standalone ./frontend
COPY --from=web-build /app/frontend/.next/static ./frontend/.next/static
COPY docker-start.sh ./docker-start.sh

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    COOKIE_SECURE=true \
    DATABASE_URL=sqlite:////app/data/route53.db
RUN mkdir -p /app/data && chmod +x docker-start.sh
EXPOSE 3000
CMD ["./docker-start.sh"]
