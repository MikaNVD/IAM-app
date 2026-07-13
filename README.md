# iam-app

A SAP BTP full-stack IAM (Identity & Access Management) console for managing users and groups in **SAP Identity Authentication Service (IAS)** through a modern React UI. Deployed to Cloud Foundry on SAP BTP.

**Core principle — IAS-first writes:** every create/update/delete calls IAS SCIM v2 first. HANA is only written to after IAS confirms success — it's a read-optimised mirror, never the source of truth.

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | SAP CAP Node.js (`@sap/cds ^8`), OData v4 |
| Frontend | React 18 + Vite 5, `react-router-dom ^6` (HashRouter) |
| Authentication | SAP App Router (`@sap/approuter ^16`) + XSUAA (SAML-based) |
| Database | SAP HANA Cloud via HDI container |
| IAS integration | SAP Cloud SDK HTTP client via Destination service |
| Deployment | MTA (`mbt build` + `cf deploy`) |
| Local dev | SQLite in-memory, mocked auth |

## Repository Structure

```
iam-app/
├── mta.yaml                   # MTA deployment descriptor
├── xs-security.json           # XSUAA security config (scopes + role templates)
├── .cdsrc.json                # CDS runtime config (dev vs prod DB/auth)
├── package.json               # Root: CAP server deps
│
├── db/
│   ├── schema.cds             # DB entities: Users, Groups, GroupMembers
│   └── undeploy.json
│
├── srv/
│   ├── iam-service.cds        # OData v4 service definition + annotations
│   ├── iam-service.js         # Service handler (all CRUD + bound actions)
│   └── lib/
│       ├── ias-client.js      # IAS SCIM v2 HTTP client
│       └── sync.js            # HANA mirror writer
│
├── app/                       # React SPA (Vite)
│   └── src/
│       ├── api/odata.js       # OData HTTP client (CSRF, retry, timeout)
│       ├── components/shared/ # ConfirmDialog, FormField
│       └── pages/
│           ├── users/         # UsersList, UserForm
│           └── groups/        # GroupsList, GroupForm
│
└── approuter/
    ├── xs-app.json            # Route rules
    └── resources/             # Vite build output (git-ignored)
```

## Data Model

- **`iam.Users`** — `ID` (IAS-assigned UUID), `lastName`, `firstName`, `email`, `userType`, `loginName`, `status`, `validFrom`/`validTo`, `company`, `country`, `city`, `iasVersion` (optimistic locking), `syncedAt`
- **`iam.Groups`** — `ID` (IAS-assigned UUID), `name` (immutable after creation), `displayName`, `description`, `iasVersion`, `syncedAt`
- **`iam.GroupMembers`** — join table (`group`, `user`, `addedAt`), read-only via OData — writes only through bound actions

## API

**Service path:** `/odata/v4/iam` · **Auth:** `authenticated-user`

| Entity | IAMViewer | IAMAdmin |
|---|---|---|
| Users | READ | CREATE, UPDATE, DELETE |
| Groups | READ | CREATE, UPDATE, DELETE |
| GroupMembers | READ | — (bound actions only) |

**Bound actions** (IAMAdmin only):
- `POST /Users('<id>')/IAMService.assignToGroup` — `{ "groupID": "<uuid>" }`
- `POST /Users('<id>')/IAMService.unassignFromGroup` — `{ "groupID": "<uuid>" }`
- `POST /Groups('<id>')/IAMService.addMember` — `{ "userID": "<uuid>" }`
- `POST /Groups('<id>')/IAMService.removeMember` — `{ "userID": "<uuid>" }`

## Authentication & Authorization

- **XSUAA** (`xs-security.json`): scopes `iam-app.read`, `iam-app.admin`; role templates `IAMViewer` and `IAMAdmin`
- **App Router**: route-based auth, 30-minute session timeout, CSRF protection on `/odata/*`
- Production auth is `xsuaa`; local dev uses `mocked` auth (auto-assigns `IAMAdmin`)

## Local Development

```bash
# Start CAP backend on :4004 with in-memory SQLite + mocked auth
npm run watch   # or: cds watch

# Start React dev server on :5173 (proxies /odata → :4004)
cd app && npm run dev
```

No CF services are required for local development.

## Deployment

```bash
# 1. Build the MTA archive
mbt build

# 2. Deploy to CF
cf deploy mta_archives/iam-app_1.0.0.mtar
```

Required CF services must exist before deploy:

```bash
cf create-service hana hdi-shared iam-db
cf create-service xsuaa application iam-xsuaa -c xs-security.json
cf create-service destination lite iam-destination
```

A BTP Destination named `IAS_SCIM` must also be configured, pointing to the IAS tenant's SCIM endpoint (`https://<tenant>.accounts.ondemand.com/scim/v2`), using Basic or OAuth2 client-credentials authentication with an IAS technical user.

## Security

- SCIM path injection guarded via UUID validation before building SCIM filters
- OData filter injection guarded via `escapeOData()` on all interpolated inputs
- UUID route params validated before use in OData calls
- CSRF protection enforced on all mutating OData calls
- Role-based access enforced at the service layer via CDS `@restrict` + XSUAA scopes
- IAS-first writes mean HANA can never be ahead of IAS — IAS is always the leading system

## Known Issues

| # | Location | Issue |
|---|---|---|
| 1 | `GroupForm.jsx` | `doRemove` filters members by `m.userId` (camelCase) but the OData expansion may return `user_ID` (snake_case). Membership list may not update after a successful remove. |
| 2 | `sync.js` `removeUser` | No HANA transaction wraps the two DELETEs (GroupMembers then Users) — a failed second DELETE leaves data partially deleted. |
| 3 | `ias-client.js` `createUser` | No compensation for a failed `createGroup`; only `createUser` has a compensating delete on sync failure. |
| 4 | `UserForm` / `GroupForm` | 200-item cap on group/user dropdowns — large tenants will silently miss records. |
| 5 | `odata.js` | CSRF token is fetched via `/$metadata`; if the App Router session expires mid-tab, the token becomes invalid and the next mutating call fails with 403 until page refresh. |

## License

TBD
