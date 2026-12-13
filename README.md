# AWS Route53 Clone

## Live Demo

- **Web Console (Frontend)**: https://aws-route53-web.onrender.com
- **API & Swagger Docs (Backend)**: https://aws-route53-api.onrender.com/docs
- **Health Endpoint**: https://aws-route53-api.onrender.com/api/health
- **Demo IAM Credentials**: `admin` / `Route53@Demo2026` (or click **Auto-fill** on `/login`)

> Note: Hosted on Render Free Tier — the first request after inactivity may take ~30–50 seconds while the container wakes up.

## 1. Project Overview

**AWS Route53 Clone** is a full-stack web application that closely replicates the **Amazon Route 53 Management Console** user interface, navigation structure, and core DNS management workflows. Built with **Next.js (TypeScript)** + **Tailwind CSS** on the frontend, **FastAPI (Python)** on the backend, and **SQLite (SQLAlchemy)** for persistent storage, the application enables users to authenticate, manage Public and Private Hosted Zones, and perform full CRUD operations across all nine mandatory DNS record types (`A`, `AAAA`, `CNAME`, `TXT`, `MX`, `NS`, `PTR`, `SRV`, `CAA`).

---

## 2. Assignment Objective

Recreate the AWS Route 53 console experience and core operational workflows—focusing on UI/UX fidelity, clean frontend-backend separation, strict validation, and SQLite database persistence—without implementing actual external DNS propagation or AWS IAM infrastructure.

---

## 3. Features

### Core Mandatory Features
- **AWS Route 53 Console UI/UX**:
  - Dark AWS top navigation bar (`#232f3e`) with Services switcher, global quick-jump search (`Alt+S`), Global region indicator, Dark Mode toggle, and Account menu.
  - Collapsible Route 53 left navigation sidebar (`Dashboard`, `DNS management -> Hosted zones`, `Traffic policies`, `Health checks`, `Resolver`, `Profiles`).
  - Breadcrumb navigation, AWS Cloudscape-inspired compact data tables, action toolbars, modals, toast notifications, loading states, empty states, and error states.
- **Mocked Authentication with Backend Verification & Persistence**:
  - AWS IAM-style Sign-In page (`/login`).
  - Backend credential verification (`POST /api/auth/login`) using PBKDF2-HMAC-SHA256 password hashing.
  - SQLite-persisted session tokens (`SessionToken` table) surviving browser refreshes and backend restarts.
  - Route protection and automatic redirect for unauthenticated users.
- **Hosted Zones Full CRUD**:
  - List hosted zones with domain name, type (`Public` / `Private`), record count, description, AWS-style Hosted Zone ID (`Z0...`), created date, and actions.
  - Create Public or Private hosted zones (with optional VPC Region & VPC ID for Private zones).
  - Edit hosted zone domain name, description, type, and VPC configuration.
  - Delete hosted zones with confirmation modal requiring typing `delete`, cascading deletion to all child DNS records.
- **DNS Records Full CRUD (All 9 Types)**:
  - Supports **A, AAAA, CNAME, TXT, MX, NS, PTR, SRV, CAA**.
  - Dynamic Create/Edit Record slide-over drawer adapting fields and Zod/Pydantic validation rules based on the selected DNS record type.
  - Structured JSON storage in SQLite (`record_value`) plus formatted Route 53 display values.
  - Full TTL presets and Routing Policy support (`Simple`, `Weighted`, `Latency`, `Failover`, `Geolocation`, `Multivalue answer`).
- **Search, Filtering & Pagination**:
  - Hosted Zones: search by domain/ID/description, filter by zone type (`Public` / `Private`), configurable pagination.
  - DNS Records: search by record name/value, filter by any of the 9 record types, configurable pagination.
- **Placeholder Route 53 Sections**:
  - Dedicated Coming Soon pages for `Dashboard`, `Traffic Policies`, `Health Checks`, `Resolver`, and `Profiles`.

