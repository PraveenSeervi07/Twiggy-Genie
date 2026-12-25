import { z } from "zod";

export type AiMode = "gemini" | "local_fallback";

const optionalTrimmedString = z
  .string()
  .optional()
  .transform((value) => {
    const trimmed = value?.trim();
    return trimmed && trimmed.length > 0 ? trimmed : undefined;
  });

const httpUrlSchema = z
  .string()
  .trim()
  .min(1)
  .refine(
    (value) => {
      try {
        const parsed = new URL(value);
        return (
          (parsed.protocol === "http:" || parsed.protocol === "https:") &&
          parsed.pathname === "/" &&
          parsed.search === "" &&
          parsed.hash === "" &&
          parsed.username === "" &&
          parsed.password === ""
        );
      } catch {
        return false;
      }
    },
    { message: "Must be a valid http(s) origin URL" },
  );

const booleanStringSchema = z
  .enum(["true", "false"])
  .default("true")
  .transform((value) => value === "true");

const serverEnvSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    DATABASE_URL: z.string().trim().min(1).default("file:./dev.db"),
    DIRECT_URL: optionalTrimmedString,
    APP_ORIGIN: httpUrlSchema.default("http://localhost:3000"),
    GEMINI_API_KEY: optionalTrimmedString,
    GEMINI_MODEL: z.string().trim().min(1).default("gemini-2.5-flash"),
    ENABLE_DEMO_CONTROLS: booleanStringSchema,
    DEMO_USER_EMAIL: optionalTrimmedString.pipe(z.string().email().optional()),
    DEMO_USER_PASSWORD: optionalTrimmedString,
    DEMO_USER_NAME: optionalTrimmedString,
  })
  .superRefine((val, ctx) => {
    if (
      val.NODE_ENV === "production" &&
      !/^postgres(ql)?:\/\//i.test(val.DATABASE_URL)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["DATABASE_URL"],
        message: "Production DATABASE_URL must use postgresql:// or postgres://",
      });
    }
  });

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function getServerEnv(rawEnv: NodeJS.ProcessEnv = process.env): ServerEnv {
  const candidate = {
    NODE_ENV: rawEnv.NODE_ENV,
    DATABASE_URL: rawEnv.DATABASE_URL,
    DIRECT_URL: rawEnv.DIRECT_URL,
    APP_ORIGIN: rawEnv.APP_ORIGIN,
    GEMINI_API_KEY: rawEnv.GEMINI_API_KEY,
    GEMINI_MODEL: rawEnv.GEMINI_MODEL,
    ENABLE_DEMO_CONTROLS: rawEnv.ENABLE_DEMO_CONTROLS,
    DEMO_USER_EMAIL: rawEnv.DEMO_USER_EMAIL,
    DEMO_USER_PASSWORD: rawEnv.DEMO_USER_PASSWORD,
    DEMO_USER_NAME: rawEnv.DEMO_USER_NAME,
  };

  const result = serverEnvSchema.safeParse(candidate);
  if (!result.success) {
    // Only report variable names — never echo raw or secret values.
    const invalidVars = Array.from(
      new Set(
        result.error.issues.map((issue) => String(issue.path[0] ?? "UNKNOWN")),
      ),
    ).sort();
    throw new Error(
      `Invalid server environment configuration: ${invalidVars.join(", ")}`,
    );
  }

  return result.data;
}

export function getAiMode(rawEnv: NodeJS.ProcessEnv = process.env): AiMode {
  const key = rawEnv.GEMINI_API_KEY?.trim();
  return key && key.length > 0 ? "gemini" : "local_fallback";
}
