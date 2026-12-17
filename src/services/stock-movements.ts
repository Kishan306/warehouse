import { and, desc, eq, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { items, stockMovements, storageSpaces, users, warehouses } from "@/db/schema";
import type { MovementListQuery } from "@/lib/validation/allocation";

export async function listStockMovements(query: MovementListQuery) {
  const fromSpace = alias(storageSpaces, "from_space");
  const toSpace = alias(storageSpaces, "to_space");
  const fromWarehouse = alias(warehouses, "from_warehouse");
  const toWarehouse = alias(warehouses, "to_warehouse");

  const movements = await db
    .select({
      id: stockMovements.id,
      type: stockMovements.type,
      quantity: stockMovements.quantity,
      createdAt: stockMovements.createdAt,
      itemId: items.id,
      itemName: items.name,
      itemSku: items.sku,
      fromSpaceCode: fromSpace.code,
      fromWarehouseName: fromWarehouse.name,
      toSpaceCode: toSpace.code,
      toWarehouseName: toWarehouse.name,
      userName: users.name,
    })
    .from(stockMovements)
    .innerJoin(items, eq(items.id, stockMovements.itemId))
    .innerJoin(users, eq(users.id, stockMovements.userId))
    .leftJoin(fromSpace, eq(fromSpace.id, stockMovements.fromSpaceId))
    .leftJoin(toSpace, eq(toSpace.id, stockMovements.toSpaceId))
    .leftJoin(fromWarehouse, eq(fromWarehouse.id, fromSpace.warehouseId))
    .leftJoin(toWarehouse, eq(toWarehouse.id, toSpace.warehouseId))
    .where(
      and(
        query.itemId ? eq(stockMovements.itemId, query.itemId) : undefined,
        query.type ? eq(stockMovements.type, query.type) : undefined,
        query.storageSpaceId
          ? or(
              eq(stockMovements.fromSpaceId, query.storageSpaceId),
              eq(stockMovements.toSpaceId, query.storageSpaceId)
            )
          : undefined
      )
    )
    .orderBy(desc(stockMovements.createdAt))
    .limit(query.limit)
    .offset(query.offset);

  return movements;
}