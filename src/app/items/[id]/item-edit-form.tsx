"use client";

import { useRouter } from "next/navigation";
import { ConfirmButton } from "@/components/confirm-button";
import { Field } from "@/components/field";
import { useToast } from "@/components/toast";
import { callApi } from "@/lib/api-client";
import { useApiForm } from "@/lib/use-api-form";
import { itemUpdateSchema } from "@/lib/validation/item";

type Item = { id: string; sku: string; name: string; requiredSpaceType: string; totalQuantity: number; isActive: boolean };

export function ItemEditForm({ item }: { item: Item }) {
  const { fields, isSaving, submit } = useApiForm();
  const router = useRouter();
  const showToast = useToast();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const values = {
      sku: formData.get("sku"),
      name: formData.get("name"),
      requiredSpaceType: formData.get("requiredSpaceType"),
    };
    await submit(itemUpdateSchema, values, { method: "PATCH", path: `/api/items/${item.id}`, success: "Item saved." });
  }

  async function removeItem() {
    const result = await callApi("DELETE", `/api/items/${item.id}`);
    if (!result.ok) return showToast(result.error, "error");
    showToast("Item removed from inventory.");
    router.refresh();
  }

  async function restoreItem() {
    await submit(itemUpdateSchema, { isActive: true }, {
      method: "PATCH",
      path: `/api/items/${item.id}`,
      success: "Item restored.",
    });
  }

  return (
    <section className="card space-y-4">
      <h2 className="font-medium">Edit item</h2>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="SKU" error={fields?.sku}>
            <input name="sku" defaultValue={item.sku} className="input" aria-invalid={!!fields?.sku} />
          </Field>
          <Field label="Name" error={fields?.name}>
            <input name="name" defaultValue={item.name} className="input" aria-invalid={!!fields?.name} />
          </Field>
          <Field label="Needs space type" error={fields?.requiredSpaceType}>
            <input
              name="requiredSpaceType"
              defaultValue={item.requiredSpaceType}
              className="input"
              aria-invalid={!!fields?.requiredSpaceType}
            />
          </Field>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn-primary" disabled={isSaving}>
            {isSaving ? "Saving..." : "Save changes"}
          </button>
          {item.isActive ? (
            <ConfirmButton
              label="Remove from inventory"
              title={`Remove "${item.name}"?`}
              message={`All ${item.totalQuantity} units will be taken out of their spaces. The item and its history stay visible, and you can restore it later.`}
              onConfirm={removeItem}
            />
          ) : (
            <button type="button" className="btn" disabled={isSaving} onClick={restoreItem}>
              Restore item
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