### Bonus Features Implemented
- **Dark Mode**: Toggleable AWS dark console theme persisted in `localStorage`.
- **Export Hosted Zones**: Download any hosted zone and its records as **JSON** or **BIND Zone File** (`.zone`).
- **Import DNS Records from BIND Zone Files**: Paste BIND zone entries or upload a `.zone`/`.txt` file to bulk-import valid records into a hosted zone.
- **Bulk Operations**: Multi-select checkboxes for bulk deletion of hosted zones or DNS records.
- **Keyboard Shortcuts**: `Alt+S` (Global quick-jump search), `Alt+N` (Create hosted zone), `?` (Keyboard shortcuts modal), `Esc` (Close modals).

---

## 4. Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Axios, Lucide React, React Hook Form, Zod |
| **Backend** | Python 3.13, FastAPI, Uvicorn, SQLAlchemy 2.0, Pydantic v2 |
| **Database** | SQLite (with `PRAGMA foreign_keys=ON` and cascading deletes) |
| **Testing** | Pytest + FastAPI TestClient (`httpx`), TypeScript Compiler (`tsc --noEmit`) |

---

## 5. Project Folder Structure

```text
aws-route53-clone/
├── .env.example
├── .gitignore
├── README.md
├── render.yaml
├── backend/
│   ├── .python-version
│   ├── main.py
│   ├── database.py
│   ├── models.py
│   ├── schemas.py
│   ├── seed.py
│   ├── requirements.txt
│   ├── routes/
│   │   ├── auth.py
│   │   ├── hosted_zones.py
│   │   └── records.py
│   ├── services/
│   │   ├── auth_service.py
│   │   ├── hosted_zone_service.py
│   │   └── record_service.py
│   ├── utils/
│   │   └── validators.py
│   └── tests/
│       └── test_api.py
└── frontend/
    ├── .eslintrc.json
    ├── package.json
    ├── tsconfig.json
    ├── next.config.mjs
    ├── postcss.config.mjs
    ├── tailwind.config.ts
    ├── app/
    │   ├── layout.tsx
    │   ├── page.tsx
    │   ├── globals.css
    │   ├── login/page.tsx
    │   ├── coming-soon/page.tsx
    │   └── hosted-zones/
    │       ├── page.tsx
    │       ├── create/page.tsx
    │       └── [id]/page.tsx
    ├── components/
    │   ├── layout/AwsConsoleShell.tsx
    │   ├── hosted-zones/EditHostedZoneModal.tsx
    │   ├── records/DynamicRecordFormModal.tsx
    │   ├── modals/
    │   │   ├── ConfirmDeleteModal.tsx
    │   │   ├── BindImportModal.tsx
    │   │   └── TestRecordModal.tsx
    │   └── ui/
    │       ├── AwsButton.tsx
    │       └── InfoBadge.tsx
    ├── hooks/
    │   ├── useAuth.tsx
    │   ├── useEscapeKey.ts
    │   ├── useTheme.tsx
    │   └── useToast.tsx
    ├── services/api.ts
    ├── types/route53.ts
    └── utils/
        ├── formatters.ts
        └── recordSchemas.ts
```

---

## 6. System Architecture

```text
+-----------------------------------+          HTTP + JSON (Axios)          +-----------------------------------+
|      Next.js Frontend (:3000)     |  -----------------------------------> |     FastAPI Backend (:8000)       |
|  - AWS Route 53 Console UI Shell  |    Authorization: Bearer <token>      |  - Routes (auth, zones, records)  |
|  - React Hook Form + Zod          |  <----------------------------------- |  - Services + DNS Validators      |
|  - Auth, Toast & Theme Contexts   |                                       |  - SQLAlchemy ORM                 |
+-----------------------------------+                                       +-----------------+-----------------+
                                                                                              |
                                                                                              v
                                                                            +-----------------------------------+
                                                                            |         SQLite Database           |
                                                                            |  users, session_tokens,           |
                                                                            |  hosted_zones, dns_records        |
                                                                            +-----------------------------------+
```

---

