# Web Redesign — Make `web/` Feel Like a Real Jobs Platform

This is the full implementation plan for evolving `web/` from a CRUD demo into a recognisable job board. Companion to `implementation_plan.md` (which covers the backend platform phases). No code is written here — this is a spec.

---

## 1. Goal

> When a first-time visitor lands on `/`, they should know within 3 seconds that this is a job-search product. Within 30 seconds they should have searched, filtered, and clicked into a real role.

Today the app is a navbar + a generic list + a one-shot Apply button. The redesign closes the gap with reference products: **Wellfound**, **Hacker News Who's Hiring**, **Otta**, **Linear's careers** — all of which are dense, fast, opinionated.

---

## 2. Brand promise

Product positioning chosen for this redesign:

> **"A focused job board where you can see exactly what a role pays, who you'd report to, and apply in two clicks."**

Implications baked into the rest of this plan:
- Salary is **always shown** on cards
- Cards are **dense and scannable**, not marketing-heavy
- Apply flow is **single-screen**, optional cover letter
- Aesthetic: **clean / utilitarian** (Linear / Wellfound), not corporate (LinkedIn) or chaotic (Indeed)
- One accent color, generous whitespace, monospace touches for status pills

Working name: **`Roleup`** — placeholder, easy to swap.

---

## 3. Page tree

```
/                               Landing (public)
/jobs                           Browse + filters
/jobs/[id]                      Job detail
/jobs/[id]/apply                Apply (modal route + standalone fallback)
/applications                   My applications (kanban view)
/applications/[id]              Application detail with timeline
/profile                        Edit profile
/notifications                  Inbox of past events
/companies                      (Phase 3) Browse companies
/companies/[slug]               (Phase 3) Company page
/login, /register               Existing — refreshed visuals only
```

### 3.1 Wireframe summaries

**Landing (`/`)**
Hero with one-line value prop, big search box, trending tags, and a strip of "Latest roles" cards. No marketing fluff.

**Jobs (`/jobs`)**
Two-column on desktop, single column on mobile. Sticky filter sidebar: search, role family, level, work mode, salary min, tags. Cards show: company logo + name, title, location, work mode, salary range, level, tags (top 4), posted-when, Apply button (or "Applied" pill if already applied), Save heart.

**Job detail (`/jobs/[id]`)**
Single column, max 720 px wide. Header block (logo, title, company, meta line: location · mode · posted-when · salary · level · type), prominent Apply / Save / Share. Sections: About the role, Requirements, Benefits, About the company, Stack/tags, Posted by.

**Apply flow**
Modal route. Pre-filled with profile data. Fields: full name, email (locked), cover letter (optional), resume URL (Phase 2). Single button: **Apply**.

**My applications (`/applications`)**
Kanban-style read-only board: Submitted · Reviewing · Accepted · Rejected. Cards summarise the role; click → `/applications/[id]`.

**Application detail (`/applications/[id]`)**
Job header (title + company), status timeline (vertical), the cover letter you sent, withdraw button.

**Profile (`/profile`)**
Edit form: name, headline, location, skills (chip input), links (key/value list).

**Notifications (`/notifications`)**
Reverse-chronological list, unread-bold styling, "Mark all read" action.

---

## 4. Data model evolution

### 4.1 New tables

**`companies`** (in `postgres-jobs`)
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `slug` | text unique | URL-safe (`acme-corp`) |
| `name` | text | "Acme" |
| `logo_url` | text nullable | Object-storage URL or external |
| `website` | text nullable | |
| `size` | text nullable | "11–50", "51–200", … |
| `industry` | text nullable | |
| `description_md` | text nullable | Markdown |
| `created_at` | timestamptz |  |

**`saved_jobs`** (in `postgres-jobs`)
| Column | Type | Notes |
|---|---|---|
| `user_id` | uuid | Opaque ref to Auth |
| `job_id` | uuid FK → `jobs.id` cascade | |
| `saved_at` | timestamptz default now() | |
| PK | (`user_id`, `job_id`) | Idempotent |

**`notifications`** (new — in `postgres-auth` or a new `postgres-notifications`; for now, `postgres-auth`)
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `user_id` | uuid | |
| `event_type` | text | mirrors Kafka topic |
| `payload` | jsonb | denormalised display fields |
| `read_at` | timestamptz nullable | |
| `created_at` | timestamptz | |

