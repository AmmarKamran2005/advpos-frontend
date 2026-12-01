"use client";

import * as React from "react";
import Link from "next/link";
import axios from "axios";
import { ArrowRight, Users, Truck, Undo2, PackageOpen, ArrowLeftRight } from "lucide-react";
import { Card, CardBody } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusPill } from "@/components/ui/badge";
import { API_BASE_URL, authHeader } from "@/components/providers/session-provider";
import { formatDate } from "@/lib/format";

/* ───────────────────────────────────────────────────────────────────────────
   WHO HAD IT AND WHERE IT WENT (the owner, 1 Dec: "kis party ko kitna pieces
   gaye, kis party se kitna pieces aaye, aur uska transfers kab kab aur kahan
   se kahan hoa"). Pieces only, by party -- customers it was sold to and who
   sent it back, suppliers it came from and went back to -- and every transfer
   between places. GET /inventory/products/{id}/parties. The order desk sees no
   supplier lists (the API leaves them empty for it).
   ─────────────────────────────────────────────────────────────────────────── */

type PartyRow = { partyId: number; name: string; code: string; pieces: number; documents: number; last: string };
type TransferRow = {
  id: number; transferNo: string; date: string; receivedOn: string | null;
  from: string; to: string; pieces: number; status: string; statusName: string; by: string;
};
type Parties = {
  totals: { sold: number; returnedByCustomers: number; bought: number; returnedToSuppliers: number; transferred: number };
  soldTo: PartyRow[]; returnedBy: PartyRow[]; boughtFrom: PartyRow[]; returnedTo: PartyRow[];
  transfers: TransferRow[];
  seesPurchasing: boolean;
};

const TRANSFER_TONE: Record<string, "success" | "warning" | "danger" | "info" | "muted"> = {
  RECEIVED: "success", IN_TRANSIT: "info", APPROVED: "info", PENDING_APPROVAL: "warning", REJECTED: "danger", DRAFT: "muted",
};