## 7. Database Schema

SQLite enforces foreign keys via `PRAGMA foreign_keys=ON`.

### `users`
| Column | Type | Constraints |
|---|---|---|
| `id` | INTEGER | Primary Key |
| `username` | VARCHAR(64) | Unique, Not Null |
| `email` | VARCHAR(128) | Unique, Not Null |
| `full_name` | VARCHAR(128) | Not Null |
| `account_id` | VARCHAR(32) | Not Null (mocked AWS Account ID) |
| `iam_role` | VARCHAR(64) | Not Null |
| `password_hash` | VARCHAR(256) | Not Null (PBKDF2-HMAC-SHA256) |
| `created_at` | DATETIME | Not Null |

### `session_tokens`
| Column | Type | Constraints |
|---|---|---|
| `id` | INTEGER | Primary Key |
| `token` | VARCHAR(128) | Unique, Indexed |
| `user_id` | INTEGER | Foreign Key -> `users.id` (`ON DELETE CASCADE`) |
| `expires_at` | DATETIME | Not Null |
| `created_at` | DATETIME | Not Null |

### `hosted_zones`
| Column | Type | Constraints |
|---|---|---|
| `id` | VARCHAR(32) | Primary Key (e.g., `Z0...`) |
| `domain_name` | VARCHAR(255) | Unique, Indexed, Not Null |
| `description` | TEXT | Nullable |
| `zone_type` | VARCHAR(16) | Not Null (`Public` or `Private`) |
| `vpc_id` | VARCHAR(64) | Nullable |
| `vpc_region` | VARCHAR(32) | Nullable |
| `caller_reference` | VARCHAR(64) | Not Null |
| `created_by` | VARCHAR(64) | Not Null |
| `created_at` | DATETIME | Not Null |
| `updated_at` | DATETIME | Not Null |

### `dns_records`
| Column | Type | Constraints |
|---|---|---|
| `id` | INTEGER | Primary Key, Autoincrement |
| `hosted_zone_id` | VARCHAR(32) | Foreign Key -> `hosted_zones.id` (`ON DELETE CASCADE`) |
| `record_name` | VARCHAR(255) | Indexed, Not Null |
| `record_type` | VARCHAR(16) | Indexed, Not Null (`A`, `AAAA`, `CNAME`, `TXT`, `MX`, `NS`, `PTR`, `SRV`, `CAA`) |
| `record_value` | TEXT | Not Null (JSON-serialized type-specific fields) |
| `ttl` | INTEGER | Not Null |
| `routing_policy` | VARCHAR(32) | Not Null |
| `is_default` | BOOLEAN | Not Null |
| `created_at` | DATETIME | Not Null |
| `updated_at` | DATETIME | Not Null |

---

## 8. API Documentation Overview & Endpoints

Interactive OpenAPI / Swagger UI documentation is available automatically at `http://localhost:8000/docs` when the FastAPI server is running.

### Authentication
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/auth/login` | Validate credentials and create persisted session token |
| `POST` | `/api/auth/logout` | Revoke active session token from SQLite |
| `GET` | `/api/auth/me` | Return authenticated user profile |

### Hosted Zones
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/hosted-zones` | List hosted zones (`search`, `zone_type`, `page`, `page_size`, `sort_by`, `sort_order`) |
| `GET` | `/api/hosted-zones/{id}` | Get hosted zone details and record count |
| `POST` | `/api/hosted-zones` | Create a Public or Private hosted zone |
| `PUT` | `/api/hosted-zones/{id}` | Update hosted zone metadata/configuration |
| `DELETE` | `/api/hosted-zones/{id}` | Delete hosted zone and cascade-delete all its DNS records |
| `POST` | `/api/hosted-zones/bulk-delete` | Delete multiple hosted zones |
| `GET` | `/api/hosted-zones/{id}/export?format=json\|bind` | Export hosted zone as JSON or BIND zone file |

