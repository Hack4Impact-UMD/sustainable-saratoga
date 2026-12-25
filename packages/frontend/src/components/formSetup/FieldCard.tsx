import { Menu } from "@base-ui/react/menu";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  Calendar,
  Camera,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  Info,
  Lock,
  MoreVertical,
  Pencil,
  Plus,
  Rows2,
  Trash2,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { cn } from "cn";
import type { MemberOption } from "@frontend/components/records/form/RecordFormPickers.tsx";
import {
  AnswerTypeIcon,
  LockedTag,
  StatusTypeIcon,
  Toggle,
} from "@frontend/components/formSetup/formSetupUi.tsx";
import {
  AnswerPreview,
  InlineError,
  LockedPreview,
  MemberListPicker,
  TypeSettings,
} from "@frontend/components/formSetup/FieldSettings.tsx";
import {
  StatusPinsPreview,
  StatusSettings,
} from "@frontend/components/formSetup/StatusSettings.tsx";
import {
  GUIDANCE_MAX,
  answerTypeNames,
  memberListName,
} from "@frontend/components/formSetup/formSetup.ts";
import type {
  FieldErrors,
  SetupField,
  SetupSection,
} from "@frontend/components/formSetup/formSetup.ts";
import type { FormSetupEditor } from "@frontend/components/formSetup/useFormSetupEditor.ts";

export interface FieldCardActions {
  onChangeType: (field: SetupField) => void;
  onDelete: (field: SetupField) => void;
  onMoveToSection: (field: SetupField) => void;
}

const lockHints: Partial<
  Record<NonNullable<SetupField["lock"]>, { icon: LucideIcon; text: string }>
> = {
  status: { icon: Pencil, text: "Edit pin colors and statuses" },
  checkDate: { icon: Calendar, text: "Date · defaults to today" },
  checkedBy: { icon: Users, text: "Member search list · defaults to you" },
  checkPhotos: { icon: Camera, text: "Photos" },
  checkNotes: { icon: Pencil, text: "Long text" },
  pruning: { icon: Pencil, text: "Edit pruning options" },
};

/** Built-in fields that open for editing; the rest are fully fixed. */
function canOpen(field: SetupField) {
  return (
    !field.lock ||
    field.lock === "status" ||
    field.lock === "responsible" ||
    field.lock === "pruning"
  );
}

function Hint({
  icon: Icon,
  children,
}: {
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <span className="flex items-center gap-1.5 text-[14px] leading-5 text-body-muted">
      <Icon aria-hidden="true" className="size-4 text-icon-primary" />
      {children}
    </span>
  );
}

function TypeChip({
  field,
  onClick,
}: {
  field: SetupField;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={`Answer type: ${answerTypeNames[field.type]}`}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      className="flex h-[34px] items-center gap-1.5 rounded-sm border border-line bg-surface px-2.5 text-[14px] leading-5 font-medium text-heading outline-none focus-visible:ring-2 focus-visible:ring-focus"
    >
      {field.type === "member" ? (
        <Users aria-hidden="true" className="size-4" />
      ) : (
        <AnswerTypeIcon type={field.type} className="size-4" />
      )}
      {answerTypeNames[field.type]}
      <ChevronDown aria-hidden="true" className="size-4" />
    </button>
  );
}

function Grip({
  setRef,
  listeners,
  attributes,
  label,
}: {
  setRef: (element: HTMLElement | null) => void;
  listeners: ReturnType<typeof useSortable>["listeners"];
  attributes: ReturnType<typeof useSortable>["attributes"];
  label: string;
}) {
  return (
    <button
      type="button"
      ref={setRef}
      {...attributes}
      {...listeners}
      aria-label={`Drag to reorder ${label}`}
      onClick={(event) => event.stopPropagation()}
      className="absolute top-0 left-1/2 flex h-7 w-[72px] -translate-x-1/2 cursor-grab touch-none items-center justify-center rounded-b-[10px] outline-none focus-visible:ring-2 focus-visible:ring-focus active:cursor-grabbing"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 22 22"
        className="size-[22px] fill-icon-secondary"
      >
        {[5.5, 11, 16.5].map((x) =>
          [8.25, 13.75].map((y) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="1.558" />
          )),
        )}
      </svg>
    </button>
  );
}

