import { getTreeRecordInput } from "@repo/common";
import {
  listSavedRecords,
  saveRecord,
  unsaveRecord,
} from "@backend/services/savedList.ts";
import { protectedProcedure, router } from "@backend/trpc/init.ts";

/** The caller's own saved records. The owner always comes from the session. */
export const savedListRouter = router({
  list: protectedProcedure.query(({ ctx }) =>
    listSavedRecords(ctx.db, ctx.session.uid),
  ),
  save: protectedProcedure
    .input(getTreeRecordInput)
    .mutation(({ ctx, input }) =>
      saveRecord(ctx.db, ctx.session.uid, input.id),
    ),
  unsave: protectedProcedure
    .input(getTreeRecordInput)
    .mutation(({ ctx, input }) =>
      unsaveRecord(ctx.db, ctx.session.uid, input.id),
    ),
});
