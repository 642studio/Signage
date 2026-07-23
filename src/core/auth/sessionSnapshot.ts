"use client";

import { isSupabaseConfigured, supabase } from "@/services/supabase/client";

export type SessionSnapshot = {
  userId: string;
  email: string | null;
  full_name: string | null;
  role: string | null;
} | null;

let cache: SessionSnapshot | undefined;
let pending: Promise<SessionSnapshot> | null = null;
const listeners = new Set<(snap: SessionSnapshot) => void>();
let subscribed = false;

function emit() {
  for (const l of listeners) l(cache ?? null);
}

async function fetchSnapshot(): Promise<SessionSnapshot> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      userId: "local-dev",
      email: "local@642studio.com",
      full_name: "Local Admin",
      role: "admin",
    };
  }
  const { data: authData } = await supabase.auth.getUser();
  const user = authData.user;
  if (!user) return null;

  const { data } = await supabase
    .from("profiles")
    .select("id,email,full_name,role")
    .eq("id", user.id)
    .maybeSingle();

  return {
    userId: user.id,
    email: data?.email ?? user.email ?? null,
    full_name: data?.full_name ?? ((user.user_metadata?.full_name as string | null) ?? null),
    role: (data?.role as string | null) ?? null,
  };
}

export async function getSessionSnapshot(force = false): Promise<SessionSnapshot> {
  if (!force && cache !== undefined) return cache;
  if (pending) return pending;
  pending = (async () => {
    try {
      const snap = await fetchSnapshot();
      cache = snap;
      emit();
      return snap;
    } catch {
      cache = null;
      emit();
      return null;
    } finally {
      pending = null;
    }
  })();
  return pending;
}

export function getCachedSnapshot(): SessionSnapshot | undefined {
  return cache;
}

export function subscribeSnapshot(fn: (snap: SessionSnapshot) => void): () => void {
  listeners.add(fn);
  if (!subscribed && isSupabaseConfigured && supabase) {
    subscribed = true;
    supabase.auth.onAuthStateChange(() => {
      cache = undefined;
      void getSessionSnapshot(true);
    });
  }
  return () => {
    listeners.delete(fn);
  };
}

export function invalidateSnapshot() {
  cache = undefined;
}
