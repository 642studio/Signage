"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { isSupabaseConfigured } from "@/services/supabase/client";
import { getSessionSnapshot } from "@/core/auth/sessionSnapshot";

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  // Sin Supabase configurado: modo dev local, no bloquea.
  const [checked, setChecked] = useState(() => !isSupabaseConfigured);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    getSessionSnapshot().then((snap) => {
      if (!snap) {
        router.replace("/signin");
        return;
      }
      setChecked(true);
    });
  }, [router]);

  if (!checked) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-gray-500">
        Cargando sesión...
      </div>
    );
  }

  return <>{children}</>;
}