### DNS Records
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/hosted-zones/{zone_id}/records` | List records for a zone (`search`, `record_type`, `routing_policy`, `page`, `page_size`) |
| `GET` | `/api/records/{id}` | Get single DNS record by ID |
| `POST` | `/api/hosted-zones/{zone_id}/records` | Create DNS record (validates type-specific `structured_value`) |
| `PUT` | `/api/records/{id}` | Update existing DNS record |
| `DELETE` | `/api/records/{id}` | Delete DNS record |
| `POST` | `/api/hosted-zones/{zone_id}/records/bulk-delete` | Bulk delete DNS records in a zone |
| `POST` | `/api/hosted-zones/{zone_id}/import-bind` | Import BIND zone file records into a hosted zone |
| `POST` | `/api/hosted-zones/{zone_id}/test-record` | Simulate authoritative Route 53 DNS query against SQLite records |

### Health
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Backend liveness check |

---

## 9. Installation & Setup Instructions

### Prerequisites
- **Python 3.11+** (tested on Python 3.13.5)
- **Node.js 20+** and **npm 10+** (tested on Node v24.19.0 / npm 11.17.0)

### Environment Variables
Copy `.env.example` to configure local environment values if customizing ports, CORS, or DB path:
- `DATABASE_URL`: Defaults to `sqlite:///./route53.db` inside `backend/`.
- `CORS_ORIGINS`: Comma-separated frontend origins (default: `http://localhost:3000,http://127.0.0.1:3000`).
- `DEMO_ADMIN_USERNAME`, `DEMO_ADMIN_EMAIL`, `DEMO_ADMIN_PASSWORD`: Initial seeded user credentials.
- `NEXT_PUBLIC_API_URL`: Backend URL used by the Next.js frontend (default: `http://localhost:8000`).

### Backend Setup
```bash
cd backend
python -m venv .venv
# Windows (PowerShell):
.\.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate
pip install -r requirements.txt
```

### Frontend Setup
```bash
cd frontend
npm install
```

### Database Initialization
No manual migration command is required. On backend startup (`main.py` lifespan), `init_db()` creates all SQLite tables (`users`, `session_tokens`, `hosted_zones`, `dns_records`) if they do not exist, and `seed_initial_data()` seeds the default demo IAM admin account and 3 sample hosted zones (`acme-cloud.io`, `internal.acme.corp`, `edge-cdn.dev`) containing examples of all 9 DNS record types—only when the `users` table is empty.

---

## 10. Authentication Details (Mocked IAM)

The application seeds a default IAM demo user in SQLite:
- **Username**: `admin` (or email `admin@route53.local`)
- **Password**: `Route53@Demo2026`

An **Auto-fill** helper button is provided on the `/login` page for convenience during evaluation. All credentials are verified by FastAPI against the SQLite `users` table, and active session tokens are stored in the `session_tokens` table so sessions survive browser refreshes and backend restarts.

---

## 11. How to Run the Application

Run the backend and frontend in two separate terminals:

**Terminal 1 — FastAPI Backend (`http://localhost:8000`)**
```bash
cd backend
.\.venv\Scripts\uvicorn.exe main:app --reload --host 0.0.0.0 --port 8000
```

**Terminal 2 — Next.js Frontend (`http://localhost:3000`)**
```bash
cd frontend
npm run dev
```

Open `http://localhost:3000` in your browser.

---

## 12. Testing Instructions

### Backend API & Persistence Tests (Pytest)
```bash
cd backend
.\.venv\Scripts\pytest.exe tests/test_api.py -v
```
Tests verify:
- Unauthenticated protection (`401`), invalid login rejection, valid login, `/api/auth/me`, and `/api/auth/logout`.
- Hosted Zones CRUD, search, Public/Private filtering, pagination, and cascading deletion.
- Creation, validation, filtering, updating, and deletion of all 9 DNS record types (`A`, `AAAA`, `CNAME`, `TXT`, `MX`, `NS`, `PTR`, `SRV`, `CAA`).
- BIND zone file import/export and full SQLite persistence across simulated backend restarts.

