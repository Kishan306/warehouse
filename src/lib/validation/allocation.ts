import { optional, z } from "zod";

const quantity = z
  .int("Quantity must be a whole number.")
  .positive("Quantity must be more than 0")

const allocationTargetSchema = z.object({
  storageSpaceId: z.uuid("Invalid storage space id."),
  quantity
})

export const allocateSchema = z.object({
  itemId: z.uuid("Invalid item id."),
  quantity: quantity.optional(),
  targets: z.array(allocationTargetSchema).min(1).max(50).optional(),
  preferredWarehouseId: z.uuid("Invalid warehouse id.").optional(),
  allowSplit: z.boolean().default(true),
}).refine((value) => {
  (value.quantity === undefined) !== (value.targets === undefined), {
    error: "Send either quantity (automatic) or targets (manual), not both.",
    path: ["quantity"]
  }
})

export const moveSchema = z.object({
  itemId: z.uuid("Invalid item id."),
  fromStorageSpaceId: z.uuid("Invalid source space id."),
  toStorageSpaceId: z.uuid("Invalid destination space id."),
  quantity
}).refine((value) => value.fromStorageSpaceId !== value.toStorageSpaceId, {
  error: "The source and destination spaces must be different.",
  path: ["toStorageSpaceId"]
})

export const movementListQuerySchema = z.object({
  itemId: z.uuid().optional(),
  storageSpaceId: z.uuid().optional(),
  type: z.enum(["allocate", "move", "remove"]),
  limit: z.int().min(1).max(200).default(50),
  offset: z.int().min(0).default(0),
})

export type AllocateInput = z.output<typeof allocateSchema>;
export type MoveInput = z.output<typeof moveSchema>;
export type MovementListQuery = z.output<typeof movementListQuerySchema>;