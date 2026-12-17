import { and, count, eq, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { allocations, stockMovements, storageSpaces, warehouses } from "@/db/schema";
import { HttpError } from "@/lib/guards";
import type { SpaceCreate, SpaceUpdate } from "@/lib/validation/warehouse";
import { assignedCapacity, lockWarehouse, type Tx } from "./warehouses";
import { isUniqueViolation } from "@/lib/db-errors";

const DUPLICATE_CODE = "This code is already used in this warehouse.";

async function usedInSpace(tx: Tx, spaceId: string) {
  const [r] = await tx
    .select({ total: sql<string>`coalesce(sum(${allocations.quantity}), 0)` })
    .from(allocations)
    .where(eq(allocations.spaceId, spaceId));
  return Number(r.total);
}

async function getSpace(tx: Tx, id: string) {
  const [space] = await tx.select().from(storageSpaces).where(eq(storageSpaces.id, id));
  if (!space) throw new HttpError(404, "Storage space not found.");
  return space;
}

async function lockSpace(tx: Tx, id: string) {
  const [space] = await tx
    .select()
    .from(storageSpaces)
    .where(eq(storageSpaces.id, id))
    .for("update")

  return space;
}

export async function createSpace(warehouseId: string, input: SpaceCreate) {
  try {
    return await db.transaction(async (tx) => {
      const warehouse = await lockWarehouse(tx, warehouseId);
      if (!warehouse.isActive) {
        throw new HttpError(409, "This warehouse is inactive. Make it active first.");
      }

      const remaining = warehouse.capacity - (await assignedCapacity(tx, warehouseId));
      if (input.capacity > remaining) {
        throw new HttpError(
          409,
          `Not enough warehouse capacity. Only ${remaining} units are still unassigned.`
        );
      }

      const [space] = await tx
        .insert(storageSpaces)
        .values({ warehouseId, ...input })
        .returning();
      return space;
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw new HttpError(409, DUPLICATE_CODE);
    throw e;
  }
}

export async function updateSpace(id: string, input: SpaceUpdate) {
  try {
    return await db.transaction(async (tx) => {
      // Lock order: warehouse first, then the space. Re-read the space after the lock.
      const { warehouseId } = await getSpace(tx, id);
      const warehouse = await lockWarehouse(tx, warehouseId);
      const existing = await lockSpace(tx, id);
      const used = await usedInSpace(tx, id);

      if (input.capacity !== undefined && input.capacity < used) {
        throw new HttpError(
          409,
          `This space already holds ${used} units. Capacity cannot be lower than that.`
        );
      }
      if (input.isActive === false && used > 0) {
        throw new HttpError(409, `This space still holds ${used} units. Move them first.`);
      }
      if (input.spaceType !== undefined && input.spaceType !== existing.spaceType && used > 0) {
        throw new HttpError(409, "The type cannot be changed while items are stored here.");
      }

      const willBeActive = input.isActive ?? existing.isActive;
      const newCapacity = input.capacity ?? existing.capacity;
      if (willBeActive) {
        const others = await assignedCapacity(tx, existing.warehouseId, id);
        const room = warehouse.capacity - others;
        if (newCapacity > room) {
          throw new HttpError(
            409,
            `Not enough warehouse capacity. Only ${room} units are available for this space.`
          );
        }
      }

      const [space] = await tx
        .update(storageSpaces)
        .set({ ...input, updatedAt: new Date() })
        .where(eq(storageSpaces.id, id))
        .returning();
      return space;
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw new HttpError(409, DUPLICATE_CODE);
    throw e;
  }
}

export async function deleteSpace(id: string) {
  await db.transaction(async (tx) => {
    const { warehouseId } = await getSpace(tx, id);
    await lockWarehouse(tx, warehouseId);
    const space = await lockSpace(tx, id);

    const used = await usedInSpace(tx, id);
    if (used > 0) {
      throw new HttpError(409, `This space still holds ${used} units. Move them first.`);
    }

    const [history] = await tx
      .select({ n: count() })
      .from(stockMovements)
      .where(or(eq(stockMovements.fromSpaceId, id), eq(stockMovements.toSpaceId, id)));
    if (history.n > 0) {
      throw new HttpError(
        409,
        `This space has stock history and cannot be deleted.${space.isActive ? " Make it inactive instead." : ""}`
      );
    }

    await tx.delete(storageSpaces).where(eq(storageSpaces.id, id));
  });
}

// Active spaces in active warehouses, with how much each one holds. Used by allocate, move and the dashboard.
export function listSpaces() {
  return db
    .select({
      id: storageSpaces.id,
      code: storageSpaces.code,
      spaceType: storageSpaces.spaceType,
      capacity: storageSpaces.capacity,
      warehouseId: warehouses.id,
      warehouseName: warehouses.name,
      usedCapacity: sql<number>`coalesce(sum(${allocations.quantity}), 0)`.mapWith(Number),
    })
    .from(storageSpaces)
    .innerJoin(warehouses, eq(warehouses.id, storageSpaces.warehouseId))
    .leftJoin(allocations, eq(allocations.spaceId, storageSpaces.id))
    .where(and(eq(storageSpaces.isActive, true), eq(warehouses.isActive, true)))
    .groupBy(storageSpaces.id, warehouses.id)
    .orderBy(warehouses.name, storageSpaces.code);
}
