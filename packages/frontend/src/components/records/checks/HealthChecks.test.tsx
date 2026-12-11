import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SavedHealthCheck } from "@repo/common";
import { HealthChecks } from "@frontend/components/records/checks/HealthChecks.tsx";
import { AuthContext } from "@frontend/lib/useAuth.ts";
import type { AuthState } from "@frontend/lib/useAuth.ts";

const store = vi.hoisted(() => ({ checks: [] as SavedHealthCheck[] }));
const addCheck = vi.hoisted(() =>
  vi.fn<(input: Record<string, unknown>) => Promise<SavedHealthCheck>>(),
);

const compress = vi.hoisted(() => vi.fn<(file: File) => Promise<string>>());

vi.mock("@frontend/lib/firebase.ts", () => ({ auth: {} }));
vi.mock("@frontend/lib/compressPhoto.ts", () => ({ compressPhoto: compress }));
vi.mock("@frontend/lib/notify.tsx", () => ({
  notify: vi.fn<(variant: "success" | "error", message: string) => void>(),
}));
vi.mock("@frontend/lib/trpc.ts", () => ({
  trpc: {
    records: {
      healthChecks: {
        queryOptions: () => ({
          queryKey: ["checks"],
          queryFn: () =>
            Promise.resolve(
              [...store.checks].sort(
                (a, b) =>
                  b.date.localeCompare(a.date) ||
                  b.createdAt.localeCompare(a.createdAt),
              ),
            ),
        }),
        queryFilter: () => ({ queryKey: ["checks"] }),
      },
      addHealthCheck: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: addCheck,
        }),
      },
    },
  },
}));

const members = [
  { uid: "me", name: "Dana Ruiz", role: "admin" },
  { uid: "leo", name: "Leo Brandt", role: "volunteer" },
] as const;
const record = {
  id: "7A21-6495",
  address: "7 Lincoln Ave",
  species: "Swamp white oak",
};

function check(fields: Partial<SavedHealthCheck>): SavedHealthCheck {
  return {
    id: "check-1",
    date: "2026-04-25",
    checkedByUid: "me",
    pruning: ["None"],
    photo: null,
    notes: null,
    createdAt: "2026-04-25T12:00:00.000Z",
    createdBy: "me",
    ...fields,
  };
}

function today() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

const retryMembers = vi.fn<() => void>();

function renderChecks(memberList: typeof members | null = members) {
  const auth: AuthState = {
    isPending: false,
    isAuthed: true,
    user: { uid: "me" } as AuthState["user"],
  };
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <AuthContext.Provider value={auth}>
        <HealthChecks
          record={record}
          members={memberList ?? undefined}
          onRetryMembers={retryMembers}
        />
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}

async function choosePruning(...options: string[]) {
  fireEvent.click(screen.getByRole("combobox", { name: /^Pruning done:/ }));
  for (const option of options) {
    fireEvent.click(await screen.findByRole("checkbox", { name: option }));
  }
}

