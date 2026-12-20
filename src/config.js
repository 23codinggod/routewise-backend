import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32),
  FRONTEND_ORIGIN: z.url(),
  PORT: z.coerce.number().int().positive().default(3000),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // Name the variables only: the values could be secrets and would end up in logs.
  const names = parsed.error.issues.map((issue) => issue.path.join('.'));
  throw new Error(`Missing or invalid environment variables: ${names.join(', ')}`);
}

export const config = {
  databaseUrl: parsed.data.DATABASE_URL,
  jwtSecret: parsed.data.JWT_SECRET,
  frontendOrigin: parsed.data.FRONTEND_ORIGIN,
  port: parsed.data.PORT,
};
