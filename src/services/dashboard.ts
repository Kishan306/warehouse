import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { items } from "@/db/schema";
import { listSpaces } from "./spaces";
import { listWarehouses } from "./warehouses";

const LOW_SPACE_RATIO = 0.9;

// Share of the room in spaces that is already used (0 when there are no spaces).
const usedRatio = (used: number, available: number) => (used + available > 0 ? used / (used + available) : 0);

export async function getDashboard() {
  const [warehouses, spaces, [itemCount]] = await Promise.all([
    listWarehouses(),
    listSpaces(),
    db.select({ total: count() }).from(items).where(eq(items.isActive, true)),
  ]);
  const activeWarehouses = warehouses.filter((warehouse) => warehouse.isActive);
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

  return {
    totalCapacity: sum(activeWarehouses.map((warehouse) => warehouse.capacity)),
    usedCapacity: sum(activeWarehouses.map((warehouse) => warehouse.usedCapacity)),
    availableCapacity: sum(activeWarehouses.map((warehouse) => warehouse.availableCapacity)),
    warehouseCount: activeWarehouses.length,
    itemCount: itemCount.total,
    lowSpaceWarehouses: activeWarehouses.filter(
      (warehouse) => usedRatio(warehouse.usedCapacity, warehouse.availableCapacity) > LOW_SPACE_RATIO
    ),
    lowSpaceSpaces: spaces.filter(
      (space) => usedRatio(space.usedCapacity, space.capacity - space.usedCapacity) > LOW_SPACE_RATIO
    ),
  };
}
