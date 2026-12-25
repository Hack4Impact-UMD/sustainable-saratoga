import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { useState } from "react";
import { ChevronDown, ChevronUp, Info, Lock } from "lucide-react";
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
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { cn } from "cn";
import { useIsDesktop } from "@frontend/lib/useIsDesktop.ts";
import {
  DialogButton,
  FsDialog,
} from "@frontend/components/formSetup/formSetupUi.tsx";

export interface ReorderItem {
  id: string;
  title: string;
  meta: string;
  /** Stays where it is (Status & assignment is always first). */
  fixed?: boolean;
}

function GripDots() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 22 22"
      className="size-[22px] fill-icon-secondary"
    >
      {[8.25, 13.75].map((x) =>
        [5.5, 11, 16.5].map((y) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="1.558" />
        )),
      )}
    </svg>
  );
}

function Row({
  item,
  index,
  first,
  last,
  variant,
  onMove,
}: {
  item: ReorderItem;
  index: number;
  first: number;
  last: number;
  variant: "sections" | "fields";
  onMove: (from: number, to: number) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id, disabled: item.fixed });
  const titleClass =
    variant === "sections"
      ? "font-display text-[18px] leading-6 font-bold"
      : "text-[16px] leading-[22px] font-bold";
  return (
    <li
      ref={setNodeRef}
      style={{
        transform: CSS.Translate.toString(transform),
        transition: transition,
      }}
      className={cn(
        "relative flex h-[60px] items-center gap-2.5 border-b border-divider bg-surface pr-1 pl-3.5",
        isDragging && "z-10 shadow-2",
      )}
    >
      {item.fixed ? (
        <Lock
          aria-hidden="true"
          className="size-5 shrink-0 text-icon-primary"
        />
      ) : (
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`Drag ${item.title}`}
          className="-ml-1 grid size-7 shrink-0 cursor-grab touch-none place-items-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <GripDots />
        </button>
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn("truncate text-heading", titleClass)}>
          {item.title}
        </span>
        {!item.fixed && (
          <span className="truncate text-[13px] leading-[18px] text-body-muted">
            {item.meta}
          </span>
        )}
      </span>
      {item.fixed ? (
        <span className="pr-2 text-[14px] leading-5 text-body-muted">
          Always first
        </span>
      ) : (
        <>
          <button
            type="button"
            aria-label={`Move ${item.title} up`}
            disabled={index <= first}
            onClick={() => onMove(index, index - 1)}
            className="grid size-11 shrink-0 place-items-center rounded-pill text-heading outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:text-disabled"
          >
            <ChevronUp aria-hidden="true" className="size-[22px]" />
          </button>
          <button
            type="button"
            aria-label={`Move ${item.title} down`}
            disabled={index >= last}
            onClick={() => onMove(index, index + 1)}
            className="grid size-11 shrink-0 place-items-center rounded-pill text-heading outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:text-disabled"
          >
            <ChevronDown aria-hidden="true" className="size-[22px]" />
          </button>
        </>
      )}
    </li>
  );
}

/**
 * Reorder sections or fields (CF3.5, CF3.6). Full screen on phones. Mount it
 * only while open, so it starts from the current order each time.
 */
export function ReorderDialog({
  open,
  onOpenChange,
  title,
  subtitle,
  items,
  variant,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string;
  items: ReorderItem[];
  variant: "sections" | "fields";
  onDone: (ids: string[]) => void;
}) {
  const isDesktop = useIsDesktop();
  const [order, setOrder] = useState(items);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const moved = order.some((item, index) => item.id !== items[index]?.id);
  const first = order.findIndex((item) => !item.fixed);
  const last = order.length - 1;
  const move = (from: number, to: number) => {
    if (to < first || to > last) return;
    setOrder((current) => arrayMove(current, from, to));
  };
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = order.findIndex((item) => item.id === active.id);
    const to = order.findIndex((item) => item.id === over.id);
    move(from, Math.max(first, to));
  };
  const cancel = () => {
    if (moved) setConfirmDiscard(true);
    else onOpenChange(false);
  };

  return (
    <>
      <DialogPrimitive.Root
        open={open}
        onOpenChange={(next) => (next ? onOpenChange(true) : cancel())}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-heading/50 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 max-lg:hidden" />
          <DialogPrimitive.Popup
            className={cn(
              "fixed z-50 flex flex-col bg-[#fbf9f3] outline-none transition duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0",
              isDesktop
                ? "top-1/2 left-1/2 max-h-[min(760px,calc(100dvh-64px))] w-[560px] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-[16px] shadow-2"
                : "inset-0",
            )}
          >
            <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-divider bg-surface pr-3 pl-1">
              <button
                type="button"
                onClick={cancel}
                className="h-11 rounded-pill px-3 text-[16px] leading-6 text-heading outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                Cancel
              </button>
              <div className="flex min-w-0 flex-col items-center text-center">
                <DialogPrimitive.Title className="m-0 text-[16px] leading-[22px] font-semibold text-heading">
                  {title}
                </DialogPrimitive.Title>
                {subtitle && (
                  <DialogPrimitive.Description className="m-0 truncate text-[14px] leading-5 text-body-muted">
                    {subtitle}
                  </DialogPrimitive.Description>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  if (moved) onDone(order.map((item) => item.id));
                  onOpenChange(false);
                }}
                className="h-10 rounded-[20px] bg-primary px-5 text-[16px] leading-6 font-bold text-on-primary outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
              >
                Done
              </button>
            </div>
            <div className="overflow-y-auto">
              <div className="border-b border-divider bg-surface p-3">
                <p className="m-0 flex items-center gap-2 rounded-input border border-line-info bg-info-tint px-3 py-[9px] text-[14px] leading-5 text-heading">
                  <Info
                    aria-hidden="true"
                    className="size-5 shrink-0 text-info"
                  />
                  Drag or use the arrows to reorder.
                </p>
              </div>
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={onDragEnd}
              >
                <SortableContext
                  items={order}
                  strategy={verticalListSortingStrategy}
                >
                  <ol className="m-0 list-none p-0">
                    {order.map((item, index) => (
                      <Row
                        key={item.id}
                        item={item}
                        index={index}
                        first={first}
                        last={last}
                        variant={variant}
                        onMove={move}
                      />
                    ))}
                  </ol>
                </SortableContext>
              </DndContext>
            </div>
          </DialogPrimitive.Popup>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
      <FsDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title="Discard new order?"
        actions={
          <>
            <DialogButton
              variant="primary"
              onClick={() => setConfirmDiscard(false)}
            >
              Keep reordering
            </DialogButton>
            <DialogButton
              variant="danger"
              onClick={() => {
                setConfirmDiscard(false);
                onOpenChange(false);
              }}
            >
              Discard changes
            </DialogButton>
          </>
        }
      >
        <p className="m-0 text-[16px] leading-6 text-heading">
          You moved {variant} in this session. Cancel puts them back the way
          they were. Your other draft edits are kept.
        </p>
      </FsDialog>
    </>
  );
}
