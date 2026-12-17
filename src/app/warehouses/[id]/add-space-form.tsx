"use client";

import { Field } from "@/components/field";
import { useApiForm } from "@/lib/use-api-form";
import { spaceCreateSchema } from "@/lib/validation/warehouse";

export function AddSpaceForm({ warehouseId, unassignedCapacity }: { warehouseId: string; unassignedCapacity: number }) {
  const { fields, isSaving, submit } = useApiForm();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const values = {
      code: formData.get("code"),
      capacity: Number(formData.get("capacity")),
      spaceType: formData.get("spaceType") || undefined,
    };
    const result = await submit(spaceCreateSchema, values, {
      method: "POST",
      path: `/api/warehouses/${warehouseId}/spaces`,
      success: "Storage space added.",
    });
    if (result) form.reset();
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="card space-y-4">
      <div>
        <h3 className="font-medium">Add storage space</h3>
        <p className="text-sm text-gray-500">{unassignedCapacity} units of this warehouse are not in any space yet.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Code" error={fields?.code}>
          <input name="code" placeholder="A-01" className="input" aria-invalid={!!fields?.code} />
        </Field>
        <Field label="Capacity (units)" error={fields?.capacity}>
          <input name="capacity" type="number" min={1} className="input" aria-invalid={!!fields?.capacity} />
        </Field>
        <Field label="Type" error={fields?.spaceType}>
          <input name="spaceType" placeholder="general" className="input" aria-invalid={!!fields?.spaceType} />
        </Field>
      </div>
      <button type="submit" className="btn-primary" disabled={isSaving}>
        {isSaving ? "Saving..." : "Add space"}
      </button>
    </form>
  );
}
