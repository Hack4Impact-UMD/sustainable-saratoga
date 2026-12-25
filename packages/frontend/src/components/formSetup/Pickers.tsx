import { Check, Rows2, Users } from "lucide-react";
import { cn } from "cn";
import {
  AnswerTypeIcon,
  ChoiceSheet,
  groupLabelClass,
} from "@frontend/components/formSetup/formSetupUi.tsx";
import {
  answerTypeGroups,
  answerTypeNames,
  fieldCountLabel,
} from "@frontend/components/formSetup/formSetup.ts";
import type {
  AnswerType,
  SetupField,
  SetupSection,
} from "@frontend/components/formSetup/formSetup.ts";

/** Answer type picker, grouped Text / Choices / Other (CF2.4). */
export function AnswerTypeSheet({
  field,
  onOpenChange,
  onPick,
}: {
  field: SetupField | null;
  onOpenChange: (open: boolean) => void;
  onPick: (type: AnswerType) => void;
}) {
  return (
    <ChoiceSheet
      open={Boolean(field)}
      onOpenChange={onOpenChange}
      title="Answer type"
    >
      {answerTypeGroups.map((group) => (
        <fieldset key={group.label} className="m-0 min-w-0 border-0 p-0">
          <legend className={groupLabelClass}>{group.label}</legend>
          {group.types.map((type) => {
            const selected = field?.type === type;
            return (
              <button
                key={type}
                type="button"
                aria-pressed={selected}
                onClick={() => onPick(type)}
                className={cn(
                  "flex h-12 w-full items-center gap-3 px-3.5 text-left text-[16px] leading-6 outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-inset",
                  selected
                    ? "bg-selected font-bold text-primary-pressed hover:bg-selected"
                    : "text-heading",
                )}
              >
                {type === "member" ? (
                  <Users aria-hidden="true" className="size-[22px]" />
                ) : (
                  <AnswerTypeIcon type={type} />
                )}
                <span className="flex-1">{answerTypeNames[type]}</span>
                {selected && (
                  <Check aria-hidden="true" className="size-[22px]" />
                )}
              </button>
            );
          })}
        </fieldset>
      ))}
    </ChoiceSheet>
  );
}

/** Pick the section a field moves to (CF3.7). */
export function MoveToSectionSheet({
  field,
  sections,
  currentSectionId,
  onOpenChange,
  onPick,
}: {
  field: SetupField | null;
  sections: SetupSection[];
  currentSectionId: string | undefined;
  onOpenChange: (open: boolean) => void;
  onPick: (section: SetupSection) => void;
}) {
  return (
    <ChoiceSheet
      open={Boolean(field)}
      onOpenChange={onOpenChange}
      title="Move to section"
    >
      <ul className="m-0 list-none p-0 py-1">
        {sections
          .filter((section) => !section.builtIn)
          .map((section) => {
            const current = section.id === currentSectionId;
            return (
              <li key={section.id}>
                <button
                  type="button"
                  disabled={current}
                  onClick={() => onPick(section)}
                  className={cn(
                    "flex h-[66px] w-full items-center gap-3 px-4 text-left outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-inset disabled:cursor-default",
                    current && "bg-selected hover:bg-selected",
                  )}
                >
                  <Rows2
                    aria-hidden="true"
                    className="size-[22px] shrink-0 text-heading"
                  />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-[16px] leading-[22px] font-medium text-heading">
                      {section.title || "Untitled section"}
                    </span>
                    <span className="text-[14px] leading-5 text-body-muted">
                      {current ? "Current section" : fieldCountLabel(section)}
                    </span>
                  </span>
                  {current && (
                    <Check
                      aria-hidden="true"
                      className="size-[22px] text-primary"
                    />
                  )}
                </button>
              </li>
            );
          })}
      </ul>
    </ChoiceSheet>
  );
}
