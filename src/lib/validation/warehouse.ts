import { z } from "zod";

export const idSchema = z.uuid("Invalid ID.");

const name = z.string().trim().min(2, "Name must be at least 2 characters.").max(100);
const location = z.string().trim().max(200);
const capacity = z
  .number()
  .int("Capacity must be a whole number.")
  .positive("Capacity must be more than 0.");
const code = z.string().trim().min(1, "Code is required.").max(30);
const spaceType = z.string().trim().min(1).max(30);

const notEmpty = (v: object) => Object.keys(v).length > 0;

export const warehouseCreateSchema = z.object({
  name,
  location: location.optional(),
  capacity,
});

export const warehouseUpdateSchema = z
  .object({
    name: name.optional(),
    location: location.nullable().optional(),
    capacity: capacity.optional(),
    isActive: z.boolean().optional(),
  })
  .refine(notEmpty, "Send at least one field to update.");

export const spaceCreateSchema = z.object({
  code,
  capacity,
  spaceType: spaceType.default("general"),
});

export const spaceUpdateSchema = z
  .object({
    code: code.optional(),
    capacity: capacity.optional(),
    spaceType: spaceType.optional(),
    isActive: z.boolean().optional(),
  })
  .refine(notEmpty, "Send at least one field to update.");

export type WarehouseCreate = z.output<typeof warehouseCreateSchema>;
export type WarehouseUpdate = z.output<typeof warehouseUpdateSchema>;
export type SpaceCreate = z.output<typeof spaceCreateSchema>;
export type SpaceUpdate = z.output<typeof spaceUpdateSchema>;