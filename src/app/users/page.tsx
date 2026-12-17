import { Suspense } from "react";
import { requirePageUser } from "@/lib/guards";
import { listUsers } from "@/services/users";
import { UserRow } from "./user-row";

export default function UsersPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Users</h1>
        <p className="text-sm text-gray-500">
          Admins can do everything. Staff cannot delete warehouses or manage users. Role changes apply after the
          user logs in again.
        </p>
      </div>
      <Suspense fallback={<p className="text-sm text-gray-500">Loading...</p>}>
        <UserList />
      </Suspense>
    </div>
  );
}

async function UserList() {
  const currentUser = await requirePageUser({ admin: true });
  const users = await listUsers();

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Role</th>
            <th>Active</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <UserRow key={user.id} user={user} isCurrentUser={user.id === currentUser.id} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
