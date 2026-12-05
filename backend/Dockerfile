FROM python:3.10-slim

WORKDIR /app

COPY pyproject.toml /app/

RUN pip install --no-cache-dir fastapi sqlalchemy uvicorn[standard] pydantic httpx bcrypt pytest pytest-asyncio psycopg2-binary

COPY . /app/

EXPOSE 8000

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
