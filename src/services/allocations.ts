import { allocations, items, stockMovements, storageSpaces, warehouses } from "@/db/schema";
import { Tx } from "./warehouses";
import { and, eq, inArray, sql } from "drizzle-orm";
import { HttpError } from "@/lib/guards";
import { AllocateInput, MoveInput } from "@/lib/validation/allocation";
import { db } from "@/db";
import { getItem } from "./items";

type ItemRow = typeof items.$inferSelect

type SpaceInfo = {
  id: string;
  code: string;
  capacity: number;
  spaceType: string;
  isActive: boolean;
  warehouseId: string;
  warehouseName: string;
  warehouseIsActive: boolean;
}

type PlannedAllocation = {
  storageSpaceId: string;
  storageSpaceCode: string;
  warehouseName: string;
  quantity: number;
}

const spaceColumns = {
  id: storageSpaces.id,
  code: storageSpaces.code,
  capacity: storageSpaces.capacity,
  spaceType: storageSpaces.spaceType,
  isActive: storageSpaces.isActive,
  warehouseId: storageSpaces.warehouseId,
  warehouseName: warehouses.name,
  warehouseIsActive: warehouses.isActive,
}

async function lockItem(tx: Tx, itemId: string) {
  const [item] = await tx
    .select()
    .from(items)
    .where(eq(items.id, itemId))
    .for("update")

  if (!item) throw new HttpError(404, "Item not found.")
  if (!item.isActive) throw new HttpError(409, "This item was removed. Restore it before using it.")
  return item;
}

async function lockSpacesById(tx: Tx, storageSpaceIds: string[]) {
  return tx
    .select(spaceColumns)
    .from(storageSpaces)
    .innerJoin(warehouses, eq(warehouses.id, storageSpaces.warehouseId))
    .where(inArray(storageSpaces.id, storageSpaceIds))
    .orderBy(storageSpaces.id)
    .for("update", { of: storageSpaces })
}

async function lockMatchingSpaces(tx: Tx, spaceType: string) {
  return tx
    .select(spaceColumns)
    .from(storageSpaces)
    .innerJoin(warehouses, eq(warehouses.id, storageSpaces.warehouseId))
    .where(
      and(
        eq(storageSpaces.isActive, true),
        eq(warehouses.isActive, true),
        eq(storageSpaces.spaceType, spaceType)
      )
    )
    .orderBy(storageSpaces.id)
    .for("update", { of: storageSpaces });
}

// for each space id, return the id and units stored in that space as map.
async function loadUsedBySpace(tx: Tx, storageSpaceIds: string[]) {
  const usedBySpace = new Map<string, number>();
  if (storageSpaceIds.length === 0) return usedBySpace;

  const usedRows = await tx
    .select({
      storageSpaceId: allocations.spaceId,
      used: sql<string>`sum(${allocations.quantity})`
    })
    .from(allocations)
    .where(inArray(allocations.spaceId, storageSpaceIds))
    .groupBy(allocations.spaceId)

  for (const usedRow of usedRows) {
    usedBySpace.set(usedRow.storageSpaceId, Number(usedRow.used))
  }
  return usedBySpace;
}

function explainUnusable(space: SpaceInfo, item: ItemRow) {
  if (!space.warehouseIsActive) {
    return `Warehouse "${space.warehouseName}" is inactive.`;
  }
  if (!space.isActive) return `Space ${space.code} is inactive.`;
  if (space.spaceType !== item.requiredSpaceType) {
    return `Space ${space.code} is type "${space.spaceType}", but this item needs "${item.requiredSpaceType}".`;
  }
  return null;
}

function toPlanned(space: SpaceInfo, quantity: number): PlannedAllocation {
  return {
    storageSpaceId: space.id,
    storageSpaceCode: space.code,
    warehouseName: space.warehouseName,
    quantity
  }
}

async function addToSpace(tx: Tx, itemId: string, storageSpaceId: string, quantity: number) {
  await tx
    .insert(allocations)
    .values({ itemId, spaceId: storageSpaceId, quantity })
    .onConflictDoUpdate({
      target: [allocations.itemId, allocations.spaceId],
      set: {
        quantity: sql`${allocations.quantity} + ${quantity}`,
        updatedAt: new Date()
      }
    })
}

