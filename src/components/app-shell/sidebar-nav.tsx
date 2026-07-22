"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { NAV_ITEMS, ADMIN_NAV_ITEMS, type NavItem } from "./nav-config";
import type { OrgRole } from "@/lib/types/domain";

function NavList({ items }: { items: NavItem[] }) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-0.5">
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(item.href + "/");
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
            )}
          >
            <Icon className="h-4 w-4" strokeWidth={1.75} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

// Icon components (functions) can't be serialized across the server/client
// boundary, so the nav config is imported and filtered here in the client
// component rather than being computed server-side and passed as a prop.
export function SidebarNav({ role }: { role: OrgRole }) {
  return <NavList items={NAV_ITEMS.filter((i) => i.roles.includes(role))} />;
}

export function AdminSidebarNav({ role }: { role: OrgRole }) {
  return <NavList items={ADMIN_NAV_ITEMS.filter((i) => i.roles.includes(role))} />;
}
