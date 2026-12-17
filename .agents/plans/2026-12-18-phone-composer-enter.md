# Let Enter insert a newline in the phone chat composer

Status: done · 2026-12-18

## TLDR

In the mobile chat composer, Enter should add a line without sending the draft. The Send arrow remains the send action. Desktop keyboard shortcuts and suggestion choice remain unchanged.

## Decisions

Made with the owner on 2026-12-17 and 2026-12-18:

- **Interaction:** Follow issue #36: use the primary coarse pointer to distinguish touch composition; desktop Enter sends and Shift+Enter inserts a newline. Keep Enter/Tab suggestion selection before the send decision.
- **Scope:** One composer bug. No messaging, pairing, notification, or unrelated input redesign.
- **Acceptance:** The owner tests a private link on the physical phone before a PR is opened. Do not change the normal Miolo installation or use live conversations, accounts, or model credentials in the preview.

## Problem

The phone and desktop share ChatComposer. Its textarea prevents the native Enter action and calls submit after suggestion handling, regardless of the primary input. A touch keyboard therefore submits a draft instead of inserting a line. An isolated check of the actual handler confirmed one submit and a prevented default.

## Design

Change only the shared web chat composer. On coarse-pointer input let the browser handle Enter after suggestion selection. Match the textarea keyboard hint and Send tooltip to the actual touch behavior. Leave the existing form submit and desktop key paths intact. No new settings, persisted data, permissions, service APIs, platform-specific APIs, or copied code.

## Out of scope

Other text inputs, alternate keyboard shortcut settings, changes to mention/command matching, release, and deployment.

## Phases

### Phase 1 — Fix and verify the composer

- [x] Adjust the Enter path and touch hints in the shared composer.
- [x] Re-run the failure case on the real component on the Mac; exercise coarse Enter, the Send button, suggestion keys and desktop Enter/Shift+Enter.
- [x] Self-review and run the complete local quality gate without waivers.

Done when: browser and gate results are recorded.

### Phase 2 — Owner phone check

- [x] Provide a temporary private link to the real composer with synthetic chat data and no live bot.
- [x] Wait for the owner's phone result and stop the temporary preview. No PR before acceptance.

Done when: the owner confirms the keyboard adds a line and only tapping Send submits the draft.

## Implementation Status

| Phase | Status | Date | Notes |
|---|---|---|---|
| Phase 1 — Fix and verify the composer | Done | 2026-12-18 | Real composer checked in Chrome touch and desktop input modes; full local gate passed. |
| Phase 2 — Owner phone check | Done | 2026-12-18 | The owner confirmed the physical Android preview test passed. The preview was stopped. |
