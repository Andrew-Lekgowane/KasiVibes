# WaterDrop — System Documentation

## Table of Contents

1. [Overview](#1-overview)
2. [Tech Stack](#2-tech-stack)
3. [Architecture](#3-architecture)
4. [User Roles](#4-user-roles)
5. [Project Structure](#5-project-structure)
6. [Authentication](#6-authentication)
7. [API Reference](#7-api-reference)
8. [Business Rules](#8-business-rules)
9. [Order Lifecycle](#9-order-lifecycle)
10. [Setup & Running Locally](#10-setup--running-locally)
11. [Seed Accounts](#11-seed-accounts)
12. [Environment Variables](#12-environment-variables)

---

## 1. Overview

WaterDrop is a water delivery marketplace with three user types: **customers** who place orders, **drivers** who fulfil deliveries, and **admins** who manage the platform.

The system is split into two completely independent projects:

| Project    | Technology       | Port  |
|------------|------------------|-------|
| `backend/` | Laravel 11 (PHP) | 8000  |
| `frontend/`| Next.js 14 (TS)  | 3000  |

They communicate exclusively over a REST JSON API. There is no shared session or server-side rendering coupling.

---

## 2. Tech Stack

### Backend
- **PHP 8.x** + **Laravel 11**
- **MySQL** database
- **Laravel Sanctum** — token-based API authentication (Bearer tokens, NOT cookie/SPA mode)
- Controller → Service layered architecture

### Frontend
- **Next.js 14** App Router
- **TypeScript**
- **Tailwind CSS** for styling
- **Axios** for HTTP with interceptors for token injection and 401 redirect
- **React Hot Toast** for notifications
- **date-fns** for date formatting

---

## 3. Architecture

```
frontend/                       backend/
┌─────────────────────┐         ┌──────────────────────────────┐
│  Next.js App Router │         │  Laravel 11                  │
│                     │  HTTP   │                              │
│  /app               │ ──────► │  routes/api.php              │
│    customer/        │         │       │                      │
│    driver/          │         │       ▼                      │
│    admin/           │         │  Controller                  │
│    (auth)/          │         │       │  validates request    │
│                     │         │       ▼                      │
│  /components        │         │  Service                     │
│    layout/          │         │       │  business logic       │
│    ui/              │         │       ▼                      │
│    orders/          │         │  Eloquent Models             │
│    maps/            │         │       │                      │
│                     │         │       ▼                      │
│  /lib               │         │  MySQL Database              │
│    api.ts           │         └──────────────────────────────┘
│    types.ts         │
│                     │
│  /context           │
│    AuthContext.tsx  │
│                     │
│  /hooks             │
└─────────────────────┘
```

### Key Patterns
- **Controller → Service**: Controllers only handle HTTP (validation, request/response). All business logic lives in Service classes.
- **Bearer token auth**: The frontend stores the token in `localStorage` and attaches it via an Axios request interceptor on every API call.
- **Role middleware**: All protected routes are guarded by `auth:sanctum` + a custom `role:{role}` middleware.
- **Optimistic UI**: After mutations (accept, update status, etc.) the frontend immediately re-fetches data rather than manually updating local state.

---

## 4. User Roles

| Role       | Can Do                                                                                   |
|------------|------------------------------------------------------------------------------------------|
| `customer` | Register, place orders, view own order history and status, view order detail             |
| `driver`   | Register (pending approval), view available orders, accept orders, update delivery status|
| `admin`    | All of the above + manage users, manage orders, approve/reject/suspend drivers           |

### Driver Registration Flow
1. Driver registers via `/register` selecting the "Driver" role, providing vehicle plate and capacity.
2. Account is created with `is_approved = false` — the driver **cannot log in** to the driver area.
3. An admin reviews the application at `/admin/drivers` and approves or rejects it.
4. On approval, `is_approved` is set to `true` and the driver can access the platform.
5. On rejection/suspension, all active tokens are deleted and `is_approved` is set to `false`.

---

## 5. Project Structure

### Backend (`backend/`)

```
app/
  Http/
    Controllers/
      AuthController.php      — register, login, logout, me
      OrderController.php     — customer order endpoints
      DriverController.php    — driver order endpoints
      AdminController.php     — admin management endpoints
    Middleware/
      CheckRole.php           — role:admin / role:driver / role:customer guard
  Models/
    User.php                  — users table, role helpers, relationships
    Order.php                 — orders table, status constants
    DriverProfile.php         — driver_profiles table (vehicle info, approval)
    OrderStatusLog.php        — order_status_logs table (audit trail)
  Services/
    AuthService.php           — registration, login, token management
    OrderService.php          — customer order creation, listing, status logging
    DriverService.php         — available orders, accept, update status
    AdminService.php          — stats, user/order management, driver approval

database/
  migrations/                 — all table definitions
  seeders/
    AdminSeeder.php           — admin@water.dev
    CustomerSeeder.php        — customer@water.dev
    DriverSeeder.php          — driver@water.dev (pre-approved)
    ExtraCustomersSeeder.php  — 5 extra South African customer accounts
    ExtraDriversSeeder.php    — 5 extra drivers (3 approved, 2 pending)
    OrdersSeeder.php          — 10 orders across all statuses with audit logs

routes/
  api.php                     — all API routes, grouped by role
```

### Frontend (`frontend/`)

```
src/
  app/
    (auth)/
      login/page.tsx          — login form
      register/page.tsx       — registration form (customer or driver)
    customer/
      dashboard/page.tsx      — stats + recent orders
      orders/page.tsx         — paginated order list
      orders/new/page.tsx     — modal overlay to place a new order
      orders/[id]/page.tsx    — order detail with status timeline
    driver/
      dashboard/page.tsx      — available orders + active deliveries
      orders/page.tsx         — available orders list (accept)
      my-orders/page.tsx      — driver's own deliveries (start / mark delivered)
    admin/
      dashboard/page.tsx      — platform stats + recent orders
      users/page.tsx          — user list with view/edit/delete/approve actions
      orders/page.tsx         — order list with override/assign/cancel actions
      drivers/page.tsx        — pending driver approval queue

  components/
    layout/
      DashboardLayout.tsx     — sidebar + navbar shell (manages mobile drawer state)
      Sidebar.tsx             — role-based nav; drawer on mobile, static on desktop
      Navbar.tsx              — page title + hamburger toggle + user avatar
    ui/
      Button.tsx              — variants: primary, secondary, danger, ghost
      Badge.tsx               — colour-coded labels
      Card.tsx                — Card, StatCard, EmptyState, SectionHeader
      Input.tsx               — Input, Select, Textarea with labels + error display
      Modal.tsx               — accessible modal with Escape key + backdrop close
      ConfirmModal.tsx        — wrapper around Modal for confirm/cancel actions
      Pagination.tsx          — prev/next pagination
      LoadingSpinner.tsx      — full-page and inline spinners
    orders/
      OrderCard.tsx           — order summary card used across all roles
      OrderForm.tsx           — place-order form with location picker
      OrderStatusBadge.tsx    — coloured status pill
    maps/
      LocationPicker.tsx      — Google Maps pin picker (optional)

  context/
    AuthContext.tsx           — user/token state, login/logout, hydration from localStorage

  hooks/
    useOrders.ts              — useMyOrders, useAvailableOrders, useDriverOrders
    useAdminStats.ts          — fetches and caches admin dashboard statistics

  lib/
    api.ts                    — Axios instance + authApi, orderApi, driverApi, adminApi
    types.ts                  — all TypeScript interfaces (User, Order, DriverProfile, etc.)
```

---

## 6. Authentication

All protected routes require a valid **Sanctum personal access token** sent as a Bearer token in the `Authorization` header.

### Flow

```
POST /api/auth/register  →  { user, token }
POST /api/auth/login     →  { user, token }
POST /api/auth/logout    →  revokes current token
GET  /api/auth/me        →  returns authenticated user
```

### Frontend storage
- Token stored in `localStorage` as `auth_token`
- User object stored in `localStorage` as `auth_user`
- On every Axios request, the token is injected via a request interceptor
- On any 401 response, both localStorage keys are cleared and the user is redirected to `/login`

### Role enforcement
- **Backend**: `role:admin`, `role:driver`, `role:customer` middleware on route groups
- **Frontend**: Each role's `layout.tsx` checks `user.role` on mount and redirects if wrong

---

## 7. API Reference

All routes are prefixed with `/api`.

### Auth (public)

| Method | Endpoint           | Description          |
|--------|--------------------|----------------------|
| POST   | `/auth/register`   | Create account       |
| POST   | `/auth/login`      | Get Bearer token     |

### Auth (authenticated)

| Method | Endpoint      | Description             |
|--------|---------------|-------------------------|
| POST   | `/auth/logout` | Revoke current token   |
| GET    | `/auth/me`     | Get authenticated user |

### Customer (`role:customer`)

| Method | Endpoint         | Description                    |
|--------|------------------|--------------------------------|
| POST   | `/orders`        | Place a new order              |
| GET    | `/orders/my`     | Paginated list of own orders   |
| GET    | `/orders/{id}`   | Order detail with status logs  |

### Driver (`role:driver`)

| Method | Endpoint                        | Description                          |
|--------|---------------------------------|--------------------------------------|
| GET    | `/driver/orders/available`      | Paginated list of pending orders     |
| GET    | `/driver/orders/my`             | Driver's own accepted/active orders  |
| POST   | `/driver/orders/{id}/accept`    | Accept a pending order               |
| PATCH  | `/driver/orders/{id}/status`    | Update to `in_progress` or `delivered`|

### Admin (`role:admin`) — prefix `/admin`

| Method | Endpoint                        | Description                                 |
|--------|---------------------------------|---------------------------------------------|
| GET    | `/admin/stats`                  | Platform-wide statistics                    |
| GET    | `/admin/users`                  | Paginated user list (filter by role/search) |
| GET    | `/admin/users/{id}`             | User detail with order history              |
| PATCH  | `/admin/users/{id}`             | Edit user name and phone                    |
| DELETE | `/admin/users/{id}`             | Delete user (with safe cleanup)             |
| GET    | `/admin/orders`                 | Paginated order list (filter + search)      |
| GET    | `/admin/orders/{id}`            | Full order detail with status log           |
| PATCH  | `/admin/orders/{id}/status`     | Override order to any status                |
| POST   | `/admin/orders/{id}/assign`     | Assign or reassign a driver                 |
| GET    | `/admin/drivers/pending`        | Drivers awaiting approval                   |
| GET    | `/admin/drivers/approved`       | All approved drivers                        |
| PATCH  | `/admin/drivers/{id}/approve`   | Approve a driver                            |
| PATCH  | `/admin/drivers/{id}/reject`    | Reject / suspend a driver                   |

---

## 8. Business Rules

### Driver Order Limits (self-service)
These rules apply when a driver accepts orders themselves. They do **not** apply when an admin assigns an order.

| Rule | Detail |
|------|--------|
| **Max 2 active orders** | A driver may hold at most 2 orders with status `accepted` or `in_progress` at the same time. Attempting to accept a third returns an error. |
| **Max 1 in-progress** | A driver may only have 1 order with status `in_progress` at a time. They must mark the current delivery as `delivered` before starting another. |
| **Admin bypass** | When an admin assigns an order via the admin panel, neither of the above limits is checked. |

### Order Status Transitions

#### Driver-initiated
```
pending → accepted       (via driver accepting)
accepted → in_progress   (via "Start Delivery" — blocked if another order is already in_progress)
in_progress → delivered  (via "Mark Delivered")
```

#### Admin-initiated (any transition allowed)
```
any status → any status  (admin override, logged with note "Admin override")
```

### Driver Deletion (admin)
When a driver account is deleted:
- All orders they have `accepted` or `in_progress` are reset to `pending` (available for other drivers)
- All Sanctum tokens are revoked

### Customer Deletion (admin)
When a customer account is deleted:
- All their `pending` orders are set to `cancelled`
- Their account and all associated data is removed

### Admin Account Protection
- An admin cannot delete their own account
- The last remaining admin account cannot be deleted

### Confirmation Gates
All irreversible actions require a confirmation dialog before executing:

| Who | Action | Gate |
|-----|--------|------|
| Driver | Accept order | "You will be responsible for this delivery" |
| Driver | Start delivery | "This will notify the customer you are on your way" |
| Driver | Mark delivered | "Only confirm once the customer has received the water" |
| Admin | Approve driver | Confirm intent |
| Admin | Suspend driver | Confirm impact |
| Admin | Delete user | Explains side effects |
| Admin | Cancel order | Cannot be undone |

---

## 9. Order Lifecycle

```
           Customer places order
                   │
                   ▼
              [ pending ]
           (visible to drivers)
                   │
         Driver accepts   OR   Admin assigns driver
                   │                    │
                   └────────┬───────────┘
                            ▼
                       [ accepted ]
                  (driver is assigned)
                            │
                  Driver starts delivery
                            │
                            ▼
                      [ in_progress ]
                 (customer is notified)
                            │
                  Driver marks delivered
                            │
                            ▼
                       [ delivered ]
                     (order complete)

     ── At any point, Admin can override to any status ──
     ── Admin can also cancel (→ cancelled) at any time ──
```

Every status change is recorded in the `order_status_logs` table with:
- The new status
- Who changed it (`changed_by` → user ID)
- A note (e.g. "Driver accepted order", "Admin override")
- Timestamp

---

## 10. Setup & Running Locally

### Prerequisites
- PHP 8.x + Composer
- Node.js 18+ + npm
- MySQL

### Backend

```bash
cd backend

# Install dependencies
composer install

# Copy and configure environment
cp .env.example .env
# Set DB_DATABASE, DB_USERNAME, DB_PASSWORD in .env

# Generate app key
php artisan key:generate

# Run migrations
php artisan migrate

# Seed all test data
php artisan db:seed

# Start dev server (port 8000)
php artisan serve
```

### Frontend

```bash
cd frontend

# Install dependencies
npm install

# Copy and configure environment
cp .env.local.example .env.local
# Set NEXT_PUBLIC_API_URL=http://localhost:8000
# Set NEXT_PUBLIC_GOOGLE_MAPS_KEY=your_key (optional)

# Start dev server (port 3000)
npm run dev
```

Open `http://localhost:3000` in your browser.

---

## 11. Seed Accounts

All accounts use the password: **`password`**

### Admin
| Email             | Role  |
|-------------------|-------|
| admin@water.dev   | admin |

### Customers
| Email              | Name           |
|--------------------|----------------|
| customer@water.dev | Jane Customer  |
| thabo@water.dev    | Thabo Mokoena  |
| naledi@water.dev   | Naledi Dlamini |
| sipho@water.dev    | Sipho Nkosi    |
| zanele@water.dev   | Zanele Khumalo |
| lebo@water.dev     | Lebo Sithole   |

### Drivers (Approved)
| Email               | Name            | Vehicle      | Capacity |
|---------------------|-----------------|--------------|----------|
| driver@water.dev    | John Driver     | ABC 123 GP   | 5,000 L  |
| kagiso@water.dev    | Kagiso Modise   | DEF 456 GP   | 3,000 L  |
| bongani@water.dev   | Bongani Zulu    | GHI 789 GP   | 8,000 L  |
| ayanda@water.dev    | Ayanda Mthembu  | JKL 012 WC   | 5,000 L  |

### Drivers (Pending Approval)
| Email                    | Name                | Vehicle      | Capacity |
|--------------------------|---------------------|--------------|----------|
| nompumelelo@water.dev    | Nompumelelo Ndlovu  | MNO 345 KZN  | 2,000 L  |
| tshepo@water.dev         | Tshepo Mahlangu     | PQR 678 GP   | 6,000 L  |

### Seeded Orders (10 total)
| Status       | Count | Description                                 |
|--------------|-------|---------------------------------------------|
| `delivered`  | 3     | Completed orders with full status log history |
| `in_progress`| 2     | Drivers currently en route                  |
| `accepted`   | 2     | Drivers assigned, not yet started           |
| `pending`    | 3     | Unassigned, available for drivers to accept |

---

## 12. Environment Variables

### Backend (`.env`)

| Variable              | Example                       | Description                        |
|-----------------------|-------------------------------|------------------------------------|
| `APP_KEY`             | `base64:...`                  | Laravel app encryption key         |
| `DB_CONNECTION`       | `mysql`                       | Database driver                    |
| `DB_HOST`             | `127.0.0.1`                   | Database host                      |
| `DB_PORT`             | `3306`                        | Database port                      |
| `DB_DATABASE`         | `water_delivery`              | Database name                      |
| `DB_USERNAME`         | `root`                        | Database user                      |
| `DB_PASSWORD`         | `password123`                 | Database password                  |
| `SANCTUM_STATEFUL_DOMAINS` | `localhost:3000`         | Not required for token mode        |

### Frontend (`.env.local`)

| Variable                    | Example                          | Description                          |
|-----------------------------|----------------------------------|--------------------------------------|
| `NEXT_PUBLIC_API_URL`       | `http://localhost:8000`          | Backend base URL (no trailing slash) |
| `NEXT_PUBLIC_GOOGLE_MAPS_KEY` | `AIza...`                      | Google Maps API key (optional)       |
