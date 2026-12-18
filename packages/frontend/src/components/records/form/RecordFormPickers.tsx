/**
 * PLACEHOLDER pickers. Person 2 replaces the bodies with the real E2/E3/E4
 * pickers and keeps these props, so RecordForm does not change.
 *
 * `id` goes on the trigger so the field label focuses it.
 */
import { useId, useState } from "react";
import { cn } from "cn";
import { Check, ChevronDown, UserRound } from "lucide-react";
import { treeSpecies } from "@repo/common";
import type { TreeSpecies } from "@repo/common";
import type { RecordStatus } from "@frontend/components/records/form/recordFormValues.ts";
import { StatusPin } from "@frontend/components/status/StatusPin.tsx";
import { PeopleSearchInput } from "@frontend/components/ui/PeopleSearchInput.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@frontend/components/ui/select.tsx";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetTitle,
} from "@frontend/components/ui/sheet.tsx";
import { useAuth } from "@frontend/lib/useAuth.ts";

interface PickerBase {
  id: string;
  required?: boolean;
  invalid?: boolean;
  describedBy?: string;
}

const statusLabels: Record<RecordStatus, string> = {
  requested: "Requested",
  possible: "Possible",
  approved: "Approved",
  planted: "Planted",
};

export function StatusPicker({
  id,
  value,
  onChange,
  statuses = Object.keys(statusLabels) as RecordStatus[],
  required,
  invalid,
  describedBy,
}: PickerBase & {
  value: RecordStatus;
  onChange: (status: RecordStatus) => void;
  /** Statuses the record may take; defaults to all four. */
  statuses?: readonly RecordStatus[];
}) {
  return (
    <Select
      value={value}
      onValueChange={(next) => {
        const selected = statuses.find((status) => status === next);
        if (selected) onChange(selected);
      }}
    >
      <SelectTrigger
        id={id}
        aria-required={required || undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className="w-full px-3 data-[size=default]:h-11"
      >
        <SelectValue>{statusLabels[value]}</SelectValue>
      </SelectTrigger>
      <SelectContent
        align="start"
        alignItemWithTrigger={false}
        className="mt-1 p-1.25 border-divider bg-surface shadow-2"
      >
        {statuses.map((status) => (
          <SelectItem
            key={status}
            value={status}
            className="flex h-11 rounded-input px-3 items-center self-stretch shrink-0 type-body text-heading data-[highlighted]:bg-hover data-[selected]:bg-selected data-[selected]:font-bold data-[selected]:text-primary data-[highlighted]:data-selected:bg-selected"
          >
            <span aria-hidden="true" className="flex shrink-0 items-center">
              <StatusPin status={status} width={16.5} flat />
            </span>
            {statusLabels[status]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Requested or Possible: the pipeline a new record starts in (N1). */
export function StartingStatusChoice({
  value,
  onChange,
  labelledBy,
}: {
  value: RecordStatus;
  onChange: (status: "requested" | "possible") => void;
  labelledBy: string;
}) {
  const name = useId();
  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      aria-required="true"
      className="grid grid-cols-2 gap-2"
    >
      {(["requested", "possible"] as const).map((status) => (
        <label key={status} className="relative block cursor-pointer">
          <input
            type="radio"
            name={name}
            value={status}
            checked={value === status}
            onChange={() => onChange(status)}
            className="peer sr-only"
          />
          <span className="flex h-11 items-center justify-center gap-2 rounded-input border border-line-strong bg-surface type-btn-secondary text-heading transition-colors hover:bg-hover peer-checked:border-primary peer-checked:bg-selected peer-checked:text-primary peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50">
            <span aria-hidden="true" className="flex">
              <StatusPin status={status} width={20} flat />
            </span>
            {statusLabels[status]}
          </span>
        </label>
      ))}
    </div>
  );
}

/** An active member the record can be assigned to. */
export interface MemberOption {
  uid: string;
  name: string;
  role: "admin" | "volunteer";
}

const roleLabels: Record<MemberOption["role"], string> = {
  admin: "Admin",
  volunteer: "Volunteer",
};

/** `value` is the member's UID; null means Unassigned. */
function MemberAvatar({
  option,
  small = false,
}: {
  option: { name: string; value: string | null; isYou: boolean };
  small?: boolean;
}) {
  const size = small ? "size-6" : "size-8";
  if (option.value === null) {
    return (
      <span
        aria-hidden="true"
        className={`grid ${size} shrink-0 place-items-center rounded-full border border-line bg-surface text-icon-primary`}
      >
        <UserRound className="size-4" />
      </span>
    );
  }
  if (option.isYou) {
    return (
      <span
        aria-hidden="true"
        className={`grid ${size} shrink-0 place-items-center rounded-full bg-[#C7CCC6]`}
      >
        <UserRound
          className={small ? "size-5" : "size-7"}
          fill="#EEF0EC"
          stroke="none"
        />
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`grid ${size} shrink-0 place-items-center rounded-full bg-secondary font-bold text-on-primary ${small ? "text-[10px]" : "text-[12px]"}`}
    >
      {memberInitials(option.name)}
    </span>
  );
}

export function MemberPicker({
  id,
  value,
  onChange,
  members,
  invalid,
  describedBy,
  label = "Responsible member",
  allowUnassigned = true,
  triggerClassName,
}: PickerBase & {
  value: string | null;
  onChange: (memberUid: string | null) => void;
  members: readonly MemberOption[];
  label?: string;
  /** Offer "Unassigned" (null) as a choice. */
  allowUnassigned?: boolean;
  triggerClassName?: string;
}) {
  const { user } = useAuth();
  const radioGroupName = useId();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const selectedName =
    value === null
      ? "Unassigned"
      : (members.find((member) => member.uid === value)?.name ??
        "Former member");

  const options = [
    ...(allowUnassigned
      ? [
          {
            key: "unassigned",
            name: "Unassigned",
            role: "No responsible member",
            value: null,
            isYou: false,
          },
        ]
      : []),
    ...members.map((member) => ({
      key: member.uid,
      name: member.name,
      role: roleLabels[member.role],
      value: member.uid,
      isYou: member.uid === user?.uid,
    })),
  ];
  const selectedOption = options.find((option) => option.value === value);
  const filteredOptions = options.filter((option) =>
    `${option.name} ${option.role ?? ""}${option.isYou ? " (you)" : ""}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );

  function selectMember(member: string | null) {
    onChange(member);
    setSearch("");
    setOpen(false);
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) setSearch("");
      }}
    >
      <SheetTrigger
        render={
          <button
            id={id}
            type="button"
            aria-label={`${label}: ${selectedName}`}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-describedby={describedBy}
            aria-controls={`${id}-sheet`}
            data-invalid={invalid || undefined}
            className={cn(
              "flex h-11 w-full items-center justify-between rounded-input border border-input bg-transparent px-3 type-body text-heading transition-colors outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50 aria-expanded:border-focus aria-expanded:ring-2 aria-expanded:ring-ring/50 data-[invalid]:border-destructive data-[invalid]:ring-2 data-[invalid]:ring-destructive/20",
              triggerClassName,
            )}
          />
        }
      >
        <span className="flex min-w-0 items-center gap-2">
          {selectedOption && <MemberAvatar option={selectedOption} small />}
          <span className="truncate">{selectedName}</span>
          {selectedOption?.isYou && (
            <span className="shrink-0 text-body-muted">(you)</span>
          )}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`size-5 text-icon-primary transition-transform ${open ? "rotate-180" : ""}`}
        />
      </SheetTrigger>
      <SheetContent
        id={`${id}-sheet`}
        side="bottom"
        className="max-h-[78dvh] gap-0 overflow-hidden p-4"
      >
        <SheetTitle className="pr-14 text-heading font-[Lora]">
          {label}
        </SheetTitle>
        <div className="shrink-0 pt-3 pb-2 text-[#757575]">
          <PeopleSearchInput
            aria-label="Search members"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onClear={() => setSearch("")}
            placeholder="Search members"
          />
        </div>
        <div
          role="radiogroup"
          aria-label={`${label} options`}
          className="min-h-0 overflow-y-auto"
        >
          {filteredOptions.length > 0 ? (
            filteredOptions.map((option, index) => {
              const isSelected = option.value === value;
              const separator =
                index < filteredOptions.length - 1
                  ? "border-b border-divider"
                  : "";
              return (
                <label key={option.key} className="block cursor-pointer">
                  <input
                    type="radio"
                    name={radioGroupName}
                    value={option.value ?? ""}
                    checked={isSelected}
                    onChange={() => selectMember(option.value)}
                    className="peer sr-only"
                  />
                  <span
                    className={`flex h-13 w-full items-center gap-3 px-2 text-left type-body text-heading hover:bg-hover peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-checked:bg-selected peer-checked:font-bold peer-checked:text-primary ${separator}`}
                  >
                    <MemberAvatar option={option} />
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block truncate type-error ${isSelected ? "text-primary-pressed font-semibold" : "text-heading"}`}
                      >
                        {option.name}
                        {option.isYou && " (you)"}
                      </span>
                      {option.role && (
                        <span className="block truncate type-caption text-body-muted">
                          {option.role}
                        </span>
                      )}
                    </span>
                    {isSelected && (
                      <Check
                        aria-hidden="true"
                        className="size-5 shrink-0 text-primary"
                      />
                    )}
                  </span>
                </label>
              );
            })
          ) : (
            <p
              aria-live="polite"
              className="px-3 py-4 type-body text-body-muted"
            >
              No members found.
            </p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function memberInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  return parts.length > 1
    ? `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase()
    : (parts[0]?.slice(0, 2).toUpperCase() ?? "");
}

export type SpeciesChoice = TreeSpecies;

/** onChange(null) is "Clear selection". */
export function SpeciesPicker({
  id,
  value,
  onChange,
  invalid,
  describedBy,
}: PickerBase & {
  value: SpeciesChoice | null;
  onChange: (choice: SpeciesChoice | null) => void;
}) {
  const radioGroupName = useId();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const normalizedSearch = search.trim().toLowerCase();
  const filteredSpecies = treeSpecies.filter(({ species, scientificName }) =>
    `${species} ${scientificName}`.toLowerCase().includes(normalizedSearch),
  );

  function selectSpecies(choice: SpeciesChoice | null) {
    onChange(choice);
    setSearch("");
    setOpen(false);
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) setSearch("");
      }}
    >
      <SheetTrigger
        render={
          <button
            id={id}
            type="button"
            aria-label={`Species: ${value?.species ?? "Select a species"}`}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-describedby={describedBy}
            aria-controls={`${id}-sheet`}
            data-invalid={invalid || undefined}
            className="flex h-11 w-full items-center justify-between rounded-input border border-input bg-transparent px-3 type-body text-heading transition-colors outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50 aria-expanded:border-focus aria-expanded:ring-2 aria-expanded:ring-ring/50 data-[invalid]:border-destructive data-[invalid]:ring-2 data-[invalid]:ring-destructive/20"
          />
        }
      >
        {value?.species ?? "Select a species"}
        <ChevronDown
          aria-hidden="true"
          className={`size-5 text-icon-primary transition-transform ${open ? "rotate-180" : ""}`}
        />
      </SheetTrigger>
      <SheetContent
        id={`${id}-sheet`}
        side="bottom"
        className="max-h-[78dvh] gap-0 overflow-hidden p-4"
      >
        <SheetTitle className="pr-14 text-heading font-[Lora]">
          Species
        </SheetTitle>
        <div className="shrink-0 pt-3 pb-2 text-[#757575]">
          <PeopleSearchInput
            aria-label="Search species"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onClear={() => setSearch("")}
            placeholder="Search species"
          />
        </div>
        <div
          role="radiogroup"
          aria-label="Species options"
          className="min-h-0 flex-1 overflow-y-auto"
        >
          {filteredSpecies.length > 0 ? (
            filteredSpecies.map((choice, index) => {
              const isSelected = choice.species === value?.species;
              const separator =
                index < filteredSpecies.length - 1
                  ? "border-b border-divider"
                  : "";
              return (
                <label key={choice.species} className="block cursor-pointer">
                  <input
                    type="radio"
                    name={radioGroupName}
                    value={choice.species}
                    checked={isSelected}
                    onChange={() => selectSpecies(choice)}
                    className="peer sr-only"
                  />
                  <span
                    className={`flex h-[61px] w-full items-center gap-3 px-3 text-left hover:bg-hover peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-checked:bg-selected ${separator}`}
                  >
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block truncate type-body-sm ${isSelected ? "font-semibold text-primary" : "text-heading"}`}
                      >
                        {choice.species}
                      </span>
                      <span className="block truncate type-caption text-body-muted">
                        {choice.scientificName}
                      </span>
                    </span>
                    {isSelected && (
                      <Check
                        aria-hidden="true"
                        className="size-5.5 shrink-0 text-primary stroke-2.2"
                      />
                    )}
                  </span>
                </label>
              );
            })
          ) : (
            <p
              aria-live="polite"
              className="px-3 py-4 type-body text-body-muted"
            >
              No species found.
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => selectSpecies(null)}
          className="mt-3 h-11 w-full shrink-0 rounded-pill border border-primary bg-surface type-btn-secondary text-primary hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Clear selection
        </button>
      </SheetContent>
    </Sheet>
  );
}
