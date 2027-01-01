import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ChevronDown,
  Copy,
  Eye,
  EyeOff,
  Info,
  Plus,
  Rows2,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type { DragEndEvent } from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { cn } from "cn";
import type { MemberOption } from "@frontend/components/records/form/RecordFormPickers.tsx";
import { GuidanceTip } from "@frontend/components/formSetup/formSetupUi.tsx";
import {
  ActionMenu,
  FieldCard,
  GuidanceEditor,
  MenuDivider,
  MenuItem,
} from "@frontend/components/formSetup/FieldCard.tsx";
import type { FieldCardActions } from "@frontend/components/formSetup/FieldCard.tsx";
import { InlineError } from "@frontend/components/formSetup/FieldSettings.tsx";
import {
  UNTITLED_SECTION,
  fieldCountLabel,
} from "@frontend/components/formSetup/formSetup.ts";
import type { SetupSection } from "@frontend/components/formSetup/formSetup.ts";
import type { FormSetupEditor } from "@frontend/components/formSetup/useFormSetupEditor.ts";

export interface SectionActions {
  onAddSection: (afterSectionId?: string) => void;
  onReorderSections: () => void;
  onReorderFields: (section: SetupSection) => void;
  onDeleteSection: (section: SetupSection) => void;
}

function SectionTitleInput({
  section,
  error,
  focus,
  onChange,
}: {
  section: SetupSection;
  error?: string;
  focus: boolean;
  onChange: (title: string) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (focus) {
      ref.current?.focus();
      ref.current?.select();
    }
  }, [focus]);
  return (
    <input
      ref={ref}
      aria-label="Section title"
      aria-invalid={error ? true : undefined}
      placeholder="Section title"
      value={section.title}
      onChange={(event) => onChange(event.target.value)}
      className={cn(
        "h-[46px] min-w-0 flex-1 bg-transparent px-3 font-display text-[20px] leading-7 font-bold text-heading outline-none placeholder:font-normal placeholder:text-body-muted",
        error
          ? "border-b-2 border-error"
          : "border-b border-line focus:border-b-2 focus:border-primary",
      )}
    />
  );
}

