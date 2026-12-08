# Sushi Chef Cambodia — implementation and launch tracker

Updated: 7 December 2026 · Working plan · Owners and target dates require confirmation

## Goal and budget

Finish and launch the existing ordering system, then hand it over to the client. Keep the agreed package at **US$900**, including Google Play and Apple developer accounts for the first year. First deposit requested: **US$450 (50%)**, pending client agreement/payment. Do not add features without recording their cost and schedule impact.

Use this file as the single progress tracker. The [project document](PROJECT_DOCUMENT.md) defines scope and terms; [UAT](../../UAT_GUIDE.md) holds detailed acceptance cases. Older checklists remain historical references.

## Review findings

| Area | Evidence reviewed | What it means for this plan |
|---|---|---|
| Website and panel | React pages, ADMIN.md, README.md | Existing implementation; verify current build and business workflows |
| Backend | Route files, package scripts, order flow source | Existing API and role/order controls; run relevant checks before release |
| Android | Device report dated 6 Dec | Recorded local-API release pass, including order/cancel and a push banner; does not establish current production acceptance |
| Customer sign-in | Device report and UAT | Full sign-in entry/deep-link journey still needs observed testing |
| iOS and stores | Flutter iOS directory and store listing draft | Files exist; signed iOS build, device pass, account activation and publication need evidence |
| Operations | Deployment, UAT and operations guides | Procedures exist; branch settings, backups and staff readiness need sign-off |
| Commercial | Project terms | US$900 confirmed by project owner; deposit and remaining milestone still proposed |

This is a document/source review, not a fresh production audit or execution of the tests. Existing working-tree changes were preserved. No purchase, deployment or client message was made.

## Execution order

1. **Confirm and start accounts:** send deposit request, confirm account ownership and gather registration details. Start registration when payment and client authority are confirmed.
2. **Finish business setup:** approve menu, fees, hours, branches, Telegram routing and launch limitations.
3. **Verify and fix:** test a fixed release candidate; fix failures in existing scope and repeat affected tests.
4. **Submit and prepare staff:** prepare Android/iOS store packages while staff complete UAT and training.
5. **Launch and hand over:** obtain acceptance, record store outcomes, transfer agreed access and close payment/handover items.

Account work and product verification can proceed in parallel. Use **3 weeks to 1.5 months** only as the project owner's planning allowance for account/store preparation, not a platform guarantee or promised launch date. Confirm current console requirements and review status before committing dates. Website, Android and iOS can have separate release dates if the client agrees.

## Action tracker

Status: **TODO / DOING / BLOCKED / DONE**. Role assignments below are proposed. Set a named owner and date before starting each item. Mark DONE only with linked evidence.

| ID | Priority | Action | Owner role | Depends on | Status | Target | Done when / evidence |
|---|---|---|---|---|---|---|---|
| 01 | P0 | Agree deposit and payment details | Provider + client | — | TODO | TBD | Client confirmation; receipt only after actual payment |
| 02 | P0 | Confirm Google/Apple account owner and registration details | Client + provider | — | TODO | TBD | Ownership, recovery contact and registration authority recorded |
| 03 | P0 | Register/activate developer accounts | Provider + client | 01,02 | TODO | TBD | Activation evidence, client access, start/end dates recorded |
| 04 | P0 | Freeze launch scope and approve business settings | Client | — | TODO | TBD | Approved menu, prices, fees/tax, hours, delivery/payment rules and branch list |
| 05 | P0 | Complete branch content and Telegram routing | Provider + branch managers | 04 | TODO | TBD | Each launch branch receives only its intended orders; addresses/maps reviewed |
| 06 | P0 | Verify release candidate and fix failures | Provider | 04,05 | TODO | TBD | Commit/build recorded; backend/frontend checks and Flutter checks pass or exceptions agreed |
| 07 | P0 | Complete customer device and web journey | Provider + client tester | 06 | TODO | TBD | Sign-in/deep link, pickup/delivery, address entry, tracking, cancellation, rewards, account deletion recorded |
| 08 | P0 | Complete staff, permission and operational UAT | Branch managers + provider | 06 | TODO | TBD | UAT cases signed; cross-branch access denied; push and backup/restore evidence recorded |
| 09 | P0 | Produce signed Android and iOS store candidates | Provider | 03,06 | TODO | TBD | Correct production API, signing, version and physical-device checks recorded for each platform |
| 10 | P0 | Finalize store listing, privacy and reviewer access | Provider + client | 07,09 | TODO | TBD | Accurate screenshots/disclosures; reviewer can sign in; privacy/support URLs work |
| 11 | P0 | Submit and resolve store review feedback | Provider | 08,10 | TODO | TBD | Submission IDs/status and feedback recorded separately for each store |
| 12 | P0 | Train staff and approve launch | Client + provider | 07,08 | TODO | TBD | Named operators trained; unresolved issues explicitly accepted; client launch approval |
| 13 | P0 | Release approved surfaces and verify | Provider | 11,12 | TODO | TBD | Platform approval where applicable; client-authorized release; controlled smoke check passes |
| 14 | P1 | Handover and final payment milestone | Provider + client | 13 | TODO | TBD | Access/guides received; renewal/support terms agreed; balance milestone and payment recorded |

## Keep the work on track

- Keep at most **two items DOING**. Finish blockers before cosmetic improvements.
- Update the tracker after each working session: status, evidence and next action.
- Review with the client twice weekly: completed items, next items, decisions needed, expected date changes.
- A blocked item must name the missing input, responsible person and next follow-up date.
- If a target slips, record the reason and new target immediately; do not silently change it.
- Keep new requests in the change log below. They enter the tracker only after scope/price/date agreement.
- Keep credentials outside this document. Identify test data and obtain exact approval before production deletion.

### Working-session update — copy this block

Date: ___ · Release candidate/build: ___  
Completed IDs + evidence: ___  
Next two IDs: ___  
Blocker / person needed / follow-up date: ___  
Decision or date change: ___

### Decisions and blockers

| Item | Decision needed | Responsible | Due | Resolution |
|---|---|---|---|---|
| Deposit | Accept US$450 proposal and choose payment date | Client | TBD | Pending |
| Account setup | Confirm legal owner, recovery contacts and authority | Client | TBD | Pending |
| Payments | Confirm actual payment collection; wallet top-up is documented as disabled | Client + provider | Before UAT | Pending |
| Login | Accept Telegram path or separately scope SMS service | Client | Before UAT | Pending |
| Branches | Confirm launch branches and complete routing/content gaps | Client + provider | Before UAT | Pending |
| Commercial close | Confirm remaining payment milestone, hosting/renewals, source access and support | Client + provider | Before handover | Pending |

### Change log

| Date | Request | Cost/date impact | Client decision |
|---|---|---|---|
| — | No additional scope approved in this plan | — | — |

## Release gate

Release only when the launch workflows pass, no critical order/payment/access issue remains, branch routing works, production configuration and backup recovery are checked, staff are ready and the client approves. Record store approval separately; submission is not publication. Any accepted limitation needs a named client decision and follow-up action.

## Short deposit message

បង យើងត្រូវទិញ និងរៀបចំគណនី Developer Google Play និង App Store មុន ដោយយើងគ្រោងទុកពេលប្រហែល ៣ សប្តាហ៍ ទៅ ១ខែកន្លះសម្រាប់ការរៀបចំ និងរង់ចាំការអនុម័ត។ បើបងងាយស្រួល ខ្ញុំសុំប្រាក់កក់ ៥០% ស្មើនឹង ៤៥០$ សិនបានទេបង? អរគុណបង 🙏
