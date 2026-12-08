"use client";
// ทะเบียน "ตัวอย่างหน้าจอ" ของคู่มือ: key → คอมโพเนนต์ (ข้อมูลสมมติ) · ใช้ใน GuideStep.demo
import type { ComponentType } from "react";
import { TRANSFER_DEMOS } from "./transfer";
import { TAB_DEMOS } from "./tabs";
import { COUNT_DEMOS } from "./count";

export const DEMOS: Record<string, ComponentType> = { ...TRANSFER_DEMOS, ...TAB_DEMOS, ...COUNT_DEMOS };
