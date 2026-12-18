# TaskForge

TaskForge — a feature-rich todo PWA with maps and multi-user task sharing.

## What is built (v1)

- Email/password signup and login (Firebase Auth), protected pages, user profile doc in Firestore
- Lists and tasks: create, edit, complete, delete
- Task fields: title, notes, due date, priority, tags, subtasks, repeat (daily, weekly, monthly)
- Recurring tasks: marking a repeating task done adds the next one with the next due date
- Calendar tab: month view of tasks by due date; tap a day to add a task
- Board tab (kanban): To do / In progress / Done columns; drag a card or use the move menu
- Optional location on a task (pick on map or use current location)
- Map tab per list with pins and "Tasks near me" (distance sorted, Leaflet + OpenStreetMap)
- Share a list by email as viewer or editor; assign tasks to members; owner role management
- Task comments: owners and editors can post, all list members can read; authors and the list owner can delete
- Activity tab per list: live log of task, sharing and comment changes, newest first (last 60)
- Realtime sync on lists, tasks and the home screen (Firestore `onSnapshot`)
- PWA: manifest, icons, service worker with offline shell/fallback, install button
- Offline data cache (Firestore persistent local cache) — reads work offline, writes sync when back online
- Themes: light / dark / system + 6 accent colors (saved in localStorage)

## Stack

- Next.js (App Router) + React + TypeScript
- Tailwind CSS + shadcn/ui-style components (Radix primitives)
- Firebase Auth + Cloud Firestore (client SDK, free Spark plan)
- Leaflet + react-leaflet (OpenStreetMap tiles)

## Setup

1. Create a Firebase project on the free **Spark** plan: https://console.firebase.google.com/
2. Authentication → Sign-in method → enable **Email/Password**.
3. Firestore Database → Create database (production mode).
4. Project settings → General → Your apps → Web app → copy the config values.
5. Copy `.env.example` to `.env.local` and fill in the six Firebase values.
6. Install and run:

   ```bash
   npm install
   npm run dev
   ```

7. Deploy the security rules (one time, needs the Firebase CLI logged in):

   ```bash
   npx firebase-tools login
   npx firebase-tools use <your-project-id>
   npx firebase-tools deploy --only firestore:rules
   ```

The app shows setup instructions on screen if the Firebase env values are missing.

## Deploy (GitHub Pages)

The app builds as a static site to `out/`. GitHub Actions deploys it on every push to `main` (`.github/workflows/deploy-pages.yml`).

The project site URL is `https://nikhil-sapdev.github.io/TaskForge/`, so the build uses `NEXT_PUBLIC_BASE_PATH=/TaskForge`.

One-time setup:

1. On GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. On GitHub: **Settings → Secrets and variables → Actions → New repository secret** and add these six secrets from `.env.local`:
   `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`.
3. In Firebase Console: **Authentication → Settings → Authorized domains → Add domain** and add `nikhil-sapdev.github.io`.

To build locally for Pages:

```bash
NEXT_PUBLIC_BASE_PATH=/TaskForge npm run build
```

A custom domain with the site at the root does not need `NEXT_PUBLIC_BASE_PATH`.

## Data model (Firestore)

- `users/{userId}`: `name`, `email` (lowercase), `photoURL`
- `users/{userId}/listRefs/{listId}`: `listId`, `name`, `ownerId`, `role`, `accentColor`, `updatedAt`
  - Lookup collection so the home screen needs one query for owned and shared lists.
- `lists/{listId}`: `name`, `ownerId`, `members { userId: "viewer" | "editor" }`, `accentColor`
- `lists/{listId}/tasks/{taskId}`: `title`, `notes`, `dueDate` (YYYY-MM-DD or null), `priority`, `tags`, `subtasks [{ id, title, done }]`, `done`, `status` (`todo` | `doing` | `done`), `recurrence` (`none` | `daily` | `weekly` | `monthly`), `location { lat, lng } | null`, `assignedTo` (uid or null), `createdBy`
- `lists/{listId}/tasks/{taskId}/comments/{commentId}`: `text`, `authorId`, `authorName`, `createdAt`
- `lists/{listId}/activities/{activityId}`: `type`, `actorId`, `actorName`, `taskId`, `taskTitle`, `detail`, `createdAt`
  - The activity tab loads the last 60 records, newest first, and only while the tab is open.

## Security rules

See `firestore.rules`. In short:

- A signed-in user can read profiles (needed to find a user by email for sharing) and write only their own profile.
- Lists and tasks are readable only by the owner and members.
- Only the owner and editors can create, update or delete tasks and list details.
- Only the owner can delete a list.
- The owner must stay in the members map as an editor.
- Comments are readable by list members. Only owners and editors can post or delete comments.
- Activity records are readable by list members. Editors can add their own records; records cannot be changed or deleted after they are written.

## Free plan notes

- Firestore Spark limits: 50K reads and 20K writes per day, 1 GiB stored.
- The app uses listeners on the list doc, its tasks, and the user's listRefs only while a page is open.
- Comments load only while the comments dialog is open. The activity listener runs only while the Activity tab is open and loads at most 60 records.
- Map tiles load directly from OpenStreetMap, not through Firestore.
- Push notifications are still a "later" feature and need the Blaze plan with Cloud Functions.

## Scripts

- `npm run dev` — dev server
- `npm run build` — production build
- `npm run typecheck` — TypeScript check
- `node scripts/generate-icons.mjs` — regenerate PWA icons