export function ProductParties({ productId }: { productId: number }) {
  const [data, setData] = React.useState<Parties | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    axios.get<Parties>(`${API_BASE_URL}/inventory/products/${productId}/parties`, { headers: authHeader() })
      .then((r) => { if (!cancelled) setData(r.data); })
      .catch((e) => {
        if (cancelled) return;
        setError(axios.isAxiosError(e) ? (e.response?.data as { message?: string })?.message ?? "Could not load." : "Cannot reach the server.");
      });
    return () => { cancelled = true; };
  }, [productId]);

  if (error) return <Card><CardBody className="text-sm text-danger">{error}</CardBody></Card>;
  if (!data) return <div className="space-y-3"><Skeleton className="h-24" /><Skeleton className="h-48" /></div>;

  const t = data.totals;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <Tile label="Sold to customers" value={t.sold} />
        <Tile label="Back from customers" value={t.returnedByCustomers} />
        {data.seesPurchasing && <Tile label="Bought from suppliers" value={t.bought} />}
        {data.seesPurchasing && <Tile label="Back to suppliers" value={t.returnedToSuppliers} />}
        <Tile label="Moved between places" value={t.transferred} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <PartyTable icon={Users} title="Pieces sent to customers" rows={data.soldTo} doc="bill" empty="Not sold to anybody yet." />
        <PartyTable icon={Undo2} title="Pieces back from customers" rows={data.returnedBy} doc="return" empty="Nobody has sent it back." />
        {data.seesPurchasing && (
          <PartyTable icon={PackageOpen} title="Pieces from suppliers" rows={data.boughtFrom} doc="order" empty="Never ordered from a supplier." />
        )}
        {data.seesPurchasing && (
          <PartyTable icon={Truck} title="Pieces back to suppliers" rows={data.returnedTo} doc="return" empty="Nothing sent back to a supplier." />
        )}
      </div>

      <Card>
        <div className="px-4 pt-4 pb-2 flex items-center gap-2">
          <ArrowLeftRight className="size-4 text-brand-yellow" />
          <h3 className="text-sm font-semibold text-navy-900 dark:text-white">Transfers — when, and from where to where</h3>
        </div>
        {data.transfers.length === 0 ? (
          <CardBody className="text-xs text-slate-500 dark:text-slate-400">It has never been moved between places.</CardBody>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[40rem]">
              <thead className="bg-slate-50 dark:bg-navy-800 text-2xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-2 text-left">Transfer</th>
                  <th className="px-2 py-2 text-left">Date</th>
                  <th className="px-2 py-2 text-left">From → To</th>
                  <th className="px-2 py-2 text-right">Pieces</th>
                  <th className="px-4 py-2 text-left">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.transfers.map((x, i) => (
                  <tr key={`${x.id}-${i}`} className="border-t border-slate-100 dark:border-navy-700">
                    <td className="px-4 py-2">
                      <Link href={`/inventory/transfers/${x.id}`} className="tabular font-medium text-navy-900 dark:text-white hover:underline">{x.transferNo}</Link>
                      <div className="text-2xs text-slate-500 dark:text-slate-400">by {x.by}</div>
                    </td>
                    <td className="px-2 py-2 text-xs text-slate-600 dark:text-slate-300">
                      {formatDate(x.date)}
                      {x.receivedOn && <div className="text-2xs text-slate-400">received {formatDate(x.receivedOn)}</div>}
                    </td>
                    <td className="px-2 py-2 text-xs text-navy-900 dark:text-white">
                      <span className="inline-flex items-center gap-1.5">{x.from} <ArrowRight className="size-3 text-slate-400" /> {x.to}</span>
                    </td>
                    <td className="px-2 py-2 text-right tabular font-semibold">{x.pieces}</td>
                    <td className="px-4 py-2"><StatusPill variant={TRANSFER_TONE[x.status] ?? "muted"}>{x.statusName}</StatusPill></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function Tile({ label, value }: { label: string; value: number }) {
  return (
    <Card className="p-3">
      <div className="text-2xs uppercase font-semibold tracking-wider text-slate-500 dark:text-slate-400">{label}</div>
      <div className="text-xl tabular font-bold text-navy-900 dark:text-white mt-0.5">{value.toLocaleString("en-PK")}</div>
    </Card>
  );
}

function PartyTable({ icon: Icon, title, rows, doc, empty }: {
  icon: typeof Users; title: string; rows: PartyRow[]; doc: string; empty: string;
}) {
  return (
    <Card>
      <div className="px-4 pt-4 pb-2 flex items-center gap-2">
        <Icon className="size-4 text-brand-yellow" />
        <h3 className="text-sm font-semibold text-navy-900 dark:text-white">{title}</h3>
      </div>
      {rows.length === 0 ? (
        <CardBody className="text-xs text-slate-500 dark:text-slate-400">{empty}</CardBody>
      ) : (
        <table className="w-full text-sm">
          <thead className="bg-slate-50 dark:bg-navy-800 text-2xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <tr>
              <th className="px-4 py-2 text-left">Party</th>
              <th className="px-2 py-2 text-right">Pieces</th>
              <th className="px-4 py-2 text-right">Last</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.partyId} className="border-t border-slate-100 dark:border-navy-700">
                <td className="px-4 py-2">
                  <Link href={`/parties/${r.partyId}`} className="font-medium text-navy-900 dark:text-white hover:underline">{r.name}</Link>
                  <div className="text-2xs tabular text-slate-500 dark:text-slate-400">{r.code} · {r.documents} {doc}{r.documents === 1 ? "" : "s"}</div>
                </td>
                <td className="px-2 py-2 text-right tabular font-semibold">{r.pieces}</td>
                <td className="px-4 py-2 text-right text-xs text-slate-500 dark:text-slate-400">{formatDate(r.last)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}
