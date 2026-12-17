"use client";

import Link from "next/link";
import { useState } from "react";
import { Field } from "@/components/field";
import { useApiForm } from "@/lib/use-api-form";
import { allocateSchema } from "@/lib/validation/allocation";

type Item = { id: string; sku: string; name: string; requiredSpaceType: string; totalQuantity: number };
type Warehouse = { id: string; name: string; availableCapacity: number };
type Space = { id: string; code: string; spaceType: string; warehouseName: string; capacity: number; usedCapacity: number };
type Distribution = { storageSpaceId: string; storageSpaceCode: string; warehouseName: string; quantity: number };
type AllocateResult = { distribution: Distribution[]; isSplit: boolean };
type Row = { storageSpaceId: string; quantity: string };

const emptyRow: Row = { storageSpaceId: "", quantity: "" };

export function AllocateForm({
  items,
  warehouses,
  spaces,
  initialItemId,
}: {
  items: Item[];
  warehouses: Warehouse[];
  spaces: Space[];
  initialItemId?: string;
}) {
  const { fields, isSaving, submit } = useApiForm();
  const [itemId, setItemId] = useState(
    items.some((item) => item.id === initialItemId) ? initialItemId! : items[0].id
  );
  const [mode, setMode] = useState<"automatic" | "manual">("automatic");
  const [rows, setRows] = useState<Row[]>([emptyRow]);
  const [result, setResult] = useState<AllocateResult | null>(null);

  const item = items.find((candidate) => candidate.id === itemId)!;
  const matchingSpaces = spaces.filter((space) => space.spaceType === item.requiredSpaceType);
  const freeRoom = matchingSpaces.reduce((total, space) => total + space.capacity - space.usedCapacity, 0);

  function updateRow(index: number, change: Partial<Row>) {
    setRows(rows.map((row, rowIndex) => (rowIndex === index ? { ...row, ...change } : row)));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const values =
      mode === "automatic"
        ? {
            itemId,
            quantity: Number(formData.get("quantity")),
            preferredWarehouseId: formData.get("preferredWarehouseId") || undefined,
            allowSplit: formData.get("allowSplit") === "on",
          }
        : {
            itemId,
            targets: rows.map((row) => ({ storageSpaceId: row.storageSpaceId, quantity: Number(row.quantity) })),
          };

    const response = await submit<AllocateResult>(allocateSchema, values, {
      method: "POST",
      path: "/api/allocations",
      success: "Stock allocated.",
    });
    setResult(response);
    if (response) setRows([emptyRow]);
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} noValidate className="card space-y-5">
        <Field label="Item" error={fields?.itemId}>
          <select
            value={itemId}
            onChange={(event) => {
              setItemId(event.target.value);
              setResult(null);
            }}
            className="input"
          >
            {items.map((candidate) => (
              <option key={candidate.id} value={candidate.id}>
                {candidate.sku} · {candidate.name} ({candidate.totalQuantity} in stock)
              </option>
            ))}
          </select>
        </Field>
        <p className="text-sm text-gray-600">
          This item needs “{item.requiredSpaceType}” spaces. They have {freeRoom} free units in total.
        </p>

        <fieldset className="flex gap-4 text-sm">
          <legend className="sr-only">How to allocate</legend>
          {(["automatic", "manual"] as const).map((option) => (
            <label key={option} className="flex items-center gap-2">
              <input type="radio" checked={mode === option} onChange={() => setMode(option)} />
              {option === "automatic" ? "Automatic (the system picks spaces)" : "Manual (you pick spaces)"}
            </label>
          ))}
        </fieldset>

        {mode === "automatic" ? (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Quantity" error={fields?.quantity}>
                <input name="quantity" type="number" min={1} className="input" aria-invalid={!!fields?.quantity} />
              </Field>
              <Field label="Preferred warehouse (optional)" error={fields?.preferredWarehouseId}>
                <select name="preferredWarehouseId" className="input">
                  <option value="">No preference</option>
                  {warehouses.map((warehouse) => (
                    <option key={warehouse.id} value={warehouse.id}>
                      {warehouse.name} ({warehouse.availableCapacity} free)
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input name="allowSplit" type="checkbox" defaultChecked />
              Allow splitting across several spaces if one space is not enough
            </label>
          </div>
        ) : (
          <div className="space-y-3">
            {matchingSpaces.length === 0 && (
              <p className="text-sm text-red-600">There are no active “{item.requiredSpaceType}” spaces.</p>
            )}
            {rows.map((row, index) => (
              <div key={index} className="flex flex-wrap items-end gap-2">
                <Field label={`Space ${index + 1}`}>
                  <select
                    value={row.storageSpaceId}
                    onChange={(event) => updateRow(index, { storageSpaceId: event.target.value })}
                    className="input min-w-64"
                  >
                    <option value="">Choose a space</option>
                    {matchingSpaces.map((space) => (
                      <option key={space.id} value={space.id}>
                        {space.warehouseName} / {space.code} ({space.capacity - space.usedCapacity} free)
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Quantity">
                  <input
                    type="number"
                    min={1}
                    value={row.quantity}
                    onChange={(event) => updateRow(index, { quantity: event.target.value })}
                    className="input w-32"
                  />
                </Field>
                {rows.length > 1 && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setRows(rows.filter((_, rowIndex) => rowIndex !== index))}
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
            {fields?.targets?.[0] && <p className="text-xs text-red-600">{fields.targets[0]}</p>}
            <button type="button" className="btn" onClick={() => setRows([...rows, emptyRow])}>
              Add another space
            </button>
          </div>
        )}

        <button type="submit" className="btn-primary" disabled={isSaving}>
          {isSaving ? "Allocating..." : "Allocate"}
        </button>
      </form>

      {result && (
        <section className="card space-y-3">
          <h2 className="font-medium">
            {result.isSplit
              ? `Done. The stock was split across ${result.distribution.length} places:`
              : "Done. All stock went to one place:"}
          </h2>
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
                {result.distribution.map((entry) => (
                  <tr key={entry.storageSpaceId}>
                    <td>{entry.warehouseName}</td>
                    <td>{entry.storageSpaceCode}</td>
                    <td>{entry.quantity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Link href={`/items/${itemId}`} className="text-sm underline">
            View item
          </Link>
        </section>
      )}
    </div>
  );
}