**`profiles`** (new — in `postgres-auth`)
| Column | Type | Notes |
|---|---|---|
| `user_id` | uuid PK FK → `users.id` cascade | |
| `name` | text nullable | |
| `headline` | text nullable | |
| `location` | text nullable | |
| `skills` | text[] default `'{}'` | |
| `links` | jsonb default `'{}'` | |
| `updated_at` | timestamptz | |

### 4.2 Extend `jobs`
| Column | Type | Notes |
|---|---|---|
| `company_id` | uuid FK → `companies.id` | nullable during migration; backfilled from a temporary `company_name` text |
| `location` | text default `''` | "Remote (US/EU)", "Berlin" |
| `work_mode` | enum (`remote`,`hybrid`,`on_site`) default `'remote'` | |
| `employment_type` | enum (`full_time`,`contract`,`intern`) default `'full_time'` | |
| `level` | enum (`junior`,`mid`,`senior`,`staff`,`principal`) default `'mid'` | |
| `salary_min`, `salary_max` | int nullable | |
| `currency` | char(3) default `'USD'` | ISO-4217 |
| `tags` | text[] default `'{}'` | |
| `description_md` | text default `''` | Replaces plain `description` |
| `requirements_md` | text default `''` | |
| `benefits_md` | text default `''` | |
| `posted_by` | uuid nullable | Who posted (Phase 4) |
| `expires_at` | timestamptz nullable | Auto-archive |
| `status` | enum (`draft`,`published`,`closed`) default `'published'` | |

Indexes: `(status, created_at desc)`, GIN on `tags`, btree on `company_id`, btree on `level`, btree on `work_mode`.

### 4.3 Extend `applications`
| Column | Type | Notes |
|---|---|---|
| `cover_letter` | text default `''` | |
| `resume_url` | text nullable | Phase 2 |
| `withdrew_at` | timestamptz nullable | |

**`application_status_history`** (new) — append-only log
| Column | Type |
|---|---|
| `id` uuid PK | |
| `application_id` uuid FK → `applications.id` cascade | |
| `from_status` text nullable | |
| `to_status` text | |
| `changed_at` timestamptz default now() | |
| `changed_by` uuid nullable | |

### 4.4 Migration order

1. `companies` table
2. `jobs` extension (nullable `company_id` first)
3. Backfill: read seeded `jobs.title` heuristic OR re-seed (preferred)
4. `jobs.company_id` set NOT NULL after backfill
5. `applications` extension
6. `application_status_history` + backfill from existing rows
7. `saved_jobs`
8. `profiles` (auth DB)
9. `notifications` (auth DB)

---

## 5. Backend work breakdown

### 5.1 New / extended endpoints (Jobs service)

```
GET    /jobs                        list + filters
       query: q, role[], level[], mode[], salary_min, tag[], page, sort
GET    /jobs/{id}                   detail (joined with company)
POST   /jobs                        create (Phase 4 — admin/recruiter)
PATCH  /jobs/{id}                   edit / close (Phase 4)

GET    /companies                   list (Phase 3)
GET    /companies/{slug}            detail (Phase 3)

POST   /jobs/{id}/apply             extend body: { cover_letter? }
POST   /jobs/{id}/save              bookmark
DELETE /jobs/{id}/save              un-bookmark
GET    /saved                       my saved jobs

GET    /applications                list (extend with status_history summary)
GET    /applications/{id}           detail (with history)
POST   /applications/{id}/withdraw  (Phase 2)
```

### 5.2 New endpoints (Auth service)

```
GET    /profile                  current user's profile
PUT    /profile                  upsert profile

GET    /notifications            list (paginated)
POST   /notifications/read-all   mark all read
POST   /notifications/{id}/read  mark one read
```

### 5.3 New consumer

**`consumers/notifications/`** — subscribes to `user.registered`, `job.application.submitted`, `job.application.status_changed`. For each event, inserts a row into `notifications` (with denormalised display fields like job title pre-resolved). This is what backs `/notifications`.

### 5.4 Filter implementation

