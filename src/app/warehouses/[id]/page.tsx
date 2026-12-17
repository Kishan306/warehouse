import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { StatusBadge } from "@/components/badges";
import { CapacityBar } from "@/components/capacity-bar";
import { HttpError, requirePageUser } from "@/lib/guards";
import { idSchema } from "@/lib/validation/warehouse";
import { getWarehouse } from "@/services/warehouses";
import { AddSpaceForm } from "./add-space-form";
import { SpaceRow } from "./space-row";
import { WarehouseEditForm } from "./warehouse-edit-form";

export default function WarehousePage(props: PageProps<"/warehouses/[id]">) {
  return (
    <div className="space-y-6">
      <Link href="/warehouses" className="text-sm text-gray-500 hover:text-gray-900">
        ← All warehouses
      </Link>
      <Suspense fallback={<p className="text-sm text-gray-500">Loading...</p>}>
        <WarehouseDetails params={props.params} />
      </Suspense>
    </div>
  );
}

async function WarehouseDetails({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();

  const warehouse = await getWarehouse(id).catch((error) => {
    if (error instanceof HttpError && error.status === 404) notFound();
    throw error;
  });

  return (
    <>
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-semibold">{warehouse.name}</h1>
          <StatusBadge isActive={warehouse.isActive} />
        </div>
        <p className="text-sm text-gray-500">{warehouse.location || "No location"}</p>
        {!warehouse.isActive && (
          <p className="rounded-md bg-gray-100 p-3 text-sm text-gray-600">
            This warehouse is inactive. You cannot store new stock here, but its stock and history stay visible.
          </p>
        )}
        <div className="card">
          <CapacityBar
            capacity={warehouse.capacity}
            used={warehouse.usedCapacity}
            available={warehouse.availableCapacity}
            unassigned={warehouse.unassignedCapacity}
          />
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="font-medium">Storage spaces</h2>
        {warehouse.spaces.length === 0 ? (
          <p className="text-sm text-gray-500">No storage spaces yet. Add one below.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Type</th>
                  <th className="min-w-48">Capacity</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {warehouse.spaces.map((space) => (
                  <SpaceRow key={space.id} space={space} />
                ))}
              </tbody>
            </table>
          </div>
        )}
        <AddSpaceForm warehouseId={warehouse.id} unassignedCapacity={warehouse.unassignedCapacity} />
      </section>

      <WarehouseEditForm warehouse={warehouse} canDelete={user.role === "admin"} />
    </>
  );
}
