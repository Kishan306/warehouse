// Shows used, free and (for warehouses) unassigned capacity as one bar.
export function CapacityBar({
  capacity,
  used,
  available,
  unassigned = 0,
}: {
  capacity: number;
  used: number;
  available: number;
  unassigned?: number;
}) {
  const percent = (value: number) => `${capacity > 0 ? (value / capacity) * 100 : 0}%`;
  const isNearlyFull = capacity > 0 && used / capacity > 0.9;

  return (
    <div className="space-y-1">
      <div className="flex h-2 overflow-hidden rounded-full bg-gray-100">
        <div className={isNearlyFull ? "bg-amber-500" : "bg-gray-900"} style={{ width: percent(used) }} />
        <div className="bg-gray-300" style={{ width: percent(available) }} />
      </div>
      <p className="text-xs text-gray-500">
        {used} used · {available} free
        {unassigned > 0 && ` · ${unassigned} not in any space`} · {capacity} total
      </p>
    </div>
  );
}
