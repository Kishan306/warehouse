"use client";

import { useState } from "react";
import { StatusBadge } from "@/components/badges";
import { CapacityBar } from "@/components/capacity-bar";
import { ConfirmButton } from "@/components/confirm-button";
import { useToast } from "@/components/toast";
import { callApi } from "@/lib/api-client";
import { useApiForm } from "@/lib/use-api-form";
import { spaceUpdateSchema } from "@/lib/validation/warehouse";
import { useRouter } from "next/navigation";

type Space = {
  id: string;
  code: string;
  spaceType: string;
  isActive: boolean;
  capacity: number;
  usedCapacity: number;
  availableCapacity: number;
};

// One row of the spaces table. "Edit" turns the row into a small form.
export function SpaceRow({ space }: { space: Space }) {
  const [isEditing, setIsEditing] = useState(false);
  const { fields, isSaving, submit } = useApiForm();
  const router = useRouter();
  const showToast = useToast();
  const formId = `space-${space.id}`;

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

  if (!isEditing) {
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

  // The form element sits in the last cell; inputs in other cells join it with the form attribute.
  return (
    <tr className="align-top">
      <td>
        <input form={formId} name="code" defaultValue={space.code} className="input" aria-label="Code" />
        <ErrorText messages={fields?.code} />
      </td>
      <td>
        <input form={formId} name="spaceType" defaultValue={space.spaceType} className="input" aria-label="Type" />
        <ErrorText messages={fields?.spaceType} />
      </td>
      <td>
        <input
          form={formId}
          name="capacity"
          type="number"
          min={1}
          defaultValue={space.capacity}
          className="input"
          aria-label="Capacity"
        />
        <ErrorText messages={fields?.capacity} />
      </td>
      <td>
        <label className="flex items-center gap-2 py-2 text-sm">
          <input form={formId} name="isActive" type="checkbox" defaultChecked={space.isActive} />
          Active
        </label>
      </td>
      <td>
        <form id={formId} onSubmit={handleSubmit} noValidate className="flex justify-end gap-2">
          <button type="button" className="btn" onClick={() => setIsEditing(false)}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={isSaving}>
            Save
          </button>
        </form>
      </td>
    </tr>
  );
}

function ErrorText({ messages }: { messages?: string[] }) {
  return messages?.[0] ? <p className="mt-1 text-xs text-red-600">{messages[0]}</p> : null;
}
