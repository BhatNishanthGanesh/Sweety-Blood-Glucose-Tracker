# Sweety – Blood Glucose Tracker

Sweety helps people record and review blood glucose readings. It includes
account registration and login, a dashboard for adding and managing readings,
date filtering, and daily/monthly reports.

The application is made up of:

- **Frontend:** React single-page application built with Create React App.
- **Backend:** Node.js and Express API.
- **Database:** PostgreSQL.
- **Docker architecture:** Docker Compose runs the React production build in
  unprivileged Nginx, the Express API, and PostgreSQL. Nginx serves the frontend
  and proxies `/api` requests to the backend over Compose's private network.

## 🎥 Project Demo

[![Sweety Demo](https://img.youtube.com/vi/4Nz84h_nBTU/0.jpg)](https://www.youtube.com/watch?v=4Nz84h_nBTU)

## Table of contents

- [Prerequisites](#prerequisites)
- [Clone the repository](#clone-the-repository)
- [Configure environment variables](#configure-environment-variables)
- [Run with Docker Compose](#run-with-docker-compose)
- [Access the application](#access-the-application)
- [Useful Docker commands](#useful-docker-commands)
- [Database and persistence](#database-and-persistence)
- [Seed demo data](#seed-demo-data)
- [Deploy backend to Vercel with Neon](#deploy-backend-to-vercel-with-neon)
- [Deploy frontend to Vercel](#deploy-frontend-to-vercel)
- [Local development without Docker](#local-development-without-docker)
- [Troubleshooting](#troubleshooting)
- [Project structure](#project-structure)

## Prerequisites

- Git
- Docker Desktop
- Docker Compose v2, included with Docker Desktop

When using Docker, you do **not** need to install Node.js or PostgreSQL
separately. Docker Desktop must be running before you use Compose.

## Clone the repository

Replace `<repository-url>` with the URL for this repository:

```shell
git clone <repository-url>
cd Sweety-Blood-Glucose-Tracker
```

Run the remaining Docker commands from the repository root.

## Configure environment variables

The root [`.env.example`](./.env.example) contains the Docker Compose settings.
Create your own root `.env` file from it:

```powershell
Copy-Item .env.example .env
notepad .env
```

On macOS or Linux, use `cp .env.example .env` and edit `.env` with your
preferred text editor.

Replace the password and JWT placeholders with **your own strong, unique,
randomly generated secrets**. Do not reuse example values, share secrets, or
commit `.env` to Git.

| Variable | Purpose | Safe starting/example value |
| --- | --- | --- |
| `DB_NAME` | PostgreSQL database name used by Postgres and the API. | `sweety` |
| `DB_USER` | PostgreSQL role created for the application. | `sweety` |
| `DB_PASSWORD` | Password for the PostgreSQL role. Replace this placeholder with a strong random password. | `replace-with-a-long-random-password` |
| `JWT_SECRET` | Secret used by the API to sign and verify login tokens. Replace this placeholder with a separate strong random secret. | `replace-with-a-long-random-secret` |
| `FRONTEND_URL` | Frontend origin allowed by the API's CORS policy. Use the local URL for Docker, or the deployed frontend origin in Vercel. | `http://localhost:3000` |
| `FRONTEND_PORT` | Host port for the frontend. | `3000` |
| `BACKEND_PORT` | Host port for direct API access. | `5000` |
| `DATABASE_PORT` | Host port for connecting to PostgreSQL from outside Docker. | `5433` |

Compose passes the database settings and `JWT_SECRET` from the root `.env` to
the backend container. It sets `FRONTEND_URL` to the local frontend origin by
default, plus `DB_HOST=db`, `DB_PORT=5432`, and `PORT=5000`; those are internal
container settings and do not need to be added to the root `.env`.

The root `.env` is for **Docker Compose**. `server/.env` is a separate,
optional file used by `dotenv` when you run the backend directly on your
computer. Docker Compose supplies the backend container's environment itself,
so you do **not** need to create `server/.env` to use Docker.

## Run with Docker Compose

Build the images and start the application in the background:

```shell
docker compose up --build -d
```

On startup:

1. Compose creates a private network and the persistent `postgres_data` volume.
2. On a **fresh** database volume, Postgres creates the database from `DB_NAME`
   and runs the users and readings SQL migrations. It then passes its
   `pg_isready` health check.
3. The backend starts after PostgreSQL is healthy. Its health check verifies a
   database query and that the API responds.
4. The frontend starts after the backend is healthy.

Check that all services are healthy with:

```shell
docker compose ps
```

## Access the application

- Frontend: [http://localhost:3000](http://localhost:3000)
- Backend API: [http://localhost:5000](http://localhost:5000)
- PostgreSQL host connection: `localhost:5433`

These are the default **host** ports. Change them in the root `.env` if a port
is already in use. The PostgreSQL container listens internally on port `5432`;
port `5433` is only the host-side mapping.

The frontend uses a relative `/api` URL. Nginx forwards those requests to the
backend container, so the browser does not need to resolve the internal
Compose hostname `backend`.

## Useful Docker commands

Run from the repository root:

| Command | What it does |
| --- | --- |
| `docker compose ps` | Shows the service state, health, and port mappings. |
| `docker compose logs -f` | Follows logs from all services; press Ctrl+C to stop following. |
| `docker compose logs backend` | Shows backend logs. |
| `docker compose logs frontend` | Shows frontend/Nginx logs. |
| `docker compose logs db` | Shows PostgreSQL and initial migration logs. |
| `docker compose down` | Stops and removes containers and the Compose network; keeps database data. |
| `docker compose up -d` | Starts services in the background using existing images. |
| `docker compose build --no-cache` | Rebuilds images without using cached build layers. Run `docker compose up -d` afterward to start the rebuilt images. |

To rebuild and start after changing application source code, you can also run:

```shell
docker compose up --build -d
```

> **Warning:** `docker compose down -v` deletes the persistent database volume
> and its data. Do not use it unless you intentionally want to reset the
> database.

## Database and persistence

- PostgreSQL runs in its own container.
- The backend connects to hostname `db` on the internal Docker network, using
  port `5432`. Do not set `DB_HOST=localhost` in the Compose configuration.
- Host port `5433` is only for tools running outside Docker to connect to the
  database. It can be changed with `DATABASE_PORT`.
- Database files are stored in the named `postgres_data` Docker volume. They
  persist across container restarts and `docker compose down`.
- On first initialization of an empty volume, the Postgres image creates
  `DB_NAME`, then runs
  [`002_create_users.sql`](./server/migrations/002_create_users.sql) and
  [`003_create_readings.sql`](./server/migrations/003_create_readings.sql).
  `DB_NAME` is created by Postgres itself; the existing
  [`001_create_database.sql`](./server/migrations/001_create_database.sql)
  script is therefore not run by Compose.
- Postgres only runs its initialization scripts for a **new, empty** data
  directory. When an existing `postgres_data` volume is reused, existing data
  remains and initialization migrations do not run again. Apply future schema
  migrations to that database explicitly; do not delete the volume to apply a
  schema change.

## Seed demo data

The seed command creates a fictional demo account and eight sample readings:
all four supported time slots on December 4 and 5, 2026. Values range from 96
to 153 mg/dL. The dates are historical and the readings satisfy the database's
per-day, per-slot constraint.

After the backend image has been built with the seed script, run this from the
repository root to seed the Docker database:

```shell
docker compose exec backend npm run seed
```

If the backend image predates the seed script, rebuild it first:

```shell
docker compose up --build -d backend
```

For local backend development, run `npm run seed` from the `server` directory
after configuring `server/.env` and applying the migrations.

**Fictional local demo login**

- Email: `demo@sweety.local`
- Password: `SweetyDemo2026!`

These credentials are for local/demo use only; do not use them in a public
deployment. Seeding is an explicit command and does not run automatically when
the backend starts. Re-running it does not add duplicate users or readings.
If the demo email already exists, the seed preserves that user's name and
password; therefore, the documented password is guaranteed only when the seed
script creates the user initially.

## Deploy backend to Vercel with Neon

The backend can be deployed independently from the React client. Vercel
recognizes the existing Express app in [`server/app.js`](./server/app.js), which
exports the app without starting a listener. Set the Vercel project's **Root
Directory** to `server`; keep [`server/server.js`](./server/server.js) as the
local and Docker entry point. No migration is run during a serverless request.

1. Create a Neon PostgreSQL database. Copy its connection string from the Neon
   Console, preferably the pooled connection string (its hostname contains
   `-pooler`). Neon connection strings require SSL.
2. Import this repository into Vercel and set the project's Root Directory to
   `server`. Vercel's [Express framework detection](https://vercel.com/docs/frameworks/backend/express)
   uses the existing `app.js` entry point.
3. Add these environment variables in the Vercel project settings for each
   environment you deploy:

   | Variable | Value |
   | --- | --- |
   | `DATABASE_URL` | The Neon connection string, kept private in Vercel settings. |
   | `JWT_SECRET` | A strong, unique random secret; do not reuse a sample value. |
   | `FRONTEND_URL` | The exact deployed frontend origin, such as `https://your-app.vercel.app`, without a path. |

   For multiple allowed frontend origins (for example, production and a preview
   deployment), separate the origins in `FRONTEND_URL` with commas. The API
   also allows localhost origins during local development. Requests without an
   `Origin` header, such as server-to-server requests, are supported.
4. Before using the API, apply
   [`002_create_users.sql`](./server/migrations/002_create_users.sql) and
   [`003_create_readings.sql`](./server/migrations/003_create_readings.sql)
   once to the database selected in Neon. Use Neon's SQL Editor or `psql` with
   `DATABASE_URL`. Neon already provides a database, so do not run
   `001_create_database.sql` there. Schema migrations are never run
   automatically by the Vercel function.
5. Deploy the Vercel project. The existing routes are available under
   `https://<backend-deployment>.vercel.app/api`, for example
   `/api/auth/login` and `/api/readings`.

The database module uses `DATABASE_URL` when present and enables certificate-
validated TLS for that connection. Vercel instances use a small connection
pool; Docker and local development continue to use the existing `DB_HOST`,
`DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` settings. Keep all actual
connection strings and secrets in Vercel settings or ignored `.env` files,
never in source control.

## Deploy frontend to Vercel

The client uses Create React App (`react-scripts`), not Vite. Its start/build
wrapper loads `VITE_API_URL` and maps it to the variable CRA exposes to browser
code, so you can use the requested `VITE_API_URL` configuration without
changing the existing UI or test runner.

1. Import the repository as a separate Vercel project and set **Root
   Directory** to `client`.
2. Set `VITE_API_URL` in the Vercel project's Environment Variables to the
   backend origin:

   ```text
   https://sweety-blood-glucose-tracker-pi.vercel.app
   ```

   Do not add a trailing slash or `/api`. The frontend appends `/api` because
   the Express routes are mounted under that path. Set this variable for each
   Vercel environment you deploy, then redeploy the frontend.
3. Set the backend project's `FRONTEND_URL` to the deployed frontend's origin
   so its CORS policy permits browser requests.

For local development, copy [`client/.env.example`](./client/.env.example) to
`client/.env` and set `VITE_API_URL` to the backend origin you want. The local
default when it is unset is `http://localhost:5000/api`. The ignored
`client/.env` in this working copy is configured for the supplied production
backend URL; it is not included in Git. Vercel uses its own project
environment-variable settings rather than this local file.

Docker/Nginx remains configured with `REACT_APP_API_URL=/api`. The frontend
keeps that setting unchanged, and the URL normalization avoids turning it into
`/api/api`; Nginx continues to proxy `/api/` to the backend container.

## Local development without Docker

This option requires you to install Node.js and PostgreSQL locally. The server
uses `npm start` to run and `npm run dev` for its existing nodemon development
script. The client uses Create React App's `npm start`.

1. Start your local PostgreSQL service.
2. For a new local database, run the SQL files in order. The first script
   creates a database named `sweety`; run it while connected to an existing
   maintenance database such as `postgres`:

   ```shell
   psql -h localhost -p 5432 -U <postgres-admin-user> -d postgres -f server/migrations/001_create_database.sql
   psql -h localhost -p 5432 -U <database-user> -d sweety -f server/migrations/002_create_users.sql
   psql -h localhost -p 5432 -U <database-user> -d sweety -f server/migrations/003_create_readings.sql
   ```

   If the `sweety` database already exists, skip the first command. Substitute
   your local PostgreSQL roles where indicated.
3. Create `server/.env` for direct backend development from
   [`server/.env.example`](./server/.env.example). It is separate from the root
   Compose `.env`:

   ```powershell
   Copy-Item server/.env.example server/.env
   ```

   On macOS or Linux, use `cp server/.env.example server/.env`. Replace the
   database and JWT placeholders with your own values; do not commit this file.
   To connect locally to Neon instead, set `DATABASE_URL` and leave it
   non-empty; it takes precedence over the `DB_*` settings.
4. In one terminal, install and start the backend:

   ```shell
   cd server
   npm ci
   npm start
   ```

5. In another terminal, install and start the frontend:

   ```shell
   cd client
   npm ci
   npm start
   ```

   The frontend defaults to `http://localhost:5000/api` when `VITE_API_URL` is
   unset. Set `VITE_API_URL` in `client/.env` to override it.

## Troubleshooting

### Docker Desktop is not running

Start Docker Desktop and wait for its engine to finish starting. Verify it is
available with:

```shell
docker info
```

Then retry `docker compose up --build -d`.

### A port is already allocated

Change the corresponding host port in the root `.env`:

- `FRONTEND_PORT` defaults to `3000`.
- `BACKEND_PORT` defaults to `5000`.
- `DATABASE_PORT` defaults to `5433`.

Restart with `docker compose up -d`. The internal backend and PostgreSQL ports
remain `5000` and `5432`, respectively.

### A container is unhealthy

Check status and service logs:

```shell
docker compose ps
docker compose logs db backend frontend
```

PostgreSQL must become healthy before the backend starts, and the backend must
be healthy before the frontend starts. Resolve the specific error in the
unhealthy service's logs, then retry with `docker compose up -d`.

### Database connection errors

For Docker Compose, confirm the root `.env` has matching `DB_NAME`, `DB_USER`,
and `DB_PASSWORD` values, and that the backend connects to `DB_HOST=db` and
internal `DB_PORT=5432`. Check `docker compose ps` and `docker compose logs db
backend`. Do not use `localhost` as the backend's database hostname inside
Compose.

### Required environment variable is missing

Confirm you created the root `.env` from `.env.example` and replaced both
secret placeholders. Compose requires `DB_PASSWORD` and `JWT_SECRET`; it will
report a configuration error if either is missing. Do not paste secret values
into logs or support requests.

### Frontend cannot reach the backend

Confirm all services are healthy with `docker compose ps`, then inspect
`docker compose logs frontend backend`. In Docker mode, browser API requests
should use `/api`, and Nginx forwards that path to the `backend` service. The
backend's host port is for direct access and is not the hostname used by
frontend containers.

### Intentionally reset the database

This permanently removes the database volume and all stored readings and
accounts:

```shell
docker compose down -v
docker compose up --build -d
```

Only run this when you intentionally want a fresh database. Postgres will
recreate it and rerun the initialization migrations.

## Project structure

```text
Sweety-Blood-Glucose-Tracker/
├── .dockerignore
├── .env.example
├── .gitignore
├── docker-compose.yml
├── README.md
├── client/
│   ├── .dockerignore
│   ├── .gitignore
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── package.json
│   ├── package-lock.json
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   └── validators/
│   └── tests/
└── server/
    ├── .dockerignore
    ├── .env.example
    ├── .gitignore
    ├── Dockerfile
    ├── app.js
    ├── server.js
    ├── package.json
    ├── package-lock.json
    ├── config/
    ├── controllers/
    ├── middleware/
    ├── migrations/
    │   ├── 001_create_database.sql
    │   ├── 002_create_users.sql
    │   └── 003_create_readings.sql
    ├── routes/
    ├── scripts/
    ├── tests/
    └── validators/
```

## Notes

### Assumptions
- Each user can access and manage only their own glucose readings.
- A maximum of four readings can be recorded per day, one for each time slot.
- Glucose values must be whole numbers between 40 and 600 mg/dL.
- Daily reports show readings for the selected date.
- Month-to-date reports cover the first day of the month through the selected date.
- Monthly reports cover the entire previous calendar month.
- Future dates are not allowed.

### Improvements with More Time
- Introduce charts to visualize glucose trends.
- Expand frontend and backend test coverage.
- Improve accessibility and UI responsiveness.
- Explore Redis caching for frequently accessed reports.
