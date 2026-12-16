FROM node:24-bookworm-slim AS frontend
WORKDIR /ui
COPY DostavkaPlusFrontend/package*.json ./
RUN npm ci
COPY DostavkaPlusFrontend/ ./
RUN npm run build

FROM python:3.14-slim
WORKDIR /app
ENV DATABASE_URL=sqlite:////data/delivery.db \
    PYTHONDONTWRITEBYTECODE=1
RUN apt-get update && apt-get install -y --no-install-recommends fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/* \
    && mkdir /data && chown 10001:10001 /data
COPY DostavkaPlusBackend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY DostavkaPlusBackend/backend/ backend/
COPY --from=frontend /ui/dist/ dist/
COPY docker_app.py ./
USER 10001:10001
EXPOSE 8000
CMD ["uvicorn", "docker_app:app", "--host", "0.0.0.0", "--port", "8000"]
