# syntax=docker/dockerfile:1
FROM python:3.12-slim-bookworm@sha256:632b142d1919e68b62ff253ce73cec78dc0ea7ae7809f096f50e36311ac3d0b2
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 PYTHONUTF8=1 PIP_DISABLE_PIP_VERSION_CHECK=1
WORKDIR /service
COPY requirements-v3.txt ./
RUN python -m pip install --no-cache-dir -r requirements-v3.txt && python -m pip check
COPY backend/ ./backend/
USER 10001:10001
EXPOSE 8000
HEALTHCHECK --interval=15s --timeout=6s --start-period=25s --retries=4 \
  CMD ["python","-c","from urllib.request import urlopen; urlopen('http://127.0.0.1:8000/api/ready', timeout=4).close()"]
CMD ["python","-m","uvicorn","backend.api:app","--host","0.0.0.0","--port","8000","--no-access-log"]
