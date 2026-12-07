import { FULCRUM_IMPORT_UID, treeDocument } from "@repo/common";
import type { Firestore } from "firebase-admin/firestore";
import { describe, expect, it, vi } from "vitest";
import {
  collapseHistory,
  exposure,
  feet,
  fulcrumTime,
  importedTreeId,
  parseCsv,
  planFulcrumImport,
  speciesAndCultivar,
  toCsv,
  wireConflict,
  writeFulcrumImport,
} from "@backend/migration/fulcrum.ts";
import type { FulcrumRow } from "@backend/migration/fulcrum.ts";

const HERE = { latitude: "43.0800", longitude: "-73.7850" };
/** About 3 m north of HERE. */
const NEXT_TO_HERE = { latitude: "43.08003", longitude: "-73.7850" };
/** About 100 m north of HERE. */
const DOWN_THE_STREET = { latitude: "43.0809", longitude: "-73.7850" };

function row(fields: FulcrumRow): FulcrumRow {
  return {
    fulcrum_id: "rec-1",
    version: "1",
    change_type: "create",
    created_at: "2026-04-24 10:49:11 EDT",
    updated_at: "2026-04-24 10:49:11 EDT",
    house_number: "12",
    street_name: "Test St",
    ...HERE,
    ...fields,
  };
}

function plan(
  rows: Partial<Record<"planting" | "retrospective" | "pruning", FulcrumRow[]>>,
  members: { uid: string; name: string }[] = [],
) {
  return planFulcrumImport(
    {
      planting: rows.planting ?? [],
      retrospective: rows.retrospective ?? [],
      pruning: rows.pruning ?? [],
    },
    members,
  );
}

describe("parseCsv", () => {
  it("reads quoted commas, quotes, newlines and a byte order mark", () => {
    const text = '﻿a,b\r\n"x, y","say ""hi""\nthere"\n1,\n';
    expect(parseCsv(text)).toEqual([
      { a: "x, y", b: 'say "hi"\nthere' },
      { a: "1", b: "" },
    ]);
  });

  it("round-trips through toCsv", () => {
    const rows = [{ a: "x, y", b: 'say "hi"' }];
    expect(parseCsv(toCsv(rows))).toEqual(rows);
  });
});

describe("collapseHistory", () => {
  it("keeps the latest version and drops records whose last change is a delete", () => {
    const { live, deleted } = collapseHistory([
      row({
        fulcrum_id: "a",
        version: "2",
        status: "Approved",
        change_type: "update",
      }),
      row({ fulcrum_id: "a", version: "1", status: "Requested" }),
      row({ fulcrum_id: "b", version: "1" }),
      row({ fulcrum_id: "b", version: "2", change_type: "delete" }),
    ]);
    expect(deleted).toBe(1);
    expect(live).toHaveLength(1);
    expect(live[0]?.latest.status).toBe("Approved");
    expect(live[0]?.versions.map((v) => v.status)).toEqual([
      "Requested",
      "Approved",
    ]);
  });
});

describe("field conversions", () => {
  it("converts Fulcrum timestamps to ISO", () => {
    expect(fulcrumTime("2026-04-24 10:49:11 EDT")).toBe(
      "2026-04-24T14:49:11.000Z",
    );
    expect(fulcrumTime("2021-11-26 09:59:03 EST")).toBe(
      "2021-11-26T14:59:03.000Z",
    );
    expect(fulcrumTime("yesterday")).toBeNull();
  });

  it("maps exposure, wire conflict, widths and species to the form's values", () => {
    expect(exposure("Less than 25 feet,West")).toEqual({
      exposure: "West (W)",
      note: "Less than 25 feet",
    });
    expect(exposure("Southwest").exposure).toBe("Southwest (SW)");
    expect(wireConflict("Will be clear of wires, even as it matures")).toBe(
      "Clear as it matures",
    );
    expect(wireConflict("No conflicts")).toBe("No wires nearby");
    expect(wireConflict("Partial wire conflict")).toBe("Partial wire conflict");
    expect(feet("6 feet")).toBe("6 ft");
    expect(feet("7 to 9 ft")).toBeNull();
    expect(speciesAndCultivar("Ohio buckeye: Early Glow")).toEqual({
      species: "Ohio buckeye",
      cultivar: "Early Glow",
    });
  });

  it("derives stable record IDs in the app's format", () => {
    expect(importedTreeId("abc")).toMatch(/^[0-9A-F]{4}-[0-9A-F]{4}$/);
    expect(importedTreeId("abc")).toBe(importedTreeId("abc"));
    expect(importedTreeId("abc", 1)).not.toBe(importedTreeId("abc"));
  });
});

