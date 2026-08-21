# WaterDrops Technical Documentation

Date: 2026-07-17  
Audience: investors, funders, technical reviewers, and implementation partners.  
Evidence basis: live public production checks, public pricing API, and local source-code review. Credential-gated portal behavior still requires test-account verification.

## 1. Executive Summary

WaterDrops is a South African water-delivery marketplace that connects customers who need clean water with approved independent delivery drivers. The product is implemented as a two-service web application:

- A Next.js and TypeScript frontend for customer, driver, admin, and public website experiences.
- A Laravel API backend using Sanctum bearer tokens, MySQL, and Spatie Permissions for role-based access.

The system already includes more than a basic marketplace MVP. It supports customer order placement, grouped pricing, driver approval, driver assignment, live delivery tracking, payment and commission controls, support tickets, feedback, push-notification infrastructure, audit logs, and role-based admin permissions.

## 2. Current Production Footprint

Verified live endpoints:

- Public frontend: `https://www.waterdrops.co.za`
- Public marketing page: `https://www.waterdrops.co.za/website`
- Backend API host: `https://water-drop-production.up.railway.app`
- Health check: `GET /api/ping`

Important live observation:

- The root domain redirects unauthenticated visitors to `/login`.
- The public marketing page exists at `/website`.

## 3. Technology Stack

### Frontend

- Next.js App Router
- TypeScript
- Tailwind CSS
- Axios
- React Hot Toast
- date-fns
- lucide-react icons
- PWA manifest and service worker assets

### Backend

- Laravel API
- Laravel Sanctum personal access tokens
- Spatie Permissions for admin roles and permissions
- MySQL
- Eloquent models
- Controller and service-layer structure

### Hosting And Integrations

- Vercel for frontend hosting.
- Railway for backend hosting.
- PayFast support for customer and driver payments.
- Google Maps links/components for location and navigation.
- OSRM route estimates with fallback distance and ETA calculation.
- Laravel database notifications and web push subscription support.

## 4. High-Level Architecture

```text
Customer / Driver / Admin Browser
        |
        | HTTPS
        v
Next.js Frontend on Vercel
        |
        | JSON REST API with Bearer token
        v
Laravel API on Railway
        |
        | Eloquent ORM
        v
MySQL Database
```

The frontend and backend are deployed as separate services. The frontend uses Axios to call the backend API and injects the Sanctum bearer token from local browser storage.

## 5. Roles And Responsibilities

### Customer

Customers register with a cell number, password, and place or area name. They can place water orders, view order history, track active deliveries, confirm receipt, submit support tickets, and send feedback.

### Driver

Drivers register with cell number, password, vehicle plate, and tank capacity. Driver accounts must be approved before receiving orders. Approved drivers can accept jobs, start delivery, send live location, confirm delivery, review earnings, and submit commission payments.

### Admin

Admins manage platform operations. Permissions determine whether an admin can view dashboards, manage users, manage orders, approve drivers, review fees, review payments, manage settings/pricing, handle support, manage feedback, manage admin access, or view audit logs.

## 6. Customer Journey

1. Customer registers or logs in with a cell number and password.
2. Customer opens the dashboard or new-order page.
3. Customer selects a grouped price list and adds one or more tank-size items.
4. Customer selects `asap` or `scheduled`; scheduled orders require a future date/time.
5. Customer provides a place/address and delivery coordinates.
6. Customer chooses a payment method where available. Current live public settings show customer PayFast disabled, so pay-on-delivery is the active customer path.
7. The order is created as `pending` with snapshotted items, total litres, total price, and a status log.
8. Customer can view status in order list and order detail pages.
9. Customer can cancel while the order is `pending` or `accepted`.
10. Once the driver starts delivery and status becomes `in_progress`, tracking becomes available.
11. Customer can confirm delivery after delivery has started or after the driver marks delivered.

## 7. Driver Journey

1. Driver registers with vehicle details.
2. Driver remains unapproved until admin review.
3. Approved driver opens available orders.
4. Driver accepts a `pending` order.
5. System locks in the platform commission based on the snapshotted order price.
6. Driver can hold at most two active orders across `accepted` and `in_progress`.
7. Driver can release an accepted order before delivery starts.
8. Driver starts delivery by moving the order from `accepted` to `in_progress`.
9. Driver can have only one delivery `in_progress` at a time.
10. Driver location reporting runs only for an `in_progress` order.
11. Driver confirms delivery, which marks the order `delivered`, records driver confirmation, stops tracking, and recomputes payment-policy status.
12. Driver reviews earnings and payment status, then submits EFT proof or PayFast payment when available.