async function assertItemTotalMatches(tx: Tx, itemId: string) {
  const [allocatedRow] = await tx
    .select({ allocated: sql<string>`coalesce(sum(${allocations.quantity}), 0)` })
    .from(allocations)
    .where(eq(allocations.itemId, itemId))

  const [itemRow] = await tx
    .select({ totalQuantity: items.totalQuantity })
    .from(items)
    .where(eq(items.id, itemId))

  if (Number(allocatedRow.allocated) !== itemRow.totalQuantity) {
    throw new HttpError(500, "Stock details do not match, nothing was saved.")
  }
}

function planAutomatically(params: {
  item: ItemRow;
  candidateSpaces: SpaceInfo[];
  usedBySpace: Map<string, number>;
  quantity: number;
  preferredWarehouseId?: string;
  allowSplit: boolean;
}) {
  const { item, candidateSpaces, usedBySpace, quantity, preferredWarehouseId, allowSplit } = params;

  const spacesWithRoom = candidateSpaces
    .map((space) => ({ space, available: space.capacity - (usedBySpace.get(space.id) ?? 0) }))
    .filter((entry) => entry.available > 0)
    //preferred warehouse, then most free space, then by space code.
    .sort((first, second) => {
      const firstRank = first.space.warehouseId === preferredWarehouseId ? 0 : 1;
      const secondRank = second.space.warehouseId === preferredWarehouseId ? 0 : 1;
      return (
        firstRank - secondRank ||
        second.available - first.available ||
        first.space.code.localeCompare(second.space.code)
      )
    });

  const totalAvailable = spacesWithRoom.reduce((sum, entry) => sum + entry.available, 0)
  if (totalAvailable < quantity) {
    throw new HttpError(
      409,
      `Not enough space for ${quantity} units of "${item.name}". Only ${totalAvailable} free units are available in active "${item.requiredSpaceType}" spaces (${quantity - totalAvailable} short).`
    )
  }

  const singleFit = spacesWithRoom.find((entry) => entry.available >= quantity)
  if (singleFit) return [toPlanned(singleFit.space, quantity)];

  if (!allowSplit) {
    throw new HttpError(
      409,
      `No single space has ${quantity} free units. Allow splitting to spread the stock across spaces.`
    )
  }

  const plan: PlannedAllocation[] = []
  let remaining = quantity;
  for (const entry of spacesWithRoom) {
    if (remaining === 0) break;
    const unitsToStore = Math.min(entry.available, remaining)
    plan.push(toPlanned(entry.space, unitsToStore))
    remaining -= unitsToStore;
  }
  return plan;
}


async function planManually(
  tx: Tx,
  item: ItemRow,
  targets: NonNullable<AllocateInput["targets"]>
) {
  // add the requested units per space, merge repeated targets. s1=200 and s1=200 becomes s1=400.
  const requestedBySpace = new Map<string, number>();
  for (const target of targets) {
    requestedBySpace.set(
      target.storageSpaceId,
      (requestedBySpace.get(target.storageSpaceId) ?? 0) + target.quantity   // add into existing number
    )
  }

  // get the unique ids of spaces that user requested
  const storageSpaceIds = [...requestedBySpace.keys()]

  // lock those space rows so nobody else updates them while this allocation happens.
  const lockedSpaces = await lockSpacesById(tx, storageSpaceIds)

  if (lockedSpaces.length !== storageSpaceIds.length) {
    throw new HttpError(404, "One or more storage spaces were not found.");
  }

  const usedBySpace = await loadUsedBySpace(tx, storageSpaceIds)

  return lockedSpaces.map((space) => {
    const problem = explainUnusable(space, item)
    if (problem) throw new HttpError(409, problem)

    const requested = requestedBySpace.get(space.id) ?? 0;
    const available = space.capacity - (usedBySpace.get(space.id) ?? 0)

    if (requested > available) {
      throw new HttpError(
        409,
        `Space ${space.code} in "${space.warehouseName}" has only ${available} free units, but ${requested} were requested.`
      )
    }
    return toPlanned(space, requested)
  })
}