describe("planFulcrumImport", () => {
  it("imports planting requests with valid documents authored by the import", () => {
    const { trees, skipped } = plan(
      {
        planting: [
          row({
            status: "Requested",
            responsible_team_member: "Dana Ruiz",
            tree_host_name: "Host Person",
            property_owner_name_if_not_host: "Owner Person",
            energy_savings_direction: "South",
            tree_lawn_row: "6 ft",
            ready_to_plant: "no",
            next_stepsgeneral_notes: "Call in spring",
            year: "2026",
            event: "Tree Toga",
          }),
        ],
      },
      [{ uid: "dana", name: "Dana Ruiz" }],
    );
    expect(skipped).toEqual([]);
    const doc = trees[0]?.doc;
    expect(treeDocument.allows(doc)).toBe(true);
    expect(doc).toMatchObject({
      address: "12 Test St",
      city: "Saratoga Springs",
      state: "NY",
      status: "requested",
      origin: "requested",
      responsibleMemberUid: "dana",
      contacts: { treeHost: "Host Person", propertyOwner: "Someone else" },
      siteAssessment: { exposure: "South (S)", treeLawnRowSpace: "6 ft" },
      plantingPreparation: { readyToPlant: "No" },
      eventPlantingDetails: { event: "Tree Toga", year: 2026 },
      recordInformation: {
        createdAt: "2026-04-24T14:49:11.000Z",
        createdBy: FULCRUM_IMPORT_UID,
        lastEditedBy: FULCRUM_IMPORT_UID,
      },
    });
    expect(doc?.siteAssessment?.nextSteps).toContain("Call in spring");
    expect(doc?.siteAssessment?.nextSteps).toContain(
      "Property owner: Owner Person",
    );
  });

  it("takes the origin of an approved record from its history", () => {
    const { trees } = plan({
      planting: [
        row({ fulcrum_id: "a", version: "1", status: "Possible" }),
        row({
          fulcrum_id: "a",
          version: "2",
          status: "Approved",
          change_type: "update",
        }),
        row({
          fulcrum_id: "b",
          status: "DPW List Approved",
          ...DOWN_THE_STREET,
        }),
      ],
    });
    expect(trees.map((t) => [t.fulcrumId, t.doc.status, t.doc.origin])).toEqual(
      [
        ["a", "approved", "possible"],
        ["b", "approved", "possible"],
      ],
    );
  });

  it("skips dead-end statuses and records with no pin, and reports why", () => {
    const { trees, skipped } = plan({
      planting: [
        row({ fulcrum_id: "a", status: "Do Not Plant" }),
        row({
          fulcrum_id: "b",
          status: "Requested",
          latitude: "",
          longitude: "",
        }),
      ],
      retrospective: [row({ fulcrum_id: "c", status: "Removed" })],
    });
    expect(trees).toEqual([]);
    expect(skipped.map((s) => [s.fulcrumId, s.reason])).toEqual([
      ["a", "Status is not part of the planting pipeline"],
      ["b", "No GPS pin"],
      ["c", "Tree removed, dead or replaced"],
    ]);
  });

  it("blanks an event year older than an unplanted record and flags it", () => {
    const { trees, flagged } = plan({
      planting: [row({ status: "Possible", year: "2015" })],
    });
    expect(trees[0]?.doc.eventPlantingDetails?.year).toBeNull();
    expect(flagged[0]?.reason).toMatch(/Event year 2015/);
  });

  it("merges a pruning record into the planted tree at the same spot", () => {
    const { trees, mergedPruning } = plan({
      retrospective: [
        row({
          fulcrum_id: "tree",
          status: "Finished",
          species: "Hackberry",
          year_planted: "2016",
          tree_toga_number: "TT 05",
          date_planted: "2016.04.30",
        }),
      ],
      pruning: [
        row({
          fulcrum_id: "prune",
          status: "Fall 2026 prune",
          species: "Hackberry",
          tom_year_pruned: "2021.10_fall",
          ...NEXT_TO_HERE,
        }),
      ],
    });
    expect(mergedPruning).toBe(1);
    expect(trees).toHaveLength(1);
    expect(trees[0]?.doc).toMatchObject({
      status: "planted",
      species: "Hackberry",
      eventPlantingDetails: {
        event: "Tree Toga",
        treeTogaNumber: 5,
        year: 2016,
        yearPlanted: 2016,
        plantingDate: "2016-04-30",
      },
    });
    expect(trees[0]?.doc.siteAssessment?.nextSteps).toContain(
      "Pruned (Tom): 2021.10_fall",
    );
  });

  it("imports pruning-only trees as planted and keeps different species apart", () => {
    const { trees, mergedPruning } = plan({
      retrospective: [
        row({ fulcrum_id: "tree", status: "Finished", species: "Ginkgo" }),
      ],
      pruning: [
        row({
          fulcrum_id: "prune",
          status: "Candidate for pruning",
          species: "Red maple",
          ...NEXT_TO_HERE,
        }),
        row({
          fulcrum_id: "gone",
          status: "Removed or died",
          ...DOWN_THE_STREET,
        }),
      ],
    });
    expect(mergedPruning).toBe(0);
    expect(
      trees.map((t) => [t.fulcrumId, t.doc.status, t.doc.species]),
    ).toEqual([
      ["tree", "planted", "Ginkgo"],
      ["prune", "planted", "Red maple"],
    ]);
  });
});

