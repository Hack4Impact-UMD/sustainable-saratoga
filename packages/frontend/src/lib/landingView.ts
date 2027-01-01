import type { SheetState } from "@frontend/components/landing/TreeList.tsx";

type LandingSearch = {
  view?: "saved";
  sheet?: SheetState;
};

let remembered: LandingSearch = {};

/** Remembers the landing view so record pages can return to it. */
export function rememberLandingSearch(search: LandingSearch) {
  remembered = {
    ...(search.view === "saved" ? { view: "saved" as const } : {}),
    ...(search.sheet === undefined ? {} : { sheet: search.sheet }),
  };
}

/** Search params for "‹ Records" and the redirect after a delete. */
export function landingReturnSearch(): LandingSearch {
  return { ...remembered };
}
