"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import axios from "axios";
import { ArrowLeft, Save, Loader2, Banknote, Landmark, Check, AlertCircle, Info, ChevronsUpDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from "@/components/ui/command";
import { usePageRefresh } from "@/lib/page-refresh";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toaster";
import { API_BASE_URL, authHeader } from "@/components/providers/session-provider";
import { formatMoney, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

/* ───────────────────────────────────────────────────────────────────────────
   NEW PAYMENT COLLECTION -- as few inputs as the job allows (the owner, 1 Nov)

   1. Customer   -- a searchable list of the rep's customers with something
                    to collect. There is NO order to pick (the owner, 1 Dec:
                    a shop does not pay order by order): the customer's open
                    orders are only shown, delivered first, each with what is
                    left, and the API spreads the money over them oldest first.
                    An order not delivered yet can still take money -- the
                    screen only says so, softly (the owner, 1 Nov).
   3. Amount     -- filled in with everything the customer owes on open orders
   4. Paid by    -- Cash or Bank, two buttons. Bank asks the bank's name and the
                    transaction / cheque number (and the cheque date if a cheque).

   Saved as "Awaiting confirmation": the Super Admin and the accountant are told
   at once, and the accountant confirms it into the right account.
   POST /sales/collections (SalesCollectionsController.Record).
   ─────────────────────────────────────────────────────────────────────────── */

type Customer = { id: number; name: string; code: string; city: string | null; openOrders: number; owed: number; awaiting: number };
type Line = { name: string; qty: number; rate: number; total: number };
type Order = {
  id: number; orderNo: string; status: string; statusName: string; delivered: boolean; orderDate: string;
  invoiceNo: string | null; invoiceDate: string | null; dueDate: string | null;
  total: number; received: number; awaiting: number; balance: number; collectable: number; lines: Line[];
};

function apiMessage(e: unknown, fallback: string) {
  if (axios.isAxiosError(e) && e.response) {
    return (e.response.data as { message?: string })?.message ?? fallback;
  }
  return "Cannot reach the server.";
}

export default function NewCollectionPage() {
  const router = useRouter();

  const [customers, setCustomers] = React.useState<Customer[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [customerId, setCustomerId] = React.useState(0);
  const [orders, setOrders] = React.useState<Order[] | null>(null);
  const [pickOpen, setPickOpen] = React.useState(false);

  const [amount, setAmount] = React.useState("");
  const [paidBy, setPaidBy] = React.useState<"CASH" | "BANK">("CASH");
  const [bankName, setBankName] = React.useState("");
  const [reference, setReference] = React.useState("");
  const [isCheque, setIsCheque] = React.useState(false);
  const [chequeDate, setChequeDate] = React.useState("");
  const [note, setNote] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const loadCustomers = React.useCallback(async () => {
    try {
      const res = await axios.get<{ items: Customer[] }>(`${API_BASE_URL}/sales/collections/customers`, { headers: authHeader() });
      setCustomers(res.data.items);
      setError(null);
    } catch (e) {
      setError(apiMessage(e, "Could not load your customers."));
    }
  }, []);

  usePageRefresh(loadCustomers);   // the top bar's Refresh button -- lib/page-refresh.ts

  React.useEffect(() => {
    /* eslint-disable-next-line react-hooks/set-state-in-effect --
       axios inside the page is the brief for this project. */
    void loadCustomers();
  }, [loadCustomers]);

  /* Picking a customer loads their open orders, and fills in all they owe. */
  React.useEffect(() => {
    if (!customerId) return;
    let cancelled = false;
    /* eslint-disable-next-line react-hooks/set-state-in-effect --
       clearing the previous customer's orders while the next load runs. */
    setOrders(null);
    axios.get<{ items: Order[] }>(`${API_BASE_URL}/sales/collections/customers/${customerId}/orders`, { headers: authHeader() })
      .then((res) => {
        if (cancelled) return;
        setOrders(res.data.items);
        const owed = res.data.items.reduce((sum, o) => sum + o.collectable, 0);
        setAmount(owed > 0 ? String(Math.round(owed * 100) / 100) : "");
      })
      .catch((e) => { if (!cancelled) { setOrders([]); toast.error(apiMessage(e, "Could not load the orders.")); } });
    return () => { cancelled = true; };
  }, [customerId]);

  const customer = customers?.find((c) => c.id === customerId) ?? null;
  const collectable = (orders ?? []).reduce((sum, o) => sum + o.collectable, 0);
  const amt = Number.parseFloat(amount) || 0;

  /* Which orders the amount will clear, oldest first -- shown, not chosen. */
  const spread = React.useMemo(() => {
    const out: { id: number; take: number }[] = [];
    const list = orders ?? [];
    for (let i = 0, left = amt; i < list.length; i++) {
      const take = Math.max(0, Math.min(left, list[i].collectable));
      out.push({ id: list[i].id, take });
      left -= take;
    }
    return out;
  }, [orders, amt]);

  const problem =
    !customerId ? "Pick the customer."
    : !orders ? "Loading the customer's orders…"
    : orders.length === 0 ? "This customer has nothing left to collect."
    : amt <= 0 ? "Enter the amount collected."
    : amt > collectable + 0.004 ? `${customer?.name ?? "This customer"} owes at most ${formatMoney(collectable)} on open orders.`
    : paidBy === "BANK" && !bankName.trim() ? "Enter the bank the customer paid from."
    : paidBy === "BANK" && !reference.trim() ? "Enter the transaction or cheque number."
    : paidBy === "BANK" && isCheque && !chequeDate ? "Enter the cheque date."
    : null;

  async function save() {
    if (problem) { toast.error(problem); return; }
    setSaving(true);
    try {
      const res = await axios.post<{ message: string }>(`${API_BASE_URL}/sales/collections`, {
        customerId,
        amount: amt,
        paidBy,
        bankName: paidBy === "BANK" ? bankName.trim() : null,
        referenceNo: paidBy === "BANK" ? reference.trim() : null,
        chequeDate: paidBy === "BANK" && isCheque ? chequeDate : null,
        note: note.trim() || null,
      }, { headers: authHeader() });
      toast.success("Collection recorded", { description: res.data.message });
      router.push("/sales/collections");
    } catch (e) {
      toast.error("Not saved", { description: apiMessage(e, "Please try again.") });
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "Sales" }, { label: "Payment Collection", href: "/sales/collections" }, { label: "New" }]}
        title="New Collection"
        subtitle="Record money a customer paid you."
        actions={
          <Button variant="ghost" size="md" asChild>
            <Link href="/sales/collections"><ArrowLeft />Back</Link>
          </Button>
        }
      />

      {error && (
        <Card className="mb-4 border-danger/30 bg-danger/5 max-w-3xl">
          <CardBody className="flex items-center gap-2 text-sm text-danger">
            <AlertCircle className="size-4" />{error}
            <Button variant="ghost" size="sm" className="ml-auto" onClick={() => void loadCustomers()}>Try again</Button>
          </CardBody>
        </Card>
      )}

      <div className="max-w-3xl space-y-4">
        {/* ── 1: who paid ── */}
        <Card>
          <CardBody>
            <Label className="mb-1.5 block">Customer <span className="text-danger">*</span></Label>
            {!customers ? <Skeleton className="h-9" /> : (
              <Popover open={pickOpen} onOpenChange={setPickOpen}>
                <PopoverTrigger asChild>
                  <button type="button"
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-800 text-left text-sm flex items-center gap-2 hover:border-brand-yellow focus:outline-none focus:border-brand-yellow">
                    <span className={cn("flex-1 truncate", customer ? "text-navy-900 dark:text-white" : "text-slate-400")}>
                      {customer ? `${customer.name} · ${customer.code}`
                        : customers.length === 0 ? "No customer owes anything" : "Search customer…"}
                    </span>
                    {customer && <span className="text-2xs tabular text-slate-500 shrink-0">owes {formatMoney(customer.owed)}</span>}
                    <ChevronsUpDown className="size-3.5 text-slate-400 shrink-0" />
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-[min(92vw,30rem)] p-0" align="start">
                  <Command>
                    <CommandInput placeholder="Type a name, code or city…" />
                    <CommandList className="max-h-80">
                      <CommandEmpty>No customer by that name.</CommandEmpty>
                      <CommandGroup>
                        {customers.map((c) => (
                          <CommandItem key={c.id} value={`${c.name} ${c.code} ${c.city ?? ""}`}
                            onSelect={() => { setCustomerId(c.id); setOrders(null); setAmount(""); setPickOpen(false); }}>
                            <span className="flex-1 truncate text-sm">{c.name}</span>
                            <span className="text-2xs tabular text-slate-400 shrink-0">{c.code} · owes {formatMoney(c.owed)}</span>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            )}
          </CardBody>
        </Card>

        {/* ── what they owe: every open order, delivered first -- not picked ── */}
        {customerId > 0 && (
          <Card>
            <div className="px-4 pt-4 pb-2">
              <div className="text-sm font-semibold text-navy-900 dark:text-white">{customer?.name}</div>
              <div className="text-2xs text-slate-500 dark:text-slate-400">
                Open orders, oldest delivered first. The amount is set against them in this order.
              </div>
            </div>
            {!orders ? (
              <div className="px-4 pb-4"><Skeleton className="h-24" /></div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[36rem]">
                  <thead className="bg-slate-50 dark:bg-navy-800 text-2xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-2 text-left">Order</th>
                      <th className="px-2 py-2 text-left">Items</th>
                      <th className="px-2 py-2 text-right w-28">Total</th>
                      <th className="px-2 py-2 text-right w-28">Left</th>
                      <th className="px-4 py-2 text-right w-28">This payment</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((o) => {
                      const take = spread.find((x) => x.id === o.id)?.take ?? 0;
                      return (
                        <tr key={o.id} className="border-t border-slate-100 dark:border-navy-700 align-top">
                          <td className="px-4 py-2">
                            <div className="tabular font-medium text-navy-900 dark:text-white">{o.orderNo}</div>
                            <div className="text-2xs text-slate-500 dark:text-slate-400">
                              {formatDate(o.orderDate)} · {o.statusName}
                              {!o.delivered && <span className="text-info"> · not delivered yet</span>}
                            </div>
                          </td>
                          <td className="px-2 py-2 text-2xs text-slate-600 dark:text-slate-300">
                            {o.lines.map((l) => `${l.name} × ${l.qty}`).join(", ")}
                          </td>
                          <td className="px-2 py-2 text-right tabular">{formatMoney(o.total)}</td>
                          <td className="px-2 py-2 text-right tabular font-semibold text-navy-900 dark:text-white">{formatMoney(o.collectable)}</td>
                          <td className={cn("px-4 py-2 text-right tabular", take > 0 ? "text-success font-semibold" : "text-slate-400")}>
                            {take > 0 ? formatMoney(take) : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {orders && orders.some((o) => !o.delivered) && (
              <div className="mx-4 my-2 rounded-lg border border-info/30 bg-info/5 px-3 py-2 text-xs text-slate-700 dark:text-slate-200 flex items-start gap-2">
                <Info className="size-4 text-info shrink-0 mt-0.5" />
                <span>Some of these orders are not delivered yet. You can still record the payment.</span>
              </div>
            )}
            <CardBody className="border-t border-slate-200 dark:border-navy-700 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <Figure label="Open orders" value={String(orders?.length ?? 0)} />
              <Figure label="Received" value={formatMoney((orders ?? []).reduce((a, o) => a + o.received, 0))} tone="text-success" />
              <Figure label="Waiting to confirm" value={formatMoney((orders ?? []).reduce((a, o) => a + o.awaiting, 0))} tone="text-warning-dark dark:text-warning-light" />
              <Figure label="Left to collect" value={formatMoney(collectable)} strong />
            </CardBody>
          </Card>
        )}

        {/* ── 3 + 4: how much and how ── */}
        <Card>
          <CardBody className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label className="mb-1.5 block">Amount collected (PKR) <span className="text-danger">*</span></Label>
                <div className="flex gap-2">
                  <Input type="number" inputMode="decimal" min={0} step="0.01" className="text-right tabular font-semibold"
                    value={amount} onChange={(e) => setAmount(e.target.value)} disabled={!orders?.length} />
                  <Button type="button" variant="secondary" size="md" disabled={!orders?.length}
                    onClick={() => setAmount(String(Math.round(collectable * 100) / 100))}>Full</Button>
                </div>
              </div>
              <div>
                <Label className="mb-1.5 block">Paid by <span className="text-danger">*</span></Label>
                <div className="grid grid-cols-2 gap-2">
                  {([["CASH", "Cash", Banknote], ["BANK", "Bank", Landmark]] as const).map(([key, label, Icon]) => (
                    <button key={key} type="button" onClick={() => setPaidBy(key)}
                      className={cn(
                        "h-9 rounded-lg border-2 text-sm font-medium flex items-center justify-center gap-2 transition-colors",
                        paidBy === key
                          ? "border-brand-yellow bg-brand-yellow/5 text-navy-900 dark:text-white"
                          : "border-slate-200 dark:border-navy-700 text-slate-600 dark:text-slate-300 hover:border-brand-yellow/40"
                      )}>
                      <Icon className="size-4" />{label}
                      {paidBy === key && <Check className="size-3.5 text-brand-yellow" />}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {paidBy === "BANK" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label className="mb-1.5 block">Customer&apos;s bank <span className="text-danger">*</span></Label>
                  <Input value={bankName} maxLength={60} placeholder="e.g. HBL, Meezan, UBL" onChange={(e) => setBankName(e.target.value)} />
                </div>
                <div>
                  <Label className="mb-1.5 block">{isCheque ? "Cheque number" : "Transaction / slip number"} <span className="text-danger">*</span></Label>
                  <Input value={reference} maxLength={50} onChange={(e) => setReference(e.target.value)} />
                </div>
                <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
                  <input type="checkbox" className="size-4 accent-brand-yellow" checked={isCheque} onChange={(e) => setIsCheque(e.target.checked)} />
                  Paid by cheque
                </label>
                {isCheque && (
                  <div>
                    <Label className="mb-1.5 block">Cheque date <span className="text-danger">*</span></Label>
                    <Input type="date" value={chequeDate} onChange={(e) => setChequeDate(e.target.value)} />
                  </div>
                )}
              </div>
            )}

            <div>
              <Label className="mb-1.5 block">Note</Label>
              <Textarea rows={2} maxLength={300} value={note} placeholder="Optional" onChange={(e) => setNote(e.target.value)} />
            </div>
          </CardBody>
          <CardBody className="border-t border-slate-200 dark:border-navy-700 flex flex-wrap items-center justify-between gap-3">
            <p className={cn("text-xs", problem ? "text-slate-500 dark:text-slate-400" : "text-success")}>
              {problem ?? "Ready. The accountant and the Super Admin will be told at once."}
            </p>
            <Button variant="accent" size="md" className="gap-1.5" onClick={() => void save()} disabled={!!problem || saving}>
              {saving ? <Loader2 className="size-4 animate-spin" /> : <Save />}
              Record {amt > 0 ? formatMoney(amt) : "collection"}
            </Button>
          </CardBody>
        </Card>
      </div>
    </>
  );
}

function Figure({ label, value, tone, strong }: { label: string; value: string; tone?: string; strong?: boolean }) {
  return (
    <div>
      <div className="text-2xs uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">{label}</div>
      <div className={cn("tabular mt-0.5", strong ? "text-base font-bold text-navy-900 dark:text-white" : "font-semibold", tone)}>{value}</div>
    </div>
  );
}
