# Build plan: TaskForge — a feature-rich todo PWA

## Goal
A fast, modern, customizable todo web app (PWA) with maps and multi-user task sharing.

## Stack
- Frontend: Next.js (React) + TypeScript
- Styling: Tailwind CSS + shadcn/ui components
- Backend: Firebase
  - Firebase Auth (login)
  - Cloud Firestore (database + realtime updates)
  - Firestore security rules (access control)
- Maps: Leaflet (OpenStreetMap tiles) for v1
- PWA: manifest + service worker (offline shell, installable)
- Hosting: Vercel or Firebase Hosting

## Cost notes
- Start on the free Spark plan. No card needed.
- Spark limits: 50K monthly users, 1 GiB stored, 50K reads and 20K writes per day.
- Server code (for push notifications later) needs the Blaze plan (pay as you go).

## Core features (v1)
- Email/password login and signup
- Lists and tasks: create, edit, complete, delete
- Task fields: title, notes, due date, priority, tags, subtasks
- Optional location on a task (pin on map) + "tasks near me" map view
- Share a list with another user by email (viewer or editor role)
- Assign a task to another user; show who owns it
- Realtime sync: changes appear for all users at once (Firestore live listeners)
- PWA: installable, works offline for reading, syncs when back online
- Custom themes: light/dark mode + accent color

## Later features
- Push notifications for due dates and assignments (needs Blaze + Cloud Functions)
- Recurring tasks, calendar view, kanban board
- Activity log, comments on tasks
- Mapbox upgrade if map style matters

## Data model (Firestore)
- users/{userId}: name, email, photoURL
- lists/{listId}: name, ownerId, members { userId: "viewer" | "editor" }, accentColor
- lists/{listId}/tasks/{taskId}: title, notes, dueDate, priority, tags, subtasks [{ id, title, done }], done, location { lat, lng }, assignedTo
- Keep member IDs on the list document so security rules can check access without extra reads
- Add a lookup collection for "lists shared with me" so the home screen needs one query

## Build order
1. Project setup: Next.js + Tailwind + shadcn/ui, base layout, theme toggle
2. Firebase setup: project, Auth pages, protected routes, user profile doc in Firestore
3. Firestore data model + security rules (users see only their own lists or lists they are a member of)
4. Lists and tasks CRUD with a clean, responsive UI
5. Sharing: invite by email, roles (viewer/editor), assignment to a user
6. Realtime updates: Firestore live listeners on shared lists and tasks
7. Map: pick a location on a task, map view of tasks, "near me"
8. PWA: manifest, icons, service worker, offline fallback, install prompt
9. Polish: empty states, loading states, error handling, mobile check
10. Deploy to Vercel or Firebase Hosting, connect the domain

## Rules for the build
- Ship each step working before starting the next
- Keep the UI consistent with shadcn/ui and Tailwind tokens
- Test on phone size early
- Watch Firestore read/write counts on Spark so the daily free limit is not hit
- Do not add features from the "later" list until v1 works
