"use client";
// โหลดส่วนของหน้าเมื่อเปิดใช้จริง — แท็บ/แผง/หน้าต่างที่ยังไม่เปิด ไม่ติดไปกับโค้ดก้อนแรกของหน้า
//   lazyView  = แท็บหรือส่วนใหญ่ของหน้า (ระหว่างโหลดเป็นกล่องจาง ๆ)
//   lazyPanel = หน้าต่าง/แผงขวา (ระหว่างโหลดไม่แสดงอะไร) — ควร render เมื่อเปิดเท่านั้น
import dynamic from "next/dynamic";
import type { ComponentProps, ComponentType } from "react";
import { Skeleton } from "@/components/ui";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyC = ComponentType<any>;
export function lazyView<C extends AnyC>(load: () => Promise<C>): ComponentType<ComponentProps<C>> {
  return dynamic<ComponentProps<C>>(load, { ssr: false, loading: () => <Skeleton className="h-72 w-full" /> });
}
export function lazyPanel<C extends AnyC>(load: () => Promise<C>): ComponentType<ComponentProps<C>> {
  return dynamic<ComponentProps<C>>(load, { ssr: false, loading: () => null });
}
