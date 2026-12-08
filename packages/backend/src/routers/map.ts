import { mapMarkersInput } from "@repo/common";
import type { MapMarker } from "@repo/common";
import { listMapMarkers } from "@backend/services/map.ts";
import { protectedProcedure, router } from "@backend/trpc/init.ts";

/** Procedures under `map.*`. */
export const mapRouter = router({
  /** Markers for the landing page. Members only: they include addresses. */
  markers: protectedProcedure
    .input(mapMarkersInput)
    .query(({ ctx, input }): Promise<MapMarker[]> =>
      listMapMarkers(ctx.db, input),
    ),
});