## 8. Admin Journey

Admins use a permission-filtered sidebar. Available functions include:

- Dashboard statistics and recent order operations.
- User list, filters, create/edit/delete flows.
- Order list, filters, detail modal, status override, and driver assignment.
- Driver approval queue.
- Platform fees and driver commission balances.
- Payment submission review.
- Grouped delivery pricing.
- Feedback inbox.
- Support ticket inbox.
- Admin access control and admin type permissions.
- Audit logs.

## 9. Registration And Authentication

### Public Registration

Public registration supports two roles:

- Customer registration: name, cell number, password, place or area.
- Driver registration: name, cell number, password, vehicle plate, tank capacity.

Phone numbers are normalized before storage and validation.

### Login

- Customers and drivers log in with cell number and password.
- Admin login supports email and password.
- On login, prior tokens are revoked and a fresh Sanctum token is issued.

### Frontend Token Handling

- Token key: `auth_token`.
- User key: `auth_user`.
- Axios attaches `Authorization: Bearer <token>` on protected requests.
- A `401` response clears auth storage and redirects to `/login`.

## 10. Ordering

The order creation payload includes:

- `price_list_category_id`
- `items`, each with a `price_id`
- `delivery_type`: `asap` or `scheduled`
- `scheduled_at` when scheduled
- `address`
- `lat` and `lng`
- optional `save_location`
- optional notes
- optional payment method

The backend validates category and item IDs, confirms items belong to the selected category, snapshots the price list data, totals litres and price, and creates an order with `pending` status.

## 11. Order Lifecycle

Statuses:

- `pending`
- `accepted`
- `in_progress`
- `delivered`
- `cancelled`

Typical lifecycle:

```text
pending -> accepted -> in_progress -> delivered
```

Alternative paths:

- Customer cancellation: `pending` or `accepted` -> `cancelled`.
- Driver release: `accepted` -> `pending`.
- Admin status override: admin may update status where permission allows.

Every transition writes an order status log.

## 12. Order Tracking

Tracking is deliberately gated:

- Tracking is active only when an order is `in_progress`.
- The customer, assigned driver, and Super Admin can view tracking.
- Driver location updates require the assigned driver, an active in-progress order, and customer coordinates.
- When an order is cancelled, delivered, released, or reset to pending, active tracking records are removed.

Tracking payload includes:

- Order status.
- Tracking activity flag.
- Driver identity and phone when allowed.
- Driver location and staleness flag.
- Customer location.
- ETA and distance when route estimate is available.

## 13. Notifications

The system supports:

- Laravel database notifications.
- Unread count.
- Mark single notification read.
- Mark all read.
- Push subscription registration and deletion.
- Push diagnostics.
- New-order notification dispatch to configured admin types.

Notification dispatch is fault tolerant. Failures are logged without blocking order creation.

## 14. Pricing

The platform supports grouped customer-facing price lists. Current live public pricing returned:

| Category | Quantity | Price |
| --- | ---: | ---: |
| Local Water Supplies | Drum (DROM) | R60 |
| Local Water Supplies | 1000L | R250 |
| Local Water Supplies | 2000L | R350 |
| Local Water Supplies | 2200L | R400 |
| Local Water Supplies | 2400L | R400 |
| Local Water Supplies | 2500L | R400 |
| Local Water Supplies | 2700L | R400 |
| Local Water Supplies | 5000L | R800 |
| Local Water Supplies | 10000L | R1600 |
| Burgersfort(Town) Per Load (Individuals) | 2500L | R600 |
| Burgersfort(Town) Per Load (Individuals) | 3000L | R600 |
| Burgersfort(Town) Per Load (Individuals) | 5000L | R1200 |
| Burgersfort(Town) Per Load (Individuals) | 10000L | R2400 |

Pricing is cached and the public pricing endpoint is origin-gated.

## 15. Driver Assignment

Assignment rules:

- Only approved drivers can receive orders.
- Drivers blocked by payment policy cannot receive orders.
- Drivers can accept only pending orders.
- Drivers can hold no more than two active orders.
- Drivers can run no more than one in-progress delivery.
- Admin assignment also respects the payment-policy gate.

