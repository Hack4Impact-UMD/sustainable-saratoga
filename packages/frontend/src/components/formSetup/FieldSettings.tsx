import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  AlertCircle,
  Calendar,
  Camera,
  ChevronDown,
  Lock,
  MapPin,
  Search,
  UserRound,
  X,
} from "lucide-react";
import { cn } from "cn";
import { NO_PRUNING } from "@repo/common";
import type { MemberOption } from "@frontend/components/records/form/RecordFormPickers.tsx";
import { PillChoice } from "@frontend/components/formSetup/formSetupUi.tsx";
import {
  SHORT_ANSWER_MAX,
  memberListOptions,
  newId,
} from "@frontend/components/formSetup/formSetup.ts";
import type {
  ChoiceDisplay,
  FieldErrors,
  MemberList,
  SetupField,
} from "@frontend/components/formSetup/formSetup.ts";

export function InlineError({
  id,
  children,
}: {
  id?: string;
  children: ReactNode;
}) {
  return (
    <p
      id={id}
      className="m-0 mt-1.5 flex items-center gap-1.5 text-[14px] leading-5 font-medium text-error"
    >
      <AlertCircle aria-hidden="true" className="size-5 shrink-0" />
      {children}
    </p>
  );
}

const lineClass =
  "flex h-[39px] items-center border-b border-line pt-2 pb-[9px] text-[15px] leading-[22px] text-body-muted";

function MemberBox() {
  return (
    <div className="flex h-11 items-center gap-2.5 rounded-input border border-line bg-pressed pr-3 pl-3">
      <span className="grid size-6 place-items-center rounded-full border border-dashed border-line bg-surface">
        <UserRound aria-hidden="true" className="size-3 text-icon-primary" />
      </span>
      <span className="flex-1 text-[15px] leading-[22px] text-body-muted">
        Search members
      </span>
      <Search aria-hidden="true" className="size-5 text-icon-primary" />
    </div>
  );
}

function RadioMark() {
  return (
    <span
      aria-hidden="true"
      className="size-6 shrink-0 rounded-full border-2 border-line bg-surface"
    />
  );
}

function BoxMark({ faded = false }: { faded?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "size-5 shrink-0 rounded-[5px] border-2 border-line bg-surface",
        faded && "opacity-50",
      )}
    />
  );
}

function ChoicePreview({ field }: { field: SetupField }) {
  const [expanded, setExpanded] = useState(false);
  const options = [
    ...new Set(
      field.lock === "pruning" ? [...field.options, NO_PRUNING] : field.options,
    ),
  ].filter(Boolean);
  const shown = expanded ? options : options.slice(0, 3);
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {shown.map((option, index) => (
        <li
          key={option}
          className="flex items-center gap-3 text-[15px] leading-[22px] text-heading"
        >
          {field.type === "multiple" ? (
            <BoxMark />
          ) : field.display === "radio" ? (
            <RadioMark />
          ) : (
            <span className="w-5 text-body-muted">{index + 1}.</span>
          )}
          {option || (
            <span className="text-body-muted">Option {index + 1}</span>
          )}
        </li>
      ))}
      {options.length > 3 && (
        <li>
          <button
            type="button"
            aria-expanded={expanded}
            onClick={(event) => {
              event.stopPropagation();
              setExpanded(!expanded);
            }}
            className="pointer-events-auto relative flex h-8 items-center gap-1 pl-8 text-[14px] leading-5 font-bold text-primary outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            {expanded ? "Show less" : `+ ${options.length - 3} more`}
            <ChevronDown
              aria-hidden="true"
              className={cn("size-4", expanded && "rotate-180")}
            />
          </button>
        </li>
      )}
    </ul>
  );
}

