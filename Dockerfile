FROM python:3.12-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt ./
RUN python -m pip install --no-cache-dir -r requirements.txt
COPY backend/ backend/
COPY migrations/ migrations/
COPY vendor/ vendor/
COPY web/ web/
COPY hosted.py ./
RUN chmod -R a+rX /app
USER 10001:10001
CMD ["python","hosted.py"]
