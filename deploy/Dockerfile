FROM python:3.12-slim

WORKDIR /app
COPY server /app
COPY shared /app/safespace/shared
RUN pip install --no-cache-dir --upgrade pip && pip install --no-cache-dir .

EXPOSE 8000
CMD ["sh", "-c", "alembic upgrade head && gunicorn --workers 2 --bind 0.0.0.0:8000 safespace.wsgi:app"]