/** What the answer looks like, on a closed card (CF2.1). */
export function AnswerPreview({ field }: { field: SetupField }) {
  switch (field.type) {
    case "short":
      return (
        <div className={cn(lineClass, "w-[218px] max-w-full lg:w-[433px]")}>
          {field.placeholder || "Short answer"}
        </div>
      );
    case "paragraph":
      return (
        <div className={cn(lineClass, "h-[64px] items-start")}>
          {field.placeholder || "Long answer"}
        </div>
      );
    case "number":
      return (
        <div className={cn(lineClass, "w-[166px]")}>
          {field.unit
            ? `Number · ${field.unit}`
            : field.placeholder || "Number"}
        </div>
      );
    case "date":
      return (
        <div className={cn(lineClass, "w-[166px] justify-between")}>
          mm/dd/yyyy
          <Calendar
            aria-hidden="true"
            className="size-[18px] text-icon-primary"
          />
        </div>
      );
    case "yesNo":
      return (
        <div className="grid h-11 grid-cols-2 overflow-hidden rounded-input border border-line text-center text-[15px] leading-[22px] text-heading">
          <span className="grid place-items-center">Yes</span>
          <span className="grid place-items-center border-l border-line">
            No
          </span>
        </div>
      );
    case "member":
      return <MemberBox />;
    case "photo":
      return (
        <div className="grid size-[72px] place-items-center rounded-input border border-dashed border-line bg-page">
          <Camera aria-hidden="true" className="size-6 text-icon-primary" />
        </div>
      );
    case "single":
    case "multiple":
      return <ChoicePreview field={field} />;
  }
}

function OptionInput({
  value,
  onChange,
  onEnter,
  label,
  error,
  focus,
}: {
  value: string;
  onChange: (value: string) => void;
  onEnter: () => void;
  label: string;
  error?: string;
  focus?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (focus) ref.current?.focus();
  }, [focus]);
  return (
    <input
      ref={ref}
      aria-label={label}
      aria-invalid={error ? true : undefined}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          onEnter();
        }
      }}
      className={cn(
        "h-[41px] min-w-0 flex-1 bg-transparent pt-2 pb-[9px] text-[16px] leading-6 text-heading outline-none focus:border-b focus:border-primary",
        error && "border-b-2 border-error focus:border-b-2 focus:border-error",
      )}
    />
  );
}

function OptionsEditor({
  field,
  errors,
  onChange,
  focusIndex,
  setFocusIndex,
}: {
  field: SetupField;
  errors?: FieldErrors;
  onChange: (patch: Partial<SetupField>) => void;
  focusIndex: number | null;
  setFocusIndex: (index: number | null) => void;
}) {
  const pruning = field.lock === "pruning";
  const marker = (index: number) =>
    field.type === "multiple" ? (
      <BoxMark />
    ) : field.display === "radio" ? (
      <RadioMark />
    ) : (
      <span className="w-5 text-[16px] leading-[22px] text-body-muted">
        {index + 1}.
      </span>
    );
  const [keys, setKeys] = useState(() =>
    field.options.map(() => newId("option")),
  );
  if (keys.length !== field.options.length) {
    setKeys(field.options.map(() => newId("option")));
  }
  const setOption = (index: number, value: string) =>
    onChange({
      options: field.options.map((option, i) => (i === index ? value : option)),
    });
  const insertAfter = (index: number) => {
    const options = [...field.options];
    options.splice(index + 1, 0, "");
    setKeys((current) => current.toSpliced(index + 1, 0, newId("option")));
    onChange({ options });
    setFocusIndex(index + 1);
  };
  const remove = (index: number) => {
    setKeys((current) => current.filter((_, i) => i !== index));
    onChange({ options: field.options.filter((_, i) => i !== index) });
  };
  const minimum = 1;

  return (
    <div className="flex flex-col">
      <ul className="m-0 flex list-none flex-col p-0">
        {field.options.map((option, index) => {
          const error = errors?.options?.[index];
          return (
            <li key={keys[index]} className="flex flex-col">
              <div className="flex min-h-11 items-center gap-3">
                {marker(index)}
                <OptionInput
                  label={`Choice ${index + 1}`}
                  value={option}
                  onChange={(value) => setOption(index, value)}
                  onEnter={() => insertAfter(index)}
                  error={error}
                  focus={focusIndex === index}
                />
                <button
                  type="button"
                  aria-label={`Remove ${option || `choice ${index + 1}`}`}
                  disabled={field.options.length <= minimum}
                  onClick={() => remove(index)}
                  className="grid size-11 shrink-0 place-items-center rounded-pill text-heading outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:text-disabled"
                >
                  <X aria-hidden="true" className="size-5" />
                </button>
              </div>
              {error && !pruning && <InlineError>{error}</InlineError>}
            </li>
          );
        })}
        {pruning && (
          <li className="flex min-h-11 items-center gap-3">
            <BoxMark />
            <span className="flex-1 pt-2 pb-[9px] text-[16px] leading-6 text-body-muted">
              {NO_PRUNING}
            </span>
            <span
              aria-label="Always last"
              className="grid size-11 place-items-center text-icon-primary"
            >
              <Lock aria-hidden="true" className="size-[18px]" />
            </span>
          </li>
        )}
        {field.allowOther && !pruning && (
          <li className="flex min-h-11 items-center gap-3">
            {marker(field.options.length)}
            <span className="flex-1 text-[16px] leading-6 text-body-muted">
              Other…
            </span>
            <button
              type="button"
              aria-label="Remove Other"
              onClick={() => onChange({ allowOther: false })}
              className="grid size-11 shrink-0 place-items-center rounded-pill text-heading outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </li>
        )}
      </ul>
      {pruning && errors?.optionsSummary && (
        <InlineError>{errors.optionsSummary}</InlineError>
      )}
      <div className="flex h-10 items-center gap-3">
        {field.type === "multiple" ? (
          <BoxMark faded />
        ) : field.display === "radio" ? (
          <span className="opacity-50">
            <RadioMark />
          </span>
        ) : (
          <span className="w-5" />
        )}
        <span className="text-[16px] leading-6 text-body-muted">
          <button
            type="button"
            onClick={() => insertAfter(field.options.length - 1)}
            className="text-primary underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            Add choice
          </button>
          {field.type === "single" && !field.allowOther && (
            <>
              {" or "}
              <button
                type="button"
                onClick={() => onChange({ allowOther: true })}
                className="text-primary underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                add “Other”
              </button>
            </>
          )}
        </span>
      </div>
    </div>
  );
}

