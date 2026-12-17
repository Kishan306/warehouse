import { Suspense } from "react";
import { requirePageUser } from "@/lib/guards";
import { listItems } from "@/services/items";
import { listSpaces } from "@/services/spaces";
import { listWarehouses } from "@/services/warehouses";
import { AllocateForm } from "./allocate-form";

export default function AllocatePage(props: PageProps<"/allocate">) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Allocate stock</h1>
        <p className="text-sm text-gray-500">Add units of an item to storage spaces.</p>
      </div>
      <Suspense fallback={<p className="text-sm text-gray-500">Loading...</p>}>
        <AllocateContent searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function AllocateContent({ searchParams }: { searchParams: PageProps<"/allocate">["searchParams"] }) {
  await requirePageUser();
  const [{ itemId }, items, warehouses, spaces] = await Promise.all([
    searchParams,
    listItems({ includeInactive: false }),
    listWarehouses(),
    listSpaces(),
  ]);

  if (items.length === 0) {
    return <p className="text-sm text-gray-500">There are no items yet. Add an item first.</p>;
  }

  return (
    <AllocateForm
      items={items}
      warehouses={warehouses.filter((warehouse) => warehouse.isActive)}
      spaces={spaces}
      initialItemId={typeof itemId === "string" ? itemId : undefined}
    />
  );
}
