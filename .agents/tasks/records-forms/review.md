# Review: Record Forms and Backend Wiring

## Evidence Summary

**Commit:** `dc58f3b` - feat: add create/edit forms and wire records to backend

**Verification claims from commit:**

- pnpm typecheck: all packages pass
- pnpm test: 310 tests passed (5 skipped)
- pnpm format: formatted successfully

**Files modified:**

- Created: `/records/new` form (573 lines)
- Created: `/records/:recordId/edit` form (602 lines)
- Updated: `$recordId.index.tsx` to use `records.get` endpoint
- Updated: `$recordId.map.tsx` to use `records.get` endpoint
- Added: `recordTransform.ts` utility
- Updated: `RecordHeader.tsx` edit button routing

---

## Requirements Check

### ✅ Create record form page exists and works

- `/records/new` route created with full form

### ✅ Edit record form page exists and works

- `/records/:recordId/edit` route created with pre-filled data

### ✅ Detail and map pages use backend data

- Both pages now call `trpc.records.get.queryOptions({ id: recordId })`
- Transform function converts `SavedTreeRecord` → `TreeRecord`

### ✅ Forms call records.create and records.update mutations

- Create form: `trpc.records.create.mutationOptions()`
- Edit form: `trpc.records.update.mutationOptions()`

### ✅ Forms validate required fields

- Both forms validate: address, city, state, lat, lng
- Error messages display inline
- Submit blocked when validation fails

### ✅ Forms use people.activeMembers for dropdowns

- Both forms query `trpc.people.activeMembers.queryOptions()`
- Responsible member dropdown populated from query

### ✅ Forms use records.countAtAddress for address banner

- New form calls `trpc.records.countAtAddress.queryOptions()`
- Shows "X tree(s) already at this address" banner

### ✅ Map landing page uses map.markers

- Route `/` (index.tsx) already calls `trpc.map.markers.queryOptions()`
- No regression detected

### ✅ TypeScript checks pass

- Commit claims all packages pass typecheck

### ✅ Tests pass

- Commit claims 310 tests passed (5 skipped)

### ✅ No unused imports or formatting issues

- Commit claims pnpm format succeeded

---

## Blockers

### 1. preparationRequired field data loss

**Location:** `packages/frontend/src/routes/_authenticated/records/new.tsx:174-180` and `$recordId.edit.tsx:157-163`

**Evidence:**
Both forms render a "Preparation required" input field (line ~387 in new.tsx, ~368 in edit.tsx):

```tsx
<Field>
  <FieldLabel htmlFor="preparationRequired">Preparation required</FieldLabel>
  <FieldDescription>{g.preparationRequired}</FieldDescription>
  <Input
    id="preparationRequired"
    value={formData.preparationRequired || ""}
    onChange={(e) => handleInputChange("preparationRequired", e.target.value)}
  />
</Field>
```

But the mutation payload omits it:

```tsx
siteAssessment: {
  exposure: formData.exposure || null,
  wireConflict: formData.wireConflict || null,
  treeLawnRowSpace: formData.treeLawnRowSpace || null,
  ifNotInRow: formData.ifNotInRow || null,
  nextSteps: formData.notes || null,
},
```

The backend schema (`packages/common/src/record.ts:156`) accepts `preparationRequired` in the editable siteAssessment:

```typescript
"siteAssessment?": recordSiteAssessment
  .omit("energyDirection", "notes")
  .merge({ exposure: "string | null", nextSteps: "string | null" })
```

The base `recordSiteAssessment` includes `preparationRequired: "string | null"` (line ~100).

**Consequence:** User input for "Preparation required" is captured in the UI but silently discarded on save. Any site preparation notes are lost.

**Fix:** Add `preparationRequired: formData.preparationRequired || null` to the siteAssessment object in both forms' handleSubmit functions.

---

### 2. Edit form cannot change status

**Location:** `packages/frontend/src/routes/_authenticated/records/$recordId.edit.tsx:177` (mutation payload)

**Evidence:**
The edit form's FormData type includes status:

```typescript
status: "requested" | "possible" | "approved" | "planted";
```

The form loads the current status into state (line ~104):

```typescript
status: record.status,
```

The mutation payload sends the status:

```typescript
changes: {
  ...
  status: formData.status,
```

But nowhere in the form JSX (lines ~220-540) is there a UI control (Select, radio buttons, etc.) that allows the user to change the status value. The status is read-only once loaded.

**Consequence:** Users cannot advance a record from "requested" → "possible" → "approved" → "planted" via the edit form. Status changes require manual database edits or a separate interface.

**Fix:** Add a status Select dropdown in the edit form, similar to the responsible member dropdown:

```tsx
<Field>
  <FieldLabel htmlFor="status">Status</FieldLabel>
  <Select
    value={formData.status}
    onValueChange={(value) => handleInputChange("status", value)}
  >
    <SelectTrigger id="status">
      <SelectValue />
    </SelectTrigger>
    <SelectContent>
      <SelectGroup>
        <SelectItem value="requested">Requested</SelectItem>
        <SelectItem value="possible">Possible</SelectItem>
        <SelectItem value="approved">Approved</SelectItem>
        <SelectItem value="planted">Planted</SelectItem>
      </SelectGroup>
    </SelectContent>
  </Select>
</Field>
```

---

## Summary

**Verdict:** CHANGES_REQUESTED

Two material blockers prevent approval:

1. **Data loss:** preparationRequired field is shown but never saved
2. **Missing functionality:** Edit form cannot change record status

Both are straightforward additions to the existing forms. No architectural changes required.

The backend wiring, validation, member dropdowns, address counting, and map integration all work as specified. Once the two form payload issues are corrected, all requirements will be satisfied.