function MenuItem({
  icon: Icon,
  danger,
  onClick,
  children,
}: {
  icon: LucideIcon;
  danger?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Menu.Item
      onClick={onClick}
      className={cn(
        "flex h-11 cursor-pointer items-center gap-3 rounded-input px-3 text-[16px] leading-6 outline-none data-highlighted:bg-hover",
        danger ? "text-error" : "text-heading",
      )}
    >
      <Icon aria-hidden="true" className="size-[22px]" />
      {children}
    </Menu.Item>
  );
}

export function ActionMenu({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={label}
        className="grid size-11 shrink-0 place-items-center rounded-pill text-heading outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus data-popup-open:bg-selected"
      >
        <MoreVertical aria-hidden="true" className="size-6" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner
          side="bottom"
          align="end"
          sideOffset={4}
          collisionPadding={12}
          className="isolate z-50"
        >
          <Menu.Popup className="w-60 rounded-md border border-divider bg-surface p-1.5 shadow-2 outline-none">
            {children}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

export { MenuItem };

export function MenuDivider() {
  return <Menu.Separator className="mx-1 my-1.5 h-px bg-divider" />;
}

export function GuidanceEditor({
  id,
  guidance,
  onChange,
}: {
  id: string;
  guidance: string;
  onChange: (guidance: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (editing) ref.current?.focus();
  }, [editing]);
  if (!guidance && !editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="flex h-8 w-fit items-center gap-[7.5px] text-[14px] leading-5 outline-none focus-visible:ring-2 focus-visible:ring-focus"
      >
        <Plus aria-hidden="true" className="size-4 text-primary" />
        <span className="font-medium text-primary">Add guidance</span>
        <span className="text-body-muted">(optional)</span>
      </button>
    );
  }
  const counterId = `${id}-guidance-help`;
  return (
    <div className="flex flex-col">
      <label
        htmlFor={`${id}-guidance`}
        className="text-[14px] leading-5 font-bold text-heading"
      >
        Guidance
      </label>
      <textarea
        ref={ref}
        id={`${id}-guidance`}
        aria-describedby={counterId}
        value={guidance}
        maxLength={GUIDANCE_MAX}
        rows={3}
        onChange={(event) => onChange(event.target.value)}
        onBlur={() => setEditing(false)}
        className="mt-1.5 field-sizing-content min-h-20 resize-none rounded-t-[6px] border-b border-line bg-pressed px-3 pt-3 pb-[13px] text-[15px] leading-[22px] text-heading outline-none focus:border-b-2 focus:border-primary"
      />
      <span
        id={counterId}
        className="mt-1 flex justify-between gap-4 text-[13px] leading-[18px] text-body-muted"
      >
        <span>Shows behind the ⓘ next to the label</span>
        <span>
          {guidance.length}/{GUIDANCE_MAX}
        </span>
      </span>
    </div>
  );
}

function LabelInput({
  field,
  error,
  readOnly,
  focus,
  onChange,
}: {
  field: SetupField;
  error?: string;
  readOnly?: boolean;
  focus: boolean;
  onChange: (label: string) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (focus) ref.current?.focus();
  }, [focus]);
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <input
        ref={ref}
        aria-label="Field label"
        aria-invalid={error ? true : undefined}
        placeholder="Field label"
        readOnly={readOnly}
        value={field.label}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          "h-[49px] w-full rounded-t-[6px] bg-pressed px-3 text-[17px] leading-6 font-medium text-heading outline-none placeholder:font-normal placeholder:text-body-muted",
          error
            ? "border-b-2 border-error"
            : "border-b border-line focus:border-b-2 focus:border-primary",
        )}
      />
      {error && <InlineError>{error}</InlineError>}
    </div>
  );
}

