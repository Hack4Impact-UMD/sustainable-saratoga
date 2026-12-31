import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { notify } from "@frontend/lib/notify.tsx";
import { sessionGeneration } from "@frontend/lib/sessionCleanup.ts";
import { trpc } from "@frontend/lib/trpc.ts";

const SAVE_SCOPE = { id: "saved-list" };

type SavedMeta = { undo: boolean; generation: number };

/** One entry per queued save or unsave. Mutations run one at a time. */
const metaQueue: SavedMeta[] = [];

function listKey() {
  return trpc.savedList.list.queryOptions().queryKey;
}

function withId(ids: string[] | undefined, id: string, saved: boolean) {
  const current = ids ?? [];
  if (saved) return current.includes(id) ? current : [...current, id];
  return current.filter((value) => value !== id);
}

/** The signed-in member's saved records, with optimistic save and unsave. */
export function useSavedList() {
  const queryClient = useQueryClient();
  const query = useQuery(trpc.savedList.list.queryOptions());
  const ids = useMemo(() => new Set(query.data ?? []), [query.data]);
  async function patch(id: string, saved: boolean) {
    const key = listKey();
    await queryClient.cancelQueries({ queryKey: key });
    queryClient.setQueryData<string[]>(key, (current) =>
      withId(current, id, saved),
    );
  }

  function settle(generation: number) {
    if (generation !== sessionGeneration()) return;
    void queryClient.invalidateQueries(trpc.savedList.pathFilter());
  }

  const save = useMutation(
    trpc.savedList.save.mutationOptions({
      networkMode: "always",
      scope: SAVE_SCOPE,
      onMutate: async ({ id }) => {
        const meta = metaQueue.shift() ?? {
          undo: false,
          generation: sessionGeneration(),
        };
        await patch(id, true);
        return meta;
      },
      onSuccess: (_result, { id }, meta) => {
        if (!meta || meta.generation !== sessionGeneration()) return;
        if (meta.undo) {
          notify("success", "Record saved.", undefined, undefined, "bookmark");
          return;
        }
        notify(
          "success",
          "Record saved.",
          {
            label: "Undo",
            onClick: () => {
              if (meta.generation !== sessionGeneration()) return;
              metaQueue.push({
                undo: true,
                generation: meta.generation,
              });
              unsave.mutate({ id });
            },
          },
          undefined,
          "bookmark",
        );
      },
      onError: (_error, { id }, meta) => {
        if (!meta || meta.generation !== sessionGeneration()) return;
        queryClient.setQueryData<string[]>(listKey(), (current) =>
          withId(current, id, false),
        );
        notify("error", "Couldn't save this record. Try again.");
      },
      onSettled: (_result, _error, _variables, meta) => {
        if (meta) settle(meta.generation);
      },
    }),
  );

  const unsave = useMutation(
    trpc.savedList.unsave.mutationOptions({
      networkMode: "always",
      scope: SAVE_SCOPE,
      onMutate: async ({ id }) => {
        const meta = metaQueue.shift() ?? {
          undo: false,
          generation: sessionGeneration(),
        };
        await patch(id, false);
        return meta;
      },
      onSuccess: (_result, { id }, meta) => {
        if (!meta || meta.generation !== sessionGeneration()) return;
        if (meta.undo) {
          notify(
            "success",
            "Removed from saved.",
            undefined,
            undefined,
            "bookmark-outline",
          );
          return;
        }
        notify(
          "success",
          "Removed from saved.",
          {
            label: "Undo",
            onClick: () => {
              if (meta.generation !== sessionGeneration()) return;
              metaQueue.push({
                undo: true,
                generation: meta.generation,
              });
              save.mutate({ id });
            },
          },
          undefined,
          "bookmark-outline",
        );
      },
      onError: (_error, { id }, meta) => {
        if (!meta || meta.generation !== sessionGeneration()) return;
        queryClient.setQueryData<string[]>(listKey(), (current) =>
          withId(current, id, true),
        );
        notify("error", "Couldn't remove this record. Try again.");
      },
      onSettled: (_result, _error, _variables, meta) => {
        if (meta) settle(meta.generation);
      },
    }),
  );

  function start(saved: boolean, id: string) {
    metaQueue.push({ undo: false, generation: sessionGeneration() });
    if (saved) save.mutate({ id });
    else unsave.mutate({ id });
  }

  return {
    ids,
    count: ids.size,
    isPending: query.isPending,
    isError: query.isError,
    isReady: query.isSuccess,
    isSaved: (id: string) => ids.has(id),
    save: (id: string) => start(true, id),
    unsave: (id: string) => start(false, id),
    toggle: (id: string) => start(!ids.has(id), id),
    pending: save.isPending || unsave.isPending,
  };
}
