import { z } from "zod";

export const auditLogEntrySchema = z.object({
  action: z.string().trim().min(1),
  companyId: z.string().trim().min(1),
  id: z.string().trim().min(1),
  occurredAt: z.string().datetime(),
  outcome: z.literal("succeeded"),
  requestPath: z.string().trim().min(1),
  userId: z.string().trim().min(1)
});
export const auditLogQuerySchema = z.object({ limit: z.coerce.number().int().min(1).max(500).optional() });
export type AuditLogEntryDto = z.infer<typeof auditLogEntrySchema>;
