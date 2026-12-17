import { and, eq, ilike, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import {
  allocations,
  items,
  stockMovements,
  storageSpaces,
  warehouses,
} from "@/db/schema";
import { isUniqueViolation } from "@/lib/db-errors";
import { HttpError } from "@/lib/guards";
import type { ItemCreate, ItemListQuery, ItemUpdate } from "@/lib/validation/item";

type ItemRow = typeof items.$inferSelect;

type ItemLocation = {
  quantity: number;
  storageSpaceId: string;
  storageSpaceCode: string;
  warehouseId: string;
  warehouseName: string;
};

const DUPLICATE_SKU_MESSAGE = "This SKU is already used by another item.";

async function loadLocationsByItem(itemIds: string[]) {
  const locationsByItem = new Map<string, ItemLocation[]>();
  if (itemIds.length === 0) return locationsByItem;

  const locationRows = await db
    .select({
      itemId: allocations.itemId,
      quantity: allocations.quantity,
      storageSpaceId: storageSpaces.id,
      storageSpaceCode: storageSpaces.code,
      warehouseId: warehouses.id,
      warehouseName: warehouses.name,
    })
    .from(allocations)
    .innerJoin(storageSpaces, eq(storageSpaces.id, allocations.spaceId))
    .innerJoin(warehouses, eq(warehouses.id, storageSpaces.warehouseId))
    .where(inArray(allocations.itemId, itemIds))
    .orderBy(warehouses.name, storageSpaces.code);

  for (const locationRow of locationRows) {
    const { itemId, ...location } = locationRow;
    const itemLocations = locationsByItem.get(itemId) ?? [];
    itemLocations.push(location);
    locationsByItem.set(itemId, itemLocations);
  }
  return locationsByItem;
}

async function attachLocations(itemRows: ItemRow[]) {
  const locationsByItem = await loadLocationsByItem(itemRows.map((item) => item.id));
  return itemRows.map((item) => {
    const locations = locationsByItem.get(item.id) ?? [];
    return { ...item, locations, isSplit: locations.length > 1 };
  });
}

export async function listItems(query: ItemListQuery) {
  const searchFilter = query.q
    ? or(ilike(items.name, `%${query.q}%`), ilike(items.sku, `%${query.q}%`))
    : undefined;
  const activeFilter = query.includeInactive ? undefined : eq(items.isActive, true);

  const itemRows = await db
    .select()
    .from(items)
    .where(and(searchFilter, activeFilter))
    .orderBy(items.name);

  return attachLocations(itemRows);
}

export async function getItem(itemId: string) {
  const [itemRow] = await db.select().from(items).where(eq(items.id, itemId));
  if (!itemRow) throw new HttpError(404, "Item not found.");

  const [item] = await attachLocations([itemRow]);
  return item;
}

export async function createItem(input: ItemCreate) {
  try {
    const [createdItem] = await db.insert(items).values(input).returning();
    return { ...createdItem, locations: [], isSplit: false };
  } catch (error) {
    if (isUniqueViolation(error)) throw new HttpError(409, DUPLICATE_SKU_MESSAGE);
    throw error;
  }
}

export async function updateItem(itemId: string, input: ItemUpdate) {
  try {
    const updatedItem = await db.transaction(async (tx) => {
      const [existingItem] = await tx
        .select()
        .from(items)
        .where(eq(items.id, itemId))
        .for("update");
      if (!existingItem) throw new HttpError(404, "Item not found.");

      const isChangingSpaceType =
        input.requiredSpaceType !== undefined &&
        input.requiredSpaceType !== existingItem.requiredSpaceType;
      if (isChangingSpaceType && existingItem.totalQuantity > 0) {
        throw new HttpError(
          409,
          "The required space type cannot be changed while stock exists. Move or remove the stock first."
        );
      }

      const [savedItem] = await tx
        .update(items)
        .set({ ...input, updatedAt: new Date() })
        .where(eq(items.id, itemId))
        .returning();
      return savedItem;
    });

    const [item] = await attachLocations([updatedItem]);
    return item;
  } catch (error) {
    if (isUniqueViolation(error)) throw new HttpError(409, DUPLICATE_SKU_MESSAGE);
    throw error;
  }
}

// "Remove from inventory": take all stock out, log it, and deactivate the item.
export async function removeItem(itemId: string, userId: string) {
  await db.transaction(async (tx) => {
    const [existingItem] = await tx
      .select()
      .from(items)
      .where(eq(items.id, itemId))
      .for("update");
    if (!existingItem) throw new HttpError(404, "Item not found.");
    if (!existingItem.isActive) {
      throw new HttpError(409, "This item is already removed.");
    }

    const currentAllocations = await tx
      .select()
      .from(allocations)
      .where(eq(allocations.itemId, itemId));

    if (currentAllocations.length > 0) {
      await tx.insert(stockMovements).values(
        currentAllocations.map((allocation) => ({
          itemId,
          fromSpaceId: allocation.spaceId,
          toSpaceId: null,
          quantity: allocation.quantity,
          type: "remove" as const,
          userId,
        }))
      );
      await tx.delete(allocations).where(eq(allocations.itemId, itemId));
    }

    await tx
      .update(items)
      .set({ totalQuantity: 0, isActive: false, updatedAt: new Date() })
      .where(eq(items.id, itemId));
  });
}