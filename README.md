# Water Delivery Marketplace — MVP

A production-ready marketplace connecting customers who need water delivered with truck drivers who fulfill those orders. Built with Next.js (frontend) and Laravel (backend) as two completely separate services.

---

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        CLIENT BROWSER                           │
│                   Next.js App (Port 3000)                       │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────┐   │
│  │ Customer │  │  Driver  │  │  Admin   │  │  Auth Pages  │   │
│  │Dashboard │  │Dashboard │  │Dashboard │  │ Login/Reg    │   │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └──────┬───────┘   │
│       └──────────────┴──────────────┴───────────────┘           │
│                           Axios (REST)                           │
└───────────────────────────────┬─────────────────────────────────┘
                                │ HTTPS / JSON
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│                   Laravel API (Port 8000)                        │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │                  Sanctum Auth Middleware                  │   │
│  │          Role Middleware (customer/driver/admin)          │   │
│  └──────────────────────────────────────────────────────────┘   │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────┐   │
│  │  Auth    │  │  Order   │  │  Driver  │  │    Admin     │   │
│  │Controller│  │Controller│  │Controller│  │  Controller  │   │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └──────┬───────┘   │
│       └──────────────┴──────────────┴───────────────┘           │
│                         Eloquent ORM                             │
└───────────────────────────────┬─────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│                     PostgreSQL Database                          │
│   users  │  driver_profiles  │  orders  │  order_status_logs    │
└─────────────────────────────────────────────────────────────────┘
```

---

## Database Schema

```
users
  id              BIGINT PK
  name            VARCHAR(255)
  email           VARCHAR(255) UNIQUE
  password        VARCHAR(255)
  phone           VARCHAR(20)
  role            ENUM('customer','driver','admin')
  created_at      TIMESTAMP
  updated_at      TIMESTAMP

driver_profiles
  id              BIGINT PK
  user_id         FK → users.id
  vehicle_plate   VARCHAR(20)
  vehicle_capacity_liters  INT
  is_approved     BOOLEAN DEFAULT false
  current_lat     DECIMAL(10,7) NULLABLE
  current_lng     DECIMAL(10,7) NULLABLE
  created_at      TIMESTAMP
  updated_at      TIMESTAMP

orders
  id              BIGINT PK
  customer_id     FK → users.id
  driver_id       FK → users.id NULLABLE
  quantity_liters INT
  delivery_type   ENUM('asap','scheduled')
  scheduled_at    TIMESTAMP NULLABLE
  status          ENUM('pending','accepted','in_progress','delivered','cancelled')
  address         TEXT
  lat             DECIMAL(10,7)
  lng             DECIMAL(10,7)
  notes           TEXT NULLABLE
  created_at      TIMESTAMP
  updated_at      TIMESTAMP

order_status_logs
  id              BIGINT PK
  order_id        FK → orders.id
  status          VARCHAR(50)
  changed_by      FK → users.id
  note            TEXT NULLABLE
  created_at      TIMESTAMP
```

---

## API Endpoints

| Method | Endpoint                            | Role    | Description              |
|--------|-------------------------------------|---------|--------------------------|
| POST   | /api/auth/register                  | Public  | Register new user        |
| POST   | /api/auth/login                     | Public  | Login, returns token     |
| POST   | /api/auth/logout                    | Auth    | Revoke token             |
| GET    | /api/auth/me                        | Auth    | Get current user         |
| POST   | /api/orders                         | Customer| Create new order         |
| GET    | /api/orders/my                      | Customer| My orders                |
| GET    | /api/orders/{id}                    | Auth    | Get order detail         |
| GET    | /api/driver/orders/available        | Driver  | Available orders         |
| POST   | /api/driver/orders/{id}/accept      | Driver  | Accept an order          |
| PATCH  | /api/driver/orders/{id}/status      | Driver  | Update order status      |
| GET    | /api/driver/orders/my               | Driver  | Driver's accepted orders |
| GET    | /api/admin/stats                    | Admin   | Dashboard stats          |
| GET    | /api/admin/users                    | Admin   | List all users           |
| GET    | /api/admin/orders                   | Admin   | List all orders          |
| GET    | /api/admin/drivers/pending          | Admin   | Pending driver approvals |
| PATCH  | /api/admin/drivers/{id}/approve     | Admin   | Approve driver           |
| PATCH  | /api/admin/drivers/{id}/reject      | Admin   | Reject driver            |
| PATCH  | /api/admin/orders/{id}/status       | Admin   | Override order status    |

---

## Project Structure

```
supplyservices/
├── backend/          ← Laravel REST API
│   ├── app/
│   │   ├── Http/
│   │   │   ├── Controllers/
│   │   │   │   ├── AuthController.php
│   │   │   │   ├── OrderController.php
│   │   │   │   ├── DriverController.php
│   │   │   │   └── AdminController.php
│   │   │   ├── Middleware/
│   │   │   │   └── RoleMiddleware.php
│   │   │   └── Requests/
│   │   │       ├── RegisterRequest.php
│   │   │       ├── LoginRequest.php
│   │   │       └── CreateOrderRequest.php
│   │   └── Models/
│   │       ├── User.php
│   │       ├── DriverProfile.php
│   │       ├── Order.php
│   │       └── OrderStatusLog.php
│   ├── database/migrations/
│   └── routes/api.php
│
└── frontend/         ← Next.js App
    └── src/
        ├── app/
        │   ├── (auth)/login & register
        │   ├── (customer)/dashboard, orders, orders/[id]
        │   ├── (driver)/dashboard, orders, my-orders
        │   └── (admin)/dashboard, users, orders, drivers
        ├── components/
        │   ├── ui/       ← Button, Input, Badge, Card, Modal
        │   ├── layout/   ← DashboardLayout, Navbar, Sidebar
        │   ├── orders/   ← OrderCard, OrderForm, OrderStatusBadge
        │   └── maps/     ← LocationPicker
        ├── context/      ← AuthContext
        ├── hooks/        ← useAuth, useOrders
        └── lib/          ← api.ts, types.ts, auth.ts
```

---

## Quick Start

### Backend

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
# Configure DB in .env
php artisan migrate
php artisan db:seed          # creates admin user
php artisan serve            # runs on :8000
```

### Frontend

```bash
cd frontend
npm install
cp .env.example .env.local
# Set NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev                  # runs on :3000
```

### Default Admin
- Email: `admin@water.dev`
- Password: `password`

---

## User Flows

**Customer:** Register → Login → Place Order (pick location on map) → Track status

**Driver:** Register → Wait for admin approval → Login → View available orders → Accept → Update status

**Admin:** Login → Dashboard stats → Approve/reject drivers → Monitor all orders
