# Meridian Employee Directory

A full-stack company employee directory for managing staff profiles, departments, contact details, reporting lines, and live selfie profile photos—with separate **Admin** and **Employee** login portals, role-based access control, profile change-approval requests, and automated **EmailJS** admin alerts.

## Live Website (Vercel)

- **Public App Link:** `https://YOUR-PROJECT-NAME.vercel.app`  
  *(After deploying this repository on [Vercel](https://vercel.com), replace `YOUR-PROJECT-NAME` above with your live Vercel URL so anyone with the link can open it.)*

## Features

- **Separate Admin & Employee Portals**
  - Dedicated **Employee Login** (email/password sign-in, first-time account activation for existing directory employees, and optional Google Sign-In).
  - Dedicated **Admin Login** (email/password authentication, with in-app admin email & password management).
  - Automatic portal redirects when an admin email is entered on the employee tab or an unactivated directory employee signs in for the first time.
- **Searchable Directory & Department Views**
  - Filter by search query (name, title, email, employee ID, skill, or location), department, and employment status (`Active`, `Remote`, `On Leave`).
  - Switch between **Table** and **Cards** views, view department breakdowns, and **Export CSV**.
- **Live Selfie Profile Photos**
  - Capture a webcam selfie directly in the browser or upload a photo when adding or updating employee profiles.
- **Role-Based Permissions & Change Approvals**
  - **Admins** can add, edit, and delete employee records, manage employee login accounts (enable, disable, reset password, remove), review pending requests, and access the bundled **PHP & MySQL** source viewer.
  - **Employees** have view-only access to the directory and can submit **profile change requests** (`My Requests`) for their own profile, which require admin approval before being applied.
- **EmailJS Admin Alerts & Activity Log**
  - Tracks **all 12 employee fields** (name, email, phone, job title, department, location, status, reporting manager, start date, skills, role summary, and photo changes) with before/after diffs.
  - Sends formatted HTML alerts to the admin email for **adds, edits, deletes, change requests, employee account actions, and employee logins** (including event type, employee details, sign-in method, time, device/browser, and IP address).
  - **Passwords are never logged or included in emails.**
- **Admin Console**
  - Manage **Change Requests**, view the **Modification & Login Log** with EmailJS delivery status, configure **EmailJS Alerts** (with copyable HTML template and **Profile Change / Employee Login** live previews), and manage **Admin & Employee Accounts**.
- **Voice & Sound Announcements**
  - Toggleable spoken/audio alerts for directory actions.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, `@emailjs/browser`
- **Backend:** Node.js, Express, `tsx`, Firebase Admin SDK (optional Google Sign-In verification)
- **Database:** PostgreSQL with Drizzle ORM (`pg`, `drizzle-orm`, `drizzle-kit`)

## Deploy on Vercel

1. Go to [Vercel](https://vercel.com) and sign in with GitHub.
2. Click **Add New → Project** and import this GitHub repository.
3. Configure the build settings:
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Set **Environment Variables** in **Project Settings → Environment Variables** (do **not** commit secrets to GitHub):

   | Variable | Required | Description |
   | --- | --- | --- |
   | `SQL_HOST` | Yes | PostgreSQL host (without `postgres://`). |
   | `SQL_DB_NAME` | Yes | PostgreSQL database name. |
   | `SQL_USER` | Yes | PostgreSQL username for the app server. |
   | `SQL_PASSWORD` | Yes | PostgreSQL password for the app server. |
   | `SQL_ADMIN_USER` | For migrations | PostgreSQL admin username used by `drizzle-kit`. |
   | `SQL_ADMIN_PASSWORD` | For migrations | PostgreSQL admin password used by `drizzle-kit`. |
   | `DIRECTORY_ADMIN_EMAIL` | Optional | Overrides the default administrator email. |
   | `DIRECTORY_ADMIN_PASSWORD` | Optional | Server-side override for the administrator password. |
   | `EMAILJS_SERVICE_ID` | Optional | Default EmailJS Service ID (can also be configured in **Admin Console → EmailJS Alerts**). |
   | `EMAILJS_TEMPLATE_ID` | Optional | Default EmailJS Template ID. |
   | `EMAILJS_PUBLIC_KEY` | Optional | Default EmailJS Public Key. |
   | `APP_URL` | Optional | Your live Vercel URL (e.g., `https://your-project-name.vercel.app`). |

   > **Important backend note for Vercel:** This repository currently runs Express as a standalone server (`server.ts` calling `app.listen(...)`). To make the `/api/*` routes work on Vercel, either wrap and export the Express `app` as a Vercel Serverless Function (e.g., `api/index.ts` without `app.listen()`, paired with `vercel.json` rewrites for `/api/*` and SPA routes) or host the Express API separately and proxy `/api/*` requests to it.
   >
   > **Note on PostgreSQL SSL:** `src/db/index.ts` connects using `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, and `SQL_DB_NAME` without explicit SSL options, and `src/db/drizzle.config.ts` sets `ssl: false`. Hosted PostgreSQL providers used with Vercel (such as Neon or Supabase) typically require TLS/SSL—enable SSL in your database pool and Drizzle config before running migrations.

5. Push the database schema from your machine using your hosted PostgreSQL credentials:
   ```bash
   npx drizzle-kit push --config=src/db/drizzle.config.ts --force
   ```
6. Click **Deploy**. Once deployment succeeds, copy your public `https://<project-name>.vercel.app` URL from the Vercel dashboard and update the **Live Website (Vercel)** link at the top of this README.

## Local Development

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Create `.env` from `.env.example`** and add your local PostgreSQL variables (`SQL_HOST`, `SQL_DB_NAME`, `SQL_USER`, `SQL_PASSWORD`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD`) and any optional overrides.
3. **Push the database schema:**
   ```bash
   npx drizzle-kit push --config=src/db/drizzle.config.ts --force
   ```
4. **Start the development server:**
   ```bash
   npm run dev
   ```
5. Open `http://localhost:3000`.

### Useful Scripts

- `npm run dev` — Starts the Express + Vite development server on port `3000`.
- `npm run build` — Builds the production frontend bundle into `dist/`.
- `npm start` — Starts the server via `tsx server.ts`.
- `npm run lint` — Runs TypeScript type-checking (`tsc --noEmit`).
- `npx tsx --test src/utils/directory.test.ts src/utils/audit.test.ts src/lib/admin-passcode.test.ts` — Runs the unit test suite.

## EmailJS Setup (Optional)

To receive formatted HTML alert emails for every directory change and employee login:

1. Sign in as **Admin** and open **Admin Console → EmailJS Alerts**.
2. Create a free account at [emailjs.com](https://www.emailjs.com/), connect an email service, and create a template.
3. Click **Copy EmailJS HTML Template**, paste it into the EmailJS HTML editor, and set:
   - **To Email:** `{{to_email}}`
   - **Subject:** `{{subject}}`
4. Enter your **Service ID**, **Template ID**, and **Public Key**, click **Save Settings**, and use **Send Test Email** to verify delivery.

## Security Notes

- Passwords are stored exclusively as salted `scrypt` hashes and are never returned by APIs, written to logs, or emailed.
- Session tokens are signed with HMAC-SHA256 and held in React memory only (never stored in `localStorage` or `sessionStorage`).
- All directory mutations, audit logs, EmailJS settings, employee account controls, and PHP/MySQL bundle endpoints enforce server-side authentication and administrator role checks.
- Change requests lock the target email to the existing directory record to prevent account impersonation.
- All user-supplied values embedded in EmailJS HTML tables are HTML-escaped to prevent injection.
