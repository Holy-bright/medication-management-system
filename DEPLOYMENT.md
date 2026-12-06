# Deployment

This file records how MedTrack was deployed and which problems were solved. The database, API, and frontend are hosted separately.

| Part | Service | Address |
|---|---|---|
| Database | Neon (PostgreSQL), region Europe Frankfurt | [FILL IN: host name only, never the password] |
| API (api folder) | Render web service | [FILL IN: Render URL] |
| Frontend (client folder) | Vercel | [FILL IN: Vercel URL] |

## 1. Database on Neon

1. Create a Neon project named medication-tracker in the AWS Europe (Frankfurt) region. It is the closest region to Nairobi that Neon offers.
2. Copy the connection string. This value is DATABASE_URL.
3. Apply the migrations from a local machine:

        cd api
        DATABASE_URL="<connection string>" npx prisma migrate deploy

   migrate deploy only applies migrations that already exist. It never resets data. migrate dev is for local work only and must not be run against production.
4. Add the demo data once:

        DATABASE_URL="<connection string>" ADMIN_PASSWORD="<strong password>" npx tsx prisma/seed.ts

## 2. API on Render

1. Create a new Web Service from the GitHub repository.
2. Settings:

| Setting | Value |
|---|---|
| Root Directory | api |
| Runtime | Node |
| Region | Frankfurt |
| Build Command | npm install && npx prisma generate && npm run build |
| Start Command | npx prisma migrate deploy && node dist/main.js |

3. Environment variables:

| Name | Value |
|---|---|
| DATABASE_URL | The Neon connection string |
| JWT_SECRET | A long random value, different from the one used locally |
| ADMIN_PASSWORD | A strong password |
| FRONTEND_URL | The Vercel address, with no slash at the end |
| NODE_VERSION | 22 |

4. After the deploy, open the Render URL. The API answers on the root path. Then test login with curl:

        curl -s -X POST https://<render-url>/auth/login -H "Content-Type: application/json" -d '{"email":"nurse1@hospital.test","password":"nurse12345"}'

The Prisma Client is generated code and is not stored in git. The build command must run prisma generate before the build, or the app crashes on start.

## 3. Frontend on Vercel

1. Import the GitHub repository and set Root Directory to client.
2. Framework preset: Vite. Build Command: npm run build. Output Directory: dist.
3. Environment variable VITE_API_URL with the Render URL, no slash at the end.
4. client/vercel.json rewrites every path to index.html, so a refresh on a page such as /patients/3 does not give a 404.
5. After the first deploy, copy the Vercel address into FRONTEND_URL on Render and redeploy the API. This lets the browser call the API.

## 4. Checks after deploying

- Open the Vercel address and sign in as the demo nurse.
- Today's schedule shows doses with states.
- Record a dose. Try to record it again and read the 409 message.
- Sign in as the admin. Open Missed dose alerts and Manage patients.
- Refresh on a deep link such as /patients/1. The page must load, not show a 404.

## Issues and fixes

Problems met during the course project and how they were solved:

| Problem | Cause | Fix |
|---|---|---|
| Database connection timed out from Nairobi | Node tried an IPv6 address first and gave up after 250 milliseconds | main.ts sets dns.setDefaultResultOrder("ipv4first") and net.setDefaultAutoSelectFamily(false). The seed script does the same |
| Prisma 8 release candidate was installed by npm | The latest tag pointed to a release candidate with different commands | Prisma was pinned to 7.10.1 |
| TS2835 errors about relative imports | The project uses ES modules | Every relative import ends in .js |
| Generated files appeared in git | The generated client and dist were not ignored | .gitignore lists them and they were removed from the index |
| Port 3000 already in use | An old API process was still running | Found it with ss -ltnp and stopped it |

[FILL IN: add each real problem you meet while deploying, with its cause and fix. Examples to check for: the Render start failing because main.ts listens on a fixed port instead of process.env.PORT, a CORS error in the browser console, a 404 on page refresh, or a slow first request on the free tier.]
