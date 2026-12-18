"use client";

import * as React from "react";
import Link from "next/link";
import axios from "axios";
import { AlertTriangle, ArrowRightLeft, PackageCheck, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { API_BASE_URL, authHeader, useSession } from "@/components/providers/session-provider";
import { prefillQuery } from "@/lib/stock-prefill";
import { cn } from "@/lib/utils";

/* ───────────────────────────────────────────────────────────────────────────
   "THIS ITEM IS NOT HERE" -- said from the start (the owner, 19 Dec)

   A short shelf used to be news only when Dispatch was pressed. Now every order
   that has not left yet shows, on every portal:

     * a popup, once, when the order is opened;
     * a red bar that stays under the top bar while the page scrolls.

   Both say the same thing: which items the place it goes out of cannot cover,
   and what to do -- receive a transfer already on its way, transfer from a
   place that has it, or purchase what nobody has. The sums are the API's
   (Services/StockWarnings.cs).

   WHO SEES WHICH BUTTON follows who may open the screen behind it: Transfer for
   the office and the order desk, Create purchase for the Super Admin alone;
   everybody else is told who to ask. A salesperson gets the items and the
   remedy in words, with no stock figure -- the API does not send them one.
   ─────────────────────────────────────────────────────────────────────────── */

type Source = { locationId: number; name: string; qty: number; move: number };
type Arrival = { transferId: number; transferNo: string; qty: number };
type Item = {
  productId: number; name: string; sku: string | null; needed: number;
  /** null for a salesperson, like every other count here. */
  onHand: number | null; shortBy: number | null; purchase: number | null;
  isArriving: boolean; canTransfer: boolean; mustPurchase: boolean;
  arriving: Arrival[]; transferFrom: Source[];
};
type Warning = { placeId?: number; placeName?: string; items: Item[] };

/**
 * The bar and the popup for one order. Give it `key={orderId}` where the order
 * on screen can change. `version` is anything that changes when the order was
 * read again, so the warning is read again with it.
 */
export function StockWarning({ orderId, orderNo, version }: {
  orderId: number; orderNo: string; version?: unknown;
}) {
  const { role } = useSession();
  const [warning, setWarning] = React.useState<Warning | null>(null);
  const [open, setOpen] = React.useState(false);
  const announced = React.useRef(false);

  React.useEffect(() => {
    let current = true;
    axios.get<Warning>(`${API_BASE_URL}/sales/orders/${orderId}/stock-warning`, { headers: authHeader() })
      .then((r) => {
        if (!current) return;
        setWarning(r.data);
        if (r.data.items.length > 0 && !announced.current) {
          announced.current = true;
          setOpen(true);
        }
      })
      /* A help, not a gate: Confirm and Dispatch check the shelf regardless. */
      .catch(() => { if (current) setWarning(null); });
    return () => { current = false; };
  }, [orderId, version]);

  if (!warning || warning.items.length === 0) return null;

  const { items } = warning;
  const place = warning.placeName ?? "the dispatch place";
  const title = `${items.length} ${items.length === 1 ? "item is" : "items are"} short at ${place}`;
  const actions = <Remedies warning={warning} orderNo={orderNo} role={role} />;

  return (
    <>
      {/* AppShell lets its <main> overflow while this is on the page --
          otherwise sticky would hold to <main>, which never scrolls. */}
      <div data-stock-warning role="alert"
        className="sticky top-16 z-10 mb-4 rounded-lg border border-danger-dark bg-danger-dark text-white shadow-elevated px-4 py-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <AlertTriangle className="size-5 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-sm font-bold">{title}</div>
              <div className="text-xs text-white/90 line-clamp-2">
                {items.map((i) => i.onHand === null
                  ? i.name
                  : `${i.name} (needs ${i.needed}, has ${i.onHand})`).join(" · ")}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {actions}
            <Button type="button" size="sm" variant="outline"
              className="border-white/60 bg-transparent text-white hover:bg-white/15 dark:border-white/60 dark:text-white"
              onClick={() => setOpen(true)}>
              Details
            </Button>
          </div>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent size="xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 pr-8 text-danger dark:text-danger">
              <AlertTriangle className="size-5 shrink-0" /> {title}
            </DialogTitle>
            <DialogDescription>
              {orderNo} cannot be dispatched from {place} until this is sorted out.
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-2">
            {items.map((i) => <ItemRow key={i.productId} item={i} place={place} role={role} />)}
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Close</Button>
            {actions}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function ItemRow({ item: i, place, role }: { item: Item; place: string; role: string }) {
  const counted = i.onHand !== null;
  return (
    <div className="rounded-lg border border-danger/40 bg-danger/5 p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-navy-900 dark:text-white">{i.name}</div>
          {i.sku && <div className="text-2xs tabular text-slate-500 dark:text-slate-400">{i.sku}</div>}
        </div>
        <div className="text-right text-xs tabular shrink-0">
          <div className="text-slate-600 dark:text-slate-300">Ordered {i.needed}</div>
          {counted && <div className="font-bold text-danger">{i.onHand} here · short by {i.shortBy}</div>}
        </div>
      </div>
      <ul className="mt-2 space-y-1 text-xs text-slate-700 dark:text-slate-200">
        {i.isArriving && (
          <Remedy icon={PackageCheck}>
            {counted
              ? `${i.arriving.map((a) => `${a.qty} on the way in ${a.transferNo}`).join(", ")} -- receive it at ${place}.`
              : "More is already on its way there."}
          </Remedy>
        )}
        {i.canTransfer && (
          <Remedy icon={ArrowRightLeft}>
            {counted
              ? i.transferFrom.map((s) => `Transfer ${s.move} from ${s.name} (it has ${s.qty})`).join("; ") + "."
              : "Another location has it -- ask the accountant or the order department to transfer it."}
          </Remedy>
        )}
        {i.mustPurchase && (
          <Remedy icon={ShoppingCart}>
            {!counted
              ? "Not enough at any location -- ask the Super Admin to purchase it."
              : role === "super-admin"
                ? `Purchase ${i.purchase} -- no other location has enough.`
                : `No other location has enough -- ask the Super Admin to purchase ${i.purchase}.`}
          </Remedy>
        )}
      </ul>
    </div>
  );
}

function Remedy({ icon: Icon, children }: { icon: typeof PackageCheck; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      <Icon className="size-3.5 shrink-0 mt-0.5 text-slate-400" />
      <span>{children}</span>
    </li>
  );
}

/** One button per van to receive, per place to transfer from, and one purchase. */
function Remedies({ warning, orderNo, role }: { warning: Warning; orderNo: string; role: string }) {
  if (!["super-admin", "accountant", "order-dept"].includes(role)) return null;

  const vans = new Map<number, string>();
  const sources = new Map<number, { name: string; items: { productId: number; qty: number }[] }>();
  for (const i of warning.items) {
    for (const a of i.arriving) vans.set(a.transferId, a.transferNo);
    for (const s of i.transferFrom) {
      const at = sources.get(s.locationId) ?? { name: s.name, items: [] };
      at.items.push({ productId: i.productId, qty: s.move });
      sources.set(s.locationId, at);
    }
  }
  const buy = warning.items
    .filter((i) => (i.purchase ?? 0) > 0)
    .map((i) => ({ productId: i.productId, qty: i.purchase! }));
  const common = `to=${warning.placeId}&order=${encodeURIComponent(orderNo)}`;

  return (
    <>
      {[...vans].map(([id, no]) => (
        <Button key={id} size="sm" variant="accent" className="gap-1.5" asChild>
          <Link href={`/inventory/transfers/${id}`}><PackageCheck />Receive {no}</Link>
        </Button>
      ))}
      {[...sources].map(([id, s]) => (
        <Button key={id} size="sm" variant="accent" className="gap-1.5" asChild>
          <Link href={`/inventory/transfers/new?from=${id}&${common}&items=${prefillQuery(s.items)}`}>
            <ArrowRightLeft />Transfer from {s.name}
          </Link>
        </Button>
      ))}
      {buy.length > 0 && role === "super-admin" && (
        <Button size="sm" variant="accent" className="gap-1.5" asChild>
          <Link href={`/purchases/orders/new?${common}&items=${prefillQuery(buy)}`}>
            <ShoppingCart />Create purchase
          </Link>
        </Button>
      )}
    </>
  );
}

/** Order id -> how many of its items are short, for the order lists. */
export function useStockWarnings(version?: unknown) {
  const [short, setShort] = React.useState<Map<number, number>>(new Map());
  React.useEffect(() => {
    let current = true;
    axios.get<{ items: { orderId: number; shortItems: number }[] }>(
      `${API_BASE_URL}/sales/orders/stock-warnings`, { headers: authHeader() })
      .then((r) => { if (current) setShort(new Map(r.data.items.map((x) => [x.orderId, x.shortItems]))); })
      .catch(() => { if (current) setShort(new Map()); });
    return () => { current = false; };
  }, [version]);
  return short;
}

/** The mark on a list row. Draws nothing when the order is covered. */
export function StockWarningMark({ shortItems, className }: { shortItems: number | undefined; className?: string }) {
  if (!shortItems) return null;
  return (
    <span className={cn(
      "inline-flex items-center gap-1 rounded-full bg-danger-dark px-2 py-0.5 text-2xs font-bold text-white whitespace-nowrap",
      className
    )}>
      <AlertTriangle className="size-3" /> {shortItems} {shortItems === 1 ? "item" : "items"} short
    </span>
  );
}
