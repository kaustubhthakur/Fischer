
services:
  backend:
    build:
      context: ./backend
    container_name: fischer-backend
    restart: unless-stopped
    ports:
      - "5000:5000"
    env_file:
      - ./backend/.env
    environment:
      DB_HOST: postgres
      DB_PORT: 5432
    depends_on:
      postgres:
        condition: service_healthy

  postgres:
    image: postgres:17-alpine
    container_name: fischer-postgres
    restart: unless-stopped
    environment:
      POSTGRES_USER: fischer
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: fischer
    ports:
      - "5432:5432"
    volumes:
      - fischer_postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U fischer -d fischer"]
      interval: 5s
      timeout: 5s
      retries: 5

volumes:
  fischer_postgres_data:
