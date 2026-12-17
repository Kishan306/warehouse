"use client";

import { Field } from "@/components/field";
import { useApiForm } from "@/lib/use-api-form";
import { warehouseCreateSchema } from "@/lib/validation/warehouse";

export function AddWarehouseForm() {
  const { fields, isSaving, submit } = useApiForm();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const values = {
      name: formData.get("name"),
      location: formData.get("location") || undefined,
      capacity: Number(formData.get("capacity")),
    };
    const result = await submit(warehouseCreateSchema, values, {
      method: "POST",
      path: "/api/warehouses",
      success: "Warehouse added.",
    });
    if (result) form.reset();
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="card space-y-4">
      <h2 className="font-medium">Add warehouse</h2>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Name" error={fields?.name}>
          <input name="name" className="input" aria-invalid={!!fields?.name} />
        </Field>
        <Field label="Location (optional)" error={fields?.location}>
          <input name="location" className="input" aria-invalid={!!fields?.location} />
        </Field>
        <Field label="Capacity (units)" error={fields?.capacity}>
          <input name="capacity" type="number" min={1} className="input" aria-invalid={!!fields?.capacity} />
        </Field>
      </div>
      <button type="submit" className="btn-primary" disabled={isSaving}>
        {isSaving ? "Saving..." : "Add warehouse"}
      </button>
    </form>
  );
}
