"use client";
// หน้ารอบนับสต๊อกแบบเต็มจอ (0163) — /pos/count/<sessionId> · โหมดจริงเท่านั้น (โหมดเดิมในเครื่องกลับไปหน้ารายการ)
import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { isLiveMode } from "@/lib/supabase/client";
import { CountSessionPage } from "@/components/pos/count-session";

const UUIDRE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export default function CountSessionRoute() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const ok = typeof window !== "undefined" && isLiveMode() && UUIDRE.test(id ?? "");
  useEffect(() => { if (typeof window !== "undefined" && !ok) router.replace("/pos/count"); }, [ok, router]);
  return ok ? <CountSessionPage id={id} /> : null;
}
