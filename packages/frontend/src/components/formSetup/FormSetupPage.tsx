import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useBlocker, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  AlertCircle,
  ChevronLeft,
  Eye,
  Lock,
  Pencil,
  Plus,
  SlidersHorizontal,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { trpc } from "@frontend/lib/trpc.ts";
import { notify } from "@frontend/lib/notify.tsx";
import { useIsDesktop } from "@frontend/lib/useIsDesktop.ts";
import { Spinner } from "@frontend/components/ui/spinner.tsx";
import { FormRender } from "@frontend/components/formSetup/FormRender.tsx";
import { FormEditor } from "@frontend/components/formSetup/FormEditor.tsx";
import type { SectionActions } from "@frontend/components/formSetup/FormEditor.tsx";
import type { FieldCardActions } from "@frontend/components/formSetup/FieldCard.tsx";
import {
  AnswerTypeSheet,
  MoveToSectionSheet,
} from "@frontend/components/formSetup/Pickers.tsx";
import { ReorderDialog } from "@frontend/components/formSetup/ReorderDialog.tsx";
import type { ReorderItem } from "@frontend/components/formSetup/ReorderDialog.tsx";
import {
  DialogButton,
  FsDialog,
  InfoNote,
} from "@frontend/components/formSetup/formSetupUi.tsx";
import {
  UNTITLED_SECTION,
  answerTypeNames,
  errorCount,
  fieldCountLabel,
  findField,
  firstProblem,
  placeholderAnswerCount,
  placeholderSectionAnswerCount,
  typeChangeKeepsAnswers,
} from "@frontend/components/formSetup/formSetup.ts";
import type {
  AnswerType,
  FormSetup,
  SetupField,
  SetupSection,
} from "@frontend/components/formSetup/formSetup.ts";
import {
  FormSetupSaveError,
  formSetupQueryOptions,
  saveFormSetup,
} from "@frontend/components/formSetup/placeholderApi.ts";
import { useFormSetupEditor } from "@frontend/components/formSetup/useFormSetupEditor.ts";
import type { FormSetupEditor } from "@frontend/components/formSetup/useFormSetupEditor.ts";

const TITLE = "Customize record form";

function plural(count: number, one: string, many = `${one}s`) {
  return `${count} ${count === 1 ? one : many}`;
}

function SetupHeader({
  subtitle,
  back,
  center,
  actions,
}: {
  subtitle?: string;
  back: ReactNode;
  center?: ReactNode;
  actions: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-1 border-b border-divider bg-surface pr-3 pl-1 lg:h-16 lg:pr-6 lg:pl-3">
      {back}
      {center ?? (
        <div className="min-w-0 flex-1">
          <h1 className="m-0 truncate text-[16px] leading-[22px] font-semibold tracking-[-0.35px] text-heading lg:text-[18px] lg:leading-6">
            {TITLE}
          </h1>
          {subtitle && (
            <p className="m-0 truncate text-[14px] leading-5 text-body-muted">
              {subtitle}
            </p>
          )}
        </div>
      )}
      <div className="flex shrink-0 items-center gap-3">{actions}</div>
    </header>
  );
}

function BackButton({
  onClick,
  label,
}: {
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-11 shrink-0 place-items-center rounded-pill text-heading outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus"
    >
      <ChevronLeft aria-hidden="true" className="size-[26px]" />
    </button>
  );
}

function SaveButton({
  enabled,
  saving,
  onClick,
}: {
  enabled: boolean;
  saving: boolean;
  onClick: () => void;
}) {
  if (saving) {
    return (
      <output className="flex h-10 items-center gap-2 rounded-[20px] bg-primary-pressed px-4 text-[16px] leading-6 font-bold text-on-primary">
        <Spinner className="size-4" />
        Saving…
      </output>
    );
  }
  return (
    <button
      type="button"
      disabled={!enabled}
      onClick={onClick}
      className="h-10 rounded-[20px] px-5 text-[16px] leading-6 font-bold outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 enabled:bg-primary enabled:text-on-primary enabled:hover:bg-primary-hover disabled:bg-disabled-fill disabled:text-disabled"
    >
      Save
    </button>
  );
}

