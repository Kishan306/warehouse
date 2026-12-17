"use client";

import { useRouter } from "next/navigation";
import { ConfirmButton } from "@/components/confirm-button";
import { Field } from "@/components/field";
import { useToast } from "@/components/toast";
import { callApi } from "@/lib/api-client";
import { useApiForm } from "@/lib/use-api-form";
import { warehouseUpdateSchema } from "@/lib/validation/warehouse";

type Warehouse = { id: string; name: string; location: string | null; capacity: number; isActive: boolean };

export function WarehouseEditForm({ warehouse, canDelete }: { warehouse: Warehouse; canDelete: boolean }) {
  const { fields, isSaving, submit } = useApiForm();
  const router = useRouter();
  const showToast = useToast();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const values = {
      name: formData.get("name"),
      location: formData.get("location") || null,
      capacity: Number(formData.get("capacity")),
      isActive: formData.get("isActive") === "on",
    };
    await submit(warehouseUpdateSchema, values, {
      method: "PATCH",
      path: `/api/warehouses/${warehouse.id}`,
      success: "Warehouse saved.",
    });
  }

  async function deleteWarehouse() {
    const result = await callApi("DELETE", `/api/warehouses/${warehouse.id}`);
    if (!result.ok) return showToast(result.error, "error");
    showToast("Warehouse deleted.");
    router.push("/warehouses");
  }

  return (
    <section className="card space-y-4">
      <h2 className="font-medium">Edit warehouse</h2>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Name" error={fields?.name}>
            <input name="name" defaultValue={warehouse.name} className="input" aria-invalid={!!fields?.name} />
          </Field>
          <Field label="Location" error={fields?.location}>
            <input
              name="location"
              defaultValue={warehouse.location ?? ""}
              className="input"
              aria-invalid={!!fields?.location}
            />
          </Field>
          <Field label="Capacity (units)" error={fields?.capacity}>
            <input
              name="capacity"
              type="number"
              min={1}
              defaultValue={warehouse.capacity}
              className="input"
              aria-invalid={!!fields?.capacity}
            />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input name="isActive" type="checkbox" defaultChecked={warehouse.isActive} />
          Active (inactive warehouses keep their stock and history, but take no new stock)
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn-primary" disabled={isSaving}>
            {isSaving ? "Saving..." : "Save changes"}
          </button>
          {canDelete && (
            <ConfirmButton
              label="Delete warehouse"
              title={`Delete "${warehouse.name}"?`}
              message="This cannot be undone. A warehouse with stock or stock history cannot be deleted. Make it inactive instead."
              onConfirm={deleteWarehouse}
            />
          )}
        </div>
      </form>
    </section>
  );
}