beforeEach(() => {
  store.checks = [];
  addCheck.mockImplementation((input) => {
    const saved = check({
      ...(input as Partial<SavedHealthCheck>),
      id: `check-${store.checks.length + 1}`,
      notes: (input.notes as string) || null,
      createdAt: new Date().toISOString(),
    });
    store.checks.push(saved);
    return Promise.resolve(saved);
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Pruning & health checks", () => {
  it("shows an empty history with a way to add the first check", async () => {
    renderChecks();
    expect(await screen.findByText("No checks yet.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add check" })).toBeVisible();
  });

  it("lists checks newest first and marks the latest", async () => {
    store.checks = [
      check({ id: "old", notes: "First check after planting." }),
      check({
        id: "new",
        date: "2026-09-14",
        checkedByUid: "leo",
        pruning: ["Remove dead branches", "Trim tree"],
      }),
      check({ id: "gone", date: "2026-06-02", checkedByUid: "removed" }),
    ];
    renderChecks();
    const list = await screen.findByRole("list", {
      name: "Checks, newest first",
    });
    const items = within(list).getAllByRole("listitem");
    expect(screen.getByText("3 checks · newest first")).toBeInTheDocument();
    expect(
      items.map((item) => within(item).getByRole("heading").textContent),
    ).toEqual(["Sep 14, 2026Latest", "Jun 2, 2026", "Apr 25, 2026"]);
    expect(items[0]).toHaveTextContent("Leo Brandt");
    expect(items[0]).toHaveTextContent("Remove dead branches, Trim tree");
    expect(items[1]).toHaveTextContent("Former member");
    expect(items[2]).toHaveTextContent("First check after planting.");
  });

  it("adds a check to the top and keeps the earlier ones", async () => {
    store.checks = [check({ id: "old" })];
    renderChecks();
    fireEvent.click(await screen.findByRole("button", { name: "Add check" }));
    const dialog = await screen.findByRole("dialog", { name: "New check" });
    expect(dialog).toHaveTextContent("7 Lincoln Ave · Swamp white oak");
    expect(within(dialog).getByLabelText("Date")).toHaveValue(today());
    expect(
      within(dialog).getByRole("button", { name: "Checked by: Dana Ruiz" }),
    ).toBeVisible();

    await choosePruning("Remove dead branches", "Trim tree");
    fireEvent.change(within(dialog).getByRole("textbox", { name: /^Notes/ }), {
      target: { value: "Cleared two dead limbs." },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save check" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(addCheck.mock.calls[0]?.[0]).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      recordId: record.id,
      date: today(),
      checkedByUid: "me",
      pruning: ["Remove dead branches", "Trim tree"],
      photo: null,
      notes: "Cleared two dead limbs.",
    });
    const items = within(
      await screen.findByRole("list", { name: "Checks, newest first" }),
    ).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("Cleared two dead limbs.");
    expect(items[0]).toHaveTextContent("Latest");
    expect(items[1]).toHaveTextContent("Apr 25, 2026");
  });

  it("needs the pruning done, and keeps None on its own", async () => {
    renderChecks();
    fireEvent.click(await screen.findByRole("button", { name: "Add check" }));
    const dialog = await screen.findByRole("dialog", { name: "New check" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save check" }));
    expect(
      await within(dialog).findByText("Choose the pruning done, or None."),
    ).toBeVisible();
    expect(addCheck).not.toHaveBeenCalled();
    expect(
      within(dialog).getByRole("combobox", { name: /^Pruning done:/ }),
    ).toHaveAttribute("aria-invalid", "true");
    expect(
      within(dialog).getByRole("combobox", { name: /^Pruning done:/ }),
    ).toHaveAttribute("aria-required", "true");
    expect(within(dialog).getByLabelText("Date")).toHaveAttribute(
      "aria-required",
      "true",
    );

    await choosePruning("Trim tree", "None");
    expect(screen.getByRole("checkbox", { name: "None" })).toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: "Trim tree" }),
    ).not.toBeChecked();
    fireEvent.click(screen.getByRole("checkbox", { name: "Trim tree" }));
    expect(screen.getByRole("checkbox", { name: "None" })).not.toBeChecked();
  });

  it("waits for a chosen photo before saving", async () => {
    let finish: (src: string) => void = () => {};
    compress.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    renderChecks();
    fireEvent.click(await screen.findByRole("button", { name: "Add check" }));
    const dialog = await screen.findByRole("dialog", { name: "New check" });
    await choosePruning("None");
    fireEvent.change(within(dialog).getByTestId("check-photo-input"), {
      target: { files: [new File(["x"], "tree.jpg", { type: "image/jpeg" })] },
    });

    const save = within(dialog).getByRole("button", { name: "Save check" });
    await waitFor(() => expect(save).toBeDisabled());
    fireEvent.submit(save.closest("form") as HTMLFormElement);
    expect(addCheck).not.toHaveBeenCalled();

    finish("data:image/jpeg;base64,AAAA");
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    await waitFor(() =>
      expect(addCheck.mock.calls[0]?.[0]).toMatchObject({
        photo: "data:image/jpeg;base64,AAAA",
      }),
    );
  });

  it("asks to retry when the members can't load instead of naming everyone a former member", async () => {
    store.checks = [check({ id: "old" })];
    renderChecks(null);
    const list = await screen.findByRole("list", {
      name: "Checks, newest first",
    });
    expect(list).not.toHaveTextContent("Former member");
    expect(screen.queryByRole("button", { name: "Add check" })).toBeNull();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Couldn’t load members",
    );
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retryMembers).toHaveBeenCalledTimes(1);
  });
});
