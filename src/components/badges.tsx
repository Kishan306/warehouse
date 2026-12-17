export function StatusBadge({ isActive }: { isActive: boolean }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs ${
        isActive ? "bg-green-50 text-green-700" : "bg-gray-100 text-gray-500"
      }`}
    >
      {isActive ? "Active" : "Inactive"}
    </span>
  );
}

export function SplitBadge({ places }: { places: number }) {
  if (places < 2) return null;
  return (
    <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs text-blue-700">
      Split across {places} places
    </span>
  );
}
