# Review: Record Forms and Backend Wiring (Pass 2)

## Evidence Summary

**Commits reviewed:**

- `dc58f3b` - feat: add create/edit forms and wire records to backend
- `4de544a` - fix: include preparationRequired field and add status selector to edit form

**Verification claims from commit 4de544a:**

- pnpm typecheck: all packages pass
- pnpm test: 310 tests passed (5 skipped)
- pnpm format: formatted successfully
- Addresses all CHANGES_REQUESTED findings from review.json

**Files modified:**

- Created: `/records/new` form (573 lines)
- Created: `/records/:recordId/edit` form (602 lines)
- Updated: `$recordId.index.tsx` to use `records.get` endpoint
- Updated: `$recordId.map.tsx` to use `records.get` endpoint
- Added: `recordTransform.ts` utility
- Updated: `RecordHeader.tsx` edit button routing
- **Fixed:** preparationRequired now included in both form payloads
- **Fixed:** Edit form now includes status selector dropdown

---

## Requirements Check

### ✅ Create record form page exists and works

- `/records/new` route created with full form
- Status defaults to "requested", limited to "requested" or "possible"

### ✅ Edit record form page exists and works

- `/records/:recordId/edit` route created with pre-filled data
- Status selector added (requested → possible → approved → planted)

### ✅ Detail and map pages use backend data

- Both pages call `trpc.records.get.queryOptions({ id: recordId })`
- Transform function converts `SavedTreeRecord` → `TreeRecord`

### ✅ Forms call records.create and records.update mutations

- Create form: `trpc.records.create.mutationOptions()`
- Edit form: `trpc.records.update.mutationOptions()`

### ✅ Forms validate required fields

- Both forms validate: address, city, state, lat, lng
- Latitude/longitude properly parsed as floats with NaN checks
- Error messages display inline with aria-invalid
- Submit blocked when validation fails

### ✅ Forms use people.activeMembers for dropdowns

- Both forms query `trpc.people.activeMembers.queryOptions()`
- Responsible member dropdown populated from query

### ✅ Forms use records.countAtAddress for address banner

- New form calls `trpc.records.countAtAddress.queryOptions()`
- Shows "X tree(s) already at this address" banner
- Triggered onBlur of address, city, state fields

### ✅ Map landing page uses map.markers

- Route `/` (index.tsx) calls `trpc.map.markers.queryOptions()`
- No regression detected

### ✅ TypeScript checks pass

- Commit claims all packages pass typecheck

### ✅ Tests pass

- Commit claims 310 tests passed (5 skipped)

### ✅ No unused imports or formatting issues

- Commit claims pnpm format succeeded

---

## Prior Findings Status

### ✅ Finding #1: preparationRequired field data loss (FIXED)

**Original issue:** Forms rendered preparationRequired input but omitted it from mutation payload.

**Fix verified in commit 4de544a:**

- `new.tsx` line 173: `preparationRequired: formData.preparationRequired || null,`
- `edit.tsx` line 187: `preparationRequired: formData.preparationRequired || null,`

Both forms now include the field in their siteAssessment payloads.

### ✅ Finding #2: Edit form cannot change status (FIXED)

**Original issue:** Edit form had no UI control to modify status.

**Fix verified in commit 4de544a:**

- `edit.tsx` lines 530-553: Added status Select dropdown
- Dropdown allows selection of requested, possible, approved, planted
- Properly typed with type assertion for the union type

---

## New Blockers

### 1. preparationRequired lost in record detail/map views

**Location:** `packages/frontend/src/lib/recordTransform.ts:45`

**Evidence:**

The `toTreeRecord` transform function hardcodes `preparationRequired` to `null`:

```typescript
siteAssessment: {
  energyDirection: saved.siteAssessment?.exposure ?? null,
  wireConflict: saved.siteAssessment?.wireConflict ?? null,
  treeLawnRowSpace: saved.siteAssessment?.treeLawnRowSpace ?? null,
  ifNotInRow: saved.siteAssessment?.ifNotInRow ?? null,
  overheadUtilities: null,
  undergroundUtilities: null,
  crown: null,
  preparationRequired: null,  // ← Line 45: hardcoded instead of reading from saved
  notes: saved.siteAssessment?.nextSteps ?? null,
},
```

The backend `SavedTreeRecord` type includes `siteAssessment.preparationRequired` as `string | null` (from `recordSiteAssessment` schema in `packages/common/src/record.ts:100`).

Both forms now correctly save this field (commits verified above), but the transform discards it when loading records for display.

**Affected pages:**

- `$recordId.index.tsx` (detail view, line 41): `const record = toTreeRecord(savedRecord, memberName);`
- `$recordId.map.tsx` (map detail view, line 39): `const record = toTreeRecord(savedRecord, memberName);`

**Not affected:**

- `$recordId.edit.tsx` does NOT use the transform; it reads directly from `SavedTreeRecord`, so the edit form pre-fills correctly from the database

**Consequence:**

Users can enter and save preparation requirements in the forms. The value persists to the database. When editing, the field pre-fills correctly. But when viewing the record details or map detail, the saved value never appears—it always shows empty/null.

This creates user confusion: "I saved this data, why can't I see it?"

**Fix:**

In `packages/frontend/src/lib/recordTransform.ts` line 45, change:

```typescript
preparationRequired: null,
```

to:

```typescript
preparationRequired: saved.siteAssessment?.preparationRequired ?? null,
```

---

## Summary

**Verdict:** CHANGES_REQUESTED

The two prior findings were correctly fixed in commit 4de544a. However, a new blocker was introduced by the transform utility that discards the `preparationRequired` field when displaying records.

**Blocker count:** 1

The fix is a one-line change to the recordTransform utility. All other requirements are satisfied.

Once this transform mapping is corrected:

- Forms save the data ✓ (already working)
- Backend stores the data ✓ (already working)
- Edit form loads the data ✓ (already working, doesn't use transform)
- Detail and map views display the data ✓ (will work after fix)
