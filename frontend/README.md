# Tripwise frontend (Milestone 2)

Next.js 16 App Router frontend for the travel planning and booking platform. All data comes from the
NestJS backend in `../backend`; the frontend never talks to the database.

## Setup

Requirements: Node.js 20+, and the backend running on `http://localhost:3000` (see the root README).

```bash
cd frontend
npm ci
cp .env.example .env.local     # Windows PowerShell: Copy-Item .env.example .env.local
npm run dev -- --port 3001
```

Open http://localhost:3001. Production build: `npm run build && npm start -- --port 3001`.

| Variable (`frontend/.env.local`) | What it is |
| --- | --- |
| `BACKEND_API_URL` | The NestJS API, default `http://localhost:3000/api`. Used by Server Components and by the `/api/*` rewrite. |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe **test** publishable key (`pk_test_...`) for the checkout. |

The backend's `FRONTEND_URL` should be `http://localhost:3001`. Never put Stripe secret keys, database
credentials or other secrets in the frontend.

### How the frontend talks to the backend

- **Browser → `/api/*` → backend.** `next.config.ts` forwards `/api/*` to `BACKEND_API_URL`, so the
  browser only talks to the frontend's own origin. The backend's httpOnly session cookies are therefore
  first-party and no CORS is involved. Client Components call `api()` from `src/lib/api.ts`.
- **Server Components** call the backend directly: `serverApi()` (`src/lib/server-api.ts`) forwards the
  user's session cookie for private pages; `publicApi()` (`src/lib/itinerary-server.ts`) sends no cookie,
  so public pages can be cached (ISR).
- **Authorization stays in the backend.** `src/proxy.ts` sends guests away from private areas and
  `requireUser()` checks the role on the server, but every request is checked again by the API.
- **Payments:** the card form is Stripe Elements; a booking is confirmed only when the backend receives
  Stripe's webhook (`stripe listen --forward-to localhost:3000/api/payments/webhook` locally).

## Pages

| Area | Pages | Owner |
| --- | --- | --- |
| Accounts | `/register`, `/login`, `/account` (profile, preferences), `/account/password` (also the forced change after an admin reset), `/account/delete` | P1 |
| Admin console | `/admin` overview, `/admin/accounts`, `/admin/moderators/new`, `/admin/providers`, `/admin/bookings`, `/admin/audit-logs` | P1 |
| Flights | `/flights` search, `/flights/[id]`, `/flights/checkout`, `/flights/bookings`, `/flights/bookings/[id]` | P2 |
| Hotels | `/`, `/hotels` search, `/hotels/[id]`, `/hotels/[id]/book`, `/my-reservations`, `/my-reservations/[id]` (cancel, review) | P3 |
| Payments and shared pieces | `/payments/[id]` status and retry, `/refunds/[id]`, `/notifications` and the header bell, report button, image uploader, `/admin/reports` moderation queue | P4 |
| Itineraries | `/itineraries`, `/itineraries/new`, `/itineraries/[id]` editor, `/itineraries/[id]/budget`, `/itineraries/[id]/travel`, `/itineraries/explore`, `/itineraries/public/[id]` | P5 |
| Blog | `/blog`, `/blog/[id]`, `/blog/authors/[id]`, `/blog/mine`, `/blog/new`, `/blog/[id]/edit` | P6 |
| Moderator dashboards | `/moderator/airline/*`, `/moderator/hotel/*` (moderators land here after login) | P7 |

## Rendering strategy (section 9)

| Page | Strategy | Why |
| --- | --- | --- |
| Published blog post `/blog/[id]` | **ISR** (revalidate 60 s) + Client Component for likes/comments | Public, read far more than written, should be fast and indexable. Drafts and hidden posts are never cached: the cookie-less request gets 404 and the author's browser loads them with the session. |
| Public author page `/blog/authors/[id]` | **ISR** (60 s) | Public profile that changes rarely. |
| Public itinerary `/itineraries/public/[id]` | **ISR** (60 s) | Same reasons as a published post. |
| Blog listing and search `/blog` | **Dynamic SSR** | Depends on the query string and must be fresh; still server-rendered for SEO. |
| Public itinerary search `/itineraries/explore` | **Dynamic SSR** | Query-dependent results. |
| Flight and hotel search `/flights`, `/hotels` | **Dynamic SSR** | Prices and availability change all the time; filters, sorting and paging are in the URL. |
| Home `/` | **ISR** (5 min) | Same for every visitor; shows the top-rated stays. |
| My reservations `/my-reservations`, account pages | **Dynamic SSR** | Private, per-user data read on the server with the session cookie; never cached. |
| Booking flows (`/hotels/[id]/book`, `/flights/checkout`) and booking details | **Dynamic route + Client Components** | Holds with a countdown, guest/passenger forms and the Stripe card form all need the browser; nothing is cached. |
| Private itineraries `/itineraries`, `/itineraries/[id]` | **Dynamic SSR** | Private data read on the server with the session cookie. |
| Blog editor and drafts, itinerary editor | **Dynamic SSR + Client Components** | Session checked on the server; editing needs browser interactivity. |
| Admin and moderator dashboards | **Dynamic SSR** | Private, role-restricted, always current. Actions are small Client Components followed by `router.refresh()`. |
| Likes, comments, checkout form, notifications bell | **Client Components** | Browser-side interactivity only. |
| `/register`, `/login`, `/not-allowed` | **Static** | Same for everyone; the forms are Client Components. |

Public pages export `metadata` / `generateMetadata` (title, description, Open Graph) for SEO.

## Demo accounts

After `npm run seed:demo` in `backend/` (password `Demo@12345`): `traveler1@demo.travel`,
`traveler2@demo.travel`, `hotel1.moderator@demo.travel`, `ms.moderator@demo.travel`. The admin is
`ADMIN_EMAIL` / `ADMIN_PASSWORD` from `backend/.env`. Stripe test card: `4242 4242 4242 4242`, any
future date, any CVC.
