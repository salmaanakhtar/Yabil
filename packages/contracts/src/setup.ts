import { z } from "zod";

import { loginResponseSchema } from "./auth.js";

export const platformSetupStateSchema = z.enum([
  "bootstrap_required",
  "inconsistent",
  "ready"
]);

export const setupStatusSchema = z.object({
  companyCount: z.number().int().nonnegative(),
  reason: z.string().trim().min(1).nullable(),
  setupState: platformSetupStateSchema,
  userCount: z.number().int().nonnegative()
});

export const bootstrapSetupInputSchema = z.object({
  adminDisplayName: z.string().trim().min(2),
  adminPassword: z.string().min(8),
  adminUsername: z.string().trim().min(3),
  companyName: z.string().trim().min(2)
});

export const bootstrapCompanySchema = z.object({
  companyId: z.string().trim().min(1),
  companyName: z.string().trim().min(1),
  databaseName: z.string().trim().min(1)
});

export const bootstrapSetupResponseSchema = loginResponseSchema.extend({
  bootstrap: bootstrapCompanySchema
});

export type PlatformSetupStateDto = z.infer<typeof platformSetupStateSchema>;
export type SetupStatusDto = z.infer<typeof setupStatusSchema>;
export type BootstrapSetupInputDto = z.infer<typeof bootstrapSetupInputSchema>;
export type BootstrapSetupResponseDto = z.infer<typeof bootstrapSetupResponseSchema>;