- Client-side filtering only when listings ≤ 200; otherwise push to SQL with parameterised query.
- Plan ahead: build server-side filtering from day 1 to avoid a rewrite.
- Sort options: `newest` (default), `salary_desc`, `relevance` (Phase 4 — full-text).

### 5.5 Schema-driven validation

- Pydantic schemas updated for the extended `JobOut`, `JobCreate`, `ApplicationOut`, `ProfileOut`, `ProfileIn`, `NotificationOut`.
- New event payloads if needed (e.g. `application.withdrawn` if Phase 2 withdraw flow lands).

### 5.6 Seeds (replace existing 5 jobs)

12–15 jobs across 5–7 companies, with realistic titles, salary ranges, locations, mix of remote/hybrid/onsite, varied levels and tags. Seed companies first, then jobs.

Examples:
- Acme · Backend Engineer · Remote (US/EU) · $120k–160k · Senior · Python/Postgres/Kafka
- Globex · Frontend Engineer · Berlin (Hybrid) · €70k–95k · Mid · React/TypeScript
- Hooli · Staff ML Engineer · San Francisco · $220k–280k · Staff · PyTorch/AWS
- Initech · Data Engineer · Remote · $110k–140k · Mid · dbt/Snowflake/Airflow
- Pied Piper · Platform Engineer · London · £90k–120k · Senior · Kubernetes/Go
- Soylent · Senior Backend Engineer · Lisbon · €60k–80k · Senior · Node/Postgres
- (etc.)

### 5.7 Files touched

```
services/jobs/
  alembic/versions/0003_companies.py            NEW
  alembic/versions/0004_extend_jobs.py          NEW
  alembic/versions/0005_extend_applications.py  NEW
  alembic/versions/0006_status_history.py       NEW
  alembic/versions/0007_saved_jobs.py           NEW
  app/models/{company,saved_job,status_history}.py  NEW
  app/models/{job,application}.py               edit
  app/schemas/jobs.py                           edit (rich Pydantic models)
  app/routers/jobs.py                           edit (filters, detail join)
  app/routers/applications.py                   edit (cover letter, history)
  app/routers/saved.py                          NEW
  app/routers/companies.py                      NEW (Phase 3)

services/auth/
  alembic/versions/0003_profiles.py             NEW
  alembic/versions/0004_notifications.py        NEW
  app/models/{profile,notification}.py          NEW
  app/routers/profile.py                        NEW
  app/routers/notifications.py                  NEW

consumers/notifications/                        NEW
  __main__.py                                   reads Kafka, writes rows

scripts/
  seed_jobs.py                                  rewrite (companies + 12 jobs)
```

---

## 6. Frontend work breakdown

### 6.1 New pages
```
web/app/
  page.tsx                          rewrite — landing
  jobs/
    page.tsx                        rewrite — filters + cards
    [id]/page.tsx                   NEW — detail
    [id]/apply/page.tsx             NEW — modal route
  applications/
    page.tsx                        rewrite — kanban
    [id]/page.tsx                   NEW — detail with timeline
  profile/page.tsx                  NEW
  notifications/page.tsx            NEW
  companies/                        Phase 3
    page.tsx
    [slug]/page.tsx
```

### 6.2 New components
```
web/components/
  jobs/
    JobCard.tsx                     dense card with all fields
    JobFilters.tsx                  sticky sidebar (mobile drawer)
    JobMetaLine.tsx                 location · mode · salary · level
    SalaryBadge.tsx
    TagChips.tsx
    SavedHeartButton.tsx
  applications/
    ApplicationKanban.tsx
    StatusTimeline.tsx
    StatusPill.tsx                  one place for status colours
  profile/
    SkillsInput.tsx                 chip input
    LinksInput.tsx
  notifications/
    NotificationItem.tsx
    NotificationsBell.tsx           navbar dropdown badge
  ui/
    Button.tsx, Input.tsx, Textarea.tsx, Select.tsx, Modal.tsx, Skeleton.tsx,
    EmptyState.tsx, ErrorState.tsx, Markdown.tsx
  layout/
    AuthedLayout.tsx                wraps protected routes
    Hero.tsx                        landing hero
    SearchBar.tsx                   landing + jobs
```

