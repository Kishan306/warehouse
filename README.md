# Warehouse Management App

A web app for an owner who stores goods in several warehouses. You create warehouses, divide them into storage spaces, add items, and allocate stock to spaces. When one space or warehouse is too small, the stock is split across several places. The app shows used and free capacity per warehouse and per space, keeps a log of every stock movement, and restricts sensitive actions to admins.

## Tech stack

- **Next.js 16** (App Router, `src/` folder, Cache Components), **React 19**, **TypeScript**
- **PostgreSQL 16** with **Drizzle ORM** (schema, migrations, queries)
- **Zod 4** for validation, shared by the browser and the server
- **Tailwind CSS 4**
- **jose** (JWT session cookie) and **bcryptjs** (password hashing)
- **Docker Compose** for the database, or for the whole app

## Run locally

Prerequisites: Node.js 20.9 or newer, npm, and Docker.

```bash
cp .env.example .env
# Put a real secret in .env:
openssl rand -base64 32        # paste the result as AUTH_SECRET
# Also choose a database password (letters and numbers) and use it in
# both POSTGRES_PASSWORD and DATABASE_URL.

docker compose up -d db        # start PostgreSQL on port 5432
npm install
npm run db:migrate             # create the tables (migrations are in drizzle/)
npm run db:seed                # create the first admin
npm run dev                    # http://localhost:3000
```

Other database scripts: `npm run db:generate` (new migration after a schema change) and `npm run db:studio` (browse the data).

### Run everything with Docker

```bash
cp .env.example .env           # set AUTH_SECRET and POSTGRES_PASSWORD as above
docker compose up --build      # http://localhost:3000
```

Compose starts the database, waits until it is healthy, runs a one-off `migrate` service (migrations and seed), and then starts the app. `docker compose up` stops with a message if `AUTH_SECRET` or `POSTGRES_PASSWORD` is not set. PostgreSQL uses the password only when it creates the volume the first time, so changing it later also needs `docker compose down -v` (this deletes the data).

### Default admin

The seed creates one admin if no admin exists yet. The credentials come from `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` in `.env`. The defaults are:

- Email: `admin@example.com`
- Password: `Admin@1245`

Change them before you use the app outside your machine. People who register themselves always get the `staff` role. An admin can promote them on the Users page.

## Data model

| Table | What it stores |
|---|---|
| `users` | Login accounts: email (unique), name, password hash, role (`admin` or `staff`), `isActive` |
| `warehouses` | Name, location, total capacity, `isActive` |
| `storage_spaces` | A place inside a warehouse: code (unique per warehouse), capacity, space type (default `general`), `isActive` |
| `items` | A product: SKU (unique), name, `totalQuantity`, required space type, `isActive` |
| `allocations` | How many units of an item are in a space. One row per item and space, quantity > 0 |
| `stock_movements` | Append-only log: item, from space, to space, quantity, type (`allocate`, `move`, `remove`), user, time |

```mermaid
erDiagram
    WAREHOUSES ||--o{ STORAGE_SPACES : contains
    STORAGE_SPACES ||--o{ ALLOCATIONS : holds
    ITEMS ||--o{ ALLOCATIONS : "stored as"
    ITEMS ||--o{ STOCK_MOVEMENTS : "logged in"
    STORAGE_SPACES ||--o{ STOCK_MOVEMENTS : "from / to"
    USERS ||--o{ STOCK_MOVEMENTS : "done by"

    WAREHOUSES {
        uuid id PK
        text name
        text location
        int capacity
        bool is_active
    }
    STORAGE_SPACES {
        uuid id PK
        uuid warehouse_id FK
        text code
        int capacity
        text space_type
        bool is_active
    }
    ITEMS {
        uuid id PK
        text sku
        text name
        int total_quantity
        text required_space_type
        bool is_active
    }
    ALLOCATIONS {
        uuid id PK
        uuid item_id FK
        uuid space_id FK
        int quantity
    }
    STOCK_MOVEMENTS {
        uuid id PK
        uuid item_id FK
        uuid from_space_id FK
        uuid to_space_id FK
        int quantity
        movement_type type
        uuid user_id FK
    }
    USERS {
        uuid id PK
        text email
        text name
        user_role role
        bool is_active
    }
```

The database itself also protects the data: check constraints (capacity > 0, allocation quantity > 0, item quantity >= 0), unique constraints (SKU, email, space code per warehouse, one allocation per item and space), and `ON DELETE RESTRICT` foreign keys so that history rows cannot lose their space, item or user.

## Key business rules

- A warehouse cannot be deleted while it holds stock or has stock history. Make it inactive instead.
- A storage space cannot be deleted while it holds stock or has stock history. A space can only be made inactive when it is empty.
- The capacities of a warehouse's active spaces cannot add up to more than the warehouse capacity.
- A space can never hold more than its capacity.
- An item's `totalQuantity` always equals the sum of its allocations. Only the allocation service changes `totalQuantity`.
- If one space cannot hold the full quantity, the stock is split across spaces and warehouses. Splitting can be turned off.
- An item can only be stored in spaces whose type matches the item's required space type (for example `cold`).
- Inactive warehouses and spaces take no new stock, but their stock and history stay visible.
- A space's type cannot change while it holds stock, and an item's required type cannot change while it has stock.
- Every refused action returns a short message that says what happened and what to do next.

## How distributed storage works

All allocation logic is in `src/services/allocations.ts`. There are two modes.

**Automatic mode** (you send a `quantity`):

