# Media source filters and bulk deletion

Status: done · 2026-12-17

## TLDR

Filter the current space's Media files by source and delete an explicit selection after one confirmation. Reuse the existing Media look and deletion behavior; chat messages remain, and the existing attachment rendering is unchanged.

## Decisions

Confirmed with the owner on 2026-12-17:

- **Source and selection:** Use the existing owner/bot field, with All files, Agent files and My uploads. Selecting all applies only to the current filtered list; changing filters clears selection. Checking a file does not open its preview, and opening a preview does not select it.
- **Confirmation:** Confirm the exact selected names and count once, with Keep files and Delete N files for good. Explain that files are permanently removed from this computer and chat messages stay. Keep the existing chat attachment rendering (including the existing deleted label where supported).
- **Batch:** Use one request for the confirmed IDs, in the current space only. Use the existing single-file deletion semantics. If some cannot be deleted, report one result and retain only failed files that are still visible. No new permissions or stored data.
- **Scope:** Implements the agreed behavior in issue #35 and the maintainer's requested small change. Owner approved the finished spec; no work on issue #36 is bundled.

## Problem

The Media pane mixes uploads and bot files and can only delete one at a time. Research screenshots can build up; opening and confirming each file makes it hard to review what is about to be removed.

## Design

The Media pane keeps existing preview and single-file controls. Add a source selector, checkbox siblings beside preview buttons, current selection count and Select all or Clear selection. Use semantic native controls and existing CSS module tokens. A dialog lists exact file names in a bounded scroll area. Its snapshot, not a recomputed list, is the request. A refresh cannot add newly arrived files to the confirmed set. Keep selection stable by ID within the current filter and clear it on filter or space changes.

In the authenticated media RPC, add one batch input for a non-empty list of media UUIDs and the current space ID. Use the same space-scoped discovery and existing disk delete as single removal; normalize repeated IDs, never extend the scope, do not stop after one failed item, and return failed IDs for one UI message. Stale or foreign-space IDs fail in that space and never affect a file elsewhere. No deletion touches chat records; the existing deleted-attachment treatment still applies when the chat checks the attachment. Playback attachments continue to use their existing streaming behavior. No storage migration or platform-specific deletion is needed. No code copied from outside the repository.

## Out of scope

No chat deletion, recycle bin, undo, changes to other Media views, data schemas, permissions, attached-file retention, or changes outside the Media feature. No real files will be used to verify deletion.

## Phases

### Phase 1 — Scoped batch deletion

- [x] Add the authenticated batch contract and action using the existing scoped file resolver and removal behavior.
- [x] Verify on synthetic files: duplicate/stale/foreign IDs, invalid IDs, mixed failures, and unaffected files and chat records.

Done when one authenticated request processes only confirmed UUIDs in the selected space, returns one failure result, and existing single-file behavior is unchanged.

### Phase 2 — Filter, select and confirm

- [x] Add source filter and selection controls to the existing Media pane.
- [x] Add the exact-name confirmation, one-call submission, refresh, and one result when files cannot be removed.
- [x] Verify desktop and narrow browser layouts with synthetic files; check cancel, filtered Select all, filter reset, keyboard selection and confirmation, fresh list arrivals, partial failures, and review the unchanged chat attachment renderer. Run the full repository gate.

Done when the actual Media pane passes the synthetic deletion flow and the full local gate, with no production files touched.

## Implementation Status

| Phase | Status | Date | Notes |
|---|---|---|---|
| Phase 1 — Scoped batch deletion | Done | 2026-12-17 | Isolated service checked auth, input, space isolation, partial failure and single delete. |
| Phase 2 — Filter, select and confirm | Done | 2026-12-17 | Isolated Media pane passed desktop and narrow checks; local gates passed. Chat renderer unchanged. |
