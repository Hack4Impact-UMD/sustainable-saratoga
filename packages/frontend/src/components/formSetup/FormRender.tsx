import { useState } from "react";
import type { ReactNode } from "react";
import { Camera, ChevronDown, Info, MapPin, Plus, Search } from "lucide-react";
import { cn } from "cn";
import { NO_PRUNING } from "@repo/common";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@frontend/components/ui/collapsible.tsx";
import {
  DateInput,
  NumberInput,
  RadioList,
  SegmentedChoice,
  SelectInput,
  TextArea,
  TextInput,
} from "@frontend/components/ui/form-controls.tsx";
import { Checkbox } from "@frontend/components/ui/checkbox.tsx";
import { MemberPicker } from "@frontend/components/records/form/RecordFormPickers.tsx";
import type { MemberOption } from "@frontend/components/records/form/RecordFormPickers.tsx";
import { notify } from "@frontend/lib/notify.tsx";
import {
  ColorPin,
  GuidanceTip,
  LockedTag,
} from "@frontend/components/formSetup/formSetupUi.tsx";
import {
  fieldCountLabel,
  statusGlyphs,
} from "@frontend/components/formSetup/formSetup.ts";
import type {
  FormSetup,
  SetupField,
  SetupSection,
  StatusSetting,
} from "@frontend/components/formSetup/formSetup.ts";

type Variant = "view" | "preview";

const sampleMembers: MemberOption[] = [
  { uid: "sample-admin", name: "Sample admin", role: "admin" },
  { uid: "sample-volunteer", name: "Sample volunteer", role: "volunteer" },
];

function FieldLabel({
  field,
  htmlFor,
  id,
  trailing,
}: {
  field: SetupField;
  htmlFor?: string;
  id?: string;
  trailing?: ReactNode;
}) {
  const label = (
    <span className="text-[15px] leading-5 font-bold text-heading">
      {field.label}
      {field.required && <span className="text-error">*</span>}
    </span>
  );
  return (
    <div className="flex min-h-6 items-center gap-[5px]">
      {htmlFor ? (
        <label htmlFor={htmlFor} id={id}>
          {label}
        </label>
      ) : (
        <span id={id}>{label}</span>
      )}
      {field.guidance && (
        <GuidanceTip title={field.label} guidance={field.guidance} />
      )}
      {trailing && <span className="ml-auto">{trailing}</span>}
    </div>
  );
}

function StatusPipelinePreview({ statuses }: { statuses: StatusSetting[] }) {
  const byId = (id: string) => statuses.find((status) => status.builtIn === id);
  const pin = (status: StatusSetting | undefined, width: number) =>
    status && (
      <ColorPin
        color={status.color}
        glyph={status.builtIn ? statusGlyphs[status.builtIn] : undefined}
        width={width}
      />
    );
  const requested = byId("requested");
  const possible = byId("possible");
  const approved = byId("approved");
  const planted = byId("planted");
  return (
    <ol
      aria-label="Status steps"
      className="relative isolate m-0 grid h-[93px] list-none grid-cols-3 overflow-hidden rounded-md border border-line bg-surface p-0 lg:h-[74px]"
    >
      <span
        aria-hidden="true"
        className="absolute top-[21px] right-[16.6%] left-[16.6%] -z-10 h-0.5 bg-line"
      />
      <li className="flex flex-col items-center pt-2.5">
        <span className="flex gap-0.5 bg-surface px-0.5">
          {pin(requested, 21)}
          {pin(possible, 21)}
        </span>
        <span className="mt-2 text-center text-[13px] leading-[18px] text-heading lg:whitespace-nowrap">
          {requested?.label} or
          <br />
          {possible?.label}
        </span>
      </li>
      {[approved, planted].map((status) => (
        <li
          key={status?.id}
          className="flex flex-col items-center gap-2 pt-2.5"
        >
          <span className="bg-surface px-0.5">{pin(status, 21)}</span>
          <span className="text-center text-[13px] leading-[18px] text-heading">
            {status?.label}
          </span>
        </li>
      ))}
    </ol>
  );
}

function StartingStatus({
  field,
  statuses,
}: {
  field: SetupField;
  statuses: StatusSetting[];
}) {
  const options = statuses.filter(
    (status) => status.builtIn === "requested" || status.builtIn === "possible",
  );
  const [value, setValue] = useState(options[0]?.id);
  return (
    <div className="flex flex-col gap-1.5">
      <FieldLabel
        field={{ ...field, label: "Starting status" }}
        id="starting-status"
      />
      <div
        role="radiogroup"
        aria-labelledby="starting-status"
        className="grid grid-cols-2 gap-2"
      >
        {options.map((status) => (
          <label
            key={status.id}
            className={cn(
              "flex h-11 cursor-pointer items-center justify-center gap-2 rounded-input border text-[15px] leading-[22px] has-focus-visible:ring-2 has-focus-visible:ring-focus",
              value === status.id
                ? "border-primary bg-selected font-bold text-primary-pressed"
                : "border-line bg-surface text-heading",
            )}
          >
            <input
              type="radio"
              name="starting-status"
              value={status.id}
              checked={value === status.id}
              onChange={() => setValue(status.id)}
              className="sr-only"
            />
            <ColorPin
              color={status.color}
              glyph={status.builtIn ? statusGlyphs[status.builtIn] : undefined}
              width={18}
            />
            {status.label}
          </label>
        ))}
      </div>
    </div>
  );
}