### 6.3 New lib modules
```
web/lib/
  api.ts                            extend with new endpoints + filter encoder
  auth.ts                           extend with profile cache
  filters.ts                        URL ↔ filter object serialiser
  format.ts                         salary, dates, work-mode labels
  validation.ts                     Zod schemas
  ws.ts                             extend: invalidate query keys per event
  config.ts                         (no change)
```

### 6.4 URL state for filters
Filters live in the URL query string (`/jobs?role=backend&level=senior&mode=remote&min=100`) — shareable, back-button-friendly, restorable. Use `URLSearchParams` + a small `filters.ts` codec; Next.js `useSearchParams` reads them.

### 6.5 Real-time wiring (revisited)

`NotificationBridge` already receives every event. In addition to firing toasts, it should:
- `user.registered` → no-op
- `job.application.submitted` → invalidate `["applications"]`, optimistic insert removed if matching
- `job.application.status_changed` → `setQueryData(["applications"], …)` to flip the status pill in place; show toast

### 6.6 Markdown rendering
Use `react-markdown` + `rehype-sanitize` + `remark-gfm`. Render `description_md`, `requirements_md`, `benefits_md`, `companies.description_md`. No raw HTML, no embedded scripts.

### 6.7 Visual design tokens

**Colors** (Tailwind v4 `@theme` extensions):
- `--color-accent` `emerald-600` (primary action)
- `--color-accent-fg` white / zinc-50
- Status palette: `submitted=zinc-500`, `reviewing=blue-600`, `accepted=emerald-600`, `rejected=red-600`
- Backgrounds: continue with zinc-50 / black; cards on zinc-50 use white

**Typography**:
- Headings: Geist 600 weight
- Body: Geist 400, 15-16 px
- Mono: Geist Mono for status pills, salary numbers, IDs

**Spacing**:
- Card padding: `p-5`
- Card row gap: `gap-3`
- Section spacing: `space-y-6` between content blocks

**Iconography**:
- `lucide-react` (consistent, tree-shakable)
- Heart (save), Bookmark, MapPin, Briefcase, DollarSign, Clock, ChevronDown

**Motion**:
- Framer Motion only where it adds clarity (status pill colour change, save heart, modal open).
- Default to CSS transitions (`transition-colors`, `transition-transform`).

### 6.8 Accessibility checklist
- All inputs have `<label>`s
- Focus-visible rings on all interactive elements
- Toasts use `role="status"` (live region)
- Modal traps focus, returns focus on close
- Status pills have non-color cues (icon)

---

## 7. Phased delivery

### Phase 1 — "Looks like a jobs platform" (2 days)

**Deliverables**
- `companies` + extended `jobs` schema, migrations applied
- 12 seeded jobs across 6 companies
- New `JobCard` with company, location, mode, salary, level, tags
- `JobFilters` sidebar (search + role + level + work mode + salary min)
- URL-state filtering
- `/jobs/[id]` detail page with markdown rendering
- Updated navbar (logo + product name)
- Accent color + status palette wired in

**Acceptance criteria**
- Open `/jobs`: see 12+ rich cards
- Filter by "Senior" + "Remote": list narrows; URL reflects state
- Click any card: see full detail page with description / requirements / benefits / company block
- Apply still works end-to-end (now with optional cover letter field added in Phase 2)

### Phase 2 — Apply flow & application detail (1.5 days)

**Deliverables**
- Apply modal route with cover letter
- `applications` extension + `application_status_history` table
- `/applications` kanban view
- `/applications/[id]` with status timeline
- Status pill component used everywhere
- Save / bookmark mechanism (button + `/saved` page)

**Acceptance criteria**
- From `/jobs/[id]`, clicking Apply opens a modal pre-filled with profile data
- Submitting saves cover letter + creates application + emits event
- `/applications` shows kanban; live status updates reflect in place via WebSocket
- Click an application card → see timeline of status changes

### Phase 3 — Profile, notifications, companies (1.5 days)

**Deliverables**
- `profiles` table + `/profile` page (read/write)
- `notifications` table + new `consumers/notifications` worker
- `/notifications` inbox + bell dropdown in navbar
- `companies` listing + `/companies/[slug]` page
- Empty / error states across the app
- Landing page (`/`) with hero + featured jobs

