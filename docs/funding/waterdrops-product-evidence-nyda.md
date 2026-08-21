# WaterDrops Product Evidence Document

Date: 2026-07-17  
Prepared for: NYDA funding and investor-readiness review.  
Evidence basis: live public app checks, current public pricing API, and source-code review. Credential-gated portal screenshots remain pending test logins.

## 1. Application Overview

WaterDrops is a local water-delivery marketplace built for South African communities where reliable access to clean delivered water is a recurring need. The platform connects customers who need water with approved independent drivers who can deliver it.

The product is already implemented as a working web application with customer, driver, and admin portals. It includes ordering, driver assignment, delivery tracking, pricing controls, platform commission tracking, payments, support, feedback, notifications, and role-based administration.

## 2. Product Purpose

WaterDrops reduces the friction of water delivery by replacing manual phone-based coordination with a structured marketplace workflow:

1. Customer places a water order.
2. Driver accepts and starts delivery.
3. Customer can track delivery once it begins.
4. Driver and customer confirm completion.
5. Admin monitors orders, drivers, pricing, and payments.

## 3. Feature Overview

| Capability | Evidence | Business Meaning |
| --- | --- | --- |
| Public website | Live `/website` route verified | WaterDrops has a public customer-acquisition surface. |
| Customer onboarding | Register screen verified and code-reviewed | Customers can self-register with cell number and area. |
| Driver onboarding | Register code-reviewed | Drivers can apply with vehicle details and wait for approval. |
| Admin-controlled driver approval | Backend and admin routes reviewed | Platform can protect customers by approving drivers before work. |
| Order placement | Customer order form and backend service reviewed | Customers can request water with category, size, schedule, and location. |
| Pricing control | Live pricing API and admin settings reviewed | Admin can manage grouped delivery price lists. |
| Driver acceptance | Driver service reviewed | Drivers accept pending orders and become responsible for delivery. |
| Delivery tracking | Tracking service reviewed | Tracking becomes active only after the driver starts delivery. |
| Commission flow | Driver service, admin service, and payment controller reviewed | Platform commission is calculated and tracked per delivered order. |
| Support and feedback | Controllers and pages reviewed | The product has customer-care feedback loops. |
| Notifications | Notification services reviewed | The platform can alert admin users about important activity. |
| Audit logs and permissions | Admin permissions reviewed | Operational control is suitable for multi-admin growth. |

## 4. System Capabilities

### Marketplace Operations

- Customer order creation.
- Driver order acceptance.
- Admin driver assignment.
- Order status lifecycle.
- Delivery confirmation by customer and driver.
- Driver release before delivery starts.
- Admin override for controlled operations.

### Financial Controls

- Current live commission percent: 10%.
- Order prices are snapshotted at order creation.
- Driver commission is snapshotted at acceptance or assignment.
- Driver balances track owed, paid, pending, and outstanding amounts.
- Admin can approve or reject payment submissions.
- Payment thresholds block drivers with outstanding balances from receiving more orders.

### Trust And Safety

- Driver approval gate.
- Tracking only after delivery starts.
- Hidden customer details before in-progress delivery.
- Hidden driver contact on completed/cancelled customer views.
- Role-based admin access.
- Audit logs for sensitive operations.

### Service Support

- Customer and driver support tickets.
- Admin support inbox.
- Feedback submission and admin feedback inbox.
- Database notifications and push subscription infrastructure.

## 5. Customer Features

- Register with full name, cell number, password, and area.
- View dashboard and order history.
- Place a new order from available price-list categories.
- Select ASAP or scheduled delivery.
- Provide delivery coordinates and address/place.
- Track driver once delivery is in progress.
- Confirm delivery.
- Submit support requests.
- Submit feedback.

## 6. Driver Features

- Apply as delivery driver with vehicle details.
- Await admin approval before operating.
- View available orders.
- Accept pending orders.
- Release accepted orders before starting.
- Start delivery.
- Share live location during active delivery.
- Confirm completed delivery.
- View earnings and platform-fee obligations.
- Submit payment proof or use PayFast where configured.
- View payment history and payment warnings.

## 7. Admin Features

- Dashboard metrics.
- User management.
- Order management.
- Driver approvals.
- Driver assignment.
- Status overrides.
- Delivery pricing management.
- Platform fee and commission management.
- Driver payment submission review.
- PayFast availability controls.
- Feedback inbox.
- Support ticket inbox.
- Admin role/type management.
- Audit logs.

## 8. Screenshots And Captions

Available screenshots are stored in `docs/product-exploration/screenshots/phase-1/`.

### Root URL Redirect

File: `01-root-viewport.png`

Caption: Signed-out users currently land on the login screen when visiting the root domain.

Business value: This proves the authenticated app is deployed and reachable, while also identifying a clear improvement before investor demos: route the root domain to the public landing page or intentionally explain the login-first behavior.

### Public Website

File: `02-public-website-viewport.png`

Caption: Water Drops public hero page with pricing visual and calls to action.

Business value: Demonstrates brand presence, pricing transparency, and customer-facing positioning.

### Login

File: `03-login-viewport.png`

Caption: Cell-number login screen for WaterDrops users.

Business value: Shows mobile-friendly access for communities where cell number identity is practical.

### Registration

File: `04-register-viewport.png`

Caption: Customer/driver registration entry point.

Business value: Shows the foundation of a two-sided marketplace: both demand and supply can enter through the same product.

## 9. Business Benefits

- Improves access to clean water by making ordering easier.
- Creates earning opportunities for independent delivery drivers.
- Gives admins operational visibility over orders and driver performance.
- Reduces manual coordination through structured order status and assignment.
- Builds financial discipline through platform-fee tracking and payment thresholds.
- Supports future expansion through permissioned admin roles and configurable pricing.

## 10. Competitive Advantages

- Local-first pricing and delivery workflow.
- Marketplace model serving both households/businesses and drivers.
- Driver approval gate for trust and quality control.
- Live delivery tracking tied to delivery start, protecting privacy before work begins.
- Commission snapshotting protects historical financial accuracy.
- Support, feedback, notifications, and audit logs make the system more mature than a simple order form.
- Configurable grouped price lists support multiple service areas or product categories.

## 11. NYDA Funding Fit

WaterDrops aligns with youth enterprise and local economic development goals because it:

- Uses technology to solve a practical community service problem.
- Creates income channels for local delivery drivers.
- Can scale from one service area to multiple areas.
- Has a working product foundation rather than only an idea.
- Can use funding for adoption, operational readiness, compliance, marketing, and driver network growth.

## 12. Funding-Ready Evidence Checklist

Completed:

- Public website verified.
- API health verified.
- Current public pricing verified.
- Technical source reviewed.
- Public/auth screenshots captured.
- Core business rules documented.

Pending:

- Live customer portal screenshots.
- Live driver portal screenshots.
- Live admin portal screenshots.
- Test order lifecycle screenshots.
- Founder-approved financials.
- Registered business documents.
- Customer/driver traction metrics.
- Operational area coverage map.
- Bank/payment account confirmation.

## 13. Recommended Next Evidence Additions

1. Capture a full customer order from registration to delivery confirmation.
2. Capture approved-driver acceptance and delivery start.
3. Capture admin driver approval and order management.
4. Add real operating metrics: active customers, active drivers, completed deliveries, monthly order volume, revenue, and repeat users.
5. Add founder profile and business registration details.
6. Add use-of-funds table matched to the requested NYDA funding amount.

