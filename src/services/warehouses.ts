import { and, count, eq, inArray, ne, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { stockMovements, storageSpaces, warehouses } from "@/db/schema";
import { HttpError } from "@/lib/guards";
import type { WarehouseCreate, WarehouseUpdate } from "@/lib/validation/warehouse";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const num = (v: unknown) => Number(v ?? 0);

export async function lockWarehouse(tx: Tx, id: string) {
  const [warehouse] = await tx
    .select()
    .from(warehouses)
    .where(eq(warehouses.id, id))
    .for("update");
  if (!warehouse) throw new HttpError(404, "Warehouse not found.");
  return warehouse;
}

// Sum of capacity of active spaces in a warehouse
export async function assignedCapacity(tx: Tx, warehouseId: string, excludeSpaceId?: string) {
  const [r] = await tx
    .select({ total: sql<string>`coalesce(sum(${storageSpaces.capacity}), 0)` })
    .from(storageSpaces)
    .where(
      and(
        eq(storageSpaces.warehouseId, warehouseId),
        eq(storageSpaces.isActive, true),
        excludeSpaceId ? ne(storageSpaces.id, excludeSpaceId) : undefined
      )
    );
  return num(r.total);
}

async function summaries(id?: string) {
  const filter = id ? sql`where w.id = ${id}` : sql``;
  const { rows } = await db.execute(sql`
    select w.id, w.name, w.location, w.capacity, w.is_active as "isActive",
      coalesce((select sum(s.capacity) from storage_spaces s
                where s.warehouse_id = w.id and s.is_active), 0) as "spacesCapacity",
      coalesce((select sum(a.quantity) from allocations a
                join storage_spaces s on s.id = a.space_id
                where s.warehouse_id = w.id), 0) as "used"
    from warehouses w
    ${filter}
    order by w.name
  `);

  return rows.map((r) => {
    const capacity = num(r.capacity);
    const spaces = num(r.spacesCapacity);
    const used = num(r.used);

    return {
      id: r.id as string,
      name: r.name as string,
      location: (r.location as string | null) ?? null,
      isActive: r.isActive as boolean,
      capacity,
      unassignedCapacity: capacity - spaces,
      usedCapacity: used,
      availableCapacity: spaces - used,
    };
  });
}

export const listWarehouses = () => summaries();

export async function getWarehouse(id: string) {
  const [warehouse] = await summaries(id);
  if (!warehouse) throw new HttpError(404, "Warehouse not found.");

  const { rows } = await db.execute(sql`
    select s.id, s.code, s.capacity, s.space_type as "spaceType",
      s.is_active as "isActive", coalesce(sum(a.quantity), 0) as used
    from storage_spaces s
    left join allocations a on a.space_id = s.id
    where s.warehouse_id = ${id}
    group by s.id
    order by s.code
  `);

  const spaces = rows.map((r) => ({
    id: r.id as string,
    code: r.code as string,
    spaceType: r.spaceType as string,
    isActive: r.isActive as boolean,
    capacity: num(r.capacity),
    usedCapacity: num(r.used),
    availableCapacity: num(r.capacity) - num(r.used),
  }));

  return { ...warehouse, spaces };
}

export async function createWarehouse(input: WarehouseCreate) {
  const [warehouse] = await db
    .insert(warehouses)
    .values({ name: input.name, location: input.location ?? null, capacity: input.capacity })
    .returning();
  return warehouse;
}

export async function updateWarehouse(id: string, input: WarehouseUpdate) {
  return db.transaction(async (tx) => {
    await lockWarehouse(tx, id);

    if (input.capacity !== undefined) {
      const assigned = await assignedCapacity(tx, id);
      if (input.capacity < assigned) {
        throw new HttpError(
          409,
          `Capacity cannot be lower than ${assigned} units, which are already assigned to storage spaces.`
        );
      }
    }

    const [warehouse] = await tx
      .update(warehouses)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(warehouses.id, id))
      .returning();
    return warehouse;
  });
}

export async function deleteWarehouse(id: string) {
  await db.transaction(async (tx) => {
    const warehouse = await lockWarehouse(tx, id);

    const spaceIds = tx
      .select({ id: storageSpaces.id })
      .from(storageSpaces)
      .where(eq(storageSpaces.warehouseId, id));

    const { rows } = await tx.execute(sql`
      select coalesce(sum(a.quantity), 0) as used
      from allocations a join storage_spaces s on s.id = a.space_id
      where s.warehouse_id = ${id}
    `);

    const used = num(rows[0]?.used);

    if (used > 0) {
      throw new HttpError(
        409,
        `This warehouse still has ${used} units stored. Move the stock first${warehouse.isActive ? ", or make the warehouse inactive" : ""}.`
      );
    }

    const [history] = await tx
      .select({ n: count() })
      .from(stockMovements)
      .where(
        or(
          inArray(stockMovements.fromSpaceId, spaceIds),
          inArray(stockMovements.toSpaceId, spaceIds)
        )
      );
      
    if (history.n > 0) {
      throw new HttpError(
        409,
        `This warehouse has stock history and cannot be deleted.${warehouse.isActive ? " Make it inactive instead." : ""}`
      );
    }

    await tx.delete(storageSpaces).where(eq(storageSpaces.warehouseId, id));
    await tx.delete(warehouses).where(eq(warehouses.id, id));
  });
}