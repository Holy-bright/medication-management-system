# Deployment

This file records how MedTrack was deployed and which problems were solved. The database, API, and frontend are hosted separately. Secret values are hidden as `****`.

| Part | Service | Address |
|---|---|---|
| Database | Neon (PostgreSQL), region Europe Frankfurt | ep-royal-fire-bg99rlj0.c-9.eu-central-1.aws.neon.tech |
| API (api folder) | Render web service | https://medication-management-system-okrj.onrender.com |
| Frontend (client folder) | Vercel | https://medication-management-system-henna.vercel.app |

## 1. Database on Neon

1. Created a Neon project in the AWS Europe (Frankfurt) region. It is the closest region to Nairobi that Neon offers.
2. Copied the direct connection string with connection pooling turned off, so the host has no -pooler in it. This value is DATABASE_URL. It has this shape:

        postgresql://neondb_owner:****@ep-royal-fire-bg99rlj0.c-9.eu-central-1.aws.neon.tech/neondb?sslmode=require

3. Applied the migrations from a local machine:

        cd api
        DATABASE_URL="postgresql://neondb_owner:****@ep-royal-fire-bg99rlj0.c-9.eu-central-1.aws.neon.tech/neondb?sslmode=require" npx prisma migrate deploy

   migrate deploy only applies migrations that already exist. It never resets data. migrate dev is for local work only and must not be run against production.
4. Added the demo data once:

        DATABASE_URL="<connection string>" ADMIN_PASSWORD="****" npx tsx prisma/seed.ts

   The seed creates one admin, two nurses, and six patients with prescriptions. The admin password is a strong value that is not stored in the repository.

## 2. API on Render

1. Created a new Web Service from the GitHub repository. The service name is medication-management-system and it uses the Free instance type.
2. Settings:

| Setting | Value |
|---|---|
| Root Directory | api |
| Runtime | Node |
| Region | Frankfurt |
| Branch | main |
| Build Command | npm install --include=dev && npx prisma generate && npm run build |
| Start Command | npx prisma migrate deploy && node dist/main.js |

The --include=dev part matters. Render sets NODE_ENV to production, which makes npm skip the dev tools that nest build and Prisma need.

3. Environment variables:

| Name | Value |
|---|---|
| DATABASE_URL | `postgresql://neondb_owner:****@ep-royal-fire-bg99rlj0.c-9.eu-central-1.aws.neon.tech/neondb?sslmode=require` |
| JWT_SECRET | `****` (made with openssl rand -hex 32 and different from the one used locally) |
| FRONTEND_URL | https://medication-management-system-henna.vercel.app (no slash and no path at the end) |

ADMIN_PASSWORD is not set on Render. Only the seed script reads it, and it runs from a local machine. Render uses its default Node version, which is 24. The app builds and runs on it.

4. After the deploy, opened the Render URL. The API answers on the root path. Then tested login with curl:

        curl -s -X POST https://medication-management-system-okrj.onrender.com/auth/login -H "Content-Type: application/json" -d '{"email":"nurse1@hospital.test","password":"nurse12345"}'

The answer contains an accessToken. The Free plan sleeps when idle, so the first request after a pause can take up to a minute.

The Prisma Client is generated code and is not stored in git. The build command must run prisma generate before the build, or the app crashes on start.

## 3. Frontend on Vercel

1. Imported the GitHub repository and set Root Directory to client.
2. Framework preset: Vite. Build Command: npm run build. Output Directory: dist.
3. Environment variable VITE_API_URL with the value https://medication-management-system-okrj.onrender.com (no slash at the end). Vite reads it at build time, so a change needs a new deploy.
4. client/vercel.json rewrites every path to index.html, so a refresh on a page such as /patients/3 does not give a 404.
5. After the first deploy, copied the Vercel address into FRONTEND_URL on Render. Render redeployed the API. This lets the browser call the API.

## 4. Checks after deploying

- Opened the Vercel address and signed in as the demo nurse.
- Today's schedule shows doses with states.
- Recorded a dose. Tried to record it again and read the 409 message.
- Signed in as the admin. Opened Missed dose alerts and Manage patients.
- Refreshed on a deep link such as /patients/1. The page loaded and did not show a 404.

## Issues and fixes

Problems met while building and deploying MedTrack and how they were solved:

| Problem | Cause | Fix |
|---|---|---|
| Database connection timed out from Nairobi | Node tried an IPv6 address first and gave up after 250 milliseconds | main.ts sets dns.setDefaultResultOrder("ipv4first") and net.setDefaultAutoSelectFamily(false). The seed script does the same |
| Prisma 8 release candidate was installed by npm | The latest tag pointed to a release candidate with different commands | Prisma was pinned to 7.10.1 |
| TS2835 errors about relative imports | The project uses ES modules | Every relative import ends in .js |
| Generated files appeared in git | The generated client and dist were not ignored | .gitignore lists them and they were removed from the index |
| Port 3000 already in use | An old API process was still running | Found it with ss -ltnp and stopped it |
| Cannot find module patients.module.js when compiling | The new files were not unzipped into the repo | Unzipped the files and compiled again |
| Cannot reach the server on localhost | The API was not running | Started it with npm run start:dev from the api folder |
| Render build failed with Cannot resolve environment variable DATABASE_URL | The variables were not saved before the first build and prisma.config.ts needs DATABASE_URL | Added DATABASE_URL in the Render Environment tab and deployed again |
| Render stopped with JWT_SECRET is missing | The auth module refuses to start without a secret and the variable was not set | Made a secret with openssl rand -hex 32 and added JWT_SECRET on Render |
| migrate deploy failed with P1001 on a start | The free Neon database was asleep and the connection timed out | Woke the Neon project and deployed again, and the retry connected |
| Login on the live site said Cannot reach the server | FRONTEND_URL on Render ended with /login, so the CORS header did not match the browser origin | Set FRONTEND_URL to the bare Vercel address with no path and no trailing slash |
| Login returned 200 but the site said Could not sign in | My computer clock was about 8 hours ahead, so the client treated a one hour token as expired | Set the right time zone and time, and installed chrony to keep the clock correct |
| The seeded admin had a weak password | The first seed used a placeholder password | Reseeded Neon with a strong ADMIN_PASSWORD and reset the Neon database password |
