import { Bookmark, CircleAlert, CircleCheck } from "lucide-react";
import { toast } from "sonner";

/** Shows a short dark toast at the bottom of the screen (the `Toaster` in main.tsx). */
export function notify(
  variant: "success" | "error",
  message: string,
  action?: { label: string; onClick: () => void },
  description?: string,
  icon?: "bookmark" | "bookmark-outline",
) {
  // One toast at a time, so an earlier step's toast doesn't stack behind this one.
  toast.dismiss();
  const options = {
    // A toast with an action stays longer so there's time to use it.
    duration: action ? 10000 : 4000,
    unstyled: true,
    description,
    closeButton: Boolean(action),
    className:
      "flex w-full items-center gap-4 rounded-md border-0 bg-heading px-5 py-4 text-on-primary shadow-2",
    classNames: {
      title: "type-body-strong !text-on-primary",
      description: "type-body-sm !text-line-success",
      actionButton:
        "type-body ml-auto shrink-0 text-line-success underline underline-offset-2",
      closeButton:
        "order-last -mr-2 grid size-8 shrink-0 place-items-center text-on-primary",
    },
    action,
  };

  const successIcon =
    icon === "bookmark" || icon === "bookmark-outline" ? (
      <Bookmark
        aria-hidden="true"
        className={`size-6 shrink-0 text-line-success ${
          icon === "bookmark" ? "fill-current" : ""
        }`}
      />
    ) : (
      <CircleCheck className="size-6 shrink-0 text-line-success" />
    );

  if (variant === "success") {
    toast.success(message, {
      ...options,
      icon: successIcon,
    });
  } else {
    toast.error(message, {
      ...options,
      icon: <CircleAlert className="size-6 shrink-0 text-line-error" />,
    });
  }
}
