// A labelled form control with its error text below it.
export function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string[];
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1 text-sm">
      <span className="font-medium text-gray-700">{label}</span>
      {children}
      {error?.[0] && <span className="block text-xs text-red-600">{error[0]}</span>}
    </label>
  );
}