export async function allocateStock(input: AllocateInput, userId: string) {
  const distribution = await db.transaction(async (tx) => {
    const item = await lockItem(tx, input.itemId)

    let plan: PlannedAllocation[]

    if (input.targets) {
      plan = await planManually(tx, item, input.targets)
    } else {
      const requestedQuantity = input.quantity;
      if (requestedQuantity === undefined) {
        throw new HttpError(400, "Send either quantity or targets.");
      }

      const candidateSpaces = await lockMatchingSpaces(tx, item.requiredSpaceType)
      if (candidateSpaces.length === 0) {
        throw new HttpError(
          409,
          `There is no storage space of type "${item.requiredSpaceType}". Create one first.`
        )
      }

      const usedBySpace = await loadUsedBySpace(tx, candidateSpaces.map((space) => space.id))
      plan = planAutomatically({
        item,
        candidateSpaces,
        usedBySpace,
        quantity: requestedQuantity,
        preferredWarehouseId: input.preferredWarehouseId,
        allowSplit: input.allowSplit
      });
    }
    const totalToStore = plan.reduce((sum, entry) => sum + entry.quantity, 0);
    for (const plannedAllocation of plan) {
      await addToSpace(tx, item.id, plannedAllocation.storageSpaceId, plannedAllocation.quantity)
    }
    await tx.insert(stockMovements).values(
      plan.map((plannedAllocation) => ({
        itemId: item.id,
        fromSpaceId: null,
        toSpaceId: plannedAllocation.storageSpaceId,
        quantity: plannedAllocation.quantity,
        type: "allocate" as const,
        userId
      }))
    )

    await tx.update(items)
      .set({
        totalQuantity: sql`${items.totalQuantity} + ${totalToStore}`,
        updatedAt: new Date()
      })
      .where(eq(items.id, item.id))

    await assertItemTotalMatches(tx, item.id);
    return plan;
  });

  return {
    item: await getItem(input.itemId),
    distribution,
    isSplit: distribution.length > 1,
  }
}

export async function moveStock(input: MoveInput, userId: string) {
  await db.transaction(async (tx) => {
    const item = await lockItem(tx, input.itemId);

    const lockedSpaces = await lockSpacesById(tx, [input.fromStorageSpaceId, input.toStorageSpaceId])

    const sourceSpace = lockedSpaces.find((space) => space.id === input.fromStorageSpaceId);
    const destinationSpace = lockedSpaces.find((space) => space.id === input.toStorageSpaceId);

    if(!sourceSpace || !destinationSpace) {
      throw new HttpError(404, "Storage space not found.")
    }

    const [sourceAllocation] = await tx
      .select()
      .from(allocations)
      .where(
        and(eq(allocations.itemId, item.id), eq(allocations.spaceId, sourceSpace.id))
      )

    const storedInSource = sourceAllocation?.quantity ?? 0;

    if (storedInSource < input.quantity) {
      throw new HttpError(
        409,
        `Only ${storedInSource} units of this item are stored in space ${sourceSpace.code}.`
      )
    }

    const problem = explainUnusable(destinationSpace, item)
    if (problem) throw new HttpError(409, `Cannot move there. ${problem}`)

    const usedBySpace = await loadUsedBySpace(tx, [destinationSpace.id])
    const available = destinationSpace.capacity - (usedBySpace.get(destinationSpace.id) ?? 0)

    if (input.quantity > available) {
      throw new HttpError(
        409,
        `Space ${destinationSpace.code} in warehouse ${destinationSpace.warehouseName} has only ${available} free units. But ${input.quantity} are needed. Move a smaller amount or choose another space.`
      )
    }

    if (storedInSource === input.quantity) {
      await tx
        .delete(allocations)
        .where(eq(allocations.id, sourceAllocation.id));
    } else {
      await tx
        .update(allocations)
        .set({ quantity: sql`${allocations.quantity} - ${input.quantity}`})
        .where(eq(allocations.id, sourceAllocation.id))
    }

    await addToSpace(tx, item.id, destinationSpace.id, input.quantity)

    await tx
      .insert(stockMovements)
      .values({
        itemId: item.id,
        fromSpaceId: sourceSpace.id,
        toSpaceId: destinationSpace.id,
        quantity: input.quantity,
        type: "move",
        userId
      })
  })

  return { item: await getItem(input.itemId)}
}