# MedTrack: Medication Management System

A web app that helps nursing staff give the right medicine to the right patient at the right time. Nurses see which doses are due, record each dose once, and get warned when a dose is skipped or already given. A charge nurse sees a live board of missed doses.

Live app: https://medication-management-system-henna.vercel.app
Live API: https://medication-management-system-okrj.onrender.com

Demo logins:
- Nurse: nurse1@hospital.test with password nurse12345
- Charge nurse (admin): admin@hospital.test with the password given in the submission document

All patients, names, and doses in this project are made up. The app is a learning project and is not for real clinical use.

## Sustainable Development Goal

This project supports UN Sustainable Development Goal 3: Good Health and Well-being.

Medication errors are a leading cause of avoidable harm in health care. The World Health Organization launched the Medication Without Harm challenge to cut severe avoidable medication harm by half. MedTrack supports that aim in a ward setting:

- A single schedule shows every dose for every assigned patient, so doses are not forgotten.
- A dose can only be recorded once, so a patient is not given the same dose twice.
- A dose cannot be recorded before its time window opens.
- The system warns when an earlier dose was skipped.
- The charge nurse sees missed doses as they happen and can act.

## Features

Nurses
- Sign in with a secure token
- See only the patients assigned to them
- Today's schedule with Morning, Afternoon, and Evening slots for every medicine
- Clear status on every dose: Given, Due now, Pending, or Missed
- Mark a dose as given, with an optional note
- Alerts when a dose is already given, is too early, or an earlier dose was skipped
- Search patients by name or record number, filter by ward, and page through results
- Ward and status filters that are remembered between visits

Charge nurses (admin)
- Add patients and choose which nurses look after them
- Add and stop prescriptions, with a guard against two active prescriptions for the same medicine
- Missed dose alerts board grouped by ward, for any date, refreshed every minute

## Advanced feature: missed dose alerts

A dose is missed when its time window ends and no record exists. The system calculates this from the clock, so no scheduled job is needed.

| Slot | Window (Nairobi time) |
|---|---|
| Morning | 06:00 to 11:59 |
| Afternoon | 12:00 to 17:59 |
| Evening | 18:00 to 23:59 |

- The calculation is one pure function, getSlotState, with its own unit tests.
- The nurse sees a Missed label and a button to record a late dose.
- The charge nurse sees all missed doses on the alerts board.
- Recording a later dose while an earlier one has no record returns a warning.

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS 4, React Router 7, Axios |
| State | React Context with useReducer, saved to localStorage |
| Backend | NestJS, TypeScript, class-validator, Passport JWT, bcrypt |
| Database | PostgreSQL on Neon, Prisma 7 with the pg adapter |
| Tests | Vitest and Supertest |
| Hosting | Render (API), Vercel (frontend), Neon (database) |

## How the course skills appear in the project

| Course topic | In this project |
|---|---|
| Catalog search and pagination | Patient list with search, ward filter, and paging |
| JWT auth and roles | NURSE and ADMIN roles, guards on every route, admin routes under /admin |
| Reading list with Context | Shift filters saved with Context, useReducer, and localStorage |
| Borrow tracking and state rules | Dose states calculated from the clock and the record |
| Booking conflict check | One record per dose, enforced by a unique key in the database |
| Pure function with tests | getSlotState, appliesOn, and buildSchedule |
| Admin routes | Patients, nurse assignment, prescriptions, alerts |

## API overview

Every route needs a token except login. Routes under /admin need the ADMIN role.

| Method and path | Who | Purpose |
|---|---|---|
| POST /auth/login | Anyone | Get a token |
| GET /patients | Nurse, Admin | List patients with search, ward, page, limit |
| GET /patients/wards | Nurse, Admin | List ward names |
| GET /patients/:id | Nurse, Admin | One patient with active prescriptions |
| GET /doses/schedule | Nurse, Admin | Today's doses with states and a summary |
| POST /doses | Nurse, Admin | Record a dose |
| GET /admin/nurses | Admin | List nurses |
| POST /admin/patients | Admin | Add a patient |
| PATCH /admin/patients/:id/nurses | Admin | Set the nurses for a patient |
| POST /admin/patients/:patientId/prescriptions | Admin | Add a prescription |
| PATCH /admin/prescriptions/:id/stop | Admin | Stop a prescription |
| GET /admin/missed-doses | Admin | Missed doses for a date |

