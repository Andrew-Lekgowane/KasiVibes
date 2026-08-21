# WaterDrops Phase 3 Screenshot Catalog

Date: 2026-07-17  
Status: public/auth screenshots captured; credential-gated screenshots pending test logins.

## Folder Structure

Screenshots are stored under:

`docs/product-exploration/screenshots/`

Captured public/auth images currently live in:

`docs/product-exploration/screenshots/phase-1/`

Phase 3 category folders are prepared under:

`docs/product-exploration/screenshots/phase-3/`

## Captured Screenshots

| Screenshot | Title | Description | Purpose | Business Value |
| --- | --- | --- | --- | --- |
| `phase-1/01-root-viewport.png` | Root URL Redirect | Shows the signed-out root domain resolving to the login screen. | Document current production routing behavior. | Highlights a funding/investor presentation issue: the advertised landing URL is not currently the public marketing page for signed-out visitors. |
| `phase-1/02-public-website-viewport.png` | Public Website Hero | Shows Water Drops hero, value proposition, and price-list image. | Document public positioning and pricing visibility. | Demonstrates that the venture already has a public, branded customer-acquisition surface. |
| `phase-1/03-login-viewport.png` | Login Screen | Shows cell-number login with password flow. | Document authentication entry point. | Demonstrates low-friction mobile-friendly account access for customers and drivers. |
| `phase-1/04-register-viewport.png` | Registration Screen | Shows customer/driver onboarding selector and customer fields. | Document marketplace onboarding. | Demonstrates that both demand-side and supply-side users can be onboarded from one product. |

## Required Screenshots Still Pending Credentials

The original Phase 3 brief requested screenshots for the following areas. These cannot be captured honestly from the live production portals without test accounts.

| Requested Screenshot | Status | Notes |
| --- | --- | --- |
| Landing Page | Captured | Public page is `/website`; root redirects to `/login`. |
| Registration | Captured | Customer tab captured; driver tab should be captured during live walkthrough. |
| Login | Captured | Public auth screen captured. |
| Customer Dashboard | Pending credentials | Requires customer login. |
| Driver Dashboard | Pending credentials | Requires approved driver login. |
| Admin Dashboard | Pending credentials | Requires admin login. |
| Order Placement | Pending credentials | Requires customer login and controlled test order. |
| Driver Accept Order | Pending credentials | Requires approved driver and available test order. |
| Order Tracking | Pending credentials | Requires order in `in_progress` state. |
| Reports | Pending clarification | Code exposes dashboards, fees, payments, audit logs; no dedicated reports route found. |
| Users | Pending credentials | Requires admin login with user permissions. |
| Settings | Pending credentials | Pricing/settings available to admin with manage settings permission. |
| Pricing | Pending credentials | Public pricing verified by API; admin pricing UI needs admin login. |
| Notifications | Pending credentials | Requires authenticated user with notifications. |
| Maps | Pending credentials | Order placement/location and tracking screens need authenticated workflow. |
| Profile | Pending credentials | Requires authenticated role. |
| Payments | Pending credentials | Driver and admin payment screens require login. |
| Feedback | Pending credentials | Feedback control exists in app chrome; admin inbox requires login. |
| Support | Pending credentials | Customer/driver/admin support screens require login. |
| Audit Logs | Pending credentials | Requires admin with audit permission. |

## Recommended Live Capture Sequence

1. Start from `/website`, then `/register`, `/login`.
2. Log in as customer and capture dashboard, profile, support, orders, and new-order flow.
3. Create a small test order.
4. Log in as approved driver and capture dashboard, available orders, accept confirmation, my deliveries, start delivery, earnings, payments, support, and profile.
5. Move the test order to `in_progress` and capture customer tracking, driver location behavior, and admin tracking.
6. Confirm delivery from driver and customer views.
7. Log in as admin and capture dashboard, users, orders, driver approvals, fees, payments, pricing, feedback, support, access, and audit logs.
8. Export final screenshot catalog with captions and business value notes.

## Screenshot Quality Standard

Each screenshot should:

- Use a clean browser viewport.
- Avoid showing private credentials or personal data unless using test accounts.
- Capture the full relevant UI state.
- Include a title, description, purpose, and business value.
- Be grouped by workflow rather than dumped into one folder.

