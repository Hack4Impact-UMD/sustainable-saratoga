import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, XIcon } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import type { RefObject } from "react";
import { cn } from "cn";
import {
  DEFAULT_PRUNING_OPTIONS,
  MAX_CHECK_PHOTO_BYTES,
  NO_PRUNING,
} from "@repo/common";
import type { TreeRecord } from "@repo/common";
import { FormField } from "@frontend/components/records/form/FormField.tsx";
import { MemberPicker } from "@frontend/components/records/form/RecordFormPickers.tsx";
import type { MemberOption } from "@frontend/components/records/form/RecordFormPickers.tsx";
import { Button } from "@frontend/components/ui/button.tsx";
import { Checkbox } from "@frontend/components/ui/checkbox.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@frontend/components/ui/dialog.tsx";
import { DateInput, TextArea } from "@frontend/components/ui/form-controls.tsx";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@frontend/components/ui/popover.tsx";
import { compressPhoto } from "@frontend/lib/compressPhoto.ts";
import { notify } from "@frontend/lib/notify.tsx";
import { isQueuedOffline } from "@frontend/lib/offlineSync.ts";
import { trpc } from "@frontend/lib/trpc.ts";
import { useAuth } from "@frontend/lib/useAuth.ts";

/** The device's calendar day, "2026-09-14". */
function today() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

/** Filled look for the two fields that start filled in (D155). */
const prefilled = "border-transparent bg-pressed";

