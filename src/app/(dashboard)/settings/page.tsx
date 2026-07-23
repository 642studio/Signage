"use client";

import Link from "next/link";
import PageHeader from "@/components/layout/PageHeader";
import { useSession } from "@/core/auth/useSession";

export default function SettingsPage() {
  const session = useSession();

  return (
    <div>
      <PageHeader title="Configuración" description="Cuenta actual y pairing de pantallas." />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
          <h3 className="mb-3 font-semibold text-gray-800 dark:text-white/90">Cuenta</h3>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-gray-500">Nombre</dt>
              <dd className="text-gray-800 dark:text-white/90">{session?.full_name ?? "—"}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Email</dt>
              <dd className="text-gray-800 dark:text-white/90">{session?.email ?? "—"}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Rol</dt>
              <dd className="capitalize text-gray-800 dark:text-white/90">{session?.role ?? "—"}</dd>
            </div>
          </dl>
          <p className="mt-4 text-xs text-gray-400">
            La cuenta y el rol se administran en 642-Core (mismo proyecto Supabase, tabla{" "}
            <code>profiles</code>).
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
          <h3 className="mb-3 font-semibold text-gray-800 dark:text-white/90">Pairing de pantallas</h3>
          <p className="text-sm text-gray-500">
            Cada pantalla tiene un link único de player (<code>/player/&lt;device_uuid&gt;</code>) que
            hay que abrir en el navegador del dispositivo, en modo kiosco. Cópialo desde el listado de
            Pantallas.
          </p>
          <Link
            href="/screens"
            className="mt-4 inline-block rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600"
          >
            Ir a Pantallas
          </Link>
        </div>
      </div>
    </div>
  );
}
