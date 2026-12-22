# Mail Admin

Mail Admin replaces the iRedAdmin web UI on an iRedMail PGSQL server. It uses the same stack as the other admin apps: Next.js 16, React 19, Prisma 7, Postgres, NextAuth with Keycloak, and Tailwind 4.

One install runs on each mail host. Sign-in is Keycloak only. The app writes the existing `vmail` schema and does not migrate it.

## Local development

```bash
cp example.env .env
docker compose up -d
npm install
npx prisma migrate deploy
npm test
npm run dev
```

The app listens on port 3020. Load `tests/fixtures/vmail-schema.sql` into a `vmail` database before using the directory pages.

## Production

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), [docs/KEYCLOAK.md](docs/KEYCLOAK.md), and [docs/BREAK-GLASS.md](docs/BREAK-GLASS.md).

No hostnames, domains, or secrets belong in this repository.