function useActiveSection(ids: string[], prefix: string) {
  const [active, setActive] = useState(ids[0]);
  const key = ids.join(",");
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const visible = new Map<string, boolean>();
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) =>
          visible.set(
            entry.target.id.slice(prefix.length),
            entry.isIntersecting,
          ),
        );
        const first = key.split(",").find((id) => visible.get(id));
        if (first) setActive(first);
      },
      { rootMargin: "-72px 0px -55% 0px" },
    );
    key.split(",").forEach((id) => {
      const element = document.getElementById(`${prefix}${id}`);
      if (element) observer.observe(element);
    });
    return () => observer.disconnect();
  }, [key, prefix]);
  return [active, setActive] as const;
}

function SectionOutline({
  sections,
  activeId,
  onJump,
  editing,
  onAddSection,
  onReorder,
}: {
  sections: SetupSection[];
  activeId: string | undefined;
  onJump: (section: SetupSection) => void;
  editing: boolean;
  onAddSection?: () => void;
  onReorder?: () => void;
}) {
  return (
    <nav
      aria-label="Sections"
      className="sticky top-[88px] z-10 ml-6 hidden w-[264px] shrink-0 self-start rounded-md border border-divider bg-surface px-2 pt-4 pb-2.5 lg:block"
    >
      <h2 className="m-0 px-2.5 text-[13px] leading-[18px] font-bold tracking-[0.78px] text-body-muted uppercase">
        Sections
      </h2>
      <ol className="m-0 mt-2.5 flex list-none flex-col gap-0.5 p-0">
        {sections.map((section, index) => {
          const active = section.id === activeId;
          return (
            <li key={section.id}>
              <button
                type="button"
                aria-current={active ? "location" : undefined}
                onClick={() => onJump(section)}
                className={cn(
                  "flex h-10 w-full items-center gap-2.5 rounded-input px-2.5 text-left outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus",
                  active && "bg-selected hover:bg-selected",
                )}
              >
                <span
                  className={cn(
                    "grid size-[22px] shrink-0 place-items-center rounded-full text-[12px] leading-[22px] font-bold",
                    active
                      ? "bg-primary text-on-primary"
                      : "bg-pressed text-body-muted",
                  )}
                >
                  {index + 1}
                </span>
                <span
                  className={cn(
                    "min-w-0 flex-1 truncate text-[15px] leading-5",
                    active
                      ? "font-bold text-primary-pressed"
                      : "font-medium text-heading",
                    section.hidden && "opacity-60",
                  )}
                >
                  {section.title || UNTITLED_SECTION}
                </span>
                {section.builtIn ? (
                  <Lock
                    aria-label="Locked"
                    className="size-4 shrink-0 text-icon-primary"
                  />
                ) : (
                  <span
                    className={cn(
                      "text-[13px] leading-[18px] text-body-muted",
                      active ? "font-bold" : "font-medium",
                    )}
                  >
                    {section.fields.length}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>
      {editing && (
        <div className="mt-2.5 flex flex-col items-center gap-2 border-t border-divider px-1 pt-[13px] pb-0.5">
          <button
            type="button"
            onClick={onAddSection}
            className="flex h-10 w-full items-center justify-center gap-1.5 rounded-[20px] border border-dashed border-primary bg-surface text-[15px] leading-5 font-bold text-primary outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus"
          >
            <Plus aria-hidden="true" className="size-[18px]" />
            Add section
          </button>
          <button
            type="button"
            onClick={onReorder}
            className="flex h-6 items-center gap-[5.5px] text-[16px] leading-6 text-primary underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <SlidersHorizontal aria-hidden="true" className="size-[18px]" />
            Reorder sections
          </button>
        </div>
      )}
    </nav>
  );
}

function scrollToId(id: string) {
  document
    .getElementById(id)
    ?.scrollIntoView?.({ behavior: "smooth", block: "start" });
}

function showProblemsToast(count: number) {
  toast.dismiss();
  toast.error(
    count === 1
      ? "Fix the problem before saving"
      : `Fix ${count} problems before saving`,
    {
      id: "form-setup-problems",
      duration: Infinity,
      unstyled: true,
      closeButton: true,
      icon: <AlertCircle className="size-6 shrink-0 text-[#ffb4a9]" />,
      className:
        "flex w-[min(27rem,calc(100vw-2rem))] items-center gap-3 rounded-md bg-heading px-4 py-3 text-on-primary shadow-2",
      classNames: {
        title: "text-[14px] leading-[22px] font-bold !text-on-primary",
        closeButton:
          "order-last ml-auto -mr-1 grid size-8 shrink-0 place-items-center text-on-primary",
      },
    },
  );
}

type ConfirmState =
  | { kind: "save" }
  | { kind: "leave"; onLeave: () => void; onStay?: () => void }
  | { kind: "deleteField"; field: SetupField; answers: number }
  | { kind: "deleteSection"; section: SetupSection; answers: number }
  | { kind: "changeType"; field: SetupField; to: AnswerType; answers: number };

function applyType(
  editor: FormSetupEditor,
  field: SetupField,
  type: AnswerType,
) {
  const needsOptions = type === "single" || type === "multiple";
  editor.updateField(field.id, {
    type,
    options:
      needsOptions && field.options.length === 0 ? ["Option 1"] : field.options,
  });
}

function EditSession({
  saved,
  onExit,
}: {
  saved: FormSetup;
  onExit: () => void;
}) {
  const editor = useFormSetupEditor(saved);
  const queryClient = useQueryClient();
  const isDesktop = useIsDesktop();
  const membersQuery = useQuery(trpc.people.activeMembers.queryOptions());
  const members = membersQuery.data ?? [];
  const [preview, setPreview] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [typeFor, setTypeFor] = useState<SetupField | null>(null);
  const [moveFor, setMoveFor] = useState<SetupField | null>(null);
  const [reorder, setReorder] = useState<
    { kind: "sections" } | { kind: "fields"; section: SetupSection } | null
  >(null);
  const [saveError, setSaveError] = useState<"offline" | "server" | null>(null);
  const dirty = editor.changes > 0;

  const save = useMutation({
    mutationFn: () => saveFormSetup(editor.draft),
    onSuccess: (next) => {
      queryClient.setQueryData(formSetupQueryOptions().queryKey, next);
      setSaveError(null);
      onExit();
      notify("success", "Changes saved · the record form is updated");
    },
    onError: (error) =>
      setSaveError(
        error instanceof FormSetupSaveError ? error.reason : "server",
      ),
  });

  const blocker = useBlocker({
    shouldBlockFn: () => dirty && !save.isSuccess,
    enableBeforeUnload: () => dirty,
    withResolver: true,
  });

  useEffect(
    () => () => {
      toast.dismiss("form-setup-problems");
    },
    [],
  );

  const ids = editor.draft.sections.map((section) => section.id);
  const [scrollActive, setScrollActive] = useActiveSection(
    ids,
    preview ? "preview-" : "section-",
  );
  const focusedSection =
    editor.selectedSectionId ??
    (editor.openFieldId
      ? findField(editor.draft, editor.openFieldId)?.section.id
      : undefined);
  const activeId = focusedSection ?? scrollActive;

  const requestSave = () => {
    const problems = errorCount(editor.errors);
    if (problems > 0) {
      editor.setShowAllErrors(true);
      setPreview(false);
      const first = firstProblem(editor.draft, editor.errors);
      if (first?.kind === "field") editor.openField(first.id);
      if (first?.kind === "section") editor.selectSection(first.id);
      if (first) {
        setTimeout(
          () =>
            scrollToId(
              first.kind === "field"
                ? `field-${first.id}`
                : `section-${first.id}`,
            ),
          50,
        );
      }
      showProblemsToast(problems);
      return;
    }
    toast.dismiss("form-setup-problems");
    setConfirm({ kind: "save" });
  };

  const addSection = (afterSectionId?: string) => {
    const blank = editor.draft.sections.find(
      (section) =>
        section.title === UNTITLED_SECTION && section.fields.length === 0,
    );
    if (blank) {
      editor.selectSection(blank.id);
      setTimeout(() => scrollToId(`section-${blank.id}`), 50);
      notify("success", "Name this section first, then add another");
      return;
    }
    editor.addSection(afterSectionId ?? focusedSection);
  };

  const deleteFieldNow = (field: SetupField) => {
    const removed = editor.removeField(field.id);
    if (!removed) return;
    notify("success", `“${field.label || "Field"}” deleted`, {
      label: "Undo",
      onClick: () =>
        editor.restoreField(removed.section.id, removed.index, removed.field),
    });
  };

  const deleteSectionNow = (section: SetupSection) => {
    const removed = editor.removeSection(section.id);
    if (!removed) return;
    notify("success", `“${section.title || UNTITLED_SECTION}” deleted`, {
      label: "Undo",
      onClick: () => editor.restoreSection(removed.section, removed.index),
    });
  };

  const fieldActions: FieldCardActions = {
    onChangeType: (field) => setTypeFor(field),
    onMoveToSection: (field) => setMoveFor(field),
    onDelete: (field) => {
      const answers = placeholderAnswerCount(saved, field.id);
      if (answers > 0) setConfirm({ kind: "deleteField", field, answers });
      else deleteFieldNow(field);
    },
  };

  const sectionActions: SectionActions = {
    onAddSection: addSection,
    onReorderSections: () => setReorder({ kind: "sections" }),
    onReorderFields: (section) => setReorder({ kind: "fields", section }),
    onDeleteSection: (section) => {
      const answers = placeholderSectionAnswerCount(saved, section);
      if (answers > 0) setConfirm({ kind: "deleteSection", section, answers });
      else deleteSectionNow(section);
    },
  };

  const pickType = (type: AnswerType) => {
    const field = typeFor;
    setTypeFor(null);
    if (!field || field.type === type) return;
    const savedField = findField(saved, field.id)?.field;
    const answers = placeholderAnswerCount(saved, field.id);
    if (
      answers > 0 &&
      savedField &&
      !typeChangeKeepsAnswers(savedField.type, type)
    ) {
      setConfirm({ kind: "changeType", field, to: type, answers });
      return;
    }
    applyType(editor, field, type);
    if (answers > 0)
      notify("success", `Changed to ${answerTypeNames[type]} · answers kept`);
  };

  const goBack = () => {
    if (preview) {
      setPreview(false);
    } else if (dirty) {
      setConfirm({
        kind: "leave",
        onLeave: () => {
          editor.discard();
          onExit();
        },
      });
    } else {
      onExit();
    }
  };

  const jump = (section: SetupSection) => {
    setScrollActive(section.id);
    scrollToId(`${preview ? "preview" : "section"}-${section.id}`);
  };

  const reorderItems: ReorderItem[] = useMemo(() => {
    if (!reorder) return [];
    if (reorder.kind === "sections") {
      return editor.draft.sections.map((section) => ({
        id: section.id,
        title: section.title || UNTITLED_SECTION,
        meta: section.builtIn ? "Built in · Locked" : fieldCountLabel(section),
        fixed: section.builtIn === "status",
      }));
    }
    const section = editor.draft.sections.find(
      (s) => s.id === reorder.section.id,
    );
    return (section?.fields ?? [])
      .filter((field) => !field.lock)
      .map((field) => ({
        id: field.id,
        title: field.label || "Untitled field",
        meta: `${answerTypeNames[field.type]}${field.hidden ? " · Hidden" : ""}`,
      }));
  }, [reorder, editor.draft]);

  const saving = save.isPending;
  const changeWord = plural(editor.changes, "field");

  return (
    <div className="min-h-dvh bg-[#fbf9f3]">
      <SetupHeader
        subtitle={
          saving
            ? "Saving…"
            : dirty
              ? "Editing · unsaved changes"
              : "Editing · no changes yet"
        }
        back={
          preview ? (
            <button
              type="button"
              onClick={() => setPreview(false)}
              className="flex h-11 shrink-0 items-center gap-1 rounded-pill pr-3 pl-1.5 text-[16px] leading-6 font-medium text-heading outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus"
            >
              <ChevronLeft aria-hidden="true" className="size-[22px]" />
              Edit Mode
            </button>
          ) : (
            <BackButton label="Back" onClick={goBack} />
          )
        }
        center={
          preview ? (
            <h1 className="m-0 flex-1 text-center text-[16px] leading-[22px] font-semibold text-heading">
              Preview
            </h1>
          ) : undefined
        }
        actions={
          <>
            {!preview && (
              <>
                <button
                  type="button"
                  aria-label="Preview"
                  disabled={saving}
                  onClick={() => {
                    editor.openField(null);
                    setPreview(true);
                    window.scrollTo?.({ top: 0 });
                  }}
                  className="grid size-10 place-items-center rounded-[20px] border border-primary bg-surface text-primary outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus"
                >
                  <Eye aria-hidden="true" className="size-6" />
                </button>
                <span aria-hidden="true" className="h-7 w-px bg-divider" />
              </>
            )}
            <SaveButton enabled={dirty} saving={saving} onClick={requestSave} />
          </>
        }
      />
      <div
        className={cn("flex", saving && "pointer-events-none")}
        inert={saving || undefined}
      >
        {isDesktop && (
          <SectionOutline
            sections={editor.draft.sections}
            activeId={activeId}
            onJump={jump}
            editing={!preview}
            onAddSection={() => addSection()}
            onReorder={() => setReorder({ kind: "sections" })}
          />
        )}
        <main className="min-w-0 flex-1 lg:-ml-[288px]">
          {saveError && (
            <div className="mx-auto max-w-[720px] px-3 pt-4">
              <div
                role="alert"
                className="flex items-center gap-3 rounded-md border border-line-error bg-error-tint p-4"
              >
                <AlertCircle
                  aria-hidden="true"
                  className="size-6 shrink-0 text-error"
                />
                <p className="m-0 flex-1 text-[15px] leading-[22px] text-heading">
                  <b className="font-bold">
                    {saveError === "offline"
                      ? "You’re offline. Couldn’t save."
                      : "Couldn’t save."}
                  </b>{" "}
                  Your changes are still here.
                </p>
                <button
                  type="button"
                  onClick={() => save.mutate()}
                  className="h-10 shrink-0 rounded-[20px] border border-primary bg-surface px-4 text-[15px] leading-5 font-bold text-primary outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  Try again
                </button>
              </div>
            </div>
          )}
          {preview ? (
            <div className="mx-auto w-full max-w-[720px] bg-surface lg:mt-6">
              <div className="p-4">
                <p className="m-0 flex gap-2 rounded-md border border-line-info bg-info-tint px-3 py-[11px] text-[15px] leading-[22px] text-heading">
                  <Eye
                    aria-hidden="true"
                    className="mt-0.5 size-5 shrink-0 text-info"
                  />
                  <span>
                    <b className="font-bold">Preview with sample data.</b>{" "}
                    Nothing here is saved.
                  </span>
                </p>
              </div>
              <FormRender setup={editor.draft} variant="preview" />
            </div>
          ) : (
            <FormEditor
              editor={editor}
              fieldActions={fieldActions}
              sectionActions={sectionActions}
              members={members}
            />
          )}
        </main>
      </div>

      <AnswerTypeSheet
        field={typeFor}
        onOpenChange={(open) => !open && setTypeFor(null)}
        onPick={pickType}
      />
      <MoveToSectionSheet
        field={moveFor}
        sections={editor.draft.sections}
        currentSectionId={
          moveFor ? findField(editor.draft, moveFor.id)?.section.id : undefined
        }
        onOpenChange={(open) => !open && setMoveFor(null)}
        onPick={(section) => {
          const field = moveFor;
          setMoveFor(null);
          if (!field) return;
          const from = findField(editor.draft, field.id);
          editor.moveFieldToSection(field.id, section.id);
          notify("success", `Moved to ${section.title || UNTITLED_SECTION}`, {
            label: "Undo",
            onClick: () => {
              if (!from) return;
              const removed = editor.removeField(field.id);
              if (removed)
                editor.restoreField(from.section.id, from.index, removed.field);
            },
          });
        }}
      />
      {reorder && (
        <ReorderDialog
          open
          onOpenChange={(open) => !open && setReorder(null)}
          title={
            reorder.kind === "sections" ? "Reorder sections" : "Reorder fields"
          }
          subtitle={
            reorder.kind === "fields" ? reorder.section.title : undefined
          }
          variant={reorder.kind}
          items={reorderItems}
          onDone={(order) => {
            if (reorder.kind === "sections") {
              editor.reorderSections(order);
            } else {
              const section = editor.draft.sections.find(
                (s) => s.id === reorder.section.id,
              );
              const locked = (section?.fields ?? []).filter(
                (field) => field.lock,
              );
              editor.reorderFields(reorder.section.id, [
                ...locked.map((field) => field.id),
                ...order,
              ]);
            }
          }}
        />
      )}

      <FsDialog
        open={confirm?.kind === "save"}
        onOpenChange={(open) => !open && setConfirm(null)}
        title="Save changes to the form?"
        actions={
          <>
            <DialogButton
              variant="primary"
              onClick={() => {
                setConfirm(null);
                save.mutate();
              }}
            >
              Save changes
            </DialogButton>
            <DialogButton variant="outline" onClick={() => setConfirm(null)}>
              Keep editing
            </DialogButton>
          </>
        }
      >
        <p className="m-0 text-[16px] leading-6 text-heading">
          You changed {changeWord}. Everyone will see the updated record form
          right away.
        </p>
      </FsDialog>

      <FsDialog
        open={confirm?.kind === "leave" || blocker.status === "blocked"}
        onOpenChange={(open) => {
          if (open) return;
          if (confirm?.kind === "leave") setConfirm(null);
          if (blocker.status === "blocked") blocker.reset();
        }}
        title="Leave without saving?"
        actions={
          <>
            <DialogButton
              variant="primary"
              onClick={() => {
                setConfirm(null);
                if (blocker.status === "blocked") blocker.reset();
              }}
            >
              Keep editing
            </DialogButton>
            <DialogButton
              variant="danger"
              onClick={() => {
                if (blocker.status === "blocked") {
                  editor.discard();
                  blocker.proceed();
                } else if (confirm?.kind === "leave") {
                  confirm.onLeave();
                }
                setConfirm(null);
              }}
            >
              Discard changes
            </DialogButton>
          </>
        }
      >
        <p className="m-0 text-[16px] leading-6 text-heading">
          You changed {changeWord}.{" "}
          {editor.changes === 1
            ? "This change will be lost if you leave now."
            : "These changes will be lost if you leave now."}
        </p>
      </FsDialog>

      <FsDialog
        open={confirm?.kind === "deleteField"}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={
          confirm?.kind === "deleteField"
            ? `Delete “${confirm.field.label || "this field"}”?`
            : ""
        }
        actions={
          confirm?.kind === "deleteField" && (
            <>
              <DialogButton
                variant="primary"
                onClick={() => {
                  editor.updateField(confirm.field.id, { hidden: true });
                  setConfirm(null);
                }}
              >
                Hide field
              </DialogButton>
              <DialogButton
                variant="danger"
                onClick={() => {
                  editor.removeField(confirm.field.id);
                  setConfirm(null);
                }}
              >
                Delete field and {confirm.answers} answers
              </DialogButton>
            </>
          )
        }
      >
        {confirm?.kind === "deleteField" && (
          <>
            <p className="m-0 text-[16px] leading-6 text-heading">
              This also deletes its answers on{" "}
              {plural(confirm.answers, "record")}. It can’t be undone.
            </p>
            <InfoNote>Hide it instead to keep every answer.</InfoNote>
          </>
        )}
      </FsDialog>

      <FsDialog
        open={confirm?.kind === "deleteSection"}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={
          confirm?.kind === "deleteSection"
            ? `Delete “${confirm.section.title || UNTITLED_SECTION}”?`
            : ""
        }
        actions={
          confirm?.kind === "deleteSection" && (
            <>
              <DialogButton
                variant="primary"
                onClick={() => {
                  editor.updateSection(confirm.section.id, { hidden: true });
                  setConfirm(null);
                }}
              >
                Hide section
              </DialogButton>
              <DialogButton
                variant="danger"
                onClick={() => {
                  editor.removeSection(confirm.section.id);
                  setConfirm(null);
                }}
              >
                Delete section and {confirm.answers} answers
              </DialogButton>
            </>
          )
        }
      >
        {confirm?.kind === "deleteSection" && (
          <>
            <p className="m-0 text-[16px] leading-6 text-heading">
              This deletes its {plural(confirm.section.fields.length, "field")}{" "}
              and their answers on {plural(confirm.answers, "record")}. It can’t
              be undone.
            </p>
            <InfoNote>Hide it instead to keep every answer.</InfoNote>
          </>
        )}
      </FsDialog>

      <FsDialog
        open={confirm?.kind === "changeType"}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={
          confirm?.kind === "changeType"
            ? `Change “${confirm.field.label || "this field"}” to ${answerTypeNames[confirm.to]}?`
            : ""
        }
        actions={
          confirm?.kind === "changeType" && (
            <>
              <DialogButton variant="primary" onClick={() => setConfirm(null)}>
                Keep {answerTypeNames[confirm.field.type]}
              </DialogButton>
              <DialogButton
                variant="danger"
                onClick={() => {
                  applyType(editor, confirm.field, confirm.to);
                  setConfirm(null);
                }}
              >
                Remove {confirm.answers} answers and change
              </DialogButton>
            </>
          )
        }
      >
        {confirm?.kind === "changeType" && (
          <>
            <p className="m-0 text-[16px] leading-6 text-heading">
              It has answers on {plural(confirm.answers, "record")}.{" "}
              {answerTypeNames[confirm.field.type]} answers can’t be turned into{" "}
              {answerTypeNames[confirm.to]}, so they’ll be removed when you
              save. This can’t be undone after saving.
            </p>
            <InfoNote>
              To keep them, hide this field and add a new{" "}
              {answerTypeNames[confirm.to]} field instead.
            </InfoNote>
          </>
        )}
      </FsDialog>
    </div>
  );
}

function ViewMode({ setup, onEdit }: { setup: FormSetup; onEdit: () => void }) {
  const navigate = useNavigate();
  const isDesktop = useIsDesktop();
  const [active, setActive] = useActiveSection(
    setup.sections
      .filter((section) => !section.hidden)
      .map((section) => section.id),
    "preview-",
  );
  return (
    <div className="min-h-dvh bg-surface lg:bg-page">
      <SetupHeader
        subtitle="Record form · view only"
        back={
          <BackButton label="Back" onClick={() => void navigate({ to: "/" })} />
        }
        actions={
          <button
            type="button"
            onClick={onEdit}
            className="flex h-10 items-center gap-2 rounded-[20px] border border-primary bg-surface pr-4 pl-3.5 text-[16px] leading-6 font-bold text-primary outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus"
          >
            <Pencil aria-hidden="true" className="size-[18px]" />
            Edit
          </button>
        }
      />
      <div className="flex">
        {isDesktop && (
          <SectionOutline
            sections={setup.sections.filter((section) => !section.hidden)}
            activeId={active}
            onJump={(section) => {
              setActive(section.id);
              scrollToId(`preview-${section.id}`);
            }}
            editing={false}
          />
        )}
        <div className="min-w-0 flex-1 lg:-ml-[288px]">
          <main className="mx-auto w-full max-w-[720px] bg-surface lg:min-h-[calc(100dvh-64px)]">
            <FormRender setup={setup} variant="view" />
          </main>
        </div>
      </div>
    </div>
  );
}

/** Customize record form (CF1–CF7): admins view, edit, preview and save. */
export function FormSetupPage() {
  const query = useQuery(formSetupQueryOptions());
  const [editing, setEditing] = useState(false);

  if (query.isPending) {
    return (
      <output className="grid min-h-dvh place-items-center">
        <Spinner className="size-6" />
        <span className="sr-only">Loading the record form…</span>
      </output>
    );
  }
  if (query.isError) {
    return (
      <main className="mx-auto w-full max-w-md p-4">
        <p role="alert" className="flex items-center gap-2 text-error">
          <AlertCircle aria-hidden="true" className="size-5" />
          Couldn’t load the record form.
        </p>
        <button
          type="button"
          className="type-link min-h-11 min-w-11"
          onClick={() => void query.refetch()}
        >
          Retry
        </button>
      </main>
    );
  }
  return editing ? (
    <EditSession saved={query.data} onExit={() => setEditing(false)} />
  ) : (
    <ViewMode
      setup={query.data}
      onEdit={() => {
        setEditing(true);
        window.scrollTo?.({ top: 0 });
      }}
    />
  );
}
