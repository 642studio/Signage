"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { navSections, settingsNavItem, type NavItem } from "@/core/module-registry/nav";

function NavLink({ item, isActive }: { item: NavItem; isActive: boolean }) {
  if (item.phase !== 1) {
    return (
      <span
        className="flex items-center justify-between rounded-lg px-3 py-2 text-sm text-gray-400 dark:text-gray-600"
        title={`Planeado para Fase ${item.phase}`}
      >
        {item.label}
        <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-400 dark:bg-gray-800">
          Fase {item.phase}
        </span>
      </span>
    );
  }

  return (
    <Link
      href={item.href}
      className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
        isActive
          ? "bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400"
          : "text-gray-600 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-white/5"
      }`}
    >
      {item.label}
    </Link>
  );
}

export default function Sidebar() {
  const pathname = usePathname();
  const isItemActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r border-gray-200 bg-white px-4 py-6 dark:border-gray-800 dark:bg-gray-950 lg:flex">
      <div className="mb-6 px-2">
        <p className="text-lg font-semibold text-gray-800 dark:text-white/90">Veridis Signage</p>
        <p className="text-xs text-gray-500">Digital Signage Platform</p>
      </div>

      <nav className="flex flex-1 flex-col gap-4 overflow-y-auto">
        {navSections.map((section) => (
          <div key={section.title}>
            <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-600">
              {section.title}
            </p>
            <div className="flex flex-col gap-0.5">
              {section.items.map((item) => (
                <NavLink key={item.href} item={item} isActive={isItemActive(item.href)} />
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="mt-4 border-t border-gray-100 pt-3 dark:border-gray-800">
        <NavLink item={settingsNavItem} isActive={isItemActive(settingsNavItem.href)} />
      </div>
    </aside>
  );
}
