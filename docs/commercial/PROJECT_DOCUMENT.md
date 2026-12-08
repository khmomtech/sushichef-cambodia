# Sushi Chef Cambodia
## Project scope, delivery and commercial document

**Version:** 1.0  
**Prepared:** 7 December 2026  
**Client/business:** Sushi Chef Cambodia — client legal name to confirm  
**Service provider:** To confirm  
**Document status:** Draft for client review and agreement

### 1. Project overview

Sushi Chef Cambodia is a restaurant ordering system connecting customers, branch teams and business management. The project contains a customer website, Flutter mobile application, staff administration panel and backend services. Customers browse food, place pickup or delivery orders and follow progress. Branch teams receive and process orders, while the owner manages menu content, branches and staff access.

This document consolidates the project description and commercial terms. Feature descriptions are based on the existing repository and project guides. They do not constitute fresh production, device or app-store verification. Existing historical documents sometimes describe the system as ready; final acceptance is governed by recorded UAT results and the release checks below.

### 2. Business objectives

- Provide a branded ordering experience in Khmer and English.
- Centralize menu, category, branch and customer order information.
- Route orders to the responsible branch and support kitchen processing through the panel and Telegram.
- Give customers clear order progress and access to their order history and rewards.
- Give owners and managers access appropriate to their responsibilities.

### 3. System scope and deliverables

| Deliverable | Description | Evidence / acceptance basis |
|---|---|---|
| Customer website | Home, menu, item selection, cart, checkout, account and business information | `frontend/src/pages`; customer UAT |
| Mobile application | Flutter customer interface for menu, cart, orders, branches, account, alerts and rewards | `mobile-app/lib/screens`; physical-device UAT required |
| Ordering services | Order validation, pricing, pickup/delivery workflows, order history and updates | Backend routes and UAT |
| Staff panel | Order handling, menu/categories, branches, customers, artwork, staff and audit functions according to role | `ADMIN.md`; manager/owner UAT |
| Telegram workflow | Branch order cards and permitted status actions | Staff UAT and branch routing checks |
| Customer loyalty | Reward browsing and redemption flows | Customer UAT with agreed reward rules |
| Developer accounts | Google Play Console registration and Apple Developer Program membership for the first year | Account activation records and client access |
| Documentation and handover | User/operations guides, UAT guide, deployment reference and access handover | Delivery checklist signed by client |

The table describes the existing project baseline. Any expansion beyond the agreed baseline must be recorded with its price and delivery impact before work starts. Repository presence alone does not demonstrate that an item passed acceptance or was published.

### 4. Users and access

| User | Responsibilities |
|---|---|
| Customer | Browse, sign in, order, track progress, view history and use rewards |
| Branch staff | Process permitted orders for assigned branches |
| Branch manager | Manage own branch orders and permitted customer views; cancel orders where authorized |
| Global manager | Manage global content where authorized by the configured role |
| Owner | Manage business content, branches, staff and activity records |

The server enforces role and branch permissions. Shared owner credentials are not intended for routine staff use. Passwords and tokens must be transferred separately from this document.

### 5. Core business workflow

1. Customer selects the branch, browses the menu and adds items to the cart.
2. Customer signs in and chooses pickup or delivery, providing the required details.
3. The system validates availability, opening hours and totals before accepting the order.
4. The responsible branch receives the order through its configured operational channel.
5. Staff progress pickup orders through **CONFIRMED → PREPARING → READY → COMPLETED**.
6. Delivery orders follow **CONFIRMED → PREPARING → READY → DELIVERING → COMPLETED**.
7. Customer receives the supported progress updates and can review order history.
8. Cancellation permissions, wallet credits and reward adjustments follow the implemented rules and must pass UAT.

Menu prices, delivery fees, opening hours, branch assignments and reward rules must be confirmed by the client before launch. Cancellation and refund behavior must not be interpreted as proof of an integrated external payment refund.

### 6. Technology and operational setup

The repository uses React and TypeScript for the web interface, Flutter for mobile, Fastify/TypeScript for the API, and Prisma with MySQL for data. Existing deployment documentation describes Docker services behind nginx with HTTPS and Telegram integration.

The documented customer site is https://sushichef.kaknnea.com and the staff panel is at `/admin`. These addresses are references from existing documentation; availability was not tested for this document. Production secrets, backup locations and technical deployment procedures remain in restricted operational handover material.

### 7. Project price and included account coverage

| Item | Agreed amount / treatment |
|---|---|
| Total project package | **US$900** |
| Google Play developer account registration | Included in the US$900 package for the first year |
| Apple developer membership | Included in the US$900 package for the first year |
| Additional first-year developer account charge to client | **US$0** beyond the package total |

Record each account's activation date and coverage end date at handover. First-year coverage begins from the applicable registration or membership activation date. Confirm responsibility for any charges after the included first year. This document does not promise coverage beyond that period.

Confirm account ownership, legal registration details and recovery contacts with the client before registration. The client must receive the agreed account access and handover records. Account registration and app publication are separate milestones; store acceptance remains subject to the platform's review.

Hosting, domain renewal, SMS, payment services, other third-party usage charges, ongoing maintenance and taxes are **not commercially specified by the confirmed US$900 statement**. Confirm their treatment in writing; this draft does not invent additional included services or charges.

### 8. First deposit request and payment proposal

