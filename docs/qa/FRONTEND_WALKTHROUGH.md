# Frontend walkthrough: every role (Milestone 2)

How to demo the website, role by role, and the result of the final check on 11 Dec 2026.

**Run it:** backend `cd backend && npm run start:dev` (port 3000), frontend `cd frontend && npm install && npm run dev -- --port 3001`,
then open http://localhost:3001. The frontend calls the API on its own origin (`/api/*` is proxied to the backend).

**Demo accounts** (after `npm run seed:demo` in `backend/`, password `Demo@12345`): `traveler1@demo.travel`,
`hotel1.moderator@demo.travel`, `ms.moderator@demo.travel`. Admin: the seeded `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

## 1. Guest

| Step | Page | Expect | 11 Dec |
| --- | --- | --- | --- |
| 1.1 | `/` and `/hotels` | Hotel search | ✅ |
| 1.2 | `/hotels/{id}` | Hotel details, policies, rooms | ✅ |
| 1.3 | `/flights` | Flight search and results | ✅ after fix #1 below |
| 1.4 | `/itineraries/explore` | Public itineraries search | ✅ |
| 1.5 | `/blog`, `/blog?tag=…`, `/blog?q=…` | Posts, tag filter, search | ✅ |
| 1.6 | `/register`, `/login` | Account forms | ✅ |
| 1.7 | `/blog/mine`, `/account`, `/my-reservations` | Redirect to `/login?next=…` | ✅ |

## 2. Traveler

| Step | Page | Expect | 11 Dec |
| --- | --- | --- | --- |
| 2.1 | `/account` | Profile, change password, delete account | ✅ |
| 2.2 | `/my-reservations` | Upcoming / past / cancelled stays | ✅ |
| 2.3 | `/flights/bookings` | Flight booking history | ✅ |
| 2.4 | `/itineraries`, `/itineraries/new` | My itineraries, create | ✅ |
| 2.5 | `/blog/new` → publish | Post appears on `/blog` | ✅ |
| 2.6 | `/blog/{id}` | Like (counts once), comment, edit/delete own comment, report | ✅ |
| 2.7 | `/blog/{id}/edit` | Tags (max 5), draft/publish, images, attach itinerary | ✅ |
| 2.8 | `/blog/mine`, `/blog/authors/{id}` | Drafts listed for the owner only; author page | ✅ |
| 2.9 | `/admin` | 403 "This page is not available for your account" | ✅ |
| 2.10 | Hotel / flight checkout | Needs Stripe test keys (`STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`) | ⏳ not run locally |

## 3. Moderators and admin

| Step | Page | Expect | 11 Dec |
| --- | --- | --- | --- |
| 3.1 | `/moderator/hotel`, `/moderator/airline` | P7 dashboards | ⏳ not on `develop` yet (404) |
| 3.2 | `/admin/*` (accounts, moderators, providers, bookings, audit logs) | P1 admin console | ⏳ not run: needs the Atlas admin login |
| 3.3 | Notifications bell, reports queue, image uploader (P4) | Shared pieces | ⏳ P4 branch not merged yet |

## Bugs found on 11 Dec

1. **`/flights` crashed with a server error, and itinerary flight results were always empty.** The backend returns
   `{ data, page, limit, total }` for `/airports` and flight search (GEN-05), but `flights/page.tsx`, `flights/api.ts`
   and `itineraries/[id]/travel/travel-search.tsx` read `.items`. Fixed on branch `fix/P6-flights-data-shape`.

## Known limitation

- The blog like button can't show "you already liked this" after a reload, because the post page response has no
  `likedByMe` field. Liking twice still counts once (BLG-06).
