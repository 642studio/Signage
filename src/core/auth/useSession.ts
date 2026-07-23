"use client";

import { useEffect, useState } from "react";
import {
  type SessionSnapshot,
  getCachedSnapshot,
  getSessionSnapshot,
  subscribeSnapshot,
} from "@/core/auth/sessionSnapshot";

/** Sesión reactiva compartida (misma cuenta/rol que 642-Core). */
export function useSession(): SessionSnapshot {
  const [session, setSession] = useState<SessionSnapshot>(() => getCachedSnapshot() ?? null);

  useEffect(() => {
    const unsubscribe = subscribeSnapshot(setSession);
    void getSessionSnapshot().then(setSession);
    return unsubscribe;
  }, []);

  return session;
}
