import {
  addHealthCheckInput,
  createTreeRecordInput,
  getTreeRecordInput,
  listHealthChecksInput,
  treeAddress,
  updateTreeRecordInput,
} from "@repo/common";
import {
  countTreesAtAddress,
  createTreeRecord,
  deleteTreeRecord,
  getTreeRecord,
  listDeletedTreeRecords,
  restoreTreeRecord,
  updateTreeRecord,
} from "@backend/services/records.ts";
import {
  addHealthCheck,
  listHealthChecks,
} from "@backend/services/healthChecks.ts";
import {
  adminProcedure,
  protectedProcedure,
  router,
} from "@backend/trpc/init.ts";

export const recordsRouter = router({
  get: protectedProcedure
    .input(getTreeRecordInput)
    .query(({ ctx, input }) => getTreeRecord(ctx.db, input.id)),
  create: protectedProcedure
    .input(createTreeRecordInput)
    .mutation(({ ctx, input }) =>
      createTreeRecord(ctx.db, ctx.session.uid, input),
    ),
  update: protectedProcedure
    .input(updateTreeRecordInput)
    .mutation(({ ctx, input }) =>
      updateTreeRecord(ctx.db, ctx.session.uid, input),
    ),
  // Volunteers and admins can both log a pruning or health visit.
  healthChecks: protectedProcedure
    .input(listHealthChecksInput)
    .query(({ ctx, input }) => listHealthChecks(ctx.db, input.recordId)),
  addHealthCheck: protectedProcedure
    .input(addHealthCheckInput)
    .mutation(({ ctx, input }) =>
      addHealthCheck(ctx.db, ctx.session.uid, input),
    ),
  countAtAddress: protectedProcedure
    .input(treeAddress)
    .query(({ ctx, input }) => countTreesAtAddress(ctx.db, input)),
  delete: adminProcedure.input(getTreeRecordInput).mutation(({ ctx, input }) =>
    deleteTreeRecord(ctx.db, input.id, {
      uid: ctx.session.uid,
      name: `${ctx.profile.firstName} ${ctx.profile.lastName}`,
    }),
  ),
  restore: adminProcedure
    .input(getTreeRecordInput)
    .mutation(({ ctx, input }) => restoreTreeRecord(ctx.db, input.id)),
  listDeleted: adminProcedure.query(({ ctx }) =>
    listDeletedTreeRecords(ctx.db),
  ),
});
