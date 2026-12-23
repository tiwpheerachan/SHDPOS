"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Settings2, Database, Building2, Receipt, Percent, RefreshCw } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { useToast } from "@/components/toast-host";
import { listBranches, listBrands, resetLocalData } from "@/lib/data/repo";
import { isLiveMode } from "@/lib/supabase/client";
import { flush, getSyncState } from "@/lib/offline/sync";
import { db } from "@/lib/offline/db";
import type { Branch, Brand } from "@/lib/types";
import { Card, CardHeader, Button, Badge, Table, Th, Td, KpiTile, DetailRow } from "@/components/ui";
import { can } from "@/lib/permissions";
import { mergeReceipt, sanitizeReceipt, type ReceiptTemplate } from "@/lib/receipt-template";

export default function AdminSettingsPage() {
  const { t, locale } = useI18n();
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);
  const toast = useToast();
  const { employee } = useSession();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [pending, setPending] = useState(0);
  const [failed, setFailed] = useState(0);

  // ข้อมูลบริษัทจริง = แม่แบบใบเสร็จกลาง (0171) แหล่งเดียวกับที่พิมพ์ · แก้ที่หน้าแม่แบบใบเสร็จ
  const canReceipt = can(employee, "receipt.manage");
  const [company, setCompany] = useState<ReceiptTemplate | null>(null), [companyErr, setCompanyErr] = useState("");
  useEffect(() => {
    if (!isLiveMode() || !canReceipt) return;
    void fetch("/api/admin/receipt-templates", { cache: "no-store" }).then(async (r) => {
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setCompany(mergeReceipt(null, sanitizeReceipt(j.templates?.default?.config ?? {})));
    }).catch((e) => setCompanyErr(e instanceof Error ? e.message : String(e)));
  }, [canReceipt]);

  useEffect(() => {
    void (async () => {
      setBranches(await listBranches());
      setBrands(await listBrands());
      setPending(await db().pending.where("status").anyOf("pending", "syncing").count());
      setFailed(await db().pending.where("status").equals("failed").count());
    })();
  }, []);

  const sync = getSyncState();

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-4xl">
      <div data-guide="sys-settings-kpis" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiTile label={t.common.branch} value={String(branches.length)} icon={<Building2 size={15} />} />
        <KpiTile label={t.common.brand} value={String(brands.length)} />
        <KpiTile label={t.offline.pending} value={String(pending)} tone={pending ? "warn" : "neutral"} />
        <KpiTile label={t.offline.failed} value={String(failed)} tone={failed ? "danger" : "neutral"} />
      </div>

      <Card data-guide="sys-settings-datamode">
        <CardHeader
          title={t.settings.dataMode}
          subtitle={isLiveMode() ? L("เชื่อมต่อ Supabase แล้ว", "Connected to Supabase", "已连接 Supabase") : L("โหมดสาธิต — ข้อมูลอยู่ใน IndexedDB ของเครื่องนี้", "Demo mode — data is in this device's IndexedDB", "演示模式——数据存储在本机 IndexedDB 中")}
          right={<Badge tone={isLiveMode() ? "ok" : "warn"}>{isLiveMode() ? "Supabase" : "Demo"}</Badge>}
        />
        <div className="p-5 flex flex-wrap gap-2">
          <Button variant="ghost" onClick={() => void flush()}>
            <RefreshCw size={15} /> {t.offline.syncNow}
          </Button>
          <Button
            variant="ghost"
            onClick={async () => {
              await resetLocalData();
              toast.push({ tone: "ok", title: t.common.reset });
              location.reload();
            }}
          >
            <Database size={15} /> {L("ล้างข้อมูลในเครื่อง", "Clear local data", "清除本机数据")}
          </Button>
          {!sync.online ? <Badge tone="warn">{t.offline.offline}</Badge> : null}
        </div>
      </Card>

      <Card data-guide="sys-settings-company">
        <CardHeader title={L("ข้อมูลบริษัท (หัวใบเสร็จ / ใบกำกับภาษี)", "Company info (receipt / tax invoice header)", "公司信息（收据/发票抬头）")} subtitle={L("ค่าที่พิมพ์จริงจากแม่แบบใบเสร็จกลาง · แต่ละแบรนด์ตั้งต่างได้", "The values actually printed, from the central receipt template · brands can override", "来自总收据模板的实际打印内容 · 各品牌可单独设置")}
          right={canReceipt ? <Link href="/admin/receipts" className="btn-soft !h-9 text-xs inline-flex items-center gap-1.5"><Receipt size={14} /> {L("แก้ที่แม่แบบใบเสร็จ", "Edit in Receipt templates", "在收据模板中修改")}</Link> : null} />
        <div className="px-5 pb-4">
          {company ? <>
            <DetailRow label={L("ชื่อบริษัท", "Company name", "公司名称")}>{company.company_name || "—"}</DetailRow>
            <DetailRow label={L("เลขประจำตัวผู้เสียภาษี", "Tax ID", "纳税人识别号")}><span className="font-mono">{company.tax_id || "—"}</span></DetailRow>
            <DetailRow label={L("ที่อยู่", "Address", "地址")}>{company.company_address || "—"}</DetailRow>
            <DetailRow label={L("โทรศัพท์", "Phone", "电话")}>{company.company_phone || "—"}</DetailRow>
          </> : <p className="text-sm text-muted">{companyErr || (!isLiveMode() ? L("โหมดสาธิตไม่มีแม่แบบใบเสร็จ", "No receipt templates in demo mode", "演示模式没有收据模板") : !canReceipt ? L("ต้องมีสิทธิ์ “แม่แบบใบเสร็จ” จึงจะดูและแก้ได้", "You need the “Receipt templates” permission to view and edit", "需要「收据模板」权限才能查看和修改") : L("กำลังโหลด…", "Loading…", "加载中…"))}</p>}
        </div>
      </Card>

      <Card data-guide="sys-settings-tax">
        <CardHeader title={L("ภาษี / ใบกำกับภาษี", "Tax / tax invoices", "税务 / 发票")} subtitle={L("VAT 7% แบบราคารวมภาษี (inclusive)", "VAT 7%, tax-inclusive pricing (inclusive)", "增值税 7%，含税价（inclusive）")} />
        <div className="p-5 space-y-3 text-sm">
          <div className="flex items-center gap-2">
            <Receipt size={15} className="text-muted" />
            {L("ใบกำกับภาษีอย่างย่อออกอัตโนมัติทุกบิล · ใบเต็มรูป: หน้าร้านส่งคำขอ แล้วฝ่ายบัญชีออกให้", "Abbreviated tax invoice on every bill · full invoice: the store sends a request and accounting issues it", "每单自动开具简式发票 · 完整发票：门店提交申请，由财务开具")}
          </div>
          <div className="flex items-center gap-2">
            <Percent size={15} className="text-muted" />
            {L("เลขที่เอกสารรันแยกรายสาขา/รายเครื่อง เพื่อไม่ชนกันตอนออฟไลน์", "Document numbers run separately per branch/device to avoid collisions when offline", "单据编号按门店/设备分别生成，以避免离线时冲突")}
          </div>
          <Link href="/admin/tax-requests" className="text-xs text-brand hover:underline">{L("ดูคำขอใบกำกับภาษีทั้งหมด", "See all tax invoice requests", "查看所有税票申请")}</Link>
        </div>
      </Card>

      <Card data-guide="sys-settings-branches">
        <CardHeader title={t.common.branch} subtitle={L(`${branches.length} สาขา`, `${branches.length} branches`, `${branches.length} 门店`)} />
        <Table>
          <thead>
            <tr>
              <Th>{L("รหัส", "Code", "编码")}</Th>
              <Th>{t.common.branch}</Th>
              <Th>{t.common.brand}</Th>
              <Th>{L("จังหวัด", "Province", "省份")}</Th>
              <Th align="center">{L("สาขาภาษี", "Tax branch", "税务分支")}</Th>
            </tr>
          </thead>
          <tbody>
            {branches.map((b) => (
              <tr key={b.id}>
                <Td className="font-mono text-[11px] text-muted">{b.code}</Td>
                <Td className="text-xs font-medium">{locale === "th" ? b.name_th ?? b.name : b.name}</Td>
                <Td className="text-xs">{brands.find((x) => x.id === b.brand_id)?.name ?? "—"}</Td>
                <Td className="text-xs text-muted">{b.province ?? "—"}</Td>
                <Td align="center" className="text-xs font-mono">{b.tax_branch_no}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