The total price is confirmed by the project owner. The deposit percentage and payment milestones have not yet been confirmed by the client.

| Payment | Proposed amount | Proposed timing | Status |
|---|---|---|---|
| First deposit — 50% | **US$450** | On client acceptance of the deposit request | Proposed |
| Remaining balance — 50% | **US$450** | Milestone/date to agree in writing | Proposed |
| Total | **US$900** | | Confirmed total |

Payment recipient: ____________________  
Payment method/account: ____________________  
Deposit due date: ____________________  
Invoice/reference: ____________________

Issue a receipt after payment is actually received. This document is not a receipt and does not assert that any payment has been made.

### 9. Delivery plan and responsibilities

| Stage | Provider responsibility | Client responsibility | Completion evidence |
|---|---|---|---|
| Scope confirmation | Present baseline and outstanding items | Confirm business rules, price and payment schedule | Written confirmation |
| Content/configuration | Configure agreed content and settings | Supply approved menu, prices, images, branch details and policies | Content review |
| Acceptance testing | Support testing and resolve agreed defects | Assign testers and record results | Completed UAT guide |
| Store preparation | Prepare agreed builds and submission information | Supply account/legal details and approvals | Build and submission records |
| Launch readiness | Check deployment, access, routing and backups | Confirm operational staff readiness | Release checklist |
| Handover | Deliver guides and agreed access | Acknowledge receipt and designate owner | Handover record |

No calendar delivery date or support period is confirmed here. Agree dates after outstanding inputs, UAT defects and store requirements are reviewed. Platform review timing is outside the provider's direct control.

### 10. Known limitations and open decisions

Existing UAT documentation records the following items; their current status must be rechecked before sign-off:

- General customer SMS sign-in is unavailable without an SMS provider; Telegram is the documented customer sign-in path.
- Production wallet demo top-up is disabled; payment collection and settlement arrangements require business confirmation.
- Some branch map/address localization and branch Telegram routing need completion or confirmation.
- Push notifications and live order updates require device and operational verification.
- Public endpoint protection and time-sensitive opening labels have documented limitations requiring release review.
- Internal test records must be identified and handled under a separately approved data-cleanup plan.
- Android publication, iOS build readiness and App Store publication are not confirmed by this document.

Do not delete operational records or activate paid integrations merely because an item appears in this list.

### 11. Acceptance criteria

Acceptance requires recorded results against `UAT_GUIDE.md`, covering customer cases C-01–C-12, staff S-01–S-03, manager M-01–M-05, owner O-01–O-08, notifications P-01/P-02 and operational checks N-01/N-02.

At minimum, confirm menu and totals, pickup/delivery processing, correct branch routing, role isolation, permitted cancellation, loyalty behavior, account deletion, device notifications and backup recovery readiness. Each test records the tester, date, result and relevant order/reference. Failed cases require an agreed resolution or an explicit written exception. Store publication status must be recorded separately for Android and iOS.

### 12. Handover checklist

- [ ] Approved scope and payment schedule recorded.
- [ ] Menu, branch details, fees, hours and policies approved.
- [ ] UAT results and remaining exceptions acknowledged.
- [ ] Client receives appropriate owner and developer account access.
- [ ] Google and Apple activation/coverage dates recorded.
- [ ] Android and iOS build/submission/publication status recorded separately.
- [ ] Staff trained using the user and Khmer operations guides.
- [ ] Hosting/domain responsibility and renewal contacts agreed.
- [ ] Backup procedure, restoration responsibility and access recovery documented.
- [ ] Source-code ownership/access and delivery arrangements agreed.
- [ ] Maintenance scope, support contact and support period agreed.
- [ ] Final balance milestone and payment status recorded.

### 13. Change requests and support

Record new requests with a description, acceptance criteria, cost and schedule impact. Both parties should confirm the change before implementation. Distinguish defects against the accepted scope from new features. Warranty duration, response times and ongoing support fees remain to be agreed; no unlimited maintenance commitment is implied.

### 14. Client deposit message

បង យើងត្រូវទិញ និងរៀបចំគណនី Developer Google Play និង App Store មុន ដោយយើងគ្រោងទុកពេលប្រហែល ៣ សប្តាហ៍ ទៅ ១ខែកន្លះសម្រាប់ការរៀបចំ និងរង់ចាំការអនុម័ត។ បើបងងាយស្រួល ខ្ញុំសុំប្រាក់កក់ ៥០% ស្មើនឹង ៤៥០$ សិនបានទេបង? អរគុណបង 🙏

### 15. Agreement and sign-off

Client name: ____________________  
Client signature/confirmation: ____________________  
Provider name: ____________________  
Provider signature/confirmation: ____________________  
Date: ____________________  
Agreed deposit: ____________________  
Agreed remaining payment milestone: ____________________  
Agreed delivery dates/support terms: ____________________

### 16. Supporting project documents

- [Commercial summary and deposit draft](PROJECT_TERMS_AND_DEPOSIT.md)
- [UAT guide](../../UAT_GUIDE.md)
- [Administration guide](../../ADMIN.md)
- [Deployment reference](../../DEPLOY.md)
- [Customer user guide](../uat/SushiChef-User-Guide.html)
- [Khmer operations guide](../uat/SushiChef-Operations-Guide-KM.html)

Prepared from the current repository and existing documentation on 7 December 2026. No production changes, account purchases, submissions or client messages were performed while preparing this document.
