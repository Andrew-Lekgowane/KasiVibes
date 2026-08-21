# WaterDrops Phase 1 Product Exploration Notes

Date: 2026-07-17  
Scope: preliminary product exploration before investor/funding documentation.

## Exploration Status

This pass combines live public-site verification with source-code review. Credential-gated customer, driver, and admin portal walkthroughs are not complete yet because test login credentials were not available in this session.

## Evidence Sources

- Live frontend: `https://www.waterdrops.co.za`
- Live public landing route: `https://www.waterdrops.co.za/website`
- Live backend API host from deployed frontend bundle: `https://water-drop-production.up.railway.app`
- Backend health check: `GET /api/ping` returned `{"status":"ok","message":"system alive"}`
- Public pricing API: `GET /api/pricing` with WaterDrops website origin returned current pricing and commission data.
- Local source reviewed: Next.js frontend, Laravel routes/controllers/services/models, existing project documentation.

## Live Production Findings

- `https://www.waterdrops.co.za/` redirects unauthenticated visitors to `/login`.
- The marketing/public landing page is available at `/website`.
- The frontend is served by Vercel and the backend API is served by Railway.
- Public pricing is origin-protected. A generic request returns `Pricing is available from the WaterDrops website.`; a request from the WaterDrops origin returns the pricing payload.
- Current public price categories:
  - Local Water Supplies: Drum (DROM) R60, 1000L R250, 2000L R350, 2200L R400, 2400L R400, 2500L R400, 2700L R400, 5000L R800, 10000L R1600.
  - Burgersfort(Town) Per Load (Individuals): 2500L R600, 3000L R600, 5000L R1200, 10000L R2400.
- Current commission percent returned by public pricing: 10%.
- Customer PayFast payments are currently disabled with the message: `Online customer payments are temporarily disabled for maintenance. Please choose pay on delivery.`

## Product Summary

WaterDrops is a South African local water-delivery marketplace connecting customers who need clean water with approved independent delivery drivers. The system supports customer ordering, driver order fulfilment, live delivery tracking, delivery confirmations, platform commission tracking, driver payment submissions, admin operations, support tickets, feedback, notifications, and role-based administration.

## Technology Stack

- Frontend: Next.js App Router, TypeScript, Tailwind CSS, Axios, React Hot Toast, date-fns, lucide-react.
- Backend: Laravel, Sanctum bearer-token authentication, Spatie Permissions, MySQL, controller/service/model structure.
- Hosting: Vercel frontend, Railway backend.
- Payments: PayFast support exists for customer order payment initiation and driver platform-fee payment initiation, with admin-controlled availability.
- Maps/tracking: Google Maps UI components plus backend OSRM route estimates with fallback distance/ETA calculation.
- Notifications: database notifications plus push subscription support.

## Roles

- Customer: registers with cell number, default place/area, and password; places water orders; views order history; tracks active delivery; confirms delivery; submits support tickets and feedback.
- Driver: registers with cell number, vehicle plate, tank capacity, and password; waits for admin approval; accepts available orders; starts delivery; shares location during active delivery; confirms delivery; reviews earnings and platform-fee balance; submits payment proof or PayFast payment.
- Admin: manages dashboard, users, orders, driver approvals, platform fees, payment submissions, pricing, feedback, support, admin access, and audit logs according to assigned permissions.

## Public And Auth Screens Verified

- `/website`: public marketing page with Water Drops hero, current price-list image, customer/driver/admin value statements, and calls to register/sign in.
- `/login`: sign-in form using registered cell number for customer/driver accounts; admin login supports email on the backend.
- `/register`: customer/driver segmented registration form. Customer registration asks for place/area name. Driver registration asks for vehicle plate and tank capacity.
- `/`: unauthenticated root redirects to `/login`.

## Customer Journey From Code

1. Customer registers with name, cell number, password, and place/area name.
2. Customer can create an order from grouped price-list categories and one or more tank-size line items.
3. Customer chooses `asap` or `scheduled`; scheduled deliveries require a future date/time.
4. Customer must provide address/place plus latitude and longitude.
5. Order starts as `pending`, stores snapshotted line items, total litres, total price, payment method, and initial status log.
6. Customer sees dashboard counts, recent orders, paginated order list, order details, status timeline, and order logs.
7. Customer may cancel while status is `pending` or `accepted`; cancellation is blocked once the order is `in_progress`.
8. Customer can track driver only when an assigned order is `in_progress`.
9. Customer can confirm delivery once order is `in_progress` or `delivered`.
10. Customer can submit support tickets and feedback.

## Driver Journey From Code

1. Driver registers with name, cell number, password, vehicle plate, and tank capacity.
2. Driver profile is created with `is_approved = false`; admin approval is required.
3. Approved driver can view pending available orders.
4. Driver can accept only `pending` orders.
5. Driver can hold at most two active orders across `accepted` and `in_progress`.
6. Driver can have only one `in_progress` delivery at a time.
7. Driver may release an order only while it is still `accepted`; released orders return to `pending`.
8. Driver starts delivery by changing status from `accepted` to `in_progress`.
9. Driver location reporting is active only for `in_progress` orders.
10. Driver confirms delivery, which changes order status to `delivered`, records `driver_delivery_confirmed_at`, stops tracking, and recomputes payment-policy state.
11. Driver can view earnings, commission owed/paid/pending/outstanding, payment warnings, payment history, and submit EFT proof or PayFast payments.

## Admin Journey From Code

