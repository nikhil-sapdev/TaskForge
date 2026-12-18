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
- Hosting: GitHub Pages (static export, deploys with GitHub Actions)

## Cost notes
- Start on the free Spark plan. No card needed.
- Spark limits: 50K monthly users, 1 GiB stored, 50K reads and 20K writes per day.
- Server code (for push notifications later) needs the Blaze plan (pay as you go).

## Core features (v1) — done
- [x] Email/password login and signup
- [x] Lists and tasks: create, edit, complete, delete
- [x] Task fields: title, notes, due date, priority, tags, subtasks
- [x] Optional location on a task (pin on map) + "tasks near me" map view
- [x] Share a list with another user by email (viewer or editor role)
- [x] Assign a task to another user; show who owns it
- [x] Realtime sync: changes appear for all users at once (Firestore live listeners)
- [x] PWA: installable, works offline for reading, syncs when back online
- [x] Custom themes: light/dark mode + accent color

## Later features
- [ ] Push notifications for due dates and assignments (needs Blaze + Cloud Functions)
- [x] Recurring tasks, calendar view, kanban board
- [x] Activity log, comments on tasks
- [ ] Mapbox upgrade if map style matters

## Data model (Firestore)
- `users/{userId}`: name, email, photoURL
- `users/{userId}/listRefs/{listId}`: listId, name, ownerId, role, accentColor, updatedAt
- `lists/{listId}`: name, ownerId, members { userId: "viewer" | "editor" }, accentColor
- `lists/{listId}/tasks/{taskId}`: title, notes, dueDate, priority, tags, subtasks, done, status ("todo" | "doing" | "done"), recurrence ("none" | "daily" | "weekly" | "monthly"), location { lat, lng }, assignedTo
- `lists/{listId}/tasks/{taskId}/comments/{commentId}`: text, authorId, authorName, createdAt
- `lists/{listId}/activities/{activityId}`: type, actorId, actorName, taskId, taskTitle, detail, createdAt (newest first, last 60 loaded)
- Keep member IDs on the list document so security rules can check access without extra reads
- Add a lookup collection for "lists shared with me" so the home screen needs one query

## Build order
1. Project setup: Next.js + Tailwind + shadcn/ui, base layout, theme toggle — done
2. Firebase setup: project, Auth pages, protected routes, user profile doc in Firestore — done
3. Firestore data model + security rules (users see only their own lists or lists they are a member of) — done
4. Lists and tasks CRUD with a clean, responsive UI — done
5. Sharing: invite by email, roles (viewer/editor), assignment to a user — done
6. Realtime updates: Firestore live listeners on shared lists and tasks — done
7. Map: pick a location on a task, map view of tasks, "near me" — done
8. PWA: manifest, icons, service worker, offline fallback, install prompt — done
9. Polish: empty states, loading states, error handling, mobile check — done
10. Deploy to GitHub Pages with GitHub Actions (`.github/workflows/deploy-pages.yml`) — done
    - Site is live at https://nikhil-sapdev.github.io/TaskForge/
    - Next: connect a custom domain (optional)
11. Later features: recurring tasks, calendar view, kanban board — done
12. Activity log and task comments — done

## Rules for the build
- Ship each step working before starting the next
- Keep the UI consistent with shadcn/ui and Tailwind tokens
- Test on phone size early
- Watch Firestore read/write counts on Spark so the daily free limit is not hit
- Do not add features from the "later" list until v1 works
