import { useCallback, useMemo, useRef, useState } from "react";
import {
  UNTITLED_SECTION,
  blankField,
  changeCount,
  findField,
  newId,
  pinPalette,
  validateSetup,
} from "@frontend/components/formSetup/formSetup.ts";
import type {
  FormSetup,
  SetupField,
  SetupSection,
  StatusSetting,
} from "@frontend/components/formSetup/formSetup.ts";

function move<T>(items: T[], from: number, to: number) {
  const [item] = items.splice(from, 1);
  if (item !== undefined) items.splice(to, 0, item);
}

function copyField(field: SetupField): SetupField {
  return {
    ...structuredClone(field),
    id: newId("field"),
    label: `${field.label} (copy)`,
    lock: undefined,
  };
}

/** Draft edits to the record form setup, kept until Save or Discard. */
export function useFormSetupEditor(saved: FormSetup) {
  const [draft, setDraft] = useState(() => structuredClone(saved));
  const [openFieldId, setOpenFieldId] = useState<string | null>(null);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(
    null,
  );
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [touched, setTouched] = useState<ReadonlySet<string>>(new Set());
  const [showAllErrors, setShowAllErrors] = useState(false);
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const update = useCallback((recipe: (next: FormSetup) => void) => {
    setDraft((current) => {
      const next = structuredClone(current);
      recipe(next);
      return next;
    });
  }, []);

  const highlight = useCallback((id: string) => {
    if (highlightTimer.current) clearTimeout(highlightTimer.current);
    setHighlightId(id);
    highlightTimer.current = setTimeout(() => setHighlightId(null), 2300);
  }, []);

  const touch = useCallback((id: string | null) => {
    if (!id) return;
    setTouched((current) => new Set(current).add(id));
  }, []);

  const openField = useCallback(
    (id: string | null) => {
      if (openFieldId !== id) touch(openFieldId);
      touch(selectedSectionId);
      setOpenFieldId(id);
      setSelectedSectionId(null);
    },
    [openFieldId, selectedSectionId, touch],
  );

  const selectSection = useCallback(
    (id: string | null) => {
      if (selectedSectionId !== id) touch(selectedSectionId);
      touch(openFieldId);
      setSelectedSectionId(id);
      setOpenFieldId(null);
    },
    [openFieldId, selectedSectionId, touch],
  );

  const updateField = useCallback(
    (id: string, patch: Partial<SetupField>) =>
      update((next) => {
        const found = findField(next, id);
        if (found) Object.assign(found.field, patch);
      }),
    [update],
  );

  const insertField = useCallback(
    (sectionId: string, index: number, field: SetupField) => {
      update((next) => {
        next.sections
          .find((section) => section.id === sectionId)
          ?.fields.splice(index, 0, field);
      });
      setOpenFieldId(field.id);
      setSelectedSectionId(null);
      setFocusId(field.id);
      highlight(field.id);
    },
    [highlight, update],
  );

  const addField = useCallback(
    (sectionId: string, afterFieldId?: string) => {
      const section = draft.sections.find((s) => s.id === sectionId);
      if (!section) return;
      const after = afterFieldId
        ? section.fields.findIndex((field) => field.id === afterFieldId)
        : -1;
      insertField(
        sectionId,
        after === -1 ? section.fields.length : after + 1,
        blankField(),
      );
    },
    [draft.sections, insertField],
  );

  const duplicateField = useCallback(
    (id: string) => {
      const found = findField(draft, id);
      if (found) {
        insertField(found.section.id, found.index + 1, copyField(found.field));
      }
    },
    [draft, insertField],
  );

  const removeField = useCallback(
    (id: string) => {
      const found = findField(draft, id);
      if (!found) return null;
      update((next) => {
        next.sections
          .find((section) => section.id === found.section.id)
          ?.fields.splice(found.index, 1);
      });
      setOpenFieldId((current) => (current === id ? null : current));
      return found;
    },
    [draft, update],
  );

  const moveField = useCallback(
    (id: string, offset: -1 | 1) =>
      update((next) => {
        const found = findField(next, id);
        if (!found) return;
        const target = found.index + offset;
        const neighbor = found.section.fields[target];
        if (!neighbor || neighbor.lock) return;
        move(found.section.fields, found.index, target);
      }),
    [update],
  );

  const moveFieldToSection = useCallback(
    (id: string, sectionId: string) =>
      update((next) => {
        const found = findField(next, id);
        const target = next.sections.find(
          (section) => section.id === sectionId,
        );
        if (!found || !target || found.section.id === sectionId) return;
        found.section.fields.splice(found.index, 1);
        target.fields.push(found.field);
      }),
    [update],
  );

  const reorderFields = useCallback(
    (sectionId: string, ids: string[]) =>
      update((next) => {
        const section = next.sections.find((s) => s.id === sectionId);
        if (!section) return;
        const byId = new Map(section.fields.map((field) => [field.id, field]));
        section.fields = ids.flatMap((id) => byId.get(id) ?? []);
      }),
    [update],
  );

  const updateSection = useCallback(
    (id: string, patch: Partial<SetupSection>) =>
      update((next) => {
        const section = next.sections.find((s) => s.id === id);
        if (section) Object.assign(section, patch);
      }),
    [update],
  );

  const insertSection = useCallback(
    (index: number, section: SetupSection) => {
      update((next) => {
        next.sections.splice(Math.max(1, index), 0, section);
      });
      setSelectedSectionId(section.id);
      setOpenFieldId(null);
      setFocusId(section.id);
      highlight(section.id);
    },
    [highlight, update],
  );

  const addSection = useCallback(
    (afterSectionId?: string) => {
      const after = afterSectionId
        ? draft.sections.findIndex((section) => section.id === afterSectionId)
        : draft.sections.length - 1;
      insertSection(after + 1, {
        id: newId("section"),
        title: UNTITLED_SECTION,
        guidance: "",
        hidden: false,
        fields: [],
      });
    },
    [draft.sections, insertSection],
  );

  const duplicateSection = useCallback(
    (id: string) => {
      const index = draft.sections.findIndex((section) => section.id === id);
      const section = draft.sections[index];
      if (!section) return;
      insertSection(index + 1, {
        ...structuredClone(section),
        id: newId("section"),
        title: `${section.title} (copy)`,
        builtIn: undefined,
        fields: section.fields.map(copyField).map((field) => ({
          ...field,
          label: field.label.replace(/ \(copy\)$/, ""),
        })),
      });
    },
    [draft.sections, insertSection],
  );

  const removeSection = useCallback(
    (id: string) => {
      const index = draft.sections.findIndex((section) => section.id === id);
      const section = draft.sections[index];
      if (!section) return null;
      update((next) => {
        next.sections.splice(index, 1);
      });
      setSelectedSectionId((current) => (current === id ? null : current));
      return { section, index };
    },
    [draft.sections, update],
  );

  const restoreSection = useCallback(
    (section: SetupSection, index: number) =>
      update((next) => {
        next.sections.splice(index, 0, section);
      }),
    [update],
  );

  const restoreField = useCallback(
    (sectionId: string, index: number, field: SetupField) =>
      update((next) => {
        next.sections
          .find((section) => section.id === sectionId)
          ?.fields.splice(index, 0, field);
      }),
    [update],
  );

  const reorderSections = useCallback(
    (ids: string[]) =>
      update((next) => {
        const byId = new Map(next.sections.map((s) => [s.id, s]));
        next.sections = ids.flatMap((id) => byId.get(id) ?? []);
      }),
    [update],
  );

  const updateStatus = useCallback(
    (id: string, patch: Partial<StatusSetting>) =>
      update((next) => {
        const status = next.statuses.find((s) => s.id === id);
        if (status) Object.assign(status, patch);
      }),
    [update],
  );

  const addStatus = useCallback(() => {
    const id = newId("status");
    update((next) => {
      next.statuses.push({
        id,
        label: "",
        color:
          pinPalette[next.statuses.length % pinPalette.length] ?? "#4a8bd0",
      });
    });
    setFocusId(id);
  }, [update]);

  const removeStatus = useCallback(
    (id: string) =>
      update((next) => {
        next.statuses = next.statuses.filter((status) => status.id !== id);
      }),
    [update],
  );

  const discard = useCallback(() => {
    setDraft(structuredClone(saved));
    setOpenFieldId(null);
    setSelectedSectionId(null);
    setTouched(new Set());
    setShowAllErrors(false);
  }, [saved]);

  const changes = useMemo(() => changeCount(saved, draft), [saved, draft]);
  const errors = useMemo(() => validateSetup(draft), [draft]);

  return {
    saved,
    draft,
    setDraft,
    changes,
    errors,
    touched,
    showAllErrors,
    setShowAllErrors,
    openFieldId,
    openField,
    selectedSectionId,
    selectSection,
    highlightId,
    focusId,
    clearFocus: useCallback(() => setFocusId(null), []),
    updateField,
    addField,
    duplicateField,
    removeField,
    restoreField,
    moveField,
    moveFieldToSection,
    reorderFields,
    updateSection,
    addSection,
    duplicateSection,
    removeSection,
    restoreSection,
    reorderSections,
    updateStatus,
    addStatus,
    removeStatus,
    discard,
  };
}

export type FormSetupEditor = ReturnType<typeof useFormSetupEditor>;
