"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { StatusBadge } from "@/components/badges";
import { CapacityBar } from "@/components/capacity-bar";
import { ConfirmButton } from "@/components/confirm-button";
import { Field } from "@/components/field";
import { useToast } from "@/components/toast";
import { callApi } from "@/lib/api-client";
import { useApiForm } from "@/lib/use-api-form";
import { spaceUpdateSchema } from "@/lib/validation/warehouse";

type Space = {
  id: string;
  code: string;
  spaceType: string;
  isActive: boolean;
  capacity: number;
  usedCapacity: number;
  availableCapacity: number;
};

// One row of the spaces table. "Edit" swaps the row for a small form.
export function SpaceRow({ space }: { space: Space }) {
  const [isEditing, setIsEditing] = useState(false);
  const { fields, isSaving, submit } = useApiForm();
  const router = useRouter();
  const showToast = useToast();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const values = {
      code: formData.get("code"),
      capacity: Number(formData.get("capacity")),
      spaceType: formData.get("spaceType"),
      isActive: formData.get("isActive") === "on",
    };
    const result = await submit(spaceUpdateSchema, values, {
      method: "PATCH",
      path: `/api/spaces/${space.id}`,
      success: "Storage space saved.",
    });
    if (result) setIsEditing(false);
  }

  async function deleteSpace() {
    const result = await callApi("DELETE", `/api/spaces/${space.id}`);
    if (!result.ok) return showToast(result.error, "error");
    showToast("Storage space deleted.");
    router.refresh();
  }

  if (isEditing) {
    return (
      <tr>
        <td colSpan={5}>
          <form onSubmit={handleSubmit} noValidate className="space-y-3 py-2">
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Code" error={fields?.code}>
                <input name="code" defaultValue={space.code} className="input" />
              </Field>
              <Field label="Type" error={fields?.spaceType}>
                <input name="spaceType" defaultValue={space.spaceType} className="input" />
              </Field>
              <Field label="Capacity (units)" error={fields?.capacity}>
                <input name="capacity" type="number" min={1} defaultValue={space.capacity} className="input" />
              </Field>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input name="isActive" type="checkbox" defaultChecked={space.isActive} />
              Active
            </label>
            <div className="flex gap-2">
              <button type="submit" className="btn-primary" disabled={isSaving}>
                {isSaving ? "Saving..." : "Save"}
              </button>
              <button type="button" className="btn" onClick={() => setIsEditing(false)}>
                Cancel
              </button>
            </div>
          </form>
        </td>
      </tr>
    );
  }

  return (
    <tr>
      <td className="font-medium">{space.code}</td>
      <td>{space.spaceType}</td>
      <td>
        <CapacityBar capacity={space.capacity} used={space.usedCapacity} available={space.availableCapacity} />
      </td>
      <td>
        <StatusBadge isActive={space.isActive} />
      </td>
      <td>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn" onClick={() => setIsEditing(true)}>
            Edit
          </button>
          <ConfirmButton
            label="Delete"
            title={`Delete space ${space.code}?`}
            message="A space with stock or stock history cannot be deleted. Make it inactive instead."
            onConfirm={deleteSpace}
          />
        </div>
      </td>
    </tr>
  );
}
