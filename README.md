# Sweety-Blood-Glucose-Tracker

## Glucose readings

Apply the readings schema once to the PostgreSQL database configured for the
server. For example, from the project root:

```powershell
psql -h localhost -p 5432 -U your_db_user -d your_database -f server/migrations/001_create_readings.sql
```

The migration expects the existing `users` table and creates the `readings`
table, validation constraints, and indexes.

Start the API and frontend in separate terminals:

```powershell
cd server
npm start
```

```powershell
cd client
npm start
```

Create an account or log in, then open `/dashboard` to add, filter, edit, and
delete readings. The API routes under `/api/readings` require the JWT returned
by `/api/auth/login` as a `Bearer` token.