function EditSection({
  section,
  index,
  total,
  editor,
  fieldActions,
  sectionActions,
  members,
}: {
  section: SetupSection;
  index: number;
  total: number;
  editor: FormSetupEditor;
  fieldActions: FieldCardActions;
  sectionActions: SectionActions;
  members: readonly MemberOption[];
}) {
  const [open, setOpen] = useState(true);
  const selected = editor.selectedSectionId === section.id;
  const builtIn = Boolean(section.builtIn);
  const hasLockedField = section.fields.some((field) => field.lock);
  const titleError =
    editor.showAllErrors ||
    editor.touched.has(section.id) ||
    !section.title.trim()
      ? editor.errors.sections[section.id]
      : undefined;
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  const highlight = editor.highlightId === section.id;
  const containsOpenField = section.fields.some(
    (field) => field.id === editor.openFieldId,
  );

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const ids = section.fields.map((field) => field.id);
    const next = arrayMove(
      ids,
      ids.indexOf(String(active.id)),
      ids.indexOf(String(over.id)),
    );
    const lockedMoved = section.fields.some(
      (field, i) => field.lock && next[i] !== field.id,
    );
    if (!lockedMoved) editor.reorderFields(section.id, next);
  };

  const meta = (
    <span className="shrink-0 text-[14px] leading-5 text-body-muted">
      {fieldCountLabel(section)}
    </span>
  );

  return (
    <section
      id={`section-${section.id}`}
      aria-label={section.title || "Untitled section"}
      className="scroll-mt-[72px] lg:scroll-mt-20"
    >
      <div className="px-3">
        <span className="inline-flex h-[26px] items-center rounded-t-input bg-primary px-3 text-[13px] leading-[18px] font-bold text-on-primary">
          Section {index + 1} of {total}
          {builtIn && " (locked)"}
        </span>
      </div>
      {selected && !builtIn ? (
        <div
          className={cn(
            "flex flex-col gap-1 border-y border-divider bg-surface pt-1.5 pr-1 pb-3 pl-3",
            titleError && "shadow-[inset_4px_0_0_0_var(--color-error)]",
            highlight && "ring-4 ring-primary/25",
          )}
        >
          <div className="flex items-center gap-2">
            <SectionTitleInput
              section={section}
              error={titleError}
              focus={editor.focusId === section.id}
              onChange={(title) => editor.updateSection(section.id, { title })}
            />
            <ActionMenu
              label={`More actions for ${section.title || "section"}`}
            >
              <MenuItem
                icon={SlidersHorizontal}
                onClick={sectionActions.onReorderSections}
              >
                Reorder sections
              </MenuItem>
              {section.fields.length > 1 && (
                <MenuItem
                  icon={SlidersHorizontal}
                  onClick={() => sectionActions.onReorderFields(section)}
                >
                  Reorder fields
                </MenuItem>
              )}
              <MenuItem
                icon={Plus}
                onClick={() => sectionActions.onAddSection(section.id)}
              >
                Add section below
              </MenuItem>
              <MenuItem
                icon={Copy}
                onClick={() => editor.duplicateSection(section.id)}
              >
                Duplicate section
              </MenuItem>
              {hasLockedField ? (
                <p className="m-0 flex gap-2 px-3 py-2.5 text-[14px] leading-5 text-body-muted">
                  <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  Has a built-in field, so it can’t be hidden or deleted.
                </p>
              ) : (
                <>
                  <MenuItem
                    icon={section.hidden ? Eye : EyeOff}
                    onClick={() =>
                      editor.updateSection(section.id, {
                        hidden: !section.hidden,
                      })
                    }
                  >
                    {section.hidden ? "Show section" : "Hide section"}
                  </MenuItem>
                  <MenuDivider />
                  <MenuItem
                    icon={Trash2}
                    danger
                    onClick={() => sectionActions.onDeleteSection(section)}
                  >
                    Delete section
                  </MenuItem>
                </>
              )}
            </ActionMenu>
          </div>
          {titleError && (
            <span className="pl-3">
              <InlineError>{titleError}</InlineError>
            </span>
          )}
          <div className="pr-3">
            <GuidanceEditor
              id={section.id}
              guidance={section.guidance}
              onChange={(guidance) =>
                editor.updateSection(section.id, { guidance })
              }
            />
          </div>
          <span className="flex items-center gap-2">
            {meta}
            {section.hidden && (
              <span className="flex items-center gap-1 text-[14px] leading-5 font-bold text-body-muted">
                <EyeOff aria-hidden="true" className="size-4" />
                Hidden
              </span>
            )}
          </span>
        </div>
      ) : (
        <div
          className={cn(
            "flex h-[58px] items-center gap-2 border-y border-divider bg-surface pr-1 pl-4",
            titleError && "shadow-[inset_4px_0_0_0_var(--color-error)]",
            section.hidden && "bg-pressed",
          )}
        >
          <div
            className={cn(
              "relative flex h-full min-w-0 flex-1 items-center gap-2",
              section.hidden && "opacity-60",
            )}
          >
            {!builtIn && (
              <button
                type="button"
                aria-label={`Edit section ${section.title || UNTITLED_SECTION}`}
                onClick={() => editor.selectSection(section.id)}
                className="absolute inset-0 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-inset"
              />
            )}
            <span className="truncate font-display text-[20px] leading-7 font-bold text-heading">
              {section.title || (
                <span className="font-normal text-body-muted">
                  Section title
                </span>
              )}
            </span>
            {section.guidance && (
              <GuidanceTip
                title={section.title}
                guidance={section.guidance}
                variant="section"
                className="relative"
              />
            )}
            {titleError && (
              <AlertCircle
                aria-label={titleError}
                className="size-5 shrink-0 text-error"
              />
            )}
            <span className="ml-auto flex items-center gap-2">
              {section.hidden && (
                <span className="flex items-center gap-1 text-[14px] leading-5 font-bold text-body-muted">
                  <EyeOff aria-hidden="true" className="size-4" />
                  Hidden
                </span>
              )}
              {section.builtIn !== "status" && meta}
            </span>
          </div>
          <button
            type="button"
            aria-expanded={open || containsOpenField}
            aria-label={`${open ? "Collapse" : "Expand"} ${section.title || "section"}`}
            onClick={() => setOpen(!open)}
            className="grid size-11 shrink-0 place-items-center rounded-pill text-heading outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <ChevronDown
              aria-hidden="true"
              className={cn(
                "size-6 transition-transform",
                (open || containsOpenField) && "rotate-180",
              )}
            />
          </button>
        </div>
      )}
      {(open || containsOpenField || selected) && (
        <div className="flex flex-col gap-3 px-3 pt-3 pb-5">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={onDragEnd}
          >
            <SortableContext
              items={section.fields.map((field) => field.id)}
              strategy={verticalListSortingStrategy}
            >
              {section.fields.map((field, fieldIndex) => (
                <FieldCard
                  key={field.id}
                  field={field}
                  section={section}
                  index={fieldIndex}
                  editor={editor}
                  actions={fieldActions}
                  members={members}
                  sectionCount={
                    editor.draft.sections.filter((s) => !s.builtIn).length
                  }
                />
              ))}
            </SortableContext>
          </DndContext>
          {!builtIn && (
            <button
              type="button"
              onClick={() => editor.addField(section.id)}
              className="flex h-12 items-center justify-center gap-[7.5px] rounded-md border border-dashed border-primary bg-surface px-[17px] text-[15px] leading-[22px] font-medium text-primary outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus"
            >
              <Plus aria-hidden="true" className="size-[22px] shrink-0" />
              <span className="truncate">
                Add field to{" "}
                <b className="font-bold">{section.title || "this section"}</b>
              </span>
            </button>
          )}
        </div>
      )}
    </section>
  );
}