### Frontend TypeScript & Production Build Check
```bash
cd frontend
npm run typecheck
npm run build
```

---

## 13. Console Views & Routes

- **Sign-In Console (`/login`)**: Mocked IAM sign-in with Auto-fill demo credentials helper.
- **Hosted Zones Listing (`/hosted-zones`)**: Search, `Public`/`Private` filter, pagination, density settings, bulk delete, and JSON/BIND export.
- **Create Hosted Zone (`/hosted-zones/create`)**: Public and Private zone creation with conditional VPC Region and VPC ID fields.
- **Hosted Zone Details & DNS Records (`/hosted-zones/[id]`)**: Collapsible zone metadata, split records table with JSON details pane, BIND import, and authoritative DNS query simulator (`Test record`).
- **Dynamic Create/Edit Record Drawer**: Adaptive form and Zod/Pydantic validation for all 9 DNS record types (`A`, `AAAA`, `CNAME`, `TXT`, `MX`, `NS`, `PTR`, `SRV`, `CAA`).

---

## 14. Deployment Instructions

### Important: SQLite Persistence on Cloud Platforms
Ephemeral container filesystems (such as default Render free web services, Railway without a volume, or Fly.io without a mounted volume) reset on every redeployment or container restart. To ensure SQLite data persists:
1. Mount a **persistent disk/volume** (e.g., `/data` on Render, Railway Volume, or Fly Volume).
2. Set `DATABASE_URL=sqlite:////data/route53.db` in the backend service environment variables.

### Deploying on Render (Blueprint or Manual Web Services)
A root `render.yaml` Blueprint and `backend/.python-version` (`3.12.11`) are included for Render:
1. **Deploy via Blueprint (`render.yaml`)**:
   - In Render Dashboard, choose **New -> Blueprint** and connect the repository.
   - Once `aws-route53-api` is live, copy its public `https://...onrender.com` URL.
   - Set `NEXT_PUBLIC_API_URL` on `aws-route53-web` to that backend URL and trigger **Manual Deploy -> Clear build cache & deploy** (Next.js embeds `NEXT_PUBLIC_*` at build time).
   - `CORS_ORIGIN_REGEX=^https://.*\.onrender\.com$` is preconfigured so the frontend on `.onrender.com` can call the backend immediately.
2. **Or Deploy Manually on Render (2 Web Services)**:
   - **Backend (`backend/`)**: Build `pip install -r requirements.txt`, Start `uvicorn main:app --host 0.0.0.0 --port $PORT`, Health Check `/api/health`, `PYTHON_VERSION=3.12.11`, `CORS_ORIGIN_REGEX=^https://.*\.onrender\.com$`.
   - **Frontend (`frontend/`)**: Build `npm ci && npm run build`, Start `npm run start -- -H 0.0.0.0 -p $PORT`, Env `NEXT_PUBLIC_API_URL=https://<your-backend>.onrender.com`.

### Alternative: Render Backend + Vercel Frontend
1. **Backend (FastAPI + SQLite)**:
   - Deploy `backend/` on Render / Railway / Fly.io (mount a persistent volume at `/data` and set `DATABASE_URL=sqlite:////data/route53.db` when persistence across restarts is required).
   - Start command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
   - Environment variable: `CORS_ORIGINS=https://your-frontend-domain.vercel.app`
2. **Frontend (Next.js)**:
   - Deploy `frontend/` on **Vercel** (set Root Directory to `frontend`).
   - Environment variable: `NEXT_PUBLIC_API_URL=https://your-backend-service.onrender.com`

---

## 15. Known Limitations

- DNS records are persisted locally in SQLite and are **not** propagated to live internet DNS resolvers or AWS Route 53 APIs.
- `Dashboard`, `Traffic Policies`, `Health Checks`, `Resolver`, and `Profiles` are implemented as AWS-styled placeholder ("Coming Soon") sections per assignment scope.
- IAM accounts, organizations, VPCs, and billing dependencies are mocked for console realism.
