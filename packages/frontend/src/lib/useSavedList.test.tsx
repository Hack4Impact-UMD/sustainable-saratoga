import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clearSessionQueries } from "@frontend/lib/sessionCleanup.ts";
import { useSavedList } from "@frontend/lib/useSavedList.ts";

const listState = vi.hoisted(() => ({ ids: [] as string[] }));
const saveRecord = vi.hoisted(() =>
  vi.fn<(input: { id: string }) => Promise<{ id: string; saved: true }>>(),
);
const unsaveRecord = vi.hoisted(() =>
  vi.fn<(input: { id: string }) => Promise<{ id: string; saved: false }>>(),
);
const notify = vi.hoisted(() =>
  vi.fn<
    (
      variant: "success" | "error",
      message: string,
      action?: { label: string; onClick: () => void },
    ) => void
  >(),
);

vi.mock("@frontend/lib/firebase.ts", () => ({ auth: {} }));
vi.mock("@frontend/lib/notify.tsx", () => ({ notify }));
vi.mock("@frontend/lib/trpc.ts", () => ({
  trpc: {
    savedList: {
      list: {
        queryOptions: () => ({
          queryKey: ["savedList"],
          queryFn: () => Promise.resolve([...listState.ids]),
        }),
      },
      save: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: saveRecord,
        }),
      },
      unsave: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: unsaveRecord,
        }),
      },
      pathFilter: () => ({ queryKey: ["savedList"] }),
    },
  },
}));

afterEach(() => {
  listState.ids = [];
  cleanup();
  vi.clearAllMocks();
});

function Probe() {
  const saved = useSavedList();
  return (
    <div>
      <p>{saved.isReady ? saved.count : "loading"}</p>
      <button type="button" onClick={() => saved.save("AAAA-0001")}>
        Save
      </button>
      <button type="button" onClick={() => saved.unsave("AAAA-0001")}>
        Remove
      </button>
    </div>
  );
}

async function renderProbe() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <Probe />
    </QueryClientProvider>,
  );
  await screen.findByText("0");
  return client;
}

describe("useSavedList", () => {
  it("saves immediately and undoes that one record", async () => {
    saveRecord.mockImplementation(({ id }) => {
      listState.ids = [id];
      return Promise.resolve({ id, saved: true as const });
    });
    unsaveRecord.mockImplementation(({ id }) => {
      listState.ids = [];
      return Promise.resolve({ id, saved: false as const });
    });
    await renderProbe();

    act(() => {
      screen.getByRole("button", { name: "Save" }).click();
    });
    expect(await screen.findByText("1")).toBeInTheDocument();
    expect(saveRecord).toHaveBeenCalledWith(
      { id: "AAAA-0001" },
      expect.anything(),
    );
    const undo = notify.mock.calls[0]?.[2] as { onClick: () => void };
    act(() => {
      undo.onClick();
    });
    await waitFor(() => expect(unsaveRecord).toHaveBeenCalled());
    expect(await screen.findByText("0")).toBeInTheDocument();
  });

  it("rolls back a failed save", async () => {
    saveRecord.mockRejectedValue(new Error("offline"));
    await renderProbe();
    act(() => {
      screen.getByRole("button", { name: "Save" }).click();
    });
    await waitFor(() =>
      expect(notify).toHaveBeenCalledWith(
        "error",
        "Couldn't save this record. Try again.",
      ),
    );
    expect(screen.getByText("0")).toBeInTheDocument();
  });

  it("ignores Undo after the session changes", async () => {
    saveRecord.mockImplementation(({ id }) => {
      listState.ids = [id];
      return Promise.resolve({ id, saved: true as const });
    });
    const client = await renderProbe();
    act(() => {
      screen.getByRole("button", { name: "Save" }).click();
    });
    await screen.findByText("1");
    const undo = notify.mock.calls[0]?.[2] as { onClick: () => void };
    clearSessionQueries(client);
    undo.onClick();
    expect(unsaveRecord).not.toHaveBeenCalled();
  });
});