1. Admin can view dashboard stats and recent orders when granted `view dashboard`.
2. Admin can manage users according to `view users` and `manage users`.
3. Admin can view, filter, assign drivers to, and override order statuses according to order permissions.
4. Admin can approve or reject driver applications.
5. Admin can review platform fees, commission percent, outstanding balances, and payment-blocked drivers.
6. Admin can review, confirm, reject, and delete driver payment submissions.
7. Admin can manage grouped delivery pricing and platform settings.
8. Admin can manage feedback and support inboxes.
9. Admin can manage admin users/admin types and permission sets.
10. Admin can view audit logs where permissioned.

## Business Rules Identified

- Auth uses Sanctum personal access tokens stored by the frontend and sent as bearer tokens.
- Login identifier is cell number for customers/drivers and email for admins.
- Customer and driver phone numbers are normalized before validation.
- Customers and drivers can register publicly; admins are managed through admin access flows.
- Driver accounts require approval before they can receive orders.
- Orders use statuses: `pending`, `accepted`, `in_progress`, `delivered`, `cancelled`.
- Order prices and line items are snapshotted at order creation.
- Platform commission is snapshotted when a driver accepts or is assigned to an order.
- Drivers with fewer than five confirmed payments have a R50 outstanding-balance threshold; drivers with five or more confirmed payments have a R200 threshold.
- A driver whose outstanding balance reaches the threshold is blocked from receiving new assignments until paid down.
- When a driver crosses the payment threshold, accepted but not yet started orders are returned to the available pool.
- Driver exact delivery details and customer identity are hidden until the order is `in_progress`.
- Customer access to driver contact is hidden after delivered/cancelled orders.
- Tracking is active only when order status is `in_progress`.
- Only the order customer, assigned driver, or Super Admin can view tracking.
- Location updates require an assigned driver, active `in_progress` order, and customer delivery coordinates.
- OSRM is used for route estimates when available; fallback distance/ETA is computed if OSRM fails.
- Customer cancellation is blocked after delivery starts.
- Customer delivery confirmation and driver delivery confirmation are tracked separately.
- Public pricing is cached and origin-gated.
- PayFast availability is controlled by admin platform settings.

## Page Inventory

Customer:

- `/customer/dashboard` - dashboard with order counts and recent orders.
- `/customer/orders` - paginated customer orders with delivery confirmation actions.
- `/customer/orders/new` - new order form.
- `/customer/orders/[id]` - order detail, timeline, cancel, confirm delivery, tracking link.
- `/customer/orders/[id]/tracking` - track driver.
- `/customer/support` - create and review support tickets.

Driver:

- `/driver/dashboard` - active deliveries and available orders.
- `/driver/orders` - available orders and accept flow.
- `/driver/my-orders` - assigned deliveries, release/start/confirm actions.
- `/driver/earnings` - earnings and commission breakdown.
- `/driver/payments` - payment balance, PayFast/EFT actions, payment history.
- `/driver/support` - support tickets.

Admin:

- `/admin/dashboard` - platform stats and recent order operations.
- `/admin/users` - user management.
- `/admin/orders` - order management, order detail modal, driver assignment, tracking.
- `/admin/drivers` - driver approval queue.
- `/admin/fees` - commission, PayFast availability, driver balances.
- `/admin/payments` - payment submission review.
- `/admin/pricing` - grouped delivery pricing.
- `/admin/feedback` - feedback inbox.
- `/admin/support` - support inbox.
- `/admin/access` - admin users, admin types, permissions.
- `/admin/audit-logs` - audit trail.

## Screenshot Catalog

Screenshots are stored in `docs/product-exploration/screenshots/phase-1/`.

| File | Title | Description | Purpose | Business Value |
| --- | --- | --- | --- | --- |
| `01-root-viewport.png` | Root URL Redirect | Shows unauthenticated root URL landing on the sign-in screen. | Document current root-route behavior. | Identifies a possible investor-facing landing-page mismatch because the advertised landing URL is not the marketing page for signed-out visitors. |
| `02-public-website-viewport.png` | Public Website Hero | Shows Water Drops public hero, price-list visual, and primary calls to action. | Capture public brand and value proposition. | Demonstrates customer-facing market positioning, pricing visibility, and trust cues. |
| `03-login-viewport.png` | Login Screen | Shows cell-number login and password flow. | Capture authentication entry point. | Demonstrates mobile-friendly account access for customers and drivers. |
| `04-register-viewport.png` | Registration Screen | Shows customer/driver role selector and customer registration fields. | Capture onboarding entry point. | Demonstrates two-sided marketplace onboarding. |

## Access Gaps

The following cannot be honestly completed until test credentials are available:

- Customer portal walkthrough after login.
- Driver portal walkthrough after login.
- Admin portal walkthrough after login.
- Screenshots for dashboards, order placement, driver accept/start/confirm delivery, live tracking, reports, users, settings, notifications, maps, profile, payments, feedback, support, and audit logs.
- Workflow notes that depend on live production data rather than code.

## Recommended Next Phase 1 Actions

1. Provide test credentials for a customer, an approved driver, a pending driver if available, a Super Admin, and any limited-permission admin types that should be documented.
2. Use a small test order to walk the full lifecycle: create order, accept, start delivery, tracking, customer confirmation, driver confirmation, admin review.
3. Capture screenshots for each portal and workflow from the live app.
4. Reconcile live behavior with source-code expectations and flag discrepancies before writing Phase 2 investor documentation.