function AddressPreview({
  field,
  variant,
}: {
  field: SetupField;
  variant: Variant;
}) {
  const [value, setValue] = useState("");
  return (
    <div className="flex flex-col gap-1">
      <FieldLabel
        field={field}
        htmlFor={`${field.id}-preview`}
        trailing={<LockedTag />}
      />
      <div
        inert={variant === "view" || undefined}
        className={cn(
          "flex h-11 items-center gap-2.5 rounded-input border border-line px-[13px]",
          variant === "view" ? "bg-pressed" : "bg-surface",
        )}
      >
        <Search aria-hidden="true" className="size-[22px] text-icon-primary" />
        <input
          id={`${field.id}-preview`}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="Start typing an address"
          className="min-w-0 flex-1 bg-transparent text-[15px] leading-[22px] text-heading outline-none placeholder:text-body-muted"
        />
      </div>
      <div className="mt-1 flex h-40 flex-col items-center justify-center gap-3 rounded-md border border-line bg-[#e8e8e4]">
        <span className="rounded-sm bg-surface px-2.5 py-0.5 text-[14px] leading-[22px] text-heading shadow-1">
          {variant === "view"
            ? "Pin set on each record"
            : "Pin the exact planting spot"}
        </span>
        {variant === "view" ? (
          <span className="text-[13px] leading-[18px] text-body-muted">
            Volunteers place it on the map
          </span>
        ) : (
          <button
            type="button"
            className="flex h-9 items-center gap-1.5 rounded-[18px] border border-primary bg-surface px-[15px] text-[14px] leading-5 font-medium text-primary outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <MapPin aria-hidden="true" className="size-[18px]" />
            Place pin on map
          </button>
        )}
      </div>
    </div>
  );
}

function ChoiceList({
  field,
  labelledBy,
}: {
  field: SetupField;
  labelledBy: string;
}) {
  const [values, setValues] = useState<string[]>([]);
  const options =
    field.lock === "pruning" ? [...field.options, NO_PRUNING] : field.options;
  return (
    <fieldset
      aria-labelledby={labelledBy}
      className="m-0 flex min-w-0 flex-col border-0 p-0"
    >
      {options.map((option) => (
        <label
          key={option}
          className="flex min-h-11 items-center gap-3 type-body"
        >
          <Checkbox
            checked={values.includes(option)}
            onCheckedChange={(checked) =>
              setValues((current) =>
                checked
                  ? [...current, option]
                  : current.filter((other) => other !== option),
              )
            }
          />
          {option}
        </label>
      ))}
    </fieldset>
  );
}

function PreviewField({
  field,
  statuses,
  variant,
}: {
  field: SetupField;
  statuses: StatusSetting[];
  variant: Variant;
}) {
  const [text, setText] = useState("");
  const [choice, setChoice] = useState<string | null>(null);
  const [member, setMember] = useState<string | null>(null);
  const id = `${field.id}-preview`;
  const labelId = `${id}-label`;

  if (field.lock === "status") {
    return variant === "view" ? (
      <div className="flex flex-col">
        <FieldLabel field={{ ...field, required: false }} />
        <div inert>
          <StatusPipelinePreview statuses={statuses} />
        </div>
      </div>
    ) : (
      <StartingStatus field={field} statuses={statuses} />
    );
  }
  if (field.lock === "address") {
    return <AddressPreview field={field} variant={variant} />;
  }

  let control: ReactNode;
  switch (field.type) {
    case "short":
      control = (
        <TextInput
          id={id}
          value={text}
          onChange={setText}
          placeholder={field.placeholder || undefined}
          maxLength={100}
        />
      );
      break;
    case "paragraph":
      control = (
        <TextArea
          id={id}
          value={text}
          onChange={setText}
          placeholder={field.placeholder || undefined}
        />
      );
      break;
    case "number":
      control = field.unit ? (
        <NumberInput
          id={id}
          value={text}
          onChange={setText}
          unit={field.unit}
        />
      ) : (
        <TextInput
          id={id}
          inputMode="decimal"
          value={text}
          onChange={(value) => setText(value.replace(/[^\d.]/g, ""))}
          placeholder={field.placeholder || undefined}
        />
      );
      break;
    case "date":
      control = <DateInput id={id} value={text} onChange={setText} />;
      break;
    case "yesNo":
      control = (
        <SegmentedChoice
          labelledBy={labelId}
          options={["Yes", "No"]}
          value={choice}
          onChange={setChoice}
        />
      );
      break;
    case "single":
      control =
        field.display === "radio" ? (
          <RadioList
            labelledBy={labelId}
            options={field.options}
            value={choice}
            onChange={setChoice}
            allowOther={field.allowOther}
          />
        ) : (
          <SelectInput
            id={id}
            value={choice}
            options={field.options}
            onChange={setChoice}
            placeholder="Select..."
          />
        );
      break;
    case "multiple":
      control = <ChoiceList field={field} labelledBy={labelId} />;
      break;
    case "member":
      control = (
        <MemberPicker
          id={id}
          label={field.label}
          value={member}
          members={sampleMembers}
          onChange={setMember}
        />
      );
      break;
    case "photo":
      control = (
        <button
          type="button"
          aria-label={`Add ${field.label.toLowerCase()}`}
          className="grid size-[72px] place-items-center rounded-input border border-dashed border-line bg-page text-icon-primary outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <Camera aria-hidden="true" className="size-6" />
        </button>
      );
      break;
  }

  const isGroup =
    ["yesNo", "multiple"].includes(field.type) ||
    (field.type === "single" && field.display === "radio");
  return (
    <div className="flex flex-col gap-1">
      <FieldLabel
        field={field}
        htmlFor={isGroup || field.type === "photo" ? undefined : id}
        id={labelId}
      />
      <div inert={variant === "view" || undefined}>{control}</div>
    </div>
  );
}

