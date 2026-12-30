import { sampleRecordIds } from "@repo/common";
import type { TreeRecord } from "@repo/common";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { RecordDetails } from "@frontend/components/records/RecordDetails.tsx";
import { getSampleRecord } from "@frontend/lib/sampleRecords.ts";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const sections = [
  "Location",
  "Contacts",
  "Site assessment",
  "Planting preparation",
  "Tree details",
  "Photos",
  "Event & planting details",
  "Record information",
];

function requireRecord(id: string) {
  const record = getSampleRecord(id);
  if (!record) throw new Error(`Missing ${id}`);
  return record;
}

async function renderRecord(
  id: string,
  override?: TreeRecord,
  canDelete = false,
) {
  const record = override ?? requireRecord(id);
  const rootRoute = createRootRoute({
    component: () => (
      <RecordDetails
        record={record}
        actions={
          canDelete ? <button type="button">More actions</button> : undefined
        }
      />
    ),
  });
  const indexRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
  });
  const mapRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/records/$recordId/map",
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([indexRoute, mapRoute]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(<RouterProvider router={router} />);
  await screen.findByRole("heading", { level: 1 });
}

describe("RecordDetails", () => {
  it.each(sampleRecordIds)(
    "renders all sections in order for %s",
    async (id) => {
      await renderRecord(id);
      const headings = screen
        .getAllByRole("heading", { level: 2 })
        .map((h) => h.textContent);
      const count = getSampleRecord(id)?.photos.length ?? 0;
      expect(headings).toEqual(
        sections.map((title) =>
          title === "Photos" && count > 0 ? `Photos (${count})` : title,
        ),
      );
    },
  );

  it("keeps Delete out of the page body when the ⋮ menu is off", async () => {
    await renderRecord("maple-ln");
    expect(
      screen.queryByRole("button", { name: "More actions" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Delete record" }),
    ).not.toBeInTheDocument();
  });

  it("opens every section by default and links the map preview to the full map", async () => {
    await renderRecord("maple-ln");
    for (const heading of screen.getAllByRole("heading", { level: 2 })) {
      expect(within(heading).getByRole("button")).toHaveAttribute(
        "aria-expanded",
        "true",
      );
    }
    expect(screen.getByRole("link", { name: "Open full map" })).toHaveAttribute(
      "href",
      "/records/maple-ln/map",
    );
  });

  it("keeps a section closed across records until it's reopened", async () => {
    const [first, second, third] = sampleRecordIds;
    const contactsButton = () =>
      screen.getByRole("button", { name: "Contacts" });

    await renderRecord(first);
    fireEvent.click(contactsButton());
    expect(contactsButton()).toHaveAttribute("aria-expanded", "false");
    cleanup();

    await renderRecord(second);
    expect(contactsButton()).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("button", { name: "Location" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    fireEvent.click(contactsButton());
    cleanup();

    await renderRecord(third);
    expect(contactsButton()).toHaveAttribute("aria-expanded", "true");
  });

  it("shows the species number when species is missing and the address is shared", async () => {
    const record = { ...requireRecord("maple-ln"), species: null };
    await renderRecord("maple-ln", record);
    expect(
      screen.getByText("Species not recorded · Tree #2"),
    ).toBeInTheDocument();
  });

  it("dates the header by the latest photo, else the created date", async () => {
    await renderRecord("maple-ln");
    expect(screen.getAllByText("Sep 14, 2026").length).toBeGreaterThan(0);
    cleanup();
    const record = {
      ...requireRecord("maple-ln"),
      photos: [],
      recordInformation: {
        ...requireRecord("maple-ln").recordInformation,
        createdAt: "2026-03-09",
      },
    };
    await renderRecord("maple-ln", record);
    expect(screen.getAllByText("Mar 9, 2026").length).toBeGreaterThan(0);
  });

  it("links email and phone", async () => {
    await renderRecord("maple-ln");
    expect(
      screen.getByRole("link", { name: "mdelgado@example.org" }),
    ).toHaveAttribute("href", "mailto:mdelgado@example.org");
    expect(
      screen.getByRole("link", { name: "(518) 555-0142" }),
    ).toHaveAttribute("href", "tel:5185550142");
  });

  it("shows a placeholder for empty values", async () => {
    await renderRecord("maple-ln");
    expect(screen.getAllByText("Not recorded").length).toBeGreaterThan(0);
  });
});