## 16. Commission And Payment Flow

Current live public commission percent: 10%.

Commission behavior:

- Order price is snapshotted when a customer creates the order.
- Platform commission is snapshotted when a driver accepts or is assigned.
- Changing future prices or commission percent does not rewrite historic accepted-order fees.

Driver payment behavior:

- Drivers can view all-time owed, confirmed paid, pending amount, and outstanding balance.
- Drivers can submit manual EFT proof.
- Drivers can initiate PayFast payments when enabled and configured.
- Admins can confirm, reject, or delete payment submissions.
- Payment confirmation recomputes driver payment state.

Progressive payment threshold:

- Fewer than 5 confirmed payments: R50 threshold.
- 5 or more confirmed payments: R200 threshold.
- When outstanding balance reaches the threshold, the driver is blocked from receiving new orders.
- Accepted but not started orders may be returned to the available pool when a driver crosses the threshold.

## 17. Administration

Admin permissions include:

- View dashboard.
- View users.
- Manage users.
- Manage admins.
- View audit logs.
- View orders.
- Manage orders.
- Manage drivers.
- View fees.
- Manage payments.
- Manage settings.
- Manage feedback.
- Manage support.

Default admin types in code:

- Super Admin
- Operations Admin
- Finance Admin
- Support Admin
- Viewer Admin

## 18. Security Controls

Observed controls:

- Bearer-token authentication using Sanctum.
- Tokens revoked on login and logout.
- Role middleware for customer, driver, and admin route groups.
- Permission checks on admin routes.
- Driver approval middleware for protected driver operational routes.
- Public pricing origin and throttle controls.
- CSRF disabled only for API routes, appropriate for token-based API usage.
- Request validation classes for key write operations.
- Phone normalization and duplicate-account checks.
- Admin cannot delete own account or the last admin account.
- Driver and customer details are hidden from unauthorized or premature views.
- PayFast signatures are generated and validated server-side.

## 19. Key Data Entities

### User

Stores identity, role, phone, generated account numbers, default location, saved locations, and admin permission metadata.

### DriverProfile

Stores vehicle plate, vehicle capacity, approval state, current location metadata, payment count, outstanding balance, and payment-block state.

### Order

Stores customer, driver, price list category, line items, total litres, delivery type, scheduled time, status, address, coordinates, notes, price, platform fee, payment method/status, payment references, and delivery confirmations.

### OrderStatusLog

Stores status history with actor and note.

### ActiveDriverLocation

Stores current location for an actively tracked delivery.

### DriverPayment

Stores manual and PayFast driver payment submissions, proof file metadata, review status, admin notes, review actor, and payment timestamps.

### SupportTicket

Stores support subject, message, priority, status, admin reply, and reply actor.

### Feedback

Stores feedback type, message, owner, and read status.

## 20. API Surface Summary

Public:

- Register.
- Login.
- Password recovery and reset.
- Public pricing.
- Payment notification callbacks.
- Ping.

Authenticated all roles:

- Logout.
- Current user.
- Profile update.
- Location update.
- Feedback.
- Support tickets.
- Notifications.
- Push subscriptions.
- Order tracking.

Customer:

- Create order.
- My orders.
- Order detail.
- Initiate order PayFast.
- Cancel order.
- Confirm delivery.

Driver:

- Available orders.
- My orders.
- Accept order.
- Release order.
- Confirm delivery.
- Update order status.
- Update location.
- Earnings.
- Payment status, initiation, history, and stats.

Admin:

- Stats.
- Audit logs.
- Admin access.
- Users.
- Orders.
- Drivers.
- Fees.
- Settings.
- Feedback.
- Support.
- Payment submissions.

## 21. Access Limitations For This Documentation Pass

The public site and public API checks were verified live. Portal screenshots and live data states still require test credentials. Until those credentials are provided, sections describing portal workflows are code-backed rather than live-session-backed.

## 22. Recommended Verification Checklist

Before external investor submission:

1. Provide test credentials for customer, approved driver, pending driver, Super Admin, and limited admin.
2. Create a test order and walk it through full lifecycle.
3. Capture customer, driver, and admin screenshots.
4. Confirm PayFast live/sandbox status with current settings.
5. Confirm current operational metrics: users, active drivers, orders, revenue, completed deliveries, and support volumes.
6. Replace planning assumptions in the business plan with management-approved figures.