Error codes follow one pattern. 400 for bad input, 401 for no or bad token, 403 for the wrong role, 404 for missing or not assigned, 409 for a clash such as a dose already given.

## Setup

You need Node.js 20 or newer and a PostgreSQL database. A free Neon project works.

API

    cd api
    cp .env.example .env
    # edit .env: set DATABASE_URL, JWT_SECRET, and ADMIN_PASSWORD
    npm install
    npx prisma migrate dev
    npx prisma generate
    npx tsx prisma/seed.ts
    npm run start:dev

The API runs on http://localhost:3000.

Client

    cd client
    cp .env.example .env
    npm install
    npm run dev

The client runs on http://localhost:5173. VITE_API_URL in client/.env must point at the API.

## Tests

Run these from the api folder.

    npx vitest run
    npx vitest run --config vitest.config.e2e.ts

Unit tests (65 tests)
- slot-window.spec.ts: time zones, window edges, midnight, invalid dates
- schedule.spec.ts: which prescriptions apply, dose states, ordering, summary
- doses.service.spec.ts: nurse limited to assigned patients, duplicate dose, too early, skipped dose warning, late dose, simultaneous tap
- patients.service.spec.ts: visibility by role, paging limits, nurse assignment rules
- prescriptions.service.spec.ts: duplicate medicine guard, course dates, stopping twice
- dates.spec.ts: real calendar date check

End to end tests (25 tests)
- The whole Nest app starts and receives real HTTP requests. Only the database is replaced by a fake, so the tests are fast and the results never change.
- Covered: login, missing and fake tokens, role checks on every admin route, validation errors, nurse access to patients, recording doses, already given, too early, simultaneous recording, the schedule, and the alerts board.

## Screenshots

![Login](docs/screenshots/01-login.png)
![Today's schedule](docs/screenshots/02-today.png)
![Dose warning](docs/screenshots/03-warning.png)
![Missed dose alerts](docs/screenshots/04-alerts.png)
![Patients](docs/screenshots/05-patients.png)
![Manage patients](docs/screenshots/06-admin-patients.png)

## Project structure

    medication-management-system/
    api/
      prisma/            schema, migrations, seed data
      src/
        auth/            login, JWT strategy, guards, roles
        patients/        list, detail, create, nurse assignment
        prescriptions/   create, stop, duplicate guard
        doses/           schedule, record dose, missed alerts, slot windows
        common/          shared helpers
      test/              end to end tests
    client/
      src/
        components/      Navbar, ProtectedRoute, DoseItem, StateBadge, Feedback
        context/         AuthContext, ShiftFilterContext
        pages/           Login, Today, Patients, PatientDetail, admin pages
    docs/                demo script and submission notes
    README.md
    DEPLOYMENT.md
    CONTRIBUTIONS.md

## Design decisions

- A dose record exists only after a dose is given. Pending, Due, and Missed are calculated, so there is no nightly job and no stale data.
- A unique key on prescription, date, and slot lets the database block a second record when two nurses tap at the same moment.
- A nurse who asks for a patient who is not assigned gets 404, not 403, so the system does not confirm the patient exists.
- Dates are stored as text like 2026-12-02 to avoid time zone mistakes. The hospital time zone is Africa/Nairobi.
- Doses can be recorded for today only.

## Known limits

- The time zone is fixed to Africa/Nairobi in the code.
- A prescription that is stopped gives no doses from the day it is stopped.
- There is no self sign up. Accounts are created by seed data.
- The free hosting tier sleeps after a period of no use, so the first request can take up to a minute.

## Origin

The idea started as a small Python command line tool in the medication-tracker repository. This project rebuilds it as a full stack application.
