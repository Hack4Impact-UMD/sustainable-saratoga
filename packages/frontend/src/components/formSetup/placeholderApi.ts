import { queryOptions } from "@tanstack/react-query";
import { seedFormSetup } from "@frontend/components/formSetup/formSetup.ts";
import type { FormSetup } from "@frontend/components/formSetup/formSetup.ts";

/*
 * PLACEHOLDER for the Customize Record Form backend, which isn't finished.
 * The setup lives in memory, starts from today's record form, and resets on
 * reload. Swap these for the tRPC query and mutation once they exist.
 */

let stored: FormSetup | null = null;

export const formSetupQueryOptions = () =>
  queryOptions({
    queryKey: ["formSetup", "placeholder"],
    queryFn: () => {
      stored ??= seedFormSetup();
      return Promise.resolve(structuredClone(stored));
    },
    staleTime: Infinity,
  });

export class FormSetupSaveError extends Error {
  readonly reason: "offline" | "server";

  constructor(reason: "offline" | "server") {
    super(reason === "offline" ? "You're offline." : "Couldn't save.");
    this.reason = reason;
  }
}

export async function saveFormSetup(setup: FormSetup): Promise<FormSetup> {
  await new Promise((resolve) => setTimeout(resolve, 900));
  if (!navigator.onLine) throw new FormSetupSaveError("offline");
  stored = structuredClone(setup);
  return structuredClone(setup);
}

export function resetPlaceholderFormSetup() {
  stored = null;
}
