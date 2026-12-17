"use client";

import { useState } from "react";
import { Field } from "@/components/field";
import { useApiForm } from "@/lib/use-api-form";
import { moveSchema } from "@/lib/validation/allocation";

type Location = { storageSpaceId: string; storageSpaceCode: string; warehouseName: string; quantity: number };
type Space = { id: string; code: string; warehouseName: string; capacity: number; usedCapacity: number };

export function MoveForm({ itemId, locations, spaces }: { itemId: string; locations: Location[]; spaces: Space[] }) {
  const { fields, isSaving, submit } = useApiForm();
  const [fromId, setFromId] = useState(locations[0].storageSpaceId);
  const [toId, setToId] = useState("");

  // Fall back to the first location if the chosen one was emptied by a move.
  const source = locations.find((location) => location.storageSpaceId === fromId) ?? locations[0];
  const destination = spaces.find((space) => space.id === toId);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = {
      itemId,
      fromStorageSpaceId: source.storageSpaceId,
      toStorageSpaceId: toId,
      quantity: Number(new FormData(form).get("quantity")),
    };
    const result = await submit(moveSchema, values, {
      method: "POST",
      path: "/api/allocations/move",
      success: "Stock moved.",
    });
    if (result) {
      form.reset();
      setToId("");
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="card space-y-4">
      <h2 className="font-medium">Move stock</h2>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="From" error={fields?.fromStorageSpaceId}>
          <select value={source.storageSpaceId} onChange={(event) => setFromId(event.target.value)} className="input">
            {locations.map((location) => (
              <option key={location.storageSpaceId} value={location.storageSpaceId}>
                {location.warehouseName} / {location.storageSpaceCode} ({location.quantity} stored)
              </option>
            ))}
          </select>
        </Field>
        <Field label="To" error={fields?.toStorageSpaceId}>
          <select
            value={toId}
            onChange={(event) => setToId(event.target.value)}
            className="input"
            aria-invalid={!!fields?.toStorageSpaceId}
          >
            <option value="">Choose a space</option>
            {spaces
              .filter((space) => space.id !== source.storageSpaceId)
              .map((space) => (
                <option key={space.id} value={space.id}>
                  {space.warehouseName} / {space.code} ({space.capacity - space.usedCapacity} free)
                </option>
              ))}
          </select>
        </Field>
        <Field label="Quantity" error={fields?.quantity}>
          <input
            name="quantity"
            type="number"
            min={1}
            max={source.quantity}
            className="input"
            aria-invalid={!!fields?.quantity}
          />
        </Field>
      </div>
      {destination && (
        <p className="text-sm text-gray-600">
          {destination.code} has room for {destination.capacity - destination.usedCapacity} more units.
        </p>
      )}
      <button type="submit" className="btn-primary" disabled={isSaving}>
        {isSaving ? "Moving..." : "Move stock"}
      </button>
    </form>
  );
}