const displayHelp: Record<ChoiceDisplay, string> = {
  radio: "Shows all choices at once.",
  dropdown: "Shows choices in a list.",
  searchable: "Shows choices in a list people can search.",
};

function peopleCount(list: MemberList, members: readonly MemberOption[]) {
  const count = members.filter(
    (member) =>
      list === "all" ||
      (list === "admins"
        ? member.role === "admin"
        : member.role === "volunteer"),
  ).length;
  return `${count} ${count === 1 ? "person" : "people"}`;
}

export function MemberListPicker({
  field,
  members,
  onChange,
}: {
  field: SetupField;
  members: readonly MemberOption[];
  onChange: (patch: Partial<SetupField>) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="m-0 text-[14px] leading-5 font-semibold text-heading">
        Search list
      </p>
      <PillChoice
        label="Search list"
        options={memberListOptions}
        value={field.memberList}
        onChange={(memberList) => onChange({ memberList })}
      />
      <p className="m-0 text-[14px] leading-5 text-body-muted">
        {peopleCount(field.memberList, members)}
      </p>
    </div>
  );
}

function MiniInput({
  label,
  value,
  onChange,
  className,
  invalid,
  numeric = true,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  className: string;
  invalid?: boolean;
  numeric?: boolean;
}) {
  return (
    <label className={cn("flex flex-col gap-1.5", className)}>
      <span className="text-[14px] leading-5 font-bold text-heading">
        {label}
      </span>
      <input
        value={value}
        inputMode={numeric ? "decimal" : undefined}
        aria-invalid={invalid || undefined}
        onChange={(event) =>
          onChange(
            numeric
              ? event.target.value.replace(/[^\d.-]/g, "")
              : event.target.value,
          )
        }
        className={cn(
          "h-11 w-full rounded-input border bg-surface px-3 text-[16px] leading-6 text-heading outline-none focus-visible:ring-2 focus-visible:ring-focus",
          invalid ? "border-2 border-error" : "border-line",
        )}
      />
    </label>
  );
}

