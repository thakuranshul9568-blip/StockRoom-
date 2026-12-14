# StockRoom

Starter monorepo for the StockRoom project.

## Stack
- Node.js 22
- React 18 + TypeScript (Vite)
- Node.js + Express + TypeScript API
- PostgreSQL and Redis via Docker Compose

## Prerequisites
- Node.js 22
- npm
- Docker Desktop / Docker Engine with Compose

## Start databases
```bash
docker compose up -d
docker compose ps
```

PostgreSQL is available at `localhost:5432` and Redis at `localhost:6379`.

## Install dependencies
```bash
npm install
```

## Run the API and frontend
Open two terminals from the repository root.

Terminal 1:
```bash
npm run dev:api
```

Terminal 2:
```bash
npm run dev:web
```

- Frontend: http://localhost:5173
- API health check: http://localhost:4000/health

## Stop databases
```bash
docker compose down
```

To remove the local database volume as well (this deletes local database data):
```bash
docker compose down -v
```

## Notes
This is a development skeleton, not a production deployment. Keep secrets out of Git. The `.env.example` file is a template; copy it to `.env` if you later add environment-specific configuration.
