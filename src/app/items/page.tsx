import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { SplitBadge, StatusBadge } from "@/components/badges";
import { requirePageUser } from "@/lib/guards";
import { listItems } from "@/services/items";
import { AddItemForm } from "./add-item-form";

export default function ItemsPage(props: PageProps<"/items">) {
  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Items</h1>
      <Suspense fallback={<p className="text-sm text-gray-500">Loading...</p>}>
        <ItemList searchParams={props.searchParams} />
      </Suspense>
      <AddItemForm />
    </div>
  );
}

async function ItemList({ searchParams }: { searchParams: PageProps<"/items">["searchParams"] }) {
  await requirePageUser();
  const { q, includeInactive } = await searchParams;
  const search = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const showRemoved = includeInactive === "true";
  const items = await listItems({ q: search || undefined, includeInactive: showRemoved });

  return (
    <div className="space-y-3">
      <Form action="/items" className="flex flex-wrap items-center gap-3">
        <input
          name="q"
          defaultValue={search}
          placeholder="Search by name or SKU"
          aria-label="Search items"
          className="input max-w-xs"
        />
        <label className="flex items-center gap-2 text-sm">
          <input name="includeInactive" type="checkbox" value="true" defaultChecked={showRemoved} />
          Show removed items
        </label>
        <button type="submit" className="btn">
          Search
        </button>
      </Form>

      {items.length === 0 ? (
        <p className="text-sm text-gray-500">No items found.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>SKU</th>
                <th>Name</th>
                <th>Space type</th>
                <th>Quantity</th>
                <th>Stored in</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="font-mono text-xs">{item.sku}</td>
                  <td>
                    <Link href={`/items/${item.id}`} className="font-medium underline-offset-2 hover:underline">
                      {item.name}
                    </Link>
                  </td>
                  <td>{item.requiredSpaceType}</td>
                  <td>{item.totalQuantity}</td>
                  <td>
                    <div className="space-y-1">
                      {item.locations.length === 0 && <span className="text-gray-400">Not stored</span>}
                      {item.locations.map((location) => (
                        <p key={location.storageSpaceId} className="whitespace-nowrap text-xs text-gray-600">
                          {location.warehouseName} / {location.storageSpaceCode}: {location.quantity}
                        </p>
                      ))}
                      <SplitBadge places={item.locations.length} />
                    </div>
                  </td>
                  <td>
                    <StatusBadge isActive={item.isActive} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