/** Settings under the answer type in an open card (CF2.2, CF2.5–CF2.7). */
export function TypeSettings({
  field,
  errors,
  members,
  onChange,
  focusIndex,
  setFocusIndex,
}: {
  field: SetupField;
  errors?: FieldErrors;
  members: readonly MemberOption[];
  onChange: (patch: Partial<SetupField>) => void;
  focusIndex: number | null;
  setFocusIndex: (index: number | null) => void;
}) {
  switch (field.type) {
    case "short":
      return (
        <div className="flex flex-col gap-[18px]">
          <div className={cn(lineClass, "w-[218px] max-w-full lg:w-[433px]")}>
            {field.placeholder || "Short answer"}
          </div>
          <p className="m-0 text-[13px] leading-[18px] text-body-muted">
            Up to {SHORT_ANSWER_MAX} characters
          </p>
        </div>
      );
    case "paragraph":
    case "date":
    case "yesNo":
    case "photo":
      return <AnswerPreview field={field} />;
    case "number":
      return (
        <div className="flex flex-col gap-4">
          <div className={cn(lineClass, "w-[166px]")}>
            {field.unit ? `Number · ${field.unit}` : "Number"}
          </div>
          <div className="flex gap-2">
            <MiniInput
              label="Unit"
              value={field.unit}
              numeric={false}
              onChange={(unit) => onChange({ unit })}
              className="w-24"
            />
            <MiniInput
              label="Min"
              value={field.min}
              invalid={Boolean(errors?.range)}
              onChange={(min) => onChange({ min })}
              className="w-[108px]"
            />
            <MiniInput
              label="Max"
              value={field.max}
              invalid={Boolean(errors?.range)}
              onChange={(max) => onChange({ max })}
              className="w-[108px]"
            />
          </div>
          {errors?.range && <InlineError>{errors.range}</InlineError>}
        </div>
      );
    case "member":
      return (
        <div className="flex flex-col gap-4">
          <MemberListPicker
            field={field}
            members={members}
            onChange={onChange}
          />
          <div className="flex flex-col gap-2">
            <p className="m-0 text-[14px] leading-5 font-semibold text-heading">
              People per record
            </p>
            <PillChoice
              label="People per record"
              options={[
                { value: "one", label: "One person" },
                { value: "many", label: "More than one" },
              ]}
              value={field.multiplePeople ? "many" : "one"}
              onChange={(value) =>
                onChange({ multiplePeople: value === "many" })
              }
            />
          </div>
        </div>
      );
    case "single":
    case "multiple":
      return (
        <div className="flex flex-col gap-3">
          {field.type === "single" && (
            <div className="flex flex-col gap-2">
              <p className="m-0 text-[14px] leading-5 font-semibold text-heading">
                Show as
              </p>
              <PillChoice
                label="Show as"
                options={[
                  { value: "radio", label: "Radio buttons" },
                  { value: "dropdown", label: "Dropdown" },
                  { value: "searchable", label: "Searchable dropdown" },
                ]}
                value={field.display}
                onChange={(display) => onChange({ display })}
              />
              <p className="m-0 text-[14px] leading-5 text-body-muted">
                {displayHelp[field.display]}
              </p>
            </div>
          )}
          <OptionsEditor
            field={field}
            errors={errors}
            onChange={onChange}
            focusIndex={focusIndex}
            setFocusIndex={setFocusIndex}
          />
        </div>
      );
  }
}

/** Fixed previews for built-in fields that can't be opened. */
export function LockedPreview({ field }: { field: SetupField }) {
  if (field.lock === "address") {
    return (
      <div className="flex flex-col gap-2">
        <div className={cn(lineClass, "w-[216px] gap-[45px] text-body-muted")}>
          <Search
            aria-hidden="true"
            className="size-[18px] text-icon-primary"
          />
          Start typing an address
        </div>
        <div className="flex h-11 items-center gap-2 rounded-input border border-dashed border-line bg-pressed px-[13px] text-[14px] leading-[22px] text-body-muted">
          <MapPin
            aria-hidden="true"
            className="size-[18px] text-icon-primary"
          />
          Map pin
        </div>
      </div>
    );
  }
  return null;
}
