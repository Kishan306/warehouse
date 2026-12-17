import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SplitBadge, StatusBadge } from "@/components/badges";
import { HttpError, requirePageUser } from "@/lib/guards";
import { idSchema } from "@/lib/validation/warehouse";
import { getItem } from "@/services/items";
import { listSpaces } from "@/services/spaces";
import { ItemEditForm } from "./item-edit-form";
import { MoveForm } from "./move-form";

export default function ItemPage(props: PageProps<"/items/[id]">) {
  return (
    <div className="space-y-6">
      <Link href="/items" className="text-sm text-gray-500 hover:text-gray-900">
        ← All items
      </Link>
      <Suspense fallback={<p className="text-sm text-gray-500">Loading...</p>}>
        <ItemDetails params={props.params} />
      </Suspense>
    </div>
  );
}

async function ItemDetails({ params }: { params: Promise<{ id: string }> }) {
  await requirePageUser();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();

  const [item, spaces] = await Promise.all([
    getItem(id).catch((error) => {
      if (error instanceof HttpError && error.status === 404) notFound();
      throw error;
    }),
    listSpaces(),
  ]);
  const matchingSpaces = spaces.filter((space) => space.spaceType === item.requiredSpaceType);

  return (
    <>
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-semibold">{item.name}</h1>
          <StatusBadge isActive={item.isActive} />
          <SplitBadge places={item.locations.length} />
        </div>
        <p className="text-sm text-gray-500">
          SKU <span className="font-mono">{item.sku}</span> · needs “{item.requiredSpaceType}” spaces ·{" "}
          {item.totalQuantity} units in stock
        </p>
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-medium">Where it is stored</h2>
          {item.isActive && (
            <Link href={`/allocate?itemId=${item.id}`} className="btn-primary">
              Allocate stock
            </Link>
          )}
        </div>
        {item.locations.length === 0 ? (
          <p className="text-sm text-gray-500">This item has no stock yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Warehouse</th>
                  <th>Space</th>
                  <th>Quantity</th>
                </tr>
              </thead>
              <tbody>
                {item.locations.map((location) => (
                  <tr key={location.storageSpaceId}>
                    <td>
                      <Link href={`/warehouses/${location.warehouseId}`} className="hover:underline">
                        {location.warehouseName}
                      </Link>
                    </td>
                    <td>{location.storageSpaceCode}</td>
                    <td>{location.quantity}</td>
                  </tr>
                ))}
                <tr className="font-medium">
                  <td colSpan={2}>Total</td>
                  <td>{item.totalQuantity}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </section>

      {item.isActive && item.locations.length > 0 && (
        <MoveForm itemId={item.id} locations={item.locations} spaces={matchingSpaces} />
      )}

      <ItemEditForm item={item} />
    </>
  );
}
