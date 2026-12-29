import { z } from 'zod';

const externalId = z.union([z.string().min(1).max(191), z.number().int().nonnegative().safe()]).transform(String);
export const tokenSchema = z.object({
  access_token: z.string().min(1).max(16000),
  refresh_token: z.string().min(1).max(16000),
  token_type: z.string().refine(value => value.toLowerCase() === 'bearer'),
  expires_in: z.number().int().positive().max(31536000),
  scope: z.string().max(4000),
});
export const refreshSchema = tokenSchema.extend({ refresh_token: tokenSchema.shape.refresh_token.optional() });
export const identitySchema = z.object({
  user: z.object({ id: externalId, name: z.string(), email: z.string() }),
  company: z.object({ id: externalId, name: z.string().min(1).max(191) }),
  application: z.object({ id: externalId, name: z.string() }),
  scopes: z.array(z.string().min(1).max(100)).max(100),
});
export const callbackSchema = z.object({
  state: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  code: z.string().min(1).max(4096).optional(),
  error: z.string().min(1).max(100).optional(),
}).refine(value => Boolean(value.code) !== Boolean(value.error));
export type OAuthCallback = z.infer<typeof callbackSchema>;