describe("review fixes", () => {
  it("rejects a CSV whose quoted field never closes", () => {
    expect(() => parseCsv('a,b\n"open,1\n2,3\n')).toThrow(/never closed/);
  });

  it("keeps report cells from running as spreadsheet formulas", () => {
    expect(toCsv([{ a: "=SUM(1)", b: "-5", c: "fine" }])).toBe(
      "a,b,c\n'=SUM(1),'-5,fine",
    );
  });

  it("reports rows with no Fulcrum ID instead of grouping them", () => {
    const { trees, skipped } = plan({
      planting: [
        row({ fulcrum_id: "", status: "Requested" }),
        row({ fulcrum_id: " ", status: "Requested", ...DOWN_THE_STREET }),
      ],
    });
    expect(trees).toEqual([]);
    expect(skipped.map((s) => s.reason)).toEqual([
      "No Fulcrum ID",
      "No Fulcrum ID",
    ]);
  });

  it("leaves a responsible member unassigned when the name is ambiguous", () => {
    const { trees, flagged } = plan(
      {
        planting: [
          row({ status: "Requested", responsible_team_member: "Dana Ruiz" }),
        ],
      },
      [
        { uid: "a", name: "Dana Ruiz" },
        { uid: "b", name: "Dana Ruiz" },
      ],
    );
    expect(trees[0]?.doc.responsibleMemberUid).toBeNull();
    expect(flagged[0]?.reason).toMatch(/2 active members are named Dana Ruiz/);
  });

  it("keeps different listed species apart but merges vague names", () => {
    const retrospective = [
      row({ fulcrum_id: "white", status: "Finished", species: "White oak" }),
    ];
    const swamp = plan({
      retrospective,
      pruning: [
        row({
          fulcrum_id: "swamp",
          status: "Candidate for pruning",
          species: "Swamp white oak",
          ...NEXT_TO_HERE,
        }),
      ],
    });
    expect(swamp.mergedPruning).toBe(0);
    expect(swamp.trees).toHaveLength(2);

    const vague = plan({
      retrospective,
      pruning: [
        row({
          fulcrum_id: "oak",
          status: "Candidate for pruning",
          species: "oak?",
          ...NEXT_TO_HERE,
        }),
      ],
    });
    expect(vague.mergedPruning).toBe(1);
    expect(vague.trees).toHaveLength(1);
  });

  it("finishes the other address groups before reporting a failed write", async () => {
    const { trees } = plan({
      retrospective: [
        row({ fulcrum_id: "a", status: "Finished", street_name: "A St" }),
        row({
          fulcrum_id: "b",
          status: "Finished",
          street_name: "B St",
          ...DOWN_THE_STREET,
        }),
        row({
          fulcrum_id: "c",
          status: "Finished",
          street_name: "C St",
          latitude: "43.0820",
        }),
      ],
    });
    let calls = 0;
    const db = {
      collection: () => ({ doc: (id: string) => ({ id }) }),
      runTransaction: vi.fn<() => Promise<{ made: number; kept: number }>>(
        () => {
          calls++;
          return calls === 1
            ? Promise.reject(new Error("boom"))
            : Promise.resolve({ made: 1, kept: 0 });
        },
      ),
    } as unknown as Firestore;

    await expect(writeFulcrumImport(db, trees, 2)).rejects.toThrow(
      "Import stopped after creating 1 records: boom",
    );
    expect(calls).toBe(2);
  });
});
