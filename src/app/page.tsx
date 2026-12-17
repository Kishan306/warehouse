import Link from "next/link";
import { Suspense } from "react";
import { requirePageUser } from "@/lib/guards";
import { getDashboard } from "@/services/dashboard";

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Dashboard</h1>
      <Suspense fallback={<p className="text-sm text-gray-500">Loading...</p>}>
        <Dashboard />
      </Suspense>
    </div>
  );
}

async function Dashboard() {
  await requirePageUser();
  const summary = await getDashboard();

  const cards = [
    { label: "Total capacity", value: summary.totalCapacity },
    { label: "Used", value: summary.usedCapacity },
    { label: "Free in spaces", value: summary.availableCapacity },
    { label: "Active warehouses", value: summary.warehouseCount },
    { label: "Items", value: summary.itemCount },
  ];
  const hasAlerts = summary.lowSpaceWarehouses.length + summary.lowSpaceSpaces.length > 0;

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {cards.map((card) => (
          <div key={card.label} className="card">
            <p className="text-sm text-gray-500">{card.label}</p>
            <p className="mt-1 text-2xl font-semibold">{card.value}</p>
          </div>
        ))}
      </div>

      <section className="space-y-3">
        <h2 className="font-medium">Low space (more than 90% used)</h2>
        {!hasAlerts ? (
          <p className="text-sm text-gray-500">No warehouse or space is nearly full.</p>
        ) : (
          <ul className="card space-y-2 text-sm">
            {summary.lowSpaceWarehouses.map((warehouse) => (
              <li key={warehouse.id}>
                Warehouse{" "}
                <Link href={`/warehouses/${warehouse.id}`} className="font-medium hover:underline">
                  {warehouse.name}
                </Link>{" "}
                has only {warehouse.availableCapacity} free units left in its spaces.
              </li>
            ))}
            {summary.lowSpaceSpaces.map((space) => (
              <li key={space.id}>
                Space{" "}
                <Link href={`/warehouses/${space.warehouseId}`} className="font-medium hover:underline">
                  {space.warehouseName} / {space.code}
                </Link>{" "}
                has only {space.capacity - space.usedCapacity} free units left.
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
