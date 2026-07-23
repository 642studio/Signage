"use client";

import { useRouter } from "next/navigation";
import { useSession } from "@/core/auth/useSession";
import { supabase } from "@/services/supabase/client";
import { invalidateSnapshot } from "@/core/auth/sessionSnapshot";

export default function Topbar() {
  const router = useRouter();
  const session = useSession();

  const handleSignOut = async () => {
    await supabase?.auth.signOut();
    invalidateSnapshot();
    router.push("/signin");
  };

  return (
    <header className="flex h-16 items-center justify-between border-b border-gray-200 bg-white px-6 dark:border-gray-800 dark:bg-gray-950">
      <div className="lg:hidden text-sm font-semibold text-gray-800 dark:text-white/90">
        Veridis Signage
      </div>
      <div className="ml-auto flex items-center gap-4">
        {session && (
          <div className="text-right">
            <p className="text-sm font-medium text-gray-800 dark:text-white/90">
              {session.full_name || session.email}
            </p>
            <p className="text-xs capitalize text-gray-500">{session.role ?? "sin rol"}</p>
          </div>
        )}
        <button
          onClick={handleSignOut}
          className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-50 dark:border-gray-800 dark:text-gray-300 dark:hover:bg-white/5"
        >
          Salir
        </button>
      </div>
    </header>
  );
}
