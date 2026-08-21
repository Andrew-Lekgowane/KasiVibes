# WaterDrops Business Plan

Date: 2026-07-17  
Prepared for: investor and NYDA funding review.  
Financial figures in this draft are planning assumptions unless marked as verified. Replace them with founder-approved operating numbers before submission.

## 1. Executive Summary

WaterDrops is a South African water-delivery marketplace connecting customers who need clean water with approved independent delivery drivers. The business solves a practical access problem: customers often need reliable water delivery but must coordinate manually with suppliers or drivers. WaterDrops digitizes that workflow through customer ordering, driver acceptance, delivery tracking, confirmations, pricing controls, and admin oversight.

The product is already implemented as a web application with a public website, customer portal, driver portal, and admin portal. It is built on a modern Next.js and Laravel architecture and is deployed through Vercel and Railway.

WaterDrops is seeking funding to convert the working platform into a stronger operating business: expand driver onboarding, improve production readiness, market the service locally, build trust, and formalize operations.

## 2. Business Description

WaterDrops operates as a local marketplace for water delivery. Customers order water through the platform. Approved drivers accept jobs and deliver the water. Admins manage pricing, drivers, orders, payments, and customer support.

The business can begin in one operating region and expand to additional communities as demand and driver supply grow.

## 3. Problem

Many households, sites, and small businesses need water delivery but face barriers:

- Manual coordination by phone or messaging.
- Unclear availability and pricing.
- Limited ability to track order status.
- Limited visibility into driver reliability.
- Weak customer support records.
- Informal payment and commission tracking.

These problems reduce trust, slow fulfillment, and make it harder for small delivery operators to scale.

## 4. Solution

WaterDrops provides a structured digital platform where:

- Customers can register and place water orders.
- Drivers apply and must be approved.
- Drivers accept and complete deliveries.
- Tracking starts only when delivery begins.
- Customers and drivers can confirm delivery.
- Admins manage pricing, users, orders, drivers, payments, support, feedback, and permissions.

The result is a clearer operating system for water delivery.

## 5. Target Market

Primary customers:

- Households requiring delivered water.
- Small businesses requiring water supply.
- Construction or work sites requiring tank delivery.
- Local institutions or facilities needing repeat water delivery.

Primary supply-side users:

- Independent water delivery drivers.
- Small delivery operators with water tanks or trucks.

Initial geography:

- Current public pricing references local supply and Burgersfort-area delivery, indicating an initial local-market focus.

## 6. Industry Analysis

Water delivery demand is driven by household need, service interruptions, construction activity, small-business usage, and local access constraints. In many areas, fulfillment still depends on manual relationships and direct phone coordination.

Digital ordering can improve service reliability by making demand visible, standardizing pricing, and connecting available drivers to customers more efficiently.

Key industry characteristics:

- Practical, recurring demand.
- Trust-sensitive service.
- Location-based logistics.
- Strong need for driver vetting.
- Price sensitivity.
- Opportunity for local network effects.

## 7. Competitive Analysis

Potential competitors and substitutes:

- Direct phone-based delivery drivers.
- Local water suppliers with their own trucks.
- Informal WhatsApp or Facebook community referrals.
- Customers collecting water themselves.
- Larger logistics or delivery apps if they enter the category.

WaterDrops differentiation:

- Purpose-built for water delivery.
- Local grouped pricing.
- Driver approval.
- Order lifecycle visibility.
- Live tracking once delivery starts.
- Admin payment and commission controls.
- Support and feedback workflows.

## 8. Business Model

WaterDrops can generate revenue through:

- Platform commission on completed deliveries.
- Driver service fees.
- Future subscription or premium tools for high-volume customers.
- Potential supplier partnerships.
- Potential advertising or featured placement for approved local suppliers, if appropriate.

Current verified platform setting:

- Public API returned a 10% commission percent on 2026-07-17.

## 9. Revenue Model

The core model is commission-based:

```text
Order value x platform commission percent = platform revenue per completed delivery
```

Example using the current 10% commission setting:

| Example order value | Platform commission at 10% |
| ---: | ---: |
| R250 | R25 |
| R400 | R40 |
| R800 | R80 |
| R1600 | R160 |
| R2400 | R240 |

Revenue scales with:

- Number of completed deliveries.
- Average order value.
- Repeat customer rate.
- Active driver coverage.
- Operating area expansion.

## 10. Technology

WaterDrops is implemented with:

- Next.js and TypeScript frontend.
- Laravel backend API.
- Sanctum authentication.
- Spatie role and permission controls.
- MySQL database.
- Vercel frontend hosting.
- Railway backend hosting.
- PayFast integration support.
- Google Maps/navigation and OSRM tracking estimates.

This gives the business a practical and scalable technical base for a local marketplace.

## 11. Operations

Core operating activities:

- Customer support and onboarding.
- Driver recruitment and approval.
- Pricing maintenance.
- Order monitoring.
- Delivery issue resolution.
- Payment review and commission collection.
- Marketing and community outreach.
- Technical monitoring and maintenance.

Operational controls already present in the product:

- Driver approval gate.
- Order status tracking.
- Delivery confirmations.
- Support tickets.
- Admin permissions.
- Audit logs.
- Payment threshold enforcement.

## 12. Marketing Strategy

Initial marketing should focus on trust, availability, and local relevance:

