import { z } from "zod";

const sku = z
  .string()
  .trim()
  .toUpperCase()
  .min(2, "SKU must be at least 2 characters.")
  .max(50);
const itemName = z.string().trim().min(2, "Name must be at least 2 characters.").max(150);
const requiredSpaceType = z.string().trim().min(1).max(30);

export const itemCreateSchema = z.object({
  sku,
  name: itemName,
  requiredSpaceType: requiredSpaceType.default("general"),
});

// isActive can only be set to true here (restore). Removing goes through DELETE.
export const itemUpdateSchema = z.object({
  sku: sku.optional(),
  name: itemName.optional(),
  requiredSpaceType: requiredSpaceType.optional(),
  isActive: z.literal(true).optional(),
})
.refine((value) => Object.keys(value).length > 0, "Send at least one field to update.");

export const itemListQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  includeInactive: z.boolean().default(false),
});

export type ItemCreate = z.output<typeof itemCreateSchema>;
export type ItemUpdate = z.output<typeof itemUpdateSchema>;
export type ItemListQuery = z.output<typeof itemListQuerySchema>;