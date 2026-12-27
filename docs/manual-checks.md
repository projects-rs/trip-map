<!--
SPDX-License-Identifier: MIT
Copyright (c) 2026 The Trip Map authors
-->
# Checks done by hand

Most of the app's security and privacy is checked automatically on every pull request (DESIGN.md sections 14.2 and 14.3): the tests, the build, the dependency review, CodeQL, the sensitive-files check, the security policy test, and the test that nothing leaves the phone except to our site and the map server. This page lists what no machine does for us: when to do it, where, and what to expect. It takes about 15 minutes.

**When:** before each release (A, B, C, …) is announced, and at the times each row names. Note the date and the result in the release's GitHub Release notes.

## Before each release

| # | Check | Where | Expected result | If not |
| --- | --- | --- | --- | --- |
| 1 | **Trackers**: paste `https://projects-rs.github.io/trip-map/` | [Blacklight](https://themarkup.org/blacklight) | No trackers, no third-party cookies, no fingerprinting, no session recording | Something new is sending data: find it in the build, and fix it before the release |
| 2 | **Outside requests and stored data**: paste the same address | [Webbkoll](https://webbkoll.5july.net) | Requests only to our site and `tile.openstreetmap.org`; no cookies | A request elsewhere: the privacy test should have caught it; add the case to the test, then fix |
| 3 | **Security settings of the site**: paste the same address | [Mozilla Observatory](https://developer.mozilla.org/observatory) | Only the missing headers GitHub Pages cannot send (DESIGN.md 14.3, and question 8 for framing) | Anything else: read its advice, and add a design decision |
| 4 | **Open alerts** | The repository's **Security** tab: Code scanning (CodeQL), Dependabot, Secret scanning | None open, or each one answered in its own issue | Fix it, or write in the alert why it does not apply |

## When the security policy changes

| # | Check | Where | Expected result | If not |
| --- | --- | --- | --- | --- |
| 5 | **The policy**: paste the `content` of the `Content-Security-Policy` line in `index.html` | [CSP Evaluator](https://csp-evaluator.withgoogle.com) | No high-severity warning | Change the policy and DESIGN.md 14.3's table together (the policy test holds them equal) |

## Every few months

| # | Check | Where | Expected result | If not |
| --- | --- | --- | --- | --- |
| 6 | **The repository's settings are still as decided** | `trip-map` → Settings → Rules → Protect-main; Settings → Advanced Security | Bypass: the repository admin only, "Always"; three required checks (the build and tests, the dependency review, the alert check); dependency graph, secret scanning, push protection, and CodeQL on | Set them back, and find out what changed them |
| 7 | **Account safety** | GitHub and the e-mail account linked to it | Passkey and two-step sign-in on; recovery codes kept offline; no app with access that is no longer used (DESIGN.md 14.4) | Remove the old access; renew what is missing |
| 8 | **Pages publishing** | Each repository of `projects-rs` → Settings → Pages | Only `trip-map` and `trip-db` publish (DESIGN.md 12.5, question 6) | Turn Pages off on any other repository |

## Once, before the app is public

| # | Check | Where | Expected result |
| --- | --- | --- | --- |
| 9 | **A human security expert** reviews the app (DESIGN.md 14.3) | — | Their findings fixed before opening the app to the public |
| 10 | **The name and the icon**: not someone else's trademark; the icon not too close to another app's (DESIGN.md 15, question 1) | Trademark search; a look at the store and the home screen | Clear |
