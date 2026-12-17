import { z } from "zod";

export const userUpdateSchema = z
  .object({
    role: z.enum(["admin", "staff"], { error: "Role must be admin or staff." }).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "Send at least one field to update.");

export type UserUpdate = z.output<typeof userUpdateSchema>;
