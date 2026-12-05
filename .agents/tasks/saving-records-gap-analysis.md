# Saving Records — Gap Analysis

**Branch:** `origin/Saving-Records` (HEAD `a7930c4`)  
**Date:** 2025-07

---

## Summary

The backend is **largely complete**. All five backend requirements (data model, CRUD endpoints, server-side auto-fill, address-count endpoint, active-members list, and real map data) are implemented and tested. The frontend is **mostly not started**: both record pages still read from hardcoded sample data, there is no create-record page, no edit-record page, and no required-field validation on the client. The seed script covers all statuses. The gap is entirely in the frontend.

---

## Requirement-by-requirement findings

### 1. Update record fields — health checks removed, new fields: exposure, next steps / general notes, responsible member, photo captions

**Status: PARTIAL — backend done, frontend display mismatched**

**Backend (DONE):**  
`packages/common/src/record.ts` — `treeDocument` has no `healthChecks` field. The `siteAssessment` sub-type (`editableTreeFields`, line ~153) drops `energyDirection` and adds `exposure: "string | null"` and `nextSteps: "string | null"`. Photo captions are validated in `savedRecordPhoto` (60-char limit, trims whitespace, defaults to `"Untitled photo"`). `responsibleMemberUid` (a UID reference) is a field on `treeDocument`. `savedRecord.test.ts` confirms all these.

**Frontend display (PARTIAL):**  
`packages/frontend/src/components/records/RecordDetails.tsx` — The "Site assessment" section renders `siteAssessment.energyDirection` (the old field, line 91) instead of `siteAssessment.exposure`. It also renders `siteAssessment.notes` (old field) instead of `siteAssessment.nextSteps`. Neither new field is wired up. The "Site assessment" section's `notes` label says "Next steps / general notes" but reads from `.notes`, not `.nextSteps`.

`packages/frontend/src/components/records/RecordHeader.tsx` — Displays `record.responsible` (a plain string on the legacy `treeRecord` type, line 112–120). `SavedTreeRecord` from the backend has `responsibleMemberUid` (a UID) instead; a name-resolution step is needed to show a human name.

`packages/frontend/src/lib/sampleRecords.ts` — All 8 fixture records use the old `treeRecord` schema (which still has `energyDirection`, `healthChecks`, `responsible`, and nullable `createdAt`/`createdBy`). These fixtures compile only because `treeRecord` in `record.ts` hasn't been updated to remove the legacy fields — it still carries `healthChecks`, `energyDirection`, `overheadUtilities`, `undergroundUtilities`, `crown`, and the old `responsible: "string | null"` string field. The new `SavedTreeRecord` type is separate and cleaner.

**Conclusion:** The view-only record pages work today because they use the legacy `treeRecord` fixture shape. They are not wired to the backend's `SavedTreeRecord` shape, so the new fields are never shown and the old fields are shown instead.

---

### 2. Backend endpoints: get, create, update — volunteers and admins both allowed

**Status: DONE**

`packages/backend/src/routers/records.ts` — Exposes `records.get`, `records.create`, `records.update`, and `records.countAtAddress` under `protectedProcedure` (any authenticated, active user — not `adminProcedure`). Input validation uses the `common` Arktype schemas. `records.test.ts` confirms access control: unauthenticated or removed members get `UNAUTHORIZED`/`FORBIDDEN`; both `volunteerUid` and `adminUid` can create and edit in the emulator test.

---

### 3. Auto-fill on server: record ID, timestamps + by whom, tree number

**Status: DONE**

`packages/backend/src/services/records.ts`:

- **Record ID** (`createTreeRecord`, line ~60): generates a 4-byte hex string formatted as `XXXX-XXXX` (matches the `^[0-9A-F]{4}-[0-9A-F]{4}$` regex). Up to 5 collision-retry attempts.
- **Timestamps + by whom** (`createTreeRecord`, line ~79): sets `recordInformation.createdAt`, `createdBy`, `lastEditedAt`, `lastEditedBy` to `new Date().toISOString()` and `actorUid`. `updateTreeRecord` updates `lastEditedAt`/`lastEditedBy` only.
- **Tree number** (`createTreeRecord` and `updateTreeRecord`): reads the `treeAddresses/{key}` group document's `nextTreeNumber` counter and assigns it atomically. Address-move in `updateTreeRecord` reassigns to the destination's `nextTreeNumber`. The emulator test (`records.emulator.test.ts`) covers all three: audit values, numbering, concurrent saves, and address moves.

---

### 4. Count trees at an address

**Status: DONE**