1. Find all active spaces in active warehouses whose type matches the item, and lock them (`SELECT ... FOR UPDATE`).
2. Work out the free room in each space (capacity minus what is already stored).
3. Sort the spaces: the preferred warehouse first (if you chose one), then the space with the most free room.
4. If the total free room is smaller than the quantity, stop with an error that says how many units are missing.
5. If one space can hold everything, use that one space.
6. Otherwise, if splitting is allowed (`allowSplit`, on by default), fill the freest spaces one after another until the quantity is placed. If splitting is not allowed, stop with an error.

**Manual mode** (you send `targets`, a list of spaces and quantities): the same space listed twice is merged. Each space is locked and checked (active, right type, enough free room). If any target fails, nothing is saved.

**In both modes**, everything runs in one database transaction. The item row is locked first, then the spaces in a fixed order, so two people cannot fill the same free room at the same time. The transaction writes the allocations and one `allocate` row per space to the log, and adds the quantity to the item. A final check compares the sum of the allocations with `totalQuantity`. If they differ, the whole transaction is rolled back.

**Moves** lock the item and both spaces, check that the source holds enough units and that the destination is active, has the right type and has enough free room, and then write a `move` row to the log.

**Example: 1000 boxes.** Warehouse A has a 600-unit space and warehouse B has a 400-unit space. No single space can hold 1000 boxes, so automatic mode stores 600 in A and 400 in B and returns `isSplit: true`. The item page shows both locations with a "Split across 2 places" badge. Allocating one more box fails with "Not enough space for 1 units ... (1 short)".

## Roles and permissions

| Action | Admin | Staff |
|---|:-:|:-:|
| View warehouses, spaces, items, activity, dashboard | ✓ | ✓ |
| Create and update warehouses (including making them inactive) | ✓ | ✓ |
| Delete a warehouse | ✓ | ✗ |
| Create, update and delete storage spaces | ✓ | ✓ |
| Create, update, remove and restore items | ✓ | ✓ |
| Allocate and move stock | ✓ | ✓ |
| List users, change roles, activate or deactivate users | ✓ | ✗ |

Roles are enforced on the server. Every API route and every server page reads the user again from the database, so a deactivated user or a demoted admin loses access at once. Hiding buttons in the UI is only for convenience. An admin cannot change their own role or deactivate themselves, and the last active admin cannot be removed.

## API overview

All routes return JSON. Errors look like `{ "error": "message", "fields": { "field": ["message"] } }`.

| Route | Methods | Who | Notes |
|---|---|---|---|
| `/api/auth/register` | POST | anyone | Always creates a `staff` user and logs them in |
| `/api/auth/login`, `/api/auth/logout` | POST | anyone | Sets or clears the `session` cookie |
| `/api/me` | GET | user | Current user |
| `/api/warehouses` | GET, POST | user | List with capacity numbers, create |
| `/api/warehouses/[id]` | GET, PATCH, DELETE | user (DELETE: admin) | Detail with spaces |
| `/api/warehouses/[id]/spaces` | POST | user | Add a space |
| `/api/spaces/[id]` | PATCH, DELETE | user | |
| `/api/items` | GET, POST | user | GET accepts `q` and `includeInactive=true` |
| `/api/items/[id]` | GET, PATCH, DELETE | user | DELETE removes all stock and makes the item inactive |
| `/api/allocations` | POST | user | `{ itemId, quantity, preferredWarehouseId?, allowSplit? }` or `{ itemId, targets: [{ storageSpaceId, quantity }] }` |
| `/api/allocations/move` | POST | user | `{ itemId, fromStorageSpaceId, toStorageSpaceId, quantity }` |
| `/api/stock-movements` | GET | user | Filters: `itemId`, `storageSpaceId`, `type`, `limit`, `offset` |
| `/api/users` | GET | admin | |
| `/api/users/[id]` | PATCH | admin | `{ role?, isActive? }` |

## Design decisions

- **Soft delete with `isActive`.** Warehouses, spaces, items and users are made inactive instead of being deleted once they have history. The stock log keeps pointing at real rows, so history is never lost. Hard delete is only allowed for records with no history.
- **Quantity changes only through allocation.** `items.totalQuantity` cannot be edited directly. It changes only when stock is allocated or removed, in the same transaction as the allocation rows, and it is checked against them every time.
- **Append-only stock log.** `stock_movements` rows are only inserted, never updated or deleted. The Activity page reads from this log.
- **Layers.** Route handlers only check the user, parse the input with Zod, call a service and return JSON. Business rules live in `src/services/`. The same Zod schemas in `src/lib/validation/` run in the browser too, so the messages match.
- **How the pages get data.** Pages are React Server Components. They call the services directly on the server, so the browser receives finished HTML and no `/api` call for reading. Forms are client components that send changes to the API routes with `fetch` and then refresh the page.
- **Simple local auth.** Passwords are hashed with bcrypt. The session is a signed JWT in an httpOnly cookie. The proxy (`src/proxy.ts`) redirects logged-out users to `/login`, and the server checks the role again on every request.

## Known limitations and next steps

- JWT sessions stay valid until they expire (7 days). Logging out deletes the cookie but does not cancel the token. A sessions table would fix this.
- A promoted user sees the admin pages only after they log in again, because the proxy reads the role from the token. Demotion and deactivation work at once.
- Records do not store who created or last changed them (`createdBy`, `updatedBy`). The stock log does record the user.
- No CSV or Excel import or export.
- An item can only be removed completely, not partly.
- Email addresses are case-sensitive at login.
- Activity times are shown in the server's time zone.
