import { cleanup, render, screen } from "@testing-library/react";
import { Toaster } from "sonner";
import { afterEach, describe, expect, it } from "vitest";
import { notify } from "@frontend/lib/notify.tsx";

afterEach(cleanup);

function renderToaster() {
  render(<Toaster position="bottom-center" offset={24} />);
}

describe("notify bookmark icons", () => {
  it("fills the bookmark when a record is saved", async () => {
    renderToaster();
    notify("success", "Record saved.", undefined, undefined, "bookmark");
    await screen.findByText("Record saved.");
    const icon = document.querySelector(".lucide-bookmark");
    expect(icon).toHaveClass("fill-current");
  });

  it("uses the outline bookmark when a record is removed from saved", async () => {
    renderToaster();
    notify(
      "success",
      "Removed from saved.",
      undefined,
      undefined,
      "bookmark-outline",
    );
    await screen.findByText("Removed from saved.");
    const icon = document.querySelector(".lucide-bookmark");
    expect(icon).not.toHaveClass("fill-current");
  });
});
