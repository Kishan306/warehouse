"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/toast";
import { callApi } from "@/lib/api-client";

type User = { id: string; name: string; email: string; role: "admin" | "staff"; isActive: boolean };

export function UserRow({ user, isCurrentUser }: { user: User; isCurrentUser: boolean }) {
  const router = useRouter();
  const showToast = useToast();
  const [isSaving, setIsSaving] = useState(false);

  async function update(change: Partial<Pick<User, "role" | "isActive">>) {
    setIsSaving(true);
    const result = await callApi("PATCH", `/api/users/${user.id}`, change);
    setIsSaving(false);
    if (!result.ok) return showToast(result.error, "error");
    showToast(`${user.name} updated.`);
    router.refresh();
  }

  // Your own row is read-only: you cannot change your own role or deactivate yourself.
  const isLocked = isCurrentUser || isSaving;

  return (
    <tr>
      <td>
        {user.name} {isCurrentUser && <span className="text-gray-400">(you)</span>}
      </td>
      <td>{user.email}</td>
      <td>
        <select
          value={user.role}
          disabled={isLocked}
          onChange={(event) => update({ role: event.target.value as User["role"] })}
          aria-label={`Role of ${user.name}`}
          className="input w-28"
        >
          <option value="staff">Staff</option>
          <option value="admin">Admin</option>
        </select>
      </td>
      <td>
        <input
          type="checkbox"
          checked={user.isActive}
          disabled={isLocked}
          onChange={(event) => update({ isActive: event.target.checked })}
          aria-label={`${user.name} is active`}
        />
      </td>
    </tr>
  );
}