- Local community WhatsApp groups.
- Facebook community pages.
- Flyers at high-traffic local points.
- Partnerships with tank suppliers and local water businesses.
- Referral incentives for customers and drivers.
- Demonstrations for small businesses and construction sites.
- Public website improvements and SEO for local water delivery queries.

Core message:

WaterDrops makes water delivery easier to order, easier to track, and easier to manage.

## 13. Growth Strategy

Phase 1: Strengthen local operating base.

- Complete live workflow QA.
- Onboard approved drivers.
- Capture customer testimonials.
- Improve landing-page routing.
- Build support playbooks.

Phase 2: Increase local demand.

- Run community campaigns.
- Add repeat-customer offers.
- Build relationships with sites and small businesses.
- Monitor delivery quality and driver reliability.

Phase 3: Expand service areas.

- Add new local price-list categories.
- Recruit drivers in adjacent areas.
- Track demand density.
- Use admin permissions to support operational staff.

Phase 4: Add stronger analytics.

- Customer retention.
- Driver performance.
- Delivery completion time.
- Revenue per route/area.
- Support volume.

## 14. SWOT Analysis

### Strengths

- Working product already exists.
- Built around a practical local need.
- Supports customer, driver, and admin workflows.
- Driver approval and tracking build trust.
- Configurable pricing and commission controls.

### Weaknesses

- Live portal screenshots and metrics still need to be captured for funding evidence.
- Business traction numbers are not yet included in this draft.
- Root domain currently redirects to login rather than public landing page.
- Operational processes need founder-approved documentation.

### Opportunities

- Expand from one local market into nearby communities.
- Build recurring orders for households and businesses.
- Partner with approved suppliers and drivers.
- Use platform data to improve delivery reliability.
- Apply for youth enterprise and local development funding.

### Threats

- Informal competitors can undercut on price.
- Driver reliability can affect customer trust.
- Water supply availability may fluctuate.
- Payment collection and commission enforcement require discipline.
- Larger delivery platforms could enter adjacent categories.

## 15. Risk Analysis

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Driver no-show or poor service | Customer trust loss | Driver approval, support tracking, order logs, delivery confirmations |
| Incorrect pricing | Revenue or customer disputes | Admin-controlled grouped price lists and snapshotted order prices |
| Non-payment of platform fees | Cash-flow pressure | Driver payment thresholds and payment blocking |
| Data/privacy exposure | Trust and compliance risk | Role gates, hidden details, token authentication, permissioned admin routes |
| Low adoption | Slow growth | Local outreach, referrals, partnerships, public landing-page improvements |
| Technical downtime | Lost orders | Production monitoring, deployment checks, backups, support response process |

## 16. Financial Plan

This is a planning model. Replace with actual figures once monthly order data is available.

### Core Drivers

- Average order value.
- Completed orders per month.
- Platform commission percent.
- Active driver count.
- Repeat customer rate.
- Marketing cost per acquired customer.

### Illustrative Monthly Revenue Scenarios

Assumption: 10% platform commission.

| Scenario | Completed orders/month | Average order value | Gross order value | Platform revenue |
| --- | ---: | ---: | ---: | ---: |
| Early pilot | 100 | R400 | R40,000 | R4,000 |
| Local traction | 300 | R500 | R150,000 | R15,000 |
| Strong local base | 750 | R600 | R450,000 | R45,000 |
| Multi-area growth | 1,500 | R650 | R975,000 | R97,500 |

### Indicative Monthly Costs

| Cost area | Planning range |
| --- | ---: |
| Hosting and technical tools | R1,000 - R4,000 |
| Marketing and local activation | R5,000 - R25,000 |
| Support/admin operations | R5,000 - R30,000 |
| Product maintenance | R5,000 - R35,000 |
| Transport/field operations support | R5,000 - R40,000 |

## 17. Funding Request

Draft funding request range: R350,000 to R750,000, subject to founder confirmation and NYDA program fit.

Suggested use of funds:

| Use of funds | Purpose |
| --- | --- |
| Product hardening | QA, analytics, monitoring, portal improvements, security checks |
| Marketing | Local campaigns, flyers, signage, community activations |
| Driver onboarding | Vetting, training materials, onboarding support |
| Operations | Support process setup, admin tools, customer service |
| Compliance and professional services | Business documents, accounting, legal, policy documentation |
| Working capital | Initial growth runway while order volume scales |

## 18. Roadmap

### 0-3 Months

- Complete live portal evidence capture.
- Fix root landing-page routing or clarify route strategy.
- Onboard initial approved driver pool.
- Launch local acquisition campaign.
- Track real customer/order metrics.

### 3-6 Months

- Add operational dashboards and KPI exports.
- Strengthen driver performance reporting.
- Add repeat order or saved-order convenience features.
- Expand support playbooks.
- Collect testimonials.

### 6-12 Months

- Expand into additional delivery areas.
- Build partner pipeline.
- Improve automated dispatch and route intelligence.
- Add stronger payment automation.
- Prepare investor update pack with real traction.

## 19. Appendices

### Appendix A: Current Public Pricing Evidence

Current public pricing was retrieved from the live production API on 2026-07-17 using the WaterDrops website origin. See the technical documentation for the full price table.

### Appendix B: Product Evidence

See `docs/funding/waterdrops-product-evidence-nyda.md`.

### Appendix C: Technical Documentation

See `docs/technical/waterdrops-technical-documentation.md`.

### Appendix D: Screenshot Catalog

See `docs/product-exploration/phase-3-screenshot-catalog.md`.