**Acceptance criteria**
- New register → prompt to complete profile (skip allowed)
- Apply pre-fills name from profile
- After 3 events, `/notifications` shows 3 entries; bell shows red dot when unread
- `/companies/acme-corp` shows logo, description, all open roles

### Phase 4 — Two-sided / "Post a job" (later, big)

Not in scope for this redesign. Captured in §11.

---

## 8. Risks & trade-offs

| Risk | Mitigation |
|---|---|
| Schema migrations on a populated DB | Migrations are additive (new columns nullable, defaults populated). `company_id` made NOT NULL only after backfill. |
| Markdown XSS | `rehype-sanitize` with strict allowlist; never render raw HTML from API. |
| Filter perf as listings grow | Server-side filtering from day 1; URL-state filters limit cardinality. |
| WebSocket fan-out duplication | Each replica still uses Redis pub/sub; events processed once per browser tab. |
| Optimistic UI rollback ambiguity | Use TanStack Query `onMutate` + `onError` snapshot/rollback pattern; always show toast on rollback so users know. |
| Profile sprawl | Bound the schema now (name/headline/location/skills/links); resist adding fields without a clear UI need. |
| Salary as int | Store min/max as **integer cents or whole units in stated currency**; never multi-currency in one row. Display layer formats. |
| Notifications table growth | Add a TTL/pruning job in Phase 3 (delete read > 90 days). |

---

## 9. Effort estimate

| Phase | Scope | Effort |
|---|---|---|
| 1 | Looks like a jobs platform | 2 d |
| 2 | Apply flow + applications | 1.5 d |
| 3 | Profile + notifications + companies | 1.5 d |
| **Total to "feels like a product"** | | **5 d** |
| 4 | Post-a-job + recruiter portal (deferred) | 4–5 d |

Two devs in parallel (one backend, one frontend) ≈ 3 days for Phases 1–3.

---

## 10. Definition of done

A new user can:
1. Land on `/`, see the value prop, search for "python", click a result
2. See the role with company, location, salary, requirements, benefits
3. Click Apply, fill an optional cover letter, submit — get a confirmation toast
4. Open `/applications`, see the application in the Submitted column
5. Receive a real-time toast and in-place status update when admin moves it to Reviewing
6. Visit `/profile`, fill in name + skills + links — saved
7. Click the bell, see a list of past notifications including the welcome event

All without seeing the word "Loading…" — only skeletons. All without a single 401 surfacing to the user — silent refresh kicks in. All within a coherent visual identity.

---

## 11. Out of scope (future work)

- **Recruiter / company portal** — post jobs, manage applicants
- **Resume upload + parsing** — needs object storage + permissions model
- **Search ranking + "Jobs for you"** — full-text + ML
- **Email job alerts** — periodic email digest
- **Messaging** between candidate and company
- **Calendar / interview scheduling**
- **Analytics dashboards** for candidates ("your application is in the top 20%")
- **Pricing / billing** for companies (this becomes a SaaS)
- **Real-time typing indicators** in WebSocket
- **i18n** — strings are English-only

---

## 12. Open questions

1. **Naming** — "Roleup" placeholder OK, or pick something now?
2. **Single accent color** — emerald-600 the choice? Alternatives: indigo-600, rose-600.
3. **Cover letter required or optional?** — Plan says optional (lower friction). Confirm.
4. **Resume upload** — defer to a real object store, or accept a public URL string for v1?
5. **Notifications storage** — keep in `postgres-auth` or carve out a 3rd DB? Plan says auth DB for now.
6. **Companies as standalone domain** — split into a `services/companies` microservice eventually, or keep co-located in Jobs? Plan keeps in Jobs.
7. **Public vs authed jobs list** — should `/jobs` be browsable without an account? Plan says yes (auth required only to apply).

---

## 13. What to ship first (if budget = 1 day)

1. Companies table + extended jobs schema + migrations
2. Re-seed: 12 jobs across 6 companies with realistic data
3. Redesigned `JobCard` with all the new fields
4. Filter sidebar (client-side; URL-state)
5. `/jobs/[id]` detail page

After day 1, the product looks and feels like a jobs board — the rest of the phases iterate from a much stronger base.
