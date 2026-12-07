# Expense Tracker

Next.js 15 · PostgreSQL · Prisma · Auth.js v5 · Tailwind CSS v4 · deployed on Vercel.

## Features

| Screen | What it does |
|---|---|
| **Login / Register / Reset password** | Email + password (bcrypt), optional Google sign-in, starting balance on sign-up, password reset by email (Resend) |
| **Layout** | Sidebar on desktop; bottom bar with a + button and slide-in menu on phones; notification bell; account menu |
| **Dashboard** | Total balance, this month's income / expenses / savings, 6-month chart, spending by category, recent transactions, budget bars |
| **Transactions** | Week / month / year / custom filters, type and category filters, search, pages, add / edit / delete, **Save & add another** |
| **Categories** | Expense / income tabs, icon and colour pickers, optional budget, safe delete |
| **Budgets** | Month navigation, "today" pace marker, safe-to-spend per day, alerts at 80/90/100%, carry-over of unused money |
| **Reports** | Any period, totals vs the previous period, chart by day / week / month / quarter, category table, insights, **CSV export**, **Print / Save as PDF** |
| **Recurring** | Salary, rent, bills, subscriptions; calendar; next 30 days; pause / resume; auto-add or remind; daily cron job |
| **Accounts** | Bank, cash, wallet, credit card balances; transfers between accounts; card limit and bill due date |
| **SMS import** | Bank SMS forwarded automatically from Android (MacroDroid) or pasted; review list shows **Missing → Add** and **Already recorded → Merge**; learns merchant categories |
| **Settings** | Profile, currency and number format, week start, notification switches, change password, export all, import CSV, delete account |

Also: in-app notifications (budget alerts, large expenses, bill reminders), loading skeletons, an error screen, a 404 page and unit tests.

## Development plan

| Phase | Work | Status |
|---|---|---|
| 1 | Setup, database, auth, layout, Dashboard, Transactions | ✅ |
| 2 | Categories, Budgets, Reports + CSV export | ✅ |
| 3 | Accounts & transfers, Recurring + Vercel Cron, notifications | ✅ |
| 4 | Settings, password-reset email, PDF (print), budget & large-expense alerts | ✅ |
| 5 | Loading / error / 404 screens, unit tests | ✅ |

---

## 1. Run it on your computer

You need **Node.js 20+** and a **PostgreSQL** database.

```bash
npm install
cp .env.example .env                  # fill in the values (see below)
npx prisma migrate dev --name init    # creates the tables AND the prisma/migrations folder
npm run dev                           # http://localhost:3000
npm test                              # unit tests
```

Already ran an earlier phase? Phase 3–4 added fields to the database (notification settings), so run:

```bash
npx prisma migrate dev --name phase-3-4
```

Database options:
- **Local with Docker:** `docker run --name pg -e POSTGRES_PASSWORD=pass -p 5432:5432 -d postgres:16`
  then `DATABASE_URL="postgresql://postgres:pass@localhost:5432/postgres"`
- **Online (free tier):** Neon or Supabase. Copy the connection string.

> **Important:** commit the `prisma/migrations` folder. Vercel's build runs `prisma migrate deploy`,
> which applies those migrations to your production database. Without the folder, no tables get created.

## 2. Environment variables

| Variable | Needed | What for |
|---|---|---|
| `DATABASE_URL` | ✅ | PostgreSQL connection string (Neon: use the *pooled* one) |
| `AUTH_SECRET` | ✅ | Signs login sessions. Make one with `openssl rand -base64 32` |
| `CRON_SECRET` | ✅ on Vercel | Protects the daily recurring job. Any long random string |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | optional | Google sign-in (button hidden when empty) |
| `RESEND_API_KEY`, `EMAIL_FROM` | optional | Password-reset emails. Without them, the email is printed to the server log |
| `AUTH_URL` | optional | Your site address for email links, e.g. `https://your-app.vercel.app` |

## 3. Deploy to Vercel

1. Push to GitHub (`.env` is ignored, which is correct).
2. Vercel → **Add New → Project** → import the repo.
3. **Settings → Environment Variables**: add the variables above.
4. Deploy. The build runs `prisma generate` → `prisma migrate deploy` → `next build`.

**Cron:** `vercel.json` runs `/api/cron/recurring` every day at 00:30 UTC (6:00 AM India time).
Vercel sends `CRON_SECRET` with the request automatically. The app also adds due recurring items whenever
a user opens it, so nothing is missed if the cron runs late.

**Google sign-in:** Google Cloud Console → Credentials → OAuth client ID (Web). Redirect URIs:
`http://localhost:3000/api/auth/callback/google` and `https://YOUR-APP.vercel.app/api/auth/callback/google`.

**Emails:** create a Resend account, verify your domain (or use `onboarding@resend.dev` for testing,
which only sends to your own address), then set `RESEND_API_KEY` and `EMAIL_FROM`.

## 4. Changing the database later

```bash
# edit prisma/schema.prisma, then:
npx prisma migrate dev --name what-you-changed
git add prisma && git commit -m "db: what you changed" && git push   # Vercel applies it on deploy
```

`npm run db:studio` opens Prisma Studio to browse your data.

## Project structure

```
app/
  (auth)/          login, register, forgot-password, reset-password
  (app)/           dashboard, transactions, categories, budgets, reports, recurring, accounts, settings
                   + loading.tsx (skeleton) and error.tsx
  api/auth/        Auth.js
  api/export/      CSV download (?period=month | week | year | custom | all)
  api/cron/        daily recurring job
actions/           server actions (one file per feature)
components/        UI pieces, dialogs, app shell
lib/               prisma, dates, money, validation, wallets, recurring, alerts, email
prisma/schema.prisma
tests/             Vitest unit tests
```

## How the money logic works

- **Balance** = all income − all expenses. The starting balance is an "Opening Balance" income.
- **Account balances** = income − expenses + transfers in − transfers out, worked out from history (never stored).
- **Transfers** live in their own table, so they never count as income or expense.
- **This month / report figures** leave out the Opening Balance.
- Amounts use PostgreSQL `Decimal(12,2)`, never floating point.
- Dates are saved at 12:00 UTC, so a transaction never jumps a day because of time zones.
- **Recurring:** each due date is "claimed" by moving `nextDate` forward with a check on its old value,
  so the cron job and a page visit at the same moment can't add the same item twice.

## SMS import (Android)

1. In the app: **SMS import → Create my private link**, and copy it (it's shown once).
2. On your phone, install **MacroDroid** (free). New macro:
   - **Trigger:** SMS Received → any number → message contains `debited` (add more triggers for `credited`, `spent`, `sent`).
   - **Action:** HTTP Request → `POST` → URL = your private link → content type `text/plain` → body = magic text *SMS message*.
3. New bank SMS appear under **SMS import → To review**:
   - **Missing** → pick category and account → **Add** (or **Add all missing**)
   - **Already recorded** (same amount and type, within ±2 days) → **Merge** links them, no duplicate
4. Only messages that look like a completed bank debit/credit are stored. OTPs, reminders, requests and failed payments are ignored.

The endpoint is `POST /api/sms` with the key as `?key=…` or `Authorization: Bearer …`; the body can be plain text, JSON `{"message": "..."}` or a form.
Set `APP_TIME_ZONE` (default `Asia/Kolkata`) to control "today" for SMS without a date.
