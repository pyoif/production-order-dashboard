# Production Order Dashboard

A full-stack web application for managing production orders in an ERP or manufacturing context, built for the SuDu AI Full Stack Developer pre-task. It lists, creates, edits, deletes, filters, searches, sorts and paginates production orders, and advances order status through Pending, In Progress and Completed.

## Setup and run

Requirements: Node.js 22.5 or newer (the backend uses the built-in `node:sqlite` module, so no native database driver needs compiling).

Backend, in one terminal:

```bash
cd backend
npm install
npm start          # API on http://localhost:3000, SQLite file orders.db
```

Frontend, in a second terminal:

```bash
cd frontend
npm install
npm run dev        # dashboard on http://localhost:5173, /api proxied to the backend
```

Tests and production build:

```bash
npm test           # backend and frontend test suites, from the repository root
npm run build      # frontend production build into frontend/dist
```

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/orders?status=&search=&sort=dueDate\|quantity&order=asc\|desc&page=1&pageSize=10` | List orders with filter, search, sort and pagination |
| POST | `/api/orders` | Create an order, status starts as Pending |
| PATCH | `/api/orders/:id` | Update order status |
| PUT | `/api/orders/:id` | Edit product name, quantity and due date |
| DELETE | `/api/orders/:id` | Delete an order |
| GET | `/api/health` | Health check |

Validation errors return HTTP 400 with an `error` message, missing orders return 404, and unexpected failures return 500 without leaking internals.

## Architecture and design decisions

Clean architecture on both sides, with dependencies pointing inward:

- Backend `domain` holds the order rules (valid statuses, quantity and due date validation) with no framework imports.
- Backend `application` holds the use cases in `OrderService`, which depends only on a repository port (`list`, `insert`, `update`, `remove`).
- Backend `infrastructure` implements that port with SQLite (`SqliteOrderRepository`). Swapping SQLite for PostgreSQL means writing one new adapter, the use cases do not change.
- Backend `presentation` is the Express adapter: routes, JSON parsing, CORS and mapping domain errors to HTTP status codes.
- Frontend mirrors the same split: `domain` validation and status rules, `infrastructure/OrderApi.js` as the only HTTP-aware module, and `presentation` for the Pinia store, components and view. Vue 3 Composition API with `<script setup>`, Pinia for state, Tailwind CSS for styling.
- Filtering, searching, sorting and pagination run on the server, so the dashboard stays correct and fast when the order table grows past one page. Page size is capped at 100 on the server.
- Accessibility basics: labelled form controls, keyboard reachable buttons, `aria-live` loading and pagination status, `role="alert"` errors, and a horizontally scrollable table on small screens.

## Assumptions

- Order IDs are server generated UUIDs, shown shortened in the table and searchable by prefix through the search box.
- Due dates are calendar dates (`YYYY-MM-DD`) without time zones, matching how production planning usually talks about due dates.
- Quantity is a whole number of units, so fractional quantities are rejected.
- Authentication was optional in the brief and is left out to keep the focus on the order workflow; see the scalability notes for where it plugs in.
- Edit and delete are included in addition to the core create and status flow, with a confirmation prompt before deleting.

## Testing strategy

Test driven development: each test was written first and observed failing, then the implementation made it pass.

- Backend integration tests (`backend/tests/orders.test.js`, Vitest plus Supertest against an in-memory SQLite database) cover creating an order with Pending status, rejecting non-positive quantity, invalid due date and blank product name, updating status, editing, deleting, 404 handling, and filter, search, sort and pagination behaviour.
- Frontend component test (`frontend/tests/order-form.test.js`, Vitest plus Vue Test Utils) covers form validation blocking an invalid quantity and emitting a valid order payload.
- The repository port makes the backend testable without a real database file, and the same tests can run against a PostgreSQL adapter later.

## Scalability

The current design handles thousands of orders comfortably: indexed primary key lookups, server side pagination, and bounded page sizes keep every request small. To grow further:

- Move SQLite to PostgreSQL behind the same repository port, add indexes on `status`, `due_date` and `product_name`, and run multiple stateless API instances behind a load balancer.
- Add JWT authentication and role based access control as Express middleware in the presentation layer, so domain and application code stay untouched.
- Split along use case seams if the ERP grows: order management, inventory and scheduling can become separate services communicating through events (for example order status changed events on a queue), each keeping its own database, with the dashboard calling an API gateway or backend for frontend.
- Cache read heavy list queries and add rate limiting at the gateway once external clients appear.

## Third-party libraries

Backend: Express, cors. Frontend: Vue 3, Pinia, Tailwind CSS, Vite. Testing: Vitest, Supertest, Vue Test Utils, happy-dom. SQLite access uses the Node.js built-in `node:sqlite` module.

## AI usage disclosure

I used opencode to assist with coding, debugging and documentation for this project. The code is original to this repository, and I can explain every part of it in the interview.
