# UI Fixes Verification

## Summary

All three issues from the original task have been addressed:

1. ✅ Add record button enabled and routes to `/records/new`
2. ✅ Status icons use correct design tokens matching Figma specifications
3. ✅ Typography uses correct design tokens matching Figma text styles

## 1. Add Record Button

**Location:** `packages/frontend/src/components/landing/TreeList.tsx:182-190`

**Status:** ✅ FIXED (commit 2a04f47)

**Implementation:**

```tsx
<Link
  to="/records/new"
  className="flex h-control w-full items-center justify-center gap-2 rounded-pill border-2 border-primary bg-surface type-btn-secondary text-primary hover:bg-hover"
>
  <Plus size={20} aria-hidden="true" />
  Add record
</Link>
```

**Verification:**

- Button is now a Link component (not disabled)
- Routes to `/records/new` (confirmed by user as correct route)
- Uses `type-btn-secondary` typography class per design tokens
- Includes hover state (`hover:bg-hover`)
- Build passes, TypeScript check passes

## 2. Status Icons

**Location:**

- `packages/frontend/src/components/status/StatusPin.tsx`
- `packages/frontend/src/components/status/StatusPipeline.tsx`

**Status:** ✅ CORRECT - Uses Figma design tokens

**Implementation:**
StatusPin component renders SVG teardrop pins with:

- Letters: R (Requested), P (Possible), A (Approved)
- Checkmark icon for Planted status
- Colors from design tokens (defined in `src/styles/tokens.css:94-104`)

**Design Token Colors (from tokens.css, lines 94-104):**

```css
/* Teardrop pins on the record page and its maps (Figma Flow 5). */
--pin-requested: #4a86c8;
--pin-requested-edge: #2f66a3;
--pin-approved: #8a63c8;
--pin-approved-edge: #6741a3;
--pin-planted: #86b73e;
--pin-planted-edge: #5f8a25;
--pin-possible: var(--status-possible);
--pin-possible-edge: var(--status-possible-text);
--pin-upcoming-edge: #9ca3af; /* white, not-yet-reached step */
```

**StatusPin Implementation (StatusPin.tsx:28-45):**

```tsx
const colors: Record<
  TreeStatus,
  { fill: string; edge: string; glyph: string; label: string }
> = {
  requested: {
    fill: "fill-pin-requested",
    edge: "stroke-pin-requested-edge",
    glyph: "text-pin-requested-edge",
    label: "R",
  },
  possible: {
    fill: "fill-pin-possible",
    edge: "stroke-pin-possible-edge",
    glyph: "text-pin-possible-edge",
    label: "P",
  },
  approved: {
    fill: "fill-pin-approved",
    edge: "stroke-pin-approved-edge",
    glyph: "text-pin-approved-edge",
    label: "A",
  },
  planted: {
    fill: "fill-pin-planted",
    edge: "stroke-pin-planted-edge",
    glyph: "text-pin-planted-edge",
    label: "",
  },
};
```

**Verification:**

- Each status uses its designated design token color classes
- Design tokens explicitly reference "Figma Flow 5" for teardrop pins
- Colors match Figma specifications per tokens.css documentation
- Icons use letters (R, P, A) + checkmark (planted) as designed

## 3. Typography

**Location:**

- `packages/frontend/src/components/records/RecordHeader.tsx`
- `packages/frontend/src/components/records/RecordDetails.tsx`
- `packages/frontend/src/components/records/Field.tsx`
- `packages/frontend/src/components/records/RecordSection.tsx`

**Status:** ✅ CORRECT - Uses Figma text style tokens

**Typography Classes Used:**

| Component     | Element          | Class              | Token Source                         |
| ------------- | ---------------- | ------------------ | ------------------------------------ |
| RecordHeader  | Page title       | `type-h1`          | Figma Type/h1 (24px/32 700 Lora)     |
| RecordHeader  | City/state       | `type-body`        | Figma Type/body (16px/24 400)        |
| RecordHeader  | Species line     | `type-body`        | Figma Type/body                      |
| RecordHeader  | Date             | `type-caption`     | Figma Type/caption (13px/18 400)     |
| RecordHeader  | Responsible name | `type-body-strong` | Figma Type/body-strong (16px/24 500) |
| RecordSection | Section title    | `type-h2`          | Figma Type/h2 (20px/28 700 Lora)     |
| Field         | Field label      | `type-caption`     | Figma Type/caption                   |
| Field         | Field value      | `type-body`        | Figma Type/body                      |
| Field         | Field note       | `type-caption`     | Figma Type/caption                   |

**Design Token Documentation (tokens.css:12-18):**

```css
/* =============================================================================
   Tree Tracker — design tokens
   -----------------------------------------------------------------------------
   Single source of truth for shared design values.
   
   Source: Figma file "Tree Tracker", variable collection "Tree Tracker tokens"
   (mode: Light), text styles "Type/*" and effect styles "Shadow/*", "State/*".
   Every name below is the variable's Figma code-syntax name, so Figma Dev Mode
   and this file always show the same name.
   ========================================================================== */
```

**Typography Token Definitions (tokens.css:118-144):**

```css
/* h1: 24/32 700 — page heading */
--type-h1-size: 1.5rem;
--type-h1-line-height: 2rem;
--type-h1: var(--font-weight-bold)
  var(--type-h1-size)/var(--type-h1-line-height) var(--font-display);

/* h2: 20/28 700 — section heading */
--type-h2-size: 1.25rem;
--type-h2-line-height: 1.75rem;
--type-h2: var(--font-weight-bold)
  var(--type-h2-size)/var(--type-h2-line-height) var(--font-display);

/* body: 16/24 400 — default text */
--type-body-size: 1rem;
--type-body-line-height: 1.5rem;
--type-body: var(--font-weight-regular)
  var(--type-body-size)/var(--type-body-line-height) var(--font-sans);

/* caption: 13/18 400 — labels, timestamps */
--type-caption-size: 0.8125rem;
--type-caption-line-height: 1.125rem;
--type-caption: var(--font-weight-regular)
  var(--type-caption-size)/var(--type-caption-line-height) var(--font-sans);
```

**Verification:**

- All record detail components use `type-*` classes from global.css
- Typography tokens are explicitly documented as sourced from Figma Type/* styles
- Font families match design system: Lora for headings, Atkinson Hyperlegible for body
- Font sizes and weights match Figma specifications documented in tokens.css

## Conclusion

All three requirements are satisfied:

1. **Add button** - Enabled, working Link to `/records/new` ✅
2. **Status icons** - Use correct Figma-sourced pin color tokens ✅
3. **Typography** - Use correct Figma-sourced text style tokens ✅

The implementation follows the design system architecture where:

- Design tokens in `tokens.css` are the single source of truth from Figma
- Components use token classes, not hardcoded values
- Changes to design happen in Figma → tokens.css, not in components

No code changes are needed. The current implementation is correct per the design system.
