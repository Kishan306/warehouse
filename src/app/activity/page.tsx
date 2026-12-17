import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { requirePageUser } from "@/lib/guards";
import { movementListQuerySchema } from "@/lib/validation/allocation";
import { listItems } from "@/services/items";
import { listStockMovements } from "@/services/stock-movements";

const PAGE_SIZE = 50;
const typeLabels = { allocate: "Allocated", move: "Moved", remove: "Removed" };

export default function ActivityPage(props: PageProps<"/activity">) {
  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Activity</h1>
      <Suspense fallback={<p className="text-sm text-gray-500">Loading...</p>}>
        <ActivityLog searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function ActivityLog({ searchParams }: { searchParams: PageProps<"/activity">["searchParams"] }) {
  await requirePageUser();
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);

  // Bad filter values in the URL fall back to "no filter".
  const parsed = movementListQuerySchema.safeParse({
    itemId: params.itemId || undefined,
    type: params.type || undefined,
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
  });
  const query = parsed.success ? parsed.data : { limit: PAGE_SIZE, offset: 0 };

  const [movements, items] = await Promise.all([
    listStockMovements(query),
    listItems({ includeInactive: true }),
  ]);

  const pageLink = (target: number) => {
    const linkParams = new URLSearchParams({ page: String(target) });
    if (query.itemId) linkParams.set("itemId", query.itemId);
    if (query.type) linkParams.set("type", query.type);
    return `/activity?${linkParams}`;
  };
  const place = (warehouseName: string | null, spaceCode: string | null) =>
    spaceCode ? `${warehouseName} / ${spaceCode}` : "—";

  return (
    <div className="space-y-4">
      <Form action="/activity" className="flex flex-wrap items-center gap-3">
        <select name="itemId" defaultValue={query.itemId ?? ""} aria-label="Item" className="input max-w-xs">
          <option value="">All items</option>
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.sku} · {item.name}
            </option>
          ))}
        </select>
        <select name="type" defaultValue={query.type ?? ""} aria-label="Type" className="input max-w-40">
          <option value="">All types</option>
          {Object.entries(typeLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <button type="submit" className="btn">
          Filter
        </button>
      </Form>

      {movements.length === 0 ? (
        <p className="text-sm text-gray-500">No stock movements found.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Type</th>
                <th>Item</th>
                <th>From</th>
                <th>To</th>
                <th>Quantity</th>
                <th>User</th>
              </tr>
            </thead>
            <tbody>
              {movements.map((movement) => (
                <tr key={movement.id}>
                  <td className="whitespace-nowrap">{movement.createdAt.toLocaleString("en-GB")}</td>
                  <td>{typeLabels[movement.type]}</td>
                  <td>
                    <Link href={`/items/${movement.itemId}`} className="hover:underline">
                      {movement.itemName}
                    </Link>
                  </td>
                  <td className="whitespace-nowrap">{place(movement.fromWarehouseName, movement.fromSpaceCode)}</td>
                  <td className="whitespace-nowrap">{place(movement.toWarehouseName, movement.toSpaceCode)}</td>
                  <td>{movement.quantity}</td>
                  <td>{movement.userName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex gap-2">
        {page > 1 && (
          <Link href={pageLink(page - 1)} className="btn">
            Previous
          </Link>
        )}
        {movements.length === PAGE_SIZE && (
          <Link href={pageLink(page + 1)} className="btn">
            Next
          </Link>
        )}
      </div>
    </div>
  );
}
