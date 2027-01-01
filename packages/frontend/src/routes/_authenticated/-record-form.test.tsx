import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { Toaster } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { routeTree } from "@frontend/routeTree.gen.ts";
import { AuthContext } from "@frontend/lib/useAuth.ts";
import type { AuthState } from "@frontend/lib/useAuth.ts";
import { resetPlaceholderFormSetup } from "@frontend/components/formSetup/placeholderApi.ts";

const profileState = vi.hoisted(() => ({
  role: "admin" as "admin" | "volunteer",
}));

vi.mock("@frontend/lib/firebase.ts", () => ({ auth: {} }));

vi.mock("@frontend/lib/trpc.ts", () => ({
  trpc: {
    users: {
      me: {
        queryOptions: () => ({
          queryKey: ["users", "me"],
          queryFn: () =>
            Promise.resolve({
              session: { uid: "current-user" },
              profile: {
                firstName: "Dana",
                lastName: "Ruiz",
                email: "dana@example.com",
                role: profileState.role,
                status: "active",
              },
            }),
        }),
      },
    },
    people: {
      activeMembers: {
        queryOptions: () => ({
          queryKey: ["people", "activeMembers"],
          queryFn: () => Promise.resolve([]),
        }),
      },
    },
    map: {
      markers: {
        queryOptions: () => ({
          queryKey: ["map", "markers"],
          queryFn: () => Promise.resolve([]),
        }),
      },
    },
  },
}));

function renderRoute(role: "admin" | "volunteer") {
  profileState.role = role;
  const auth: AuthState = {
    isPending: false,
    isAuthed: true,
    user: { uid: "current-user" } as AuthState["user"],
  };
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/record-form"] }),
    context: { auth },
  });
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={auth}>
        <RouterProvider router={router} context={{ auth }} />
        <Toaster />
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
  return router;
}

beforeEach(() => {
  resetPlaceholderFormSetup();
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  vi.stubGlobal("matchMedia", (media: string) => ({
    matches: false,
    media,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function startEditing() {
  fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
  expect(
    await screen.findByText("Editing · no changes yet"),
  ).toBeInTheDocument();
}

describe("/record-form route", () => {
  it("shows the form view only to admins", async () => {
    const router = renderRoute("admin");

    expect(
      await screen.findByRole("heading", { name: "Customize record form" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Record form · view only")).toBeInTheDocument();
    expect(screen.getByText("Tree details")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/record-form");
  });

  it("sends volunteers back to the map", async () => {
    const router = renderRoute("volunteer");

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/");
    });
  });

  it("saves an edited field after confirming", async () => {
    renderRoute("admin");
    await startEditing();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Edit Cultivar" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Field label" }), {
      target: { value: "Cultivar name" },
    });
    expect(screen.getByText("Editing · unsaved changes")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Save changes to the form?",
    });
    expect(dialog).toHaveTextContent("You changed 1 field.");
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Save changes" }),
    );

    expect(
      await screen.findByText(
        "Changes saved · the record form is updated",
        undefined,
        {
          timeout: 3000,
        },
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Record form · view only")).toBeInTheDocument();
    expect(screen.getByText("Cultivar name")).toBeInTheDocument();
  });

  it("points to the problem instead of saving", async () => {
    renderRoute("admin");
    await startEditing();

    fireEvent.click(screen.getByRole("button", { name: "Edit Cultivar" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Field label" }), {
      target: { value: "" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(
      await screen.findByText("Fix the problem before saving"),
    ).toBeInTheDocument();
    expect(screen.getByText("Add a label")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("asks before leaving with unsaved changes", async () => {
    renderRoute("admin");
    await startEditing();

    fireEvent.click(screen.getByRole("button", { name: "Edit Cultivar" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Field label" }), {
      target: { value: "Cultivar name" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Back" }));

    const dialog = await screen.findByRole("dialog", {
      name: "Leave without saving?",
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Discard changes" }),
    );

    expect(
      await screen.findByText("Record form · view only"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Cultivar name")).not.toBeInTheDocument();
  });

  it("offers hiding before deleting a field that has answers", async () => {
    renderRoute("admin");
    await startEditing();

    fireEvent.click(screen.getByRole("button", { name: "Edit Cultivar" }));
    fireEvent.click(
      screen.getByRole("button", { name: "More actions for Cultivar" }),
    );
    fireEvent.click(
      await screen.findByRole("menuitem", { name: "Delete field" }),
    );

    const dialog = await screen.findByRole("dialog", {
      name: "Delete “Cultivar”?",
    });
    expect(dialog).toHaveTextContent("Hide it instead to keep every answer.");
    fireEvent.click(within(dialog).getByRole("button", { name: "Hide field" }));

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(screen.getByText("Editing · unsaved changes")).toBeInTheDocument();
  });
});
