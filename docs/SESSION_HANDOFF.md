# Session handoff: WIGO progress dashboard

Last updated 1 Dec 2026. Read this before changing the dashboard. `README.md` covers how the page works and the daily update; this file covers where the project stands.

## Goal

One read-only page, shared with Eric and Kim, showing what is built, what is still ours, and what is waiting on others. Twelve views: combined, Kunal's admin console, Shiva's rider app, n1co, Hexup, Meta and designs, team, tracker, code updates, testing, waitlist, dependencies. Every number is calculated from `data.json` in `lib/compute.js`.

## History

1. Cloud session `session_015Sxca2vxVeDhfFoxNsJ8mM` built the first version (`f3475b3`), then the ten views (`854d58a`), real data from wigo-admin (`63b8430`) and the `kunalachintya-dayone` author mapping (`21bbc08`). It opened PR #1.
2. The repos `wigo-admin`, `wigo-admin-gabriel` and `wigo-master-dash` moved from `latent-0` to `kunalachintya-dayone`. The cloud session could no longer push, so work continued in a local session.
3. Local session: merged PR #1 (fast-forward), changed every `latent-0/` repo and evidence link in `data.json` to `kunalachintya-dayone/`, added this note. The `latent-0` author mapping stays so older commits still count as Kunal's.
4. 18 to 30 Nov: the register, test results and commits read live from GitHub; Kunal's and Shiva's progress shown separately with a combined view; the site moved to the new Vercel project (see Hosting); WIGOAPP activity read from every branch; n1co updated (ePay docs received, NC-01 to NC-18 reply awaited); the "Not yet reviewed" banner removed (`90efbf5`).
5. 1 Dec, cloud session `session_015Sxca39PcSkc4vWQyQrvHt`: Shiva rewrote the WIGOAPP README on 1 Dec, so the live read failed and the page showed the saved copy. `lib/app.js` now reads both README layouts (`15e75fc`), and the saved copy in `data.json -> app` was refreshed from the live read (`d1a0921`).

## Which data is real

- Testing: read live from the wigo-admin "Test results" workflow (`/api/tests`). On 1 Dec, run at `2895448`: 1,155 tests in 90 files, 1,143 passed, 0 failed, 12 skipped (live-model tests that need an API key). No bug issues are filed, so the bug list is empty.
- Shiva's rider app: read live from the WIGOAPP README at `214dde8` (1 Dec): 21 workstreams, 15 built, 3 in progress, 3 not started (71%). Kunal's admin console: 12 of 16 milestones (75%). Combined: 27 of 37 (73%).
- Hexup: the seven asks follow the 17 Oct hardware response to Christopher Mihm.
- Commit evidence for the n1co payments port, Meta template library, WhatsApp webhook and missing-heartbeat alerts.
- wigo-admin is private, so evidence links open only for people with repo access.

## Still open

- Three Hexup tracks are marked built but have no evidence link (TCP protocol, cabinet confirmation in the swap flow, simulated-cabinet test). That code is in the rider backend, not wigo-admin. Add links from that repo.
- n1co documentation and webhook requests are dated 12 Oct, the same day as the sandbox request. Confirm the real date of the formal documentation request.
- Team updates come from the team daily; waitlist numbers come from Eric's export.
- `meta.reviewed_by` is empty until Kim signs off. The warning banner is gone; setting it shows a green "checked by" line.

## Two people, one page

Kunal's progress comes from wigo-admin (`/api/register`); Shiva's from `Shivadevdayone/WIGOAPP` (`/api/app`, see README, "Shiva's rider app"). The Combined view adds the two (`computeCombined` in `lib/compute.js`). WIGOAPP is private: Vercel needs a separate `WIGOAPP_TOKEN` (read-only Contents on that repo); `GITHUB_TOKEN` is Kunal's and cannot see it. If the live read fails the rider app shows the saved copy in `data.json -> app` with a yellow banner; refresh that copy whenever Shiva's README changes (last done 1 Dec from `214dde8`).

How the README is read (`parseReadme` in `lib/app.js`, tests in `test/app.test.js`). Two layouts are supported:

- **November:** `- **WF 01 ...: 23 / 23 screens ...**` bullet lines, an `Adapter | Status | Detail` table and a "still genuinely open" list.
- **December (current):** a section per workflow (`## Section 2 — WF 01 Onboarding`), with `N / M screens` lines added up or "All N screens ... real"; the payment scenario table (`# | Scenario | ... | Status`), the payment capability table and the HEXUP table (`Capability | Status | ...`); and the "Recommended next steps" list, minus struck-through items.
- Each workflow and table row is one workstream. Capability rows that point at a scenario are skipped (no double count); scenarios marked unsupported are left out; the testing, branch and SDK tables are ignored.
- If Shiva changes the layout again, `/api/app` returns "The README had no workflow counts or adapter table" and the yellow banner appears. Add the new layout to `lib/app.js` with a test; keep the old ones.

Build status comes from `main`'s README; recent commits and "last update" come from every branch.

## Hosting

- **Live site:** https://wigo-progress-dashboard.vercel.app, Vercel project `wigo-progress-dashboard` (`prj_g5IXSHMfGJ9tAhpnQbY78seZIK4c`) in the `dayone-ventures` team of the Vercel account kunal@dayoneventurepartners.com (`kunalachintya-dayone`).
- Git: connected to `kunalachintya-dayone/wigo-master-dash`. Every push to `claude/wizardly-goldberg-c1gcb7` deploys to production by itself. No manual deploys.
- `GITHUB_TOKEN` and `WIGOAPP_TOKEN` are set (sensitive, production). The register, commits, tests and Shiva's WIGOAPP feed all read live (checked 23 Nov 2026). The owner will rotate `GITHUB_TOKEN` to a fine-grained read-only token later.
- Standard protection: the production URL opens without a login.
- **Old site:** `wigo-build-dashboard.vercel.app` in the old account (kunalachintya01@gmail.com, team "Kunal's projects") is no longer updated. Retire it once the new link has been shared.
