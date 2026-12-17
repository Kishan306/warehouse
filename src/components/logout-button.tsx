"use client";

import { useRouter } from "next/navigation";
import { callApi } from "@/lib/api-client";

export function LogoutButton() {
  const router = useRouter();

  async function logout() {
    await callApi("POST", "/api/auth/logout");
    router.push("/login");
    router.refresh();
  }

  return (
    <button type="button" className="btn" onClick={logout}>
      Log out
    </button>
  );
}
