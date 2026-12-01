# Route 53 Clone

A working clone of the **Amazon Route 53 console**. It covers hosted zones and DNS records end to end, with a FastAPI + SQLite backend and a Next.js (TypeScript) frontend. The goal is to recreate the Route 53 user experience and workflows. It doesn't resolve real DNS.

> This is a demo project. It isn't affiliated with Amazon Web Services. The sign-in is mocked, so never enter real AWS credentials.

**Demo login:** account `demo`, IAM user `admin`, password `route53demo` (pre-filled on the sign-in page).

**Live demo:** https://route53-clone-8mo9.onrender.com (free tier: the first load after idle can take ~1 minute while it wakes up) · [![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/Smoothy123/route53-clone)

---

## Screenshots

[![Hosted zone records with the record details split panel](docs/screenshots/06-hosted-zone-records.png)](docs/screenshots/06-hosted-zone-records.png)
<sub><b>Hosted zone records, filters and the record details split panel</b></sub>

<table>
<tr>
<td width="50%" valign="top"><a href="docs/screenshots/02-dashboard.png"><img src="docs/screenshots/02-dashboard.png" alt="Dashboard"></a><br><sub><b>Dashboard</b></sub></td>
<td width="50%" valign="top"><a href="docs/screenshots/03-hosted-zones.png"><img src="docs/screenshots/03-hosted-zones.png" alt="Hosted zones list with the details split panel"></a><br><sub><b>Hosted zones list with the details split panel</b></sub></td>
</tr>
<tr>
<td width="50%" valign="top"><a href="docs/screenshots/05-create-hosted-zone.png"><img src="docs/screenshots/05-create-hosted-zone.png" alt="Create hosted zone"></a><br><sub><b>Create hosted zone</b></sub></td>
<td width="50%" valign="top"><a href="docs/screenshots/08-create-record.png"><img src="docs/screenshots/08-create-record.png" alt="Quick create record"></a><br><sub><b>Quick create record</b></sub></td>
</tr>
<tr>
<td width="50%" valign="top"><a href="docs/screenshots/07-edit-record.png"><img src="docs/screenshots/07-edit-record.png" alt="Inline record editing in the split panel"></a><br><sub><b>Inline record editing in the split panel</b></sub></td>
<td width="50%" valign="top"><a href="docs/screenshots/09-import-zone-file.png"><img src="docs/screenshots/09-import-zone-file.png" alt="BIND zone-file import with live preview"></a><br><sub><b>BIND zone-file import with live preview</b></sub></td>
</tr>
<tr>
<td width="50%" valign="top"><a href="docs/screenshots/04-delete-hosted-zone.png"><img src="docs/screenshots/04-delete-hosted-zone.png" alt="Delete hosted zone confirmation"></a><br><sub><b>Delete hosted zone confirmation</b></sub></td>
<td width="50%" valign="top"><a href="docs/screenshots/10-notifications.png"><img src="docs/screenshots/10-notifications.png" alt="Notifications dropdown"></a><br><sub><b>Notifications dropdown</b></sub></td>
</tr>
<tr>
<td width="50%" valign="top"><a href="docs/screenshots/11-dark-mode.png"><img src="docs/screenshots/11-dark-mode.png" alt="Dark mode"></a><br><sub><b>Dark mode</b></sub></td>
<td width="50%" valign="top"><a href="docs/screenshots/01-login.png"><img src="docs/screenshots/01-login.png" alt="Mocked IAM sign-in"></a><br><sub><b>Mocked IAM sign-in</b></sub></td>
</tr>
</table>

---

## Features

| Area | What works |
| --- | --- |
| **Auth (mocked)** | IAM-style sign-in (account ID/alias + username + password), server-side sessions in SQLite, an httpOnly cookie, session persistence across reloads (7 days), sign out from the account menu, and route protection through Next.js middleware |
| **Hosted zones** | List with server-side search, sorting and pagination; multi-select; details split panel; create (public/private with VPC, Standard/Advanced tier, tags); edit (description, tags); upgrade tier; delete with typed `delete` confirmation (blocked while non-default records exist, like Route 53); bulk delete |
| **DNS records** | A, AAAA, CAA, CNAME, DS, HTTPS, MX, NAPTR, NS, PTR, SPF, SRV, SSHFP, SVCB, TLSA, TXT (plus the default SOA/NS). Quick create of several records in one atomic batch; inline edit in the split panel; delete one or many; search; filter by type, routing policy and alias; sort; paginate |
| **Route 53 rules** | Per-type value validation, CNAME-at-apex and CNAME-coexistence checks, duplicate detection, routing policies (simple, weighted, latency, failover, geolocation, multivalue, IP-based, geoproximity) with set identifiers, alias records, record protection, and undeletable apex SOA/NS |
| **Console UX** | AWS console header (unified search with Option+S, notifications, settings, region and account menus), side navigation, breadcrumbs, split panels, Info help panel, flashbar notifications, modals, table preferences (page size, columns, wrap, striped, density) |
| **Placeholders** | Health checks, Profiles, Global/VPC Resolver, Domains, CIDR collections and Traffic flow show "Coming soon" pages. The Dashboard is fully built |
| **Bonus** | BIND zone-file import with live preview; export as BIND or JSON; dark mode (plus compact density); keyboard shortcuts; bulk operations; change history; a "Test record" DNS answer simulator; query-logging config |

