# Test phone notifications

Status: in progress · 2026-12-15

## TLDR

Add a Send test notification button to phone Settings and to each paired phone in desktop Settings. Use the existing Web Push subscription so the test exercises the same delivery path as real notifications, without notifying other phones or running a bot.

## Decisions

Made with the owner on 2026-12-15:

- **Upstream tracking:** Use the existing issue #32 as a one-time exception; keep the two changes separate.
- **Placement:** This phone on mobile; per paired device under Phone in desktop Settings.
- **Scope:** Android and iPhone use the existing Web Push path. The Android badge fix was initially separate; the maintainer approved combining it with the Settings and bot-face changes. Per-bot phone mutes already exist and stay unchanged.

## Problem

After allowing notifications on a phone, the owner cannot check delivery on demand without waiting for a real notification. From desktop, the owner likewise cannot tell which specific paired phone can receive one.

## Design

- Add two typed procedures to `packages/contracts/src/rpc/rpc.router.ts` and implement them in `packages/core/src/rpc/rpc.phone.ts`. The phone procedure takes no target and uses the paired device from its authenticated request context. The desktop procedure is window-only and validates the selected paired device on the server.
- Reuse the phone service's Web Push transport, VAPID credentials, and expired-subscription handling. Factor out only the delivery logic shared with ordinary notifications. The test only sends to the resolved device, with fixed content and a fixed destination. It does not go through broadcast or change bot mutes. Limit attempts per device and prevent overlapping tests.
- Expose only a subscription-ready boolean in the safe desktop device view. Never return subscription details or pairing secrets. Distinguish not enabled, rate limited, failed, and accepted by provider. Acceptance is not proof of device receipt.
- Add the buttons and feedback in `mobile-settings.tsx` and `settings-phone.tsx` using the existing UI components and tokens. No new persisted preferences, modules, bot tools, copied code, or macOS/Windows-specific code. Delivery is handled by the service, not by the desktop window.

## Notification appearance

Approved on 2026-12-15 as part of this PR:

- Keep the existing Miolo app image for system notices and Settings tests, and replace the Android small badge with a transparent monochrome extraction from the official Miolo artwork.
- Use the sending bot's configured body and color for the larger image when a notice already identifies a bot. Keep its existing title, routing and mute key unchanged. Do not fetch any bot or user data from the worker.
- Render one static PNG sheet of the existing resting bot faces at development time. The service passes only a sheet index derived from its known body/color enums in the push payload. The worker crops the matching tile locally and falls back to the Miolo app image if the image is unknown or cannot be rendered. No new runtime dependency or endpoint serving private bot data.
- Files: the service notice producer and payload types, static asset registration, the service worker, and the two artwork assets. The bot face sheet is rendered from the current Miolo renderer, not from redrawn faces.

## Out of scope

Adding a new mute interface, changing normal push routing, sending tests to all devices, or changing the pairing or phone permission flow.

## Phases

### Phase 1 — Targeted service delivery

- [x] Add both typed routes and resolve only the authenticated or explicitly selected paired device.
- [x] Add the fixed test payload, per-device throttle and one-device delivery with distinct outcomes.

Done when: a local service test with two synthetic devices proves each route selects only the intended device; a phone cannot call the desktop route, and disabled, unknown, throttled and failed deliveries are handled without broadcasting.

### Phase 2 — Settings and device verification

- [x] Add the button to phone Settings and desktop paired-phone rows, with pending and outcome states.
- [x] Verify ordinary notifications and per-bot mutes still behave as before; run the Miolo quality gates.

Done when: both buttons target the intended phone through the regular push provider; check Android and an installed iPhone web app where available, recording physical receipt separately from automated and provider tests.

### Phase 3 — Badge and bot face

- [x] Pass a known bot face index only for bot notices.
- [x] Use the generated PNG sheet with safe fallbacks in the worker and keep the official badge distinct.

Done when: attributed and generic notices use the correct assets, bad or missing image input falls back, the worker and builds pass, and Android renders the result on a device.

## Implementation Status

| Phase | Status | Date | Notes |
|---|---|---|---|
| Phase 1 — Targeted service delivery | Complete | 2026-12-15 | Local HTTP checks passed with two synthetic targets. Tracked in issue #32. |
| Phase 2 — Settings and device verification | In progress | 2026-12-15 | Both Settings flows passed in Chrome against the actual local service with a synthetic push provider. Android received the Settings test after re-enabling notifications; iPhone receipt is still pending. |
| Phase 3 — Badge and bot face | Complete | 2026-12-15 | Packed worker and fallback verified locally. Both icons appeared on an Android device. |
