import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUserContext } from "@/lib/auth/current-user";
import { SidebarNav } from "@/components/app-shell/sidebar-nav";
import { UserMenu } from "@/components/app-shell/user-menu";
import { NAV_ITEMS, ADMIN_NAV_ITEMS } from "@/components/app-shell/nav-config";
import { UTILITY_TYPE_LABELS } from "@/lib/domain/labels";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/org-setup");

  const items = NAV_ITEMS.filter((i) => i.roles.includes(ctx.role));
  const adminItems = ADMIN_NAV_ITEMS.filter((i) => i.roles.includes(ctx.role));

  return (
    <div className="flex min-h-full">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-white lg:flex">
        <div className="flex h-16 items-center gap-2 border-b border-border px-5">
          <Link href="/dashboard" className="text-lg font-semibold tracking-tight text-primary">InfraMind</Link>
        </div>
        <div className="flex flex-col gap-4 px-3 py-4">
          <div className="rounded-md bg-secondary/60 px-3 py-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Organisation</p>
            <p className="truncate text-sm font-semibold text-foreground">{ctx.organisation.name}</p>
            <p className="text-xs text-muted-foreground">{UTILITY_TYPE_LABELS[ctx.organisation.utility_type]}</p>
          </div>
          <SidebarNav items={items} />
          {adminItems.length > 0 && (
            <>
              <p className="px-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">Administration</p>
              <SidebarNav items={adminItems} />
            </>
          )}
        </div>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-border bg-white px-6">
          <span className="text-sm font-medium text-muted-foreground lg:hidden">InfraMind</span>
          <div />
          <UserMenu name={ctx.profile?.full_name ?? ctx.email} role={ctx.role} />
        </header>
        <main className="flex-1 bg-secondary/20 px-6 py-6">{children}</main>
      </div>
    </div>
  );
}