### Keyboard shortcuts

| Keys | Action |
| --- | --- |
| `Option/Alt + S` | Focus console search (it finds features and hosted zones) |
| `?` | Show shortcuts |
| `g` then `d` / `g` then `h` | Go to Dashboard / Hosted zones |
| `c` | Create (hosted zone or record) on list pages |
| `r` | Refresh the table |
| `/` | Focus the table filter |
| `Delete` / `Backspace` | Delete the selected items |

---

## Tech stack

- **Frontend:** Next.js 15 (App Router, TypeScript) and [Cloudscape Design System](https://cloudscape.design), the open-source design system behind the AWS console. It's re-themed with design tokens to match the current Route 53 look (near-black primary buttons, 1px outlines, tighter radii, light and dark modes).
- **Backend:** FastAPI, SQLAlchemy 2.0 and Pydantic v2, with dnspython for zone-file parsing.
- **Database:** SQLite (WAL mode, foreign keys on).

---

## Setup

Prerequisites: Python 3.11 or later and Node.js 18.18 or later (20 LTS recommended).

### 1. Backend (port 8000)

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

On first start it creates `backend/route53.db` and seeds the demo account and four sample zones. Interactive API docs are at <http://localhost:8000/api/docs>.

Run the tests:

```bash
cd backend && python -m pytest -q
```

### 2. Frontend (port 3000)

```bash
cd frontend
npm install
BACKEND_URL=http://127.0.0.1:8000 npm run dev
```

Open <http://localhost:3000> and sign in with the pre-filled demo credentials.

### 3. Or run everything in one container

```bash
docker build -t route53-clone .
docker run -p 3000:3000 route53-clone
```

### Configuration

| Variable | Where | Default | Purpose |
| --- | --- | --- | --- |
| `BACKEND_URL` | frontend (build and runtime) | `http://127.0.0.1:8000` | Where Next.js proxies `/api/*` |
| `DATABASE_URL` | backend | `sqlite:///backend/route53.db` | SQLAlchemy URL |
| `SEED_DEMO_DATA` | backend | `true` | Seed the demo account and zones into an empty DB |
| `COOKIE_SECURE` | backend | `false` | Mark the session cookie `Secure` (use `true` behind HTTPS) |
| `SESSION_TTL_HOURS` | backend | `168` | Session lifetime |
| `CORS_ORIGINS` | backend | `http://localhost:3000` | Only needed if the API is called cross-origin |

---

## Deployment

The repository deploys as **one free Docker web service**. Next.js listens on the public port and proxies `/api/*` to FastAPI on `127.0.0.1:8000` inside the same container (`Dockerfile`, `docker-start.sh`).

- **Render (free):** Dashboard → **New → Blueprint** → select this repo. `render.yaml` defines the service.
- Any other container host (Koyeb, Fly.io, Railway, Hugging Face Spaces) works the same way: build the root `Dockerfile` and expose port 3000.

Free tiers usually have an ephemeral disk, so the SQLite file resets when the service redeploys or sleeps, and the app re-seeds the demo data on boot. To keep data, mount a persistent volume at `/app/data`.

---

## Architecture

```
Browser ──► Next.js (App Router, Cloudscape UI)
              │  middleware.ts: redirects to /login when there's no session cookie
              │  next.config.ts rewrites: /api/*  ──►  FastAPI
              ▼
           FastAPI ──► routers (auth, hosted_zones, records, misc)
              │            │
              │            ▼
              │        services/  (business rules: validation, records, zonefile, ids)
              ▼
           SQLAlchemy ORM ──► SQLite
```

- **Same-origin API proxy.** The browser only talks to the Next.js origin, and Next rewrites `/api/*` to FastAPI. The session cookie stays first-party and httpOnly, with no CORS in any environment.
- **Thin routers, rich services.** Route 53 rules live in `backend/app/services` and aren't tied to HTTP, so the REST API, the zone-file importer and the demo seed all go through the same validation.
- **Route 53-style errors.** Errors are returned as `{"code": "InvalidChangeBatch", "message": "..."}` with codes modelled on the real API (`HostedZoneNotEmpty`, `InvalidDomainName`, `NoSuchHostedZone`, ...). Batch errors include the failing record's `index` so the form can highlight it.
- **Atomic change batches.** Creating several records, deleting several records, or importing a zone file either fully succeeds or changes nothing, like `ChangeResourceRecordSets`.
- **Frontend structure.**
  - `app/(console)` holds the authenticated console. `ConsoleShell` renders the header, footer and global shortcuts, and every page renders `ConsolePage` (a Cloudscape `AppLayoutToolbar` with navigation, breadcrumbs, the help panel, the split panel and flash notifications).
  - `lib/` holds the API client, shared types, and the auth, flash and preferences contexts. It also has the `useServerTable` hook (debounced server-side search, sorting and pagination) and the record form model.
  - `components/` holds reusable pieces: `RecordsTable`, `RecordFields`, `RecordSplitPanel`, the modals, `TablePreferences` and `TagsEditor`.

```
backend/
  app/
    main.py            FastAPI app, error handlers, lifespan (create tables + seed)
    models.py          SQLAlchemy models
    schemas.py         Pydantic request/response models
    security.py        password hashing (PBKDF2), sessions, auth dependency
    routers/           auth.py, hosted_zones.py, records.py, misc.py
    services/          validation.py, records.py, zonefile.py, ids.py
    seed.py            demo account, zones, records, notifications
  tests/               pytest API tests
frontend/
  app/                 login/, (console)/dashboard, hostedzones/..., [...slug] (coming soon)
  components/          console chrome + feature components
  lib/                 api client, types, contexts, hooks, theme
  middleware.ts        auth redirect
```

---

## Database schema

Entity-relationship diagram (rendered by GitHub from Mermaid). `PK` = primary key, `FK` = foreign key, `UK` = unique; every foreign key cascades on delete.

```mermaid
erDiagram
    accounts ||--o{ users : "has"
    accounts ||--o{ hosted_zones : "owns"
    accounts ||--o{ notifications : "receives"
    users ||--o{ sessions : "signs in with"
    hosted_zones ||--o{ records : "contains"
    hosted_zones ||--o{ hosted_zone_tags : "tagged with"
    hosted_zones ||--o{ change_log : "audited by"

    accounts {
        string id PK "12-digit account ID"
        string alias UK "account alias"
        string name
        datetime created_at
    }
    users {
        int id PK
        string account_id FK "UNIQUE with username"
        string username
        string password_hash "PBKDF2-SHA256"
        string role
        string email
        datetime created_at
    }
    sessions {
        string token PK "random, sent as httpOnly cookie"
        int user_id FK
        datetime created_at
        datetime expires_at
    }
    notifications {
        int id PK
        string account_id FK
        string source
        string title
        string resource
        string status
        bool read
        datetime created_at
    }
    hosted_zones {
        string id PK "Z + 20 chars"
        string account_id FK
        string name "normalized, no trailing dot"
        string description
        string type "public | private"
        string tier "standard | advanced"
        string vpc_region "private zones only"
        string vpc_id "private zones only"
        string query_logging_arn
        string caller_reference
        string created_by
        datetime created_at
        datetime updated_at
    }
    hosted_zone_tags {
        int id PK
        string zone_id FK "UNIQUE with key"
        string key
        string value
    }
    records {
        string id PK "R + 15 chars"
        string zone_id FK "INDEX zone_id, name, type"
        string name "FQDN"
        string type "A, AAAA, CNAME, MX, TXT, ..."
        int ttl "NULL for alias records"
        json values "list of record values"
        bool alias
        json alias_target "dns_name, hosted_zone_id, evaluate_target_health"
        string routing_policy "simple, weighted, latency, ..."
        string set_identifier "Record ID for non-simple routing"
        int weight
        string region
        string failover "PRIMARY | SECONDARY"
        string geolocation
        string health_check_id
        bool protected "record protection"
        bool is_default "apex SOA / NS"
        datetime created_at
        datetime updated_at
    }
    change_log {
        int id PK
        string change_id "groups one change batch"
        string zone_id FK
        string action "CREATE | UPSERT | DELETE"
        string record_name
        string record_type
        json details "values, TTL, before-image"
        string performed_by
        datetime created_at
    }
```

<details>
<summary>Plain-text version</summary>

```
accounts (id PK [12-digit], alias UNIQUE, name, created_at)
   │1
   ├──< users (id PK, account_id FK, username, password_hash, role, email, created_at)
   │          UNIQUE(account_id, username)
   │             │1
   │             └──< sessions (token PK, user_id FK, created_at, expires_at)
   │
   ├──< notifications (id PK, account_id FK, source, title, resource, status, read, created_at)
   │
   └──< hosted_zones (id PK "Z…", account_id FK, name, description, type[public|private],
                      tier[standard|advanced], vpc_region, vpc_id, query_logging_arn,
                      caller_reference, created_by, created_at, updated_at)
            │1
            ├──< hosted_zone_tags (id PK, zone_id FK, key, value)  UNIQUE(zone_id, key)
            ├──< records (id PK "R…", zone_id FK, name [FQDN], type, ttl NULL-for-alias,
            │             values JSON[], alias, alias_target JSON, routing_policy,
            │             set_identifier, weight, region, failover, geolocation,
            │             health_check_id, protected, is_default, created_at, updated_at)
            │             INDEX(zone_id, name, type)
            └──< change_log (id PK, change_id, zone_id FK, action[CREATE|UPSERT|DELETE],
                             record_name, record_type, details JSON, performed_by, created_at)
```

</details>

Design notes:

- A **record** row is a Route 53 *resource record set* (name + type [+ set identifier]) with a JSON list of values, which mirrors how Route 53 models data.
- All child tables use `ON DELETE CASCADE`. Deleting a zone removes its records, tags and history.
- `is_default` marks the SOA and apex NS records created with the zone, which can be edited but not deleted.
- Hosted zones are scoped to an account, so the schema supports multiple tenants. The demo seeds one.

---

## API overview

All endpoints are under `/api` and need a session (cookie `r53_session` or `Authorization: Bearer <token>`), except login and health. The full OpenAPI spec is at `/api/docs`.

| Method | Path | Description |
| --- | --- | --- |
| POST | `/api/auth/login` | `{account, username, password}` → sets the session cookie |
| POST | `/api/auth/logout` | Ends the session |
| GET | `/api/auth/me` | Current user and account |
| GET | `/api/hostedzones` | List. Query: `search`, `type`, `tier`, `sort_by`, `sort_dir`, `page`, `page_size` |
| POST | `/api/hostedzones` | Create `{name, description, type, tier, vpc_region?, vpc_id?, tags[]}` (creates NS and SOA) |
| GET | `/api/hostedzones/{id}` | Details incl. name servers, record count, tags |
| PATCH | `/api/hostedzones/{id}` | Update `{description?, tier?, tags?, query_logging_arn?}` |
| DELETE | `/api/hostedzones/{id}` | Delete (400 `HostedZoneNotEmpty` if non-default records exist) |
| POST | `/api/hostedzones/batch-delete` | Bulk delete `{ids[]}` → `{succeeded[], failed[]}` |
| GET | `/api/hostedzones/{id}/records` | List. Query: `search`, `type` (repeatable), `routing_policy` (repeatable), `alias=yes\|no`, `sort_by`, `sort_dir`, `page`, `page_size` |
| POST | `/api/hostedzones/{id}/records` | Atomic batch create `{records: RecordIn[]}` |
| GET / PUT / DELETE | `/api/hostedzones/{id}/records/{recordId}` | Read / replace / delete one record |
| POST | `/api/hostedzones/{id}/records/batch-delete` | Atomic bulk delete `{ids[]}` |
| POST | `/api/hostedzones/{id}/records/protection` | `{ids[], protected}` |
| POST | `/api/hostedzones/{id}/zonefile/preview` | Parse BIND text → `{records, skipped, errors}` |
| POST | `/api/hostedzones/{id}/zonefile/import` | Import BIND text (fails if any record exists) |
| GET | `/api/hostedzones/{id}/export?format=bind\|json` | Download the zone |
| GET | `/api/hostedzones/{id}/changes` | Change history (paginated) |
| GET | `/api/dashboard` | Counts for the dashboard |
| GET / POST | `/api/notifications`, `/api/notifications/read` | Mock console notifications |
| GET | `/api/health` | Liveness |

`RecordIn`:

```json
{
  "name": "www",                 // relative ("www"), FQDN ("www.example.com."), or "" for the apex
  "type": "A",
  "ttl": 300,                    // null for alias records
  "values": ["192.0.2.1"],
  "alias": false,
  "alias_target": null,          // {dns_name, hosted_zone_id, evaluate_target_health, target_type}
  "routing_policy": "simple",    // weighted | latency | failover | geolocation | multivalue | ip_based | geoproximity
  "set_identifier": null, "weight": null, "region": null, "failover": null, "geolocation": null,
  "health_check_id": null,
  "protected": false
}
```
