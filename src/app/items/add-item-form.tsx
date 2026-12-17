"use client";

import { Field } from "@/components/field";
import { useApiForm } from "@/lib/use-api-form";
import { itemCreateSchema } from "@/lib/validation/item";

export function AddItemForm() {
  const { fields, isSaving, submit } = useApiForm();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const values = {
      sku: formData.get("sku"),
      name: formData.get("name"),
      requiredSpaceType: formData.get("requiredSpaceType") || undefined,
    };
    const result = await submit(itemCreateSchema, values, {
      method: "POST",
      path: "/api/items",
      success: "Item added. You can now allocate stock to it.",
    });
    if (result) form.reset();
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="card space-y-4">
      <h2 className="font-medium">Add item</h2>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="SKU" error={fields?.sku}>
          <input name="sku" className="input" aria-invalid={!!fields?.sku} />
        </Field>
        <Field label="Name" error={fields?.name}>
          <input name="name" className="input" aria-invalid={!!fields?.name} />
        </Field>
        <Field label="Needs space type" error={fields?.requiredSpaceType}>
          <input name="requiredSpaceType" placeholder="general" className="input" aria-invalid={!!fields?.requiredSpaceType} />
        </Field>
      </div>
      <button type="submit" className="btn-primary" disabled={isSaving}>
        {isSaving ? "Saving..." : "Add item"}
      </button>
    </form>
  );
}
