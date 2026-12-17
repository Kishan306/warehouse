import Link from "next/link";
import { requireUser } from "@/lib/guards";
import { LogoutButton } from "./logout-button";

const links = [
  { href: "/", label: "Dashboard" },
  { href: "/warehouses", label: "Warehouses" },
  { href: "/items", label: "Items" },
  { href: "/allocate", label: "Allocate" },
  { href: "/activity", label: "Activity" },
];

export async function NavBar() {
  // Logged-out pages (login, register) show no navigation.
  const user = await requireUser().catch(() => null);
  if (!user) return null;

  const visibleLinks = user.role === "admin" ? [...links, { href: "/users", label: "Users" }] : links;

  return (
    <header className="border-b border-gray-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link href="/" className="font-semibold">
          Warehouse
        </Link>
        <nav className="order-last flex w-full gap-4 overflow-x-auto text-sm text-gray-600 sm:order-none sm:w-auto sm:flex-1">
          {visibleLinks.map((link) => (
            <Link key={link.href} href={link.href} className="whitespace-nowrap hover:text-gray-900">
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <span className="text-gray-600">
            {user.name} <span className="text-gray-400">({user.role})</span>
          </span>
          <LogoutButton />
        </div>
      </div>
    </header>
  );
}