function ChecksPreview({ variant }: { variant: Variant }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="m-0 flex items-center gap-2 rounded-input border border-line-info bg-info-tint px-3 py-[9px] text-[14px] leading-5 text-heading">
        <Info aria-hidden="true" className="size-[18px] shrink-0 text-info" />
        Add checks from the record’s details.
      </p>
      <div>
        <p className="m-0 text-[15px] leading-5 font-bold text-heading">
          Checks
        </p>
        <p className="m-0 mt-1 text-[13px] leading-[18px] text-body-muted">
          No checks yet.
        </p>
      </div>
      <button
        type="button"
        aria-disabled="true"
        onClick={() =>
          notify(
            "error",
            variant === "preview"
              ? "Checks can’t be added in Preview"
              : "Checks are added from a record’s details",
          )
        }
        className="flex h-11 items-center justify-center gap-2 rounded-[22px] border border-dashed border-primary text-[15px] leading-[22px] font-medium text-primary outline-none focus-visible:ring-2 focus-visible:ring-focus"
      >
        <Plus aria-hidden="true" className="size-5" />
        Add check
      </button>
    </div>
  );
}

export function SectionBar({
  section,
  open,
  trailing,
}: {
  section: SetupSection;
  open?: boolean;
  trailing?: ReactNode;
}) {
  return (
    <div className="flex h-[57px] items-center gap-2 bg-[#f8f9f6] pr-1 pl-4">
      <span className="flex min-w-0 flex-1 items-center gap-1">
        <span className="truncate font-display text-[18px] leading-6 font-bold text-heading">
          {section.title}
        </span>
        {section.guidance && (
          <GuidanceTip
            title={section.title}
            guidance={section.guidance}
            variant="section"
          />
        )}
      </span>
      {trailing}
      {open !== undefined && (
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "mx-2.5 size-6 shrink-0 text-heading transition-transform",
            open && "rotate-180",
          )}
        />
      )}
    </div>
  );
}

function RenderSection({
  section,
  setup,
  variant,
}: {
  section: SetupSection;
  setup: FormSetup;
  variant: Variant;
}) {
  const [open, setOpen] = useState(true);
  const fields = section.fields.filter((field) => !field.hidden);
  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      id={`preview-${section.id}`}
      className="scroll-mt-14 border-y border-divider lg:scroll-mt-16"
    >
      <h2 className="relative m-0">
        <SectionBar
          section={section}
          open={open}
          trailing={
            section.builtIn ? (
              <LockedTag />
            ) : (
              <span className="text-[14px] leading-5 text-body-muted">
                {fieldCountLabel({ ...section, fields })}
              </span>
            )
          }
        />
        <CollapsibleTrigger
          aria-label={`${section.title}, ${open ? "collapse" : "expand"}`}
          className="absolute top-1.5 right-1 grid size-11 place-items-center rounded-pill outline-none focus-visible:ring-2 focus-visible:ring-focus"
        />
      </h2>
      <CollapsiblePanel className="flex flex-col gap-4 border-t border-divider bg-surface px-4 pt-3.5 pb-5">
        {section.builtIn === "checks" ? (
          <ChecksPreview variant={variant} />
        ) : (
          fields.map((field) => (
            <PreviewField
              key={field.id}
              field={field}
              statuses={setup.statuses}
              variant={variant}
            />
          ))
        )}
      </CollapsiblePanel>
    </Collapsible>
  );
}

/**
 * The record form drawn from a setup: read-only in view mode (CF1.2), or
 * interactive with nothing saved in Preview (CF5.1).
 */
export function FormRender({
  setup,
  variant,
}: {
  setup: FormSetup;
  variant: Variant;
}) {
  return (
    <div className="flex flex-col pb-8">
      {setup.sections
        .filter((section) => !section.hidden)
        .map((section) => (
          <RenderSection
            key={section.id}
            section={section}
            setup={setup}
            variant={variant}
          />
        ))}
    </div>
  );
}
