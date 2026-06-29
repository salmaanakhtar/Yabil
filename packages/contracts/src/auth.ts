import { z } from "zod";

const userRoleSchema = z.enum(["admin", "standard_user"]);
const userStatusSchema = z.enum(["active", "inactive"]);

export const loginInputSchema = z.object({
  password: z.string().min(1),
  username: z.string().trim().min(1)
});

export const refreshSessionInputSchema = z.object({
  refreshToken: z.string().trim().min(1)
});

export const selectCompanyInputSchema = z.object({
  companyId: z.string().trim().min(1)
});

export const authUserSchema = z.object({
  displayName: z.string().trim().min(1),
  id: z.string().trim().min(1),
  status: userStatusSchema,
  username: z.string().trim().min(1)
});

export const authCompanyMembershipSchema = z.object({
  companyId: z.string().trim().min(1),
  companyName: z.string().trim().min(1),
  role: userRoleSchema
});

export const authSessionSchema = z.object({
  activeCompanyId: z.string().trim().min(1).nullable(),
  activeCompanyName: z.string().trim().min(1).nullable(),
  activeRole: userRoleSchema.nullable(),
  companies: z.array(authCompanyMembershipSchema),
  user: authUserSchema
});

export const authTokensSchema = z.object({
  accessToken: z.string().trim().min(1),
  refreshToken: z.string().trim().min(1)
});

export const loginResponseSchema = authTokensSchema.extend({
  session: authSessionSchema
});

export const refreshSessionResponseSchema = loginResponseSchema;

export const selectCompanyResponseSchema = z.object({
  accessToken: z.string().trim().min(1),
  session: authSessionSchema
});

export const authSessionResponseSchema = z.object({
  session: authSessionSchema
});

export const logoutResponseSchema = z.object({
  success: z.literal(true)
});

export type LoginInputDto = z.infer<typeof loginInputSchema>;
export type RefreshSessionInputDto = z.infer<typeof refreshSessionInputSchema>;
export type SelectCompanyInputDto = z.infer<typeof selectCompanyInputSchema>;
export type AuthUserDto = z.infer<typeof authUserSchema>;
export type AuthCompanyMembershipDto = z.infer<typeof authCompanyMembershipSchema>;
export type AuthSessionDto = z.infer<typeof authSessionSchema>;
export type AuthTokensDto = z.infer<typeof authTokensSchema>;
export type LoginResponseDto = z.infer<typeof loginResponseSchema>;
export type RefreshSessionResponseDto = z.infer<typeof refreshSessionResponseSchema>;
export type SelectCompanyResponseDto = z.infer<typeof selectCompanyResponseSchema>;
export type AuthSessionResponseDto = z.infer<typeof authSessionResponseSchema>;
export type LogoutResponseDto = z.infer<typeof logoutResponseSchema>;