/** Edit mode canvas: every section and field as editable cards (CF2, CF3). */
export function FormEditor({
  editor,
  fieldActions,
  sectionActions,
  members,
}: {
  editor: FormSetupEditor;
  fieldActions: FieldCardActions;
  sectionActions: SectionActions;
  members: readonly MemberOption[];
}) {
  const sections = editor.draft.sections;
  const canvas = useRef<HTMLDivElement>(null);
  const { openField } = editor;
  useEffect(() => {
    const close = (event: PointerEvent) => {
      const element = canvas.current;
      if (
        element &&
        (event.target === element || event.target === element.parentElement)
      ) {
        openField(null);
      }
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [openField]);
  return (
    <div
      ref={canvas}
      className="mx-auto flex w-full max-w-[720px] flex-col gap-5 pb-10 lg:pt-6"
    >
      <div className="flex items-center justify-between px-4 pt-4 lg:hidden">
        <button
          type="button"
          onClick={() => sectionActions.onAddSection()}
          className="flex h-10 items-center gap-[6.5px] rounded-[20px] border border-primary bg-surface pr-[17px] pl-[13px] text-[15px] leading-5 font-semibold text-primary outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <Plus aria-hidden="true" className="size-5" />
          Add section
        </button>
        <button
          type="button"
          onClick={sectionActions.onReorderSections}
          className="flex h-8 items-center gap-1.5 rounded-input px-2 text-[15px] leading-5 font-bold text-primary underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <SlidersHorizontal aria-hidden="true" className="size-[18px]" />
          Reorder sections
        </button>
      </div>
      {sections.map((section, index) => (
        <EditSection
          key={section.id}
          section={section}
          index={index}
          total={sections.length}
          editor={editor}
          fieldActions={fieldActions}
          sectionActions={sectionActions}
          members={members}
        />
      ))}
      <div className="px-3 pt-2 lg:hidden">
        <button
          type="button"
          onClick={() => sectionActions.onAddSection()}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-[24px] border border-primary bg-surface text-[15px] leading-6 font-medium text-primary outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <Rows2 aria-hidden="true" className="size-[22px]" />
          Add section
        </button>
      </div>
    </div>
  );
}
