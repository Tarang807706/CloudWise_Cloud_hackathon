import { z } from "zod";

export const workloadTypeSchema = z.enum([
  "custom",
  "erp-crm",
  "web-api",
  "legacy-os",
]);

export const vmSelectionSchema = z.enum(["auto", "small", "medium", "large"]);

export const workloadInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Scenario name cannot be empty.")
    .max(80, "Scenario name must be 80 characters or fewer.")
    .optional(),
  users: z.coerce
    .number({ invalid_type_error: "Users must be a number." })
    .int("Users must be a whole number.")
    .min(1, "Enter at least 1 user.")
    .max(10_000_000, "Users cannot exceed 10,000,000."),
  trafficCurve: z
    .array(
      z.coerce
        .number({ invalid_type_error: "Each hourly traffic value must be a number." })
        .finite("Traffic values must be finite numbers.")
        .min(0, "Traffic req/s cannot be negative.")
        .max(1_000_000, "Hourly traffic cannot exceed 1,000,000 req/s."),
    )
    .length(24, "Traffic curve must contain exactly 24 hourly values (00:00 to 23:00)."),
  storageGb: z.coerce
    .number({ invalid_type_error: "Storage must be a number." })
    .finite("Storage must be a finite number.")
    .min(0, "Storage GB cannot be negative.")
    .max(10_000_000, "Storage cannot exceed 10,000,000 GB."),
  dataOutGb: z.coerce
    .number({ invalid_type_error: "Data transfer out must be a number." })
    .finite("Data transfer out must be a finite number.")
    .min(0, "Data-out GB cannot be negative.")
    .max(10_000_000, "Data transfer out cannot exceed 10,000,000 GB."),
  osControlNeeded: z.boolean({
    invalid_type_error: "osControlNeeded must be true or false.",
  }),
  dataMustStayOnCampus: z.boolean({
    invalid_type_error: "dataMustStayOnCampus must be true or false.",
  }),
  sharedWithPartnerOrgs: z.boolean().optional().default(false),
  workloadType: workloadTypeSchema.optional().default("custom"),
  selectedVmSize: vmSelectionSchema.optional().default("auto"),
});

export const saveScenarioSchema = workloadInputSchema.extend({
  name: z
    .string()
    .trim()
    .min(2, "Please give your scenario a name (at least 2 characters).")
    .max(80, "Scenario name must be 80 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(300, "Description must be 300 characters or fewer.")
    .optional()
    .nullable(),
});

export const aiParseRequestSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(8, "Describe your workload in at least a short sentence.")
    .max(1000, "Prompt must be 1,000 characters or fewer."),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
});

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(60, "Name must be 60 characters or fewer."),
  email: z.string().trim().email("Enter a valid email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(100, "Password is too long."),
});

export function formatZodError(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";
      return `${path}${issue.message}`;
    })
    .join(" ");
}
