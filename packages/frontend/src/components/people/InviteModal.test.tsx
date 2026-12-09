import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Toaster } from "sonner";
import { afterEach, describe, expect, it } from "vitest";
import { InviteModal } from "@frontend/components/people/InviteModal.tsx";
import type { SendInvitesResult } from "@frontend/components/people/InviteModal.tsx";

// Rejects like a dropped connection, a tick later so the busy state shows.
function failingSend(): Promise<SendInvitesResult> {
  return new Promise((_resolve, reject) =>
    window.setTimeout(() => reject(new TypeError("Failed to fetch")), 0),
  );
}

function openInviteDialog() {
  render(
    <>
      <InviteModal sendInvites={failingSend} />
      <Toaster position="bottom-center" offset={24} />
    </>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Invite" }));
  return screen.getByRole("textbox", { name: "Email addresses" });
}

describe("InviteModal email chips", () => {
  afterEach(cleanup);

  it("adds an address with Enter and a delimiter", () => {
    const input = openInviteDialog();
    expect(input).toHaveAttribute("placeholder", "name@example.org, ...");

    fireEvent.change(input, { target: { value: "first@example.org" } });
    expect(input).not.toHaveAttribute("placeholder");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(input).not.toHaveAttribute("placeholder");
    fireEvent.change(input, { target: { value: "second@example.org" } });
    fireEvent.keyDown(input, { key: " " });

    expect(
      screen.getByRole("button", { name: "Remove first@example.org" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Remove second@example.org" }),
    ).toBeInTheDocument();
  });

  it("commits an address when the input loses focus", () => {
    const input = openInviteDialog();
    fireEvent.change(input, { target: { value: "draft@example.org" } });

    fireEvent.blur(input);

    expect(
      screen.getByRole("button", { name: "Remove draft@example.org" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send 1 invite" })).toBeEnabled();
  });

  it("restores the placeholder after the draft and all chips are removed", () => {
    const input = openInviteDialog();

    fireEvent.change(input, { target: { value: "draft@example.org" } });
    expect(input).not.toHaveAttribute("placeholder");

    fireEvent.keyDown(input, { key: "Enter" });
    fireEvent.click(
      screen.getByRole("button", { name: "Remove draft@example.org" }),
    );

    expect(input).toHaveAttribute("placeholder", "name@example.org, ...");
  });

  it("splits pasted addresses and ignores duplicates", () => {
    const input = openInviteDialog();

    fireEvent.paste(input, {
      clipboardData: {
        getData: () =>
          "first@example.org; second@example.org;third@example.org\nFIRST@example.org",
      },
    });

    expect(
      screen.getAllByRole("button", { name: /Remove .*@example\.org/ }),
    ).toHaveLength(3);
  });

  it("keeps long email chips constrained to the email field width", () => {
    const input = openInviteDialog();
    const longAddress = `${"long".repeat(20)}@example.org`;

    fireEvent.change(input, { target: { value: longAddress } });
    fireEvent.keyDown(input, { key: "Enter" });

    const chip = screen.getByText(longAddress).closest('[data-slot="badge"]');
    expect(chip).toHaveClass(
      "min-w-0",
      "max-w-full",
      "whitespace-normal",
      "shrink",
    );
    expect(input.parentElement).toHaveClass("w-full", "min-w-0");
    expect(screen.getByRole("dialog")).toHaveClass("min-w-0");
  });

  it("marks invalid addresses and describes how to fix them", async () => {
    const input = openInviteDialog();

    fireEvent.change(input, { target: { value: "casey@example" } });
    fireEvent.keyDown(input, { key: "Enter" });

    const chipTrigger = screen.getByRole("button", {
      name: "Invalid email address: casey@example",
    });
    const descriptionId = chipTrigger.getAttribute("aria-describedby");
    expect(document.getElementById(descriptionId ?? "")).toHaveTextContent(
      "Not a valid email address. Check “casey@example” for typos. It should look like name@example.org.",
    );

    fireEvent.click(chipTrigger);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "Not a valid email address",
    );
    expect(screen.getByRole("tooltip")).toHaveTextContent(
      "Check “casey@example” for typos. It should look like name@example.org.",
    );
  });

  it("wraps long invalid email text inside the tooltip on narrow screens", async () => {
    const input = openInviteDialog();
    const longAddress = `${"long".repeat(30)}@example`;

    fireEvent.change(input, { target: { value: longAddress } });
    fireEvent.keyDown(input, { key: "Enter" });
    fireEvent.click(
      screen.getByRole("button", {
        name: `Invalid email address: ${longAddress}`,
      }),
    );

    const tooltip = await screen.findByRole("tooltip");
    const description = tooltip.querySelector("span");
    expect(tooltip).toHaveClass("!min-w-0");
    expect(description).toHaveClass("min-w-0", "max-w-full", "break-words");
    expect(description).toHaveTextContent(longAddress);
  });

  it("counts every chip and enables sending only when all addresses are valid", () => {
    const input = openInviteDialog();
    const sendButton = screen.getByRole("button", {
      name: "Send 0 invites",
    });

    expect(sendButton).toBeDisabled();

    fireEvent.change(input, {
      target: { value: "first@example.org" },
    });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(screen.getByRole("button", { name: "Send 1 invite" })).toBeEnabled();

    fireEvent.change(input, { target: { value: "invalid-address" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(
      screen.getByRole("button", { name: "Send 2 invites" }),
    ).toBeDisabled();
  });

  it("only enables Admin when every chip is a valid organization email", () => {
    const input = openInviteDialog();
    const roleSelect = screen.getByRole("combobox", { name: "Role" });
    const expectAdminDisabled = (disabled: boolean) => {
      fireEvent.click(roleSelect);
      const adminOption = screen.getByRole("option", { name: /^Admin/ });
      expect(adminOption.getAttribute("aria-disabled")).toBe(
        disabled ? "true" : null,
      );
      fireEvent.keyDown(roleSelect, { key: "Escape" });
    };

    expectAdminDisabled(true);

    fireEvent.change(input, {
      target: { value: "person@example.org" },
    });
    fireEvent.keyDown(input, { key: "Enter" });
    expectAdminDisabled(true);

    fireEvent.change(input, {
      target: { value: "person@sustainablesaratoga.org" },
    });
    fireEvent.keyDown(input, { key: "Enter" });
    expectAdminDisabled(true);

    fireEvent.click(
      screen.getByRole("button", {
        name: "Remove person@example.org",
      }),
    );
    expectAdminDisabled(false);
  });

  it("locks the dialog controls and shows a busy state while sending", () => {
    const input = openInviteDialog();
    fireEvent.change(input, {
      target: { value: "person@example.org" },
    });
    fireEvent.keyDown(input, { key: "Enter" });

    const sendButton = screen.getByRole("button", { name: "Send 1 invite" });
    sendButton.focus();
    fireEvent.click(sendButton);

    const sendingButton = screen.getByRole("button", { name: "Sending..." });
    expect(sendingButton).toHaveAttribute("aria-disabled", "true");
    expect(sendingButton).toHaveAttribute("aria-busy", "true");
    expect(sendingButton).toHaveClass("bg-primary-pressed");
    expect(sendingButton).toHaveFocus();
    expect(
      screen.getByRole("status", { name: "Sending invitations" }),
    ).toBeInTheDocument();
    expect(input).toBeDisabled();
    expect(input).toHaveClass("disabled:text-disabled");
    expect(input.parentElement).toHaveClass("bg-disabled-fill");
    expect(screen.getByText("Email addresses")).toHaveClass("text-disabled");
    const roleSelect = screen.getByRole("combobox", { name: "Role" });
    expect(roleSelect).toBeDisabled();
    expect(roleSelect).toHaveClass("!bg-disabled-fill", "!text-disabled");
    expect(screen.getByText("Role")).toHaveClass("text-disabled");
    expect(
      screen.getByRole("button", { name: "Remove person@example.org" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Close invite members dialog" }),
    ).toBeDisabled();
    expect(
      document.querySelector('button[aria-haspopup="dialog"]'),
    ).toBeDisabled();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("keeps all chips and allows retry after a frontend send failure", async () => {
    const input = openInviteDialog();
    fireEvent.change(input, {
      target: { value: "first@example.org, second@example.org" },
    });
    fireEvent.keyDown(input, { key: "Enter" });
    fireEvent.click(screen.getByRole("button", { name: "Send 2 invites" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn’t send the invites",
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Check your connection and try again. Nothing was sent.",
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Remove first@example.org" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Remove second@example.org" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(screen.getByRole("button", { name: "Sending..." })).toHaveAttribute(
      "aria-busy",
      "true",
    );
  });

  it("removes chips with their button or Backspace", () => {
    const input = openInviteDialog();

    fireEvent.change(input, { target: { value: "first@example.org" } });
    fireEvent.keyDown(input, { key: "Enter" });
    fireEvent.change(input, { target: { value: "second@example.org" } });
    fireEvent.keyDown(input, { key: "Enter" });

    fireEvent.click(
      screen.getByRole("button", { name: "Remove first@example.org" }),
    );
    fireEvent.keyDown(input, { key: "Backspace" });

    expect(
      screen.queryByRole("button", { name: /Remove .*@example\.org/ }),
    ).not.toBeInTheDocument();
  });
});
