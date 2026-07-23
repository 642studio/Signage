"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { navItems } from "@/core/module-registry/nav";

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden w-64 shrink-0 flex-col border-r border-gray-200 bg-white px-4 py-6 dark:border-gray-800 dark:bg-gray-950 lg:flex">
      <div className="mb-8 px-2">
        <p className="text-lg font-semibold text-gray-800 dark:text-white/90">Veridis Signage</p>
        <p className="text-xs text-gray-500">Digital Signage Platform</p>
      </div>

      <nav className="flex flex-1 flex-col gap-1">
        {navItems.map((item) => {
          const isActive = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          const isReady = item.phase === 1;

          if (!isReady) {
            return (
              <span
                key={item.href}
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
              key={item.href}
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
        })}
      </nav>
    </aside>
  );
}