`packages/backend/src/services/records.ts` — `countTreesAtAddress` reads the `treeAddresses/{key}` group document and returns `{ count, nextTreeNumber, existingRecordId }`. Exposed as `records.countAtAddress` in the router. Emulator test cases "numbers normalized address matches" and "allocates distinct numbers when two people save at once" cover it.

---

### 5. Active members list

**Status: DONE**

`packages/backend/src/services/people.ts` — `listActiveMembers` queries the `users` collection, filters to `status === "active"`, and returns `{ uid, name }[]`. Exposed as `people.activeMembers` via `protectedProcedure` in `packages/backend/src/routers/people.ts` (line ~20), so any signed-in active user can call it.

The frontend does not yet call `people.activeMembers` in any form component, but the endpoint itself is complete.

---

### 6. Landing page map shows real records

**Status: DONE (backend); NOT STARTED (frontend default data)**

`packages/backend/src/services/map.ts` — `listMapMarkers` queries the `trees` Firestore collection and builds `MapMarker[]` from live records. There are no fake/hardcoded markers in the production path. `packages/backend/src/routers/map.test.ts` confirms this with a mock Firestore that returns test `treeDoc` objects.

The frontend at `packages/frontend/src/routes/index.tsx` calls `trpc.map.markers.queryOptions(...)` — it already fetches real markers from the backend, not hardcoded data. The `mockMapMarkers` file in the backend services folder is used only in tests and the frontend's `sampleRecords.test.ts`, not in the app itself.

**This requirement is effectively done.** When the backend Firestore is seeded, the map shows real records.

---

### 7. Seed script has records in every status

**Status: DONE**

`packages/backend/src/dev/seed.ts` — `seedTreeRecords` creates 5 records covering all 4 statuses:

- `A1B2-C3D4`: `requested` (requested origin)
- `E5F6-A7B8`: `possible` (possible origin)
- `C9D0-E1F2`: `approved` (requested origin)
- `3A4B-5C6D`: `planted` (requested origin, tree #1 at Orchard Row)
- `7E8F-9A0B`: `planted` (requested origin, tree #2 at Orchard Row)

The seed also writes `treeAddresses` group documents. All 5 records pass `treeDocument.assert()`. The `seed.test.ts` file at `packages/backend/src/dev/seed.test.ts` covers seed integrity.

---

### 8. Frontend: records can be created, viewed, edited locally

**Status: NOT STARTED**

**View:** `packages/frontend/src/routes/_authenticated/records/$recordId.index.tsx` — calls `getSampleRecord(recordId)` from the hardcoded fixture file, not the backend. A TODO comment on line 11 says "replace sample data with a backend query once full records exist." No `trpc.records.get` call exists anywhere in the frontend.

**Create:** No create-record page, route, or form component exists anywhere in `packages/frontend/src/routes/` or `packages/frontend/src/components/records/`.

**Edit:** `RecordHeader.tsx` has an "Edit" button (line ~79) that is a non-functional `<button>` with a TODO comment "link to the edit flow (Flow 7) once that page exists." No edit route, form, or mutation exists.

The `trpc` client is set up (`packages/frontend/src/lib/trpc.ts`) and can reach `records.*` procedures — the infrastructure is in place, but no component uses it.

---

### 9. Frontend: adding a second tree at same address makes it "Tree #2"

**Status: NOT STARTED**

No create-record form exists, so this flow cannot be exercised. The backend handles the numbering correctly (`createTreeRecord` reads `nextTreeNumber` from the address group), but the frontend has no UI that calls `records.countAtAddress` to show the "1 tree already at this address" banner or passes `status`/coordinates to `records.create`.

---

### 10. Frontend: a record can't be saved without required fields

**Status: NOT STARTED**

No create or edit form exists on the frontend, so there is no place to enforce required-field validation. The backend rejects invalid inputs via Arktype (`createTreeRecordInput.onUndeclaredKey("reject")`, e.g. missing `address`, `city`, `state`, `lat`, `lng`, `status`), but client-side validation before submission is entirely unimplemented.

---

### 11. Tests cover creating, editing, and tree numbering

**Status: DONE (backend); NOT STARTED (frontend)**

**Backend tests (DONE):**

- `packages/backend/src/services/records.emulator.test.ts` — 5 `describe` blocks (skipped when `FIRESTORE_EMULATOR_HOST` is unset): creates/reads/edits with audit values; normalized address numbering; parallel-save concurrency; atomic address moves; validation rejection.
- `packages/backend/src/routers/records.test.ts` — unit tests for access control (`protectedProcedure`), input validation, and service call delegation (all via mocks).
- `packages/common/src/savedRecord.test.ts` — schema tests for `createTreeRecordInput`, `updateTreeRecordInput`, `treeDocument`; covers caption normalization, required fields, and rejected fields.

**Frontend tests (NOT STARTED):**  
No tests exist for a create form, edit form, or the "second tree" banner. `RecordDetails.test.tsx` tests the view-only component against sample data, but it uses the legacy fixture shape.

---

## Conclusions

| #   | Requirement                                                              | Backend | Frontend                                                |
| --- | ------------------------------------------------------------------------ | ------- | ------------------------------------------------------- |
| 1   | Updated fields (exposure, nextSteps, photo captions, responsible member) | ✅ Done | ⚠️ Partial — view shows old fields, no create/edit form |
| 2   | CRUD endpoints, volunteer + admin access                                 | ✅ Done | —                                                       |
| 3   | Auto-fill: ID, timestamps, tree number                                   | ✅ Done | —                                                       |
| 4   | Count trees at address                                                   | ✅ Done | —                                                       |
| 5   | Active members list                                                      | ✅ Done | —                                                       |
| 6   | Landing map shows real records                                           | ✅ Done | ✅ Done (fetches from backend)                          |
| 7   | Seed covers all statuses                                                 | ✅ Done | —                                                       |
| 8   | Create, view, edit locally                                               | ✅ Done | ❌ Not started                                          |
| 9   | Second tree → "Tree #2"                                                  | ✅ Done | ❌ Not started                                          |
| 10  | Required-field validation                                                | ✅ Done | ❌ Not started                                          |
| 11  | Tests for create, edit, numbering                                        | ✅ Done | ❌ Not started                                          |

---

## Recommended fixes

The remaining work is exclusively in `packages/frontend/src/`.

### A. Wire the view pages to the backend

**Files:** `packages/frontend/src/routes/_authenticated/records/$recordId.index.tsx`, `$recordId.map.tsx`

Replace `getSampleRecord(recordId)` with `useQuery(trpc.records.get.queryOptions({ id: recordId }))`. The returned type is `SavedTreeRecord`, which differs from `TreeRecord` (no `healthChecks`, no `responsible` string, no `energyDirection`, `responsibleMemberUid` instead).

### B. Update the view components for the new type shape

**Files:** `packages/frontend/src/components/records/RecordDetails.tsx`, `RecordHeader.tsx`

- `RecordDetails`: Change `siteAssessment.energyDirection` → `.exposure` and `siteAssessment.notes` → `.nextSteps`.
- `RecordHeader`: `SavedTreeRecord` has `responsibleMemberUid` (a UID string or null), not a display name. Either pass a resolved name as a prop (from a `people.activeMembers` lookup) or fetch it inside the component.

### C. Create the record-creation flow

**Files to create:**

- `packages/frontend/src/routes/_authenticated/records/new.tsx` — form page with required fields (`address`, `city`, `state`, `lat`/`lng`, `status`), calls `trpc.records.create`, shows the "1 tree already at this address" banner via `trpc.records.countAtAddress`.
- `packages/frontend/src/components/records/RecordForm.tsx` (or similar) — shared form component used by both create and edit.

Required-field validation should run before submitting; the backend schema (`createTreeRecordInput`) documents exactly which fields are required.

### D. Create the record-edit flow

**Files to create:**

- `packages/frontend/src/routes/_authenticated/records/$recordId.edit.tsx` — form page pre-populated from the fetched record, calls `trpc.records.update`.
- Wire the "Edit" button in `RecordHeader.tsx` to navigate to this route.

For the responsible-member picker, call `trpc.people.activeMembers` to populate the dropdown (the endpoint exists and is `protectedProcedure`).

### E. Update / remove the legacy `treeRecord` fixture shape

The `treeRecord` type in `common/src/record.ts` still carries `healthChecks`, `energyDirection`, `overheadUtilities`, `undergroundUtilities`, `crown`, and `responsible`. Once the view pages use `SavedTreeRecord`, the fixture schema and `sampleRecords.ts` should be removed or significantly trimmed. The `RecordDetails.test.tsx` will also need to be updated to use `SavedTreeRecord` fixtures.

### F. Frontend tests for the new flows

Tests are needed for:

- Creating a record (required fields enforced; happy path calls `records.create`).
- Editing a record (pre-population from fetched data; `records.update` called on submit).
- The "Tree #2" banner when `countAtAddress` returns `count > 0`.
