FROM python:3.10-slim

WORKDIR /app

COPY pyproject.toml poetry.lock* /app/

RUN pip install --no-cache-dir -r /app/pyproject.toml 2>/dev/null || pip install --no-cache-dir fastapi uvicorn sqlalchemy alembic

COPY backend/ /app/

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]