interface FieldCardProps {
  field: SetupField;
  section: SetupSection;
  index: number;
  editor: FormSetupEditor;
  actions: FieldCardActions;
  members: readonly MemberOption[];
  sectionCount: number;
  dragDisabled?: boolean;
}

export function FieldCard({
  field,
  section,
  index,
  editor,
  actions,
  members,
  sectionCount,
  dragDisabled = false,
}: FieldCardProps) {
  const open = editor.openFieldId === field.id;
  const sortable = useSortable({
    id: field.id,
    disabled: Boolean(field.lock) || dragDisabled,
  });
  const errors: FieldErrors | undefined = editor.errors.fields[field.id];
  const showErrors = editor.showAllErrors || editor.touched.has(field.id);
  const visibleErrors: FieldErrors | undefined = errors && {
    label: showErrors ? errors.label : undefined,
    range: errors.range,
    optionsSummary: showErrors ? errors.optionsSummary : undefined,
    options:
      errors.options &&
      Object.fromEntries(
        Object.entries(errors.options).filter(
          ([, message]) => showErrors || !message.startsWith("Add"),
        ),
      ),
  };
  const statusErrors = field.lock === "status" ? editor.errors.statuses : {};
  const update = (patch: Partial<SetupField>) =>
    editor.updateField(field.id, patch);
  const [focusIndex, setFocusIndex] = useState<number | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const prevNeighbor = section.fields[index - 1];
  const nextNeighbor = section.fields[index + 1];
  const draggable = !field.lock && !dragDisabled;
  const highlight = editor.highlightId === field.id;
  const hasError =
    Boolean(errors) ||
    (field.lock === "status" && Object.keys(statusErrors).length > 0);

  useEffect(() => {
    if (open) {
      cardRef.current?.scrollIntoView?.({
        block: "nearest",
        behavior: "smooth",
      });
    }
  }, [open]);

  const style = {
    transform: CSS.Translate.toString(sortable.transform),
    transition: sortable.transition,
  };
  const setRefs = (element: HTMLDivElement | null) => {
    cardRef.current = element;
    sortable.setNodeRef(element);
  };

  if (!open) {
    const hint = field.lock ? lockHints[field.lock] : undefined;
    const openable = canOpen(field);
    return (
      <div
        ref={setRefs}
        style={style}
        id={`field-${field.id}`}
        data-field-card
        className={cn(
          "relative scroll-mt-24 rounded-md border bg-surface",
          field.hidden ? "border-line bg-pressed" : "border-line",
          sortable.isDragging && "z-10 shadow-2",
          highlight && "ring-4 ring-primary/25",
          showErrors && hasError && "border-error",
        )}
      >
        {draggable && (
          <Grip
            setRef={sortable.setActivatorNodeRef}
            listeners={sortable.listeners}
            attributes={sortable.attributes}
            label={field.label || "field"}
          />
        )}
        <div className={cn(field.hidden && "opacity-60")}>
          <div
            className={cn(
              "relative flex flex-col gap-3 px-4 pb-3",
              draggable ? "pt-7" : "pt-4",
              openable && "*:not-first:pointer-events-none",
            )}
          >
            {openable && (
              <button
                type="button"
                aria-label={`Edit ${field.label || "untitled field"}`}
                onClick={() => editor.openField(field.id)}
                className="absolute inset-0 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-inset"
              />
            )}
            <div className="flex min-h-6 items-center gap-2">
              <span className="flex min-w-0 flex-1 items-center gap-[3px] text-[16px] leading-6 font-bold text-heading">
                <span className="truncate">
                  {field.label || (
                    <span className="font-normal text-body-muted">
                      Field label
                    </span>
                  )}
                </span>
                {field.required && <span className="text-error">*</span>}
                {field.guidance && !field.lock && (
                  <Info
                    aria-hidden="true"
                    className="size-4 shrink-0 font-normal text-icon-primary"
                  />
                )}
              </span>
              {field.hidden && (
                <span className="flex items-center gap-1 text-[14px] leading-5 font-bold text-body-muted">
                  <EyeOff aria-hidden="true" className="size-4" />
                  Hidden
                </span>
              )}
              {field.lock && <LockedTag />}
            </div>
            {field.lock === "status" ? (
              <StatusPinsPreview statuses={editor.draft.statuses} />
            ) : field.lock === "address" ? (
              <LockedPreview field={field} />
            ) : field.lock === "responsible" ? (
              <AnswerPreview field={field} />
            ) : field.lock && field.lock !== "pruning" ? null : (
              <AnswerPreview field={field} />
            )}
          </div>
          {field.lock === "address" ? (
            <p className="m-0 px-4 pb-3.5 text-[14px] leading-5 text-body-muted">
              Required on every record. Volunteers can edit it.
            </p>
          ) : (
            <div className="mx-4 flex min-h-[47px] items-center justify-between gap-3 border-t border-divider pt-[13px] pb-3.5">
              {field.lock === "responsible" ? (
                <Hint icon={Users}>
                  Search list: {memberListName(field.memberList)}
                </Hint>
              ) : hint ? (
                <Hint icon={hint.icon}>{hint.text}</Hint>
              ) : (
                <>
                  <TypeChip
                    field={field}
                    onClick={() => actions.onChangeType(field)}
                  />
                  <span className="flex items-center gap-2 text-[14px] leading-5 font-medium text-body-muted">
                    Required
                    <Toggle
                      label={`${field.label || "Field"} required`}
                      checked={field.required}
                      onChange={(required) => update({ required })}
                    />
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  const locked = Boolean(field.lock);
  const menu = !locked && (
    <ActionMenu label={`More actions for ${field.label || "field"}`}>
      <MenuItem
        icon={Plus}
        onClick={() => editor.addField(section.id, field.id)}
      >
        Add field below
      </MenuItem>
      {sectionCount > 1 && (
        <MenuItem icon={Rows2} onClick={() => actions.onMoveToSection(field)}>
          Move to section…
        </MenuItem>
      )}
      <MenuItem icon={Copy} onClick={() => editor.duplicateField(field.id)}>
        Duplicate field
      </MenuItem>
      <MenuItem
        icon={field.hidden ? Eye : EyeOff}
        onClick={() => update({ hidden: !field.hidden })}
      >
        {field.hidden ? "Show field" : "Hide field"}
      </MenuItem>
      <MenuDivider />
      <MenuItem icon={Trash2} danger onClick={() => actions.onDelete(field)}>
        Delete field
      </MenuItem>
    </ActionMenu>
  );

  return (
    <div
      ref={setRefs}
      style={style}
      id={`field-${field.id}`}
      data-field-card
      className={cn(
        "relative scroll-mt-24 rounded-md border border-primary bg-surface shadow-[inset_4px_0_0_0_var(--color-primary)]",
        sortable.isDragging && "z-10 shadow-2",
        highlight && "ring-4 ring-primary/25",
      )}
    >
      {draggable && (
        <Grip
          setRef={sortable.setActivatorNodeRef}
          listeners={sortable.listeners}
          attributes={sortable.attributes}
          label={field.label || "field"}
        />
      )}
      <div
        className={cn(
          "flex flex-col gap-3 pr-2.5 pl-5",
          draggable ? "pt-7" : "pt-3",
          field.lock === "pruning" ? "pb-2" : "pb-1.5",
        )}
      >
        {field.hidden && (
          <div className="flex justify-end">
            <span className="flex h-6 items-center gap-1 rounded-pill border border-line bg-pressed pr-[11px] pl-[9px] text-[14px] leading-5 font-bold text-body-muted">
              <EyeOff aria-hidden="true" className="size-4" />
              Hidden
            </span>
          </div>
        )}
        {field.lock === "pruning" ? (
          <p className="m-0 text-[16px] leading-6 font-bold text-heading">
            {field.label}
            <span className="ml-1 text-error">*</span>
          </p>
        ) : (
          <div className="flex items-start gap-0.5">
            <LabelInput
              field={field}
              error={visibleErrors?.label}
              focus={editor.focusId === field.id}
              onChange={(label) => update({ label })}
            />
            {menu}
          </div>
        )}
        <div className="pr-2.5">
          {field.lock !== "pruning" && (
            <GuidanceEditor
              id={field.id}
              guidance={field.guidance}
              onChange={(guidance) => update({ guidance })}
            />
          )}
        </div>
        <div className="flex flex-col gap-3 pr-2.5">
          {locked ? (
            <div className="flex h-12 items-center gap-3 rounded-input border border-dashed border-line bg-pressed px-3 text-[16px] leading-6 text-body-muted">
              {field.lock === "status" ? (
                <StatusTypeIcon className="text-heading" />
              ) : field.lock === "pruning" ? (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 22 22"
                  className="size-[22px] text-heading"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.833"
                  strokeLinecap="round"
                >
                  <path d="M7.333 5.5h11.917M7.333 11h11.917M7.333 16.5h11.917M2.75 5.5h.009M2.75 11h.009M2.75 16.5h.009" />
                </svg>
              ) : (
                <Users
                  aria-hidden="true"
                  className="size-[22px] text-heading"
                />
              )}
              <span className="flex-1">
                {field.lock === "status"
                  ? "Status"
                  : field.lock === "pruning"
                    ? "Multiple choice · Dropdown"
                    : "Member search list"}
              </span>
              <Lock aria-hidden="true" className="size-5 text-icon-primary" />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => actions.onChangeType(field)}
              className="flex h-12 items-center gap-3 rounded-input border border-line bg-surface px-3 text-left text-[16px] leading-6 text-heading outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-focus"
            >
              {field.type === "member" ? (
                <Users aria-hidden="true" className="size-[22px]" />
              ) : (
                <AnswerTypeIcon type={field.type} />
              )}
              <span className="flex-1">{answerTypeNames[field.type]}</span>
              <ChevronDown aria-hidden="true" className="size-5" />
            </button>
          )}
          {field.lock === "status" ? (
            <StatusSettings
              statuses={editor.draft.statuses}
              errors={statusErrors}
              showErrors={editor.showAllErrors || editor.touched.has(field.id)}
              focusId={editor.focusId}
              onUpdate={editor.updateStatus}
              onAdd={editor.addStatus}
              onRemove={editor.removeStatus}
            />
          ) : field.lock === "responsible" ? (
            <MemberListPicker
              field={field}
              members={members}
              onChange={update}
            />
          ) : (
            <TypeSettings
              field={field}
              errors={visibleErrors}
              members={members}
              onChange={update}
              focusIndex={focusIndex}
              setFocusIndex={setFocusIndex}
            />
          )}
        </div>
        {field.lock !== "pruning" && (
          <div className="mr-2.5 flex h-[49px] items-center gap-2 border-t border-divider pt-[5px]">
            <label
              htmlFor={`${field.id}-required`}
              className="flex flex-1 items-center gap-2 text-[16px] leading-[22px] text-heading"
            >
              <Toggle
                id={`${field.id}-required`}
                label="Required"
                checked={field.required}
                disabled={field.lock === "status"}
                onChange={(required) => update({ required })}
              />
              <span aria-hidden="true">Required</span>
            </label>
            {!locked && (
              <>
                <button
                  type="button"
                  aria-label="Move up"
                  disabled={!prevNeighbor || Boolean(prevNeighbor.lock)}
                  onClick={() => editor.moveField(field.id, -1)}
                  className="grid size-11 place-items-center rounded-pill text-heading outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus disabled:text-disabled disabled:hover:bg-transparent"
                >
                  <ChevronUp aria-hidden="true" className="size-[22px]" />
                </button>
                <button
                  type="button"
                  aria-label="Move down"
                  disabled={!nextNeighbor}
                  onClick={() => editor.moveField(field.id, 1)}
                  className="grid size-11 place-items-center rounded-pill text-heading outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus disabled:text-disabled disabled:hover:bg-transparent"
                >
                  <ChevronDown aria-hidden="true" className="size-[22px]" />
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
