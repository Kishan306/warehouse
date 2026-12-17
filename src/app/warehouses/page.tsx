import Link from "next/link";
import { Suspense } from "react";
import { StatusBadge } from "@/components/badges";
import { CapacityBar } from "@/components/capacity-bar";
import { requirePageUser } from "@/lib/guards";
import { listWarehouses } from "@/services/warehouses";
import { AddWarehouseForm } from "./add-warehouse-form";

export default function WarehousesPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Warehouses</h1>
      <Suspense fallback={<p className="text-sm text-gray-500">Loading...</p>}>
        <WarehouseList />
      </Suspense>
      <AddWarehouseForm />
    </div>
  );
}

async function WarehouseList() {
  await requirePageUser();
  const warehouses = await listWarehouses();

  if (warehouses.length === 0) {
    return <p className="text-sm text-gray-500">No warehouses yet. Add your first one below.</p>;
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {warehouses.map((warehouse) => (
        <Link key={warehouse.id} href={`/warehouses/${warehouse.id}`} className="card space-y-3 hover:border-gray-400">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-medium">{warehouse.name}</p>
              <p className="text-sm text-gray-500">{warehouse.location || "No location"}</p>
            </div>
            <StatusBadge isActive={warehouse.isActive} />
          </div>
          <CapacityBar
            capacity={warehouse.capacity}
            used={warehouse.usedCapacity}
            available={warehouse.availableCapacity}
            unassigned={warehouse.unassignedCapacity}
          />
        </Link>
      ))}
    </div>
  );
}