/** "New check" dialog (D155): adds a pruning or health check to a record. */
export function AddCheckDialog({
  record,
  members,
  open,
  onOpenChange,
}: {
  record: Pick<TreeRecord, "id" | "address" | "species">;
  members: readonly MemberOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  // Date and Checked by start filled in, so focus starts on the first open field.
  const pruningField = useRef<HTMLButtonElement>(null);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        initialFocus={pruningField}
        className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto rounded-lg bg-page p-5 sm:max-w-[620px] sm:p-7"
      >
        <DialogTitle className="type-h2 font-display text-heading">
          New check
        </DialogTitle>
        <DialogDescription className="type-body-sm mt-1 text-body">
          {[record.address, record.species].filter(Boolean).join(" · ")}
        </DialogDescription>
        <CheckForm
          recordId={record.id}
          members={members}
          pruningField={pruningField}
          onDone={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function CheckForm({
  recordId,
  members,
  pruningField,
  onDone,
}: {
  recordId: string;
  members: readonly MemberOption[];
  pruningField: RefObject<HTMLButtonElement | null>;
  onDone: () => void;
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [date, setDate] = useState(today);
  const [checkedBy, setCheckedBy] = useState<string | null>(() =>
    members.some((member) => member.uid === user?.uid)
      ? (user?.uid ?? null)
      : null,
  );
  const [pruning, setPruning] = useState<string[]>([]);
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [notes, setNotes] = useState("");
  const checkId = useMemo(() => crypto.randomUUID(), []);
  const [showErrors, setShowErrors] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const errors = {
    date: date ? undefined : "Choose the day of the visit.",
    checkedBy: checkedBy ? undefined : "Choose who checked the tree.",
    pruning:
      pruning.length > 0
        ? undefined
        : `Choose the pruning done, or ${NO_PRUNING}.`,
  };
  const shown: Partial<typeof errors> = showErrors ? errors : {};

  const add = useMutation(
    trpc.records.addHealthCheck.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries(
          trpc.records.healthChecks.queryFilter({ recordId }),
        );
        notify("success", "Check saved", undefined, "Synced");
        onDone();
      },
      onError: (error) => {
        if (isQueuedOffline(error)) {
          notify(
            "success",
            "Check saved offline",
            undefined,
            "It will sync when you’re back online",
          );
          onDone();
          return;
        }
        setSaveError(error.message);
      },
    }),
  );

  return (
    <form
      noValidate
      className="mt-6 flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        setSaveError(null);
        if (photoBusy) return;
        if (!checkedBy || Object.values(errors).some(Boolean)) {
          setShowErrors(true);
          return;
        }
        add.mutate({
          id: checkId,
          recordId,
          date,
          checkedByUid: checkedBy,
          pruning,
          photo,
          notes,
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Date" error={shown.date}>
          {({ id, invalid, describedBy }) => (
            <DateInput
              id={id}
              invalid={invalid}
              describedBy={describedBy}
              value={date}
              onChange={setDate}
              className={prefilled}
              formatted
              required
            />
          )}
        </FormField>
        <FormField label="Checked by" error={shown.checkedBy}>
          {({ id, invalid, describedBy }) => (
            <MemberPicker
              id={id}
              label="Checked by"
              allowUnassigned={false}
              invalid={invalid}
              describedBy={describedBy}
              value={checkedBy}
              members={members}
              onChange={setCheckedBy}
              triggerClassName={prefilled}
            />
          )}
        </FormField>
      </div>
      <FormField label="Pruning done" error={shown.pruning}>
        {({ id, invalid, describedBy }) => (
          <PruningPicker
            triggerRef={pruningField}
            id={id}
            invalid={invalid}
            describedBy={describedBy}
            value={pruning}
            onChange={setPruning}
          />
        )}
      </FormField>
      <FormField label="Photo" optional group>
        {({ labelId }) => (
          <CheckPhoto
            labelledBy={labelId}
            value={photo}
            onChange={setPhoto}
            busy={photoBusy}
            onBusyChange={setPhotoBusy}
          />
        )}
      </FormField>
      <FormField label="Notes" optional>
        {({ id }) => (
          <TextArea
            id={id}
            value={notes}
            onChange={setNotes}
            placeholder="Anything worth noting about this tree"
          />
        )}
      </FormField>
      {saveError && (
        <p role="alert" className="type-body-sm text-error">
          {saveError}
        </p>
      )}
      <div className="flex justify-end gap-3">
        <Button
          type="button"
          variant="outline"
          className="type-btn-secondary h-12 rounded-pill border-primary bg-surface px-6 text-primary"
          disabled={add.isPending}
          onClick={onDone}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          className="type-btn-primary h-12 rounded-pill px-6"
          disabled={add.isPending || photoBusy}
        >
          {add.isPending ? "Saving…" : "Save check"}
        </Button>
      </div>
    </form>
  );
}

/** Multi-select with checkboxes (D156). None can't be combined with work. */
function PruningPicker({
  id,
  value,
  onChange,
  invalid,
  describedBy,
  options = DEFAULT_PRUNING_OPTIONS,
  triggerRef,
}: {
  triggerRef?: RefObject<HTMLButtonElement | null>;
  id: string;
  value: string[];
  onChange: (value: string[]) => void;
  invalid?: boolean;
  describedBy?: string;
  options?: readonly string[];
}) {
  const [open, setOpen] = useState(false);
  const summary = options.filter((option) => value.includes(option)).join(", ");

  function toggle(option: string) {
    if (value.includes(option)) {
      onChange(value.filter((chosen) => chosen !== option));
    } else if (option === NO_PRUNING) {
      onChange([NO_PRUNING]);
    } else {
      onChange([...value.filter((chosen) => chosen !== NO_PRUNING), option]);
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <button
            ref={triggerRef}
            id={id}
            type="button"
            role="combobox"
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls={`${id}-options`}
            aria-label={`Pruning done: ${summary || "none chosen"}`}
            aria-describedby={describedBy}
            aria-required="true"
            aria-invalid={invalid || undefined}
            data-invalid={invalid || undefined}
            className="type-body flex h-12 w-full items-center justify-between gap-2 rounded-input border border-input bg-surface px-4 text-left text-heading outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50 aria-expanded:border-primary aria-expanded:ring-1 aria-expanded:ring-primary data-[invalid]:border-destructive data-[invalid]:ring-2 data-[invalid]:ring-destructive/20"
          />
        }
      >
        <span className={cn("truncate", !summary && "text-body")}>
          {summary || "Select pruning work"}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "size-5 shrink-0 text-icon-primary transition-transform",
            open && "rotate-180",
          )}
        />
      </PopoverTrigger>
      <PopoverContent
        id={`${id}-options`}
        sideOffset={4}
        aria-label="Pruning done options"
        className="w-(--anchor-width) max-w-none rounded-md border border-divider bg-surface p-2 text-body shadow-2"
      >
        <ul className="flex flex-col gap-1">
          {options.map((option) => {
            const checked = value.includes(option);
            return (
              <li key={option}>
                <label
                  className={cn(
                    "type-body flex h-12 cursor-pointer items-center gap-3 rounded-sm px-3 hover:bg-hover",
                    checked && "bg-selected font-bold text-primary",
                  )}
                >
                  <Checkbox
                    checked={checked}
                    onCheckedChange={() => toggle(option)}
                    className="size-5"
                  />
                  {option}
                </label>
              </li>
            );
          })}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

/** One optional photo: drop it on the box or browse for it. */
function CheckPhoto({
  labelledBy,
  value,
  onChange,
  busy,
  onBusyChange: setBusy,
}: {
  labelledBy: string;
  value: string | null;
  onChange: (photo: string | null) => void;
  /** True while a chosen photo is being shrunk; saving waits for it. */
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  async function pick(file: File | undefined) {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const src = await compressPhoto(file);
      if (src.length > MAX_CHECK_PHOTO_BYTES) {
        setError("That photo is too large. Try a smaller one.");
      } else {
        onChange(src);
      }
    } catch {
      setError(`${file.name} couldn’t be added. Try a JPEG or PNG photo.`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png"
        hidden
        data-testid="check-photo-input"
        onChange={(event) => {
          void pick(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      {value ? (
        <div className="relative w-fit">
          <img
            src={value}
            alt="Chosen for this check"
            className="size-30 rounded-md border border-divider object-cover"
          />
          <button
            type="button"
            aria-label="Remove photo"
            onClick={() => onChange(null)}
            className="absolute top-1 right-1 flex size-8 items-center justify-center rounded-full bg-heading text-on-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <XIcon aria-hidden="true" className="size-4" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          aria-labelledby={labelledBy}
          aria-describedby={`${labelledBy}-hint`}
          disabled={busy}
          onClick={() => input.current?.click()}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            void pick(event.dataTransfer.files[0]);
          }}
          className="flex h-31 w-full flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-line-strong bg-transparent px-4 text-center outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-60"
        >
          <span className="type-body-strong text-heading">
            {busy ? "Adding photo…" : "Drag a photo here"}
          </span>
          <span id={`${labelledBy}-hint`} className="type-body-sm text-body">
            or <span className="font-bold text-primary">browse your files</span>{" "}
            · JPG or PNG
          </span>
        </button>
      )}
      {error && (
        <p role="alert" className="type-body-sm text-error">
          {error}
        </p>
      )}
    </div>
  );
}
