"use client";

import { usePageRefresh } from "@/lib/page-refresh";
import * as React from "react";
import Link from "next/link";
import { Plus, Download, Search, Send, Check, Truck, ChevronRight, Loader2, Printer } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar } from "@/components/ui/avatar";
import { StatusPill } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "@/components/ui/toaster";
import { useSession } from "@/components/providers/session-provider";
import { downloadXlsx, exportError } from "@/lib/export";
import axios from "axios";
import { AlertCircle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { API_BASE_URL, authHeader } from "@/components/providers/session-provider";
import { printPdf } from "@/lib/documents";

/* GET /sales/orders -> { total, page, pageSize, items }.

   The status and delivery-state maps used to live in @/data/sales. Importing
   that module from a client component shipped the whole 300-line mock order
   array into the bundle for the sake of two lookup tables, so they are inlined
   here -- see AGENTS.md rule 5.

   The delivery keys are the REAL "DeliveryStatus".StatusKey values from the
   database, which are not the ones the mock used: there is no ON_THE_WAY, and
   there are three separate in-flight states plus two failure states. */
/* The seven chain steps plus the four that sit off it. "Seen by Warehouse",
   "On way to Order Dept" and "Packaging" were taken out on 22 September, and
   the 2026 leftovers PROCESSING and PACKED went with them (migration 21). */
type OrderStatus =
  | "DRAFT" | "SUBMITTED" | "CREDIT_HOLD" | "CONFIRMED" | "INVOICED"
  | "AT_ORDER_DEPT" | "DISPATCHED" | "DELIVERED" | "DECLINED" | "CANCELLED" | "RETURNED";

type DeliveryState =
  | "NOT_DISPATCHED" | "BOOKED" | "AWAITING" | "IN_TRANSIT"
  | "OUT_FOR_DELIVERY" | "DELIVERED" | "FAILED" | "RETURNED_TO_SENDER";

type Variant = "success" | "warning" | "danger" | "info" | "muted";

const STATUS_VARIANT: Record<OrderStatus, Variant> = {
  DRAFT:         "muted",
  SUBMITTED:     "info",
  CREDIT_HOLD:   "danger",
  CONFIRMED:     "info",
  INVOICED:      "info",
  AT_ORDER_DEPT: "warning",
  DISPATCHED:    "info",
  DELIVERED:     "success",
  DECLINED:      "danger",
  CANCELLED:     "muted",
  RETURNED:      "danger",
};

const DELIVERY_STATE_VARIANT: Record<DeliveryState, Variant> = {
  NOT_DISPATCHED:     "muted",
  BOOKED:             "warning",
  AWAITING:           "warning",
  IN_TRANSIT:         "info",
  OUT_FOR_DELIVERY:   "info",
  DELIVERED:          "success",
  FAILED:             "danger",
  RETURNED_TO_SENDER: "danger",
};

function getStatusVariant(s: OrderStatus): Variant {
  return STATUS_VARIANT[s] ?? "muted";
}

type Order = {
  id: number;
  orderNo: string;
  customerId: number;
  customerName: string;
  customerInitials: string;
  customerType: string;
  city: string;
  location: string;
  locationCode: string;
  salesPerson: string | null;
  /** Whoever keyed the order in, by their own name (rep, order desk or admin). */
  createdBy: string | null;
  orderDate: string;
  deliveryDate: string | null;
  status: OrderStatus;
  statusName: string;
  itemCount: number;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  paymentMethod: string;
  paidAmount: number;
  paymentStatus: "UNPAID" | "PARTIAL" | "PAID";
  creditHoldReason: string | null;
  notes: string | null;
  invoiceId: number | null;
  invoiceNo: string | null;
  /* All three from the order's latest Delivery and its DeliveryChannel row.
     They used to be looked up in four channels hard-coded in lib/app-config.ts;
     a channel renamed or added in the database never showed here. */
  channel: string | null;
  channelName: string | null;
  /** Role key of whoever confirms this channel's deliveries ("sales" = the rep, by hand). */
  channelConfirmedBy: string | null;
  carrier: string | null;
  trackingNo: string | null;
  deliveryState: DeliveryState | null;
  dispatchedOn: string | null;
  deliveredOn: string | null;
};

type OrderPage = { total: number; page: number; pageSize: number; items: Order[] };

/** Every failure comes back as { message } -- show the wording the API chose. */
function apiMessage(e: unknown, fallback: string) {
  if (axios.isAxiosError(e) && e.response) {
    return (e.response.data as { message?: string })?.message ?? fallback;
  }
  return "Cannot reach the server.";
}
import { formatMoney, formatDate } from "@/lib/format";
import { statusLabel } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { StockWarningMark, useStockWarnings } from "@/components/sales/stock-warning";

/** The stages a rep actually thinks in, not every enum value. */
const TABS = [
  { key: "ALL",       label: "All",        match: () => true },
  { key: "DRAFT",     label: "Draft",      match: (o: Order) => o.status === "DRAFT" },
  { key: "SENT",      label: "Sent",       match: (o: Order) => ["SUBMITTED", "CREDIT_HOLD"].includes(o.status) },
  { key: "PREPARING", label: "Preparing",  match: (o: Order) => ["CONFIRMED", "INVOICED", "AT_ORDER_DEPT"].includes(o.status) },
  { key: "OUT",       label: "On the way", match: (o: Order) =>
      ["BOOKED", "AWAITING", "IN_TRANSIT", "OUT_FOR_DELIVERY"].includes(o.deliveryState ?? "") },
  { key: "DELIVERED", label: "Delivered",  match: (o: Order) => o.deliveryState === "DELIVERED" },
  { key: "CLOSED",    label: "Closed",     match: (o: Order) => ["CANCELLED", "RETURNED"].includes(o.status) },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default function OrdersPage() {
  const { can, user } = useSession();
  /* The shell does not mount this until the session has resolved, so user
     is set. An early `return null` here would sit above the hooks below
     and change the hook count between renders. */
  const me = user!;


  /* ONLY THE SALES ROLE IS A REP. This read `!can("orders.approve")`, and the
     accountant does not hold that right -- so the accountant's list was
     filtered down to orders where HE was the salesperson: none. Hassan Raza
     saw an empty Orders screen while every rep's order sat waiting for him to
     confirm and invoice (the owner, 30 Sep). The API already scopes a rep to
     their own orders; this is only the subtitle and the convenience filter. */
  const isRep = me.role === "sales";

  const [all, setAll] = React.useState<Order[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    try {
      const res = await axios.get<OrderPage>(`${API_BASE_URL}/sales/orders`, {
        params: { pageSize: 200 },
        headers: authHeader(),
      });
      setAll(res.data.items);
      setError(null);
    } catch (e) {
      setError(apiMessage(e, "Could not load the order list."));
    } finally {
      setLoading(false);
    }
  }, []);

  usePageRefresh(load);   // the top bar's Refresh button -- lib/page-refresh.ts

  React.useEffect(() => {
    /* eslint-disable-next-line react-hooks/set-state-in-effect --
       The brief for this project is axios inside the page driven by
       useState/useEffect. This rule wants the fetch moved to the server, which
       is a different architecture, not a bug in this line. Disabled here rather
       than globally so the rule still catches the cases worth fixing. */
    void load();
  }, [load]);

  /* The API already sends a rep only the orders they are the salesperson on OR
     created (SalesController.GetOrders); filtering again here by salesperson
     name dropped the ones a rep keyed in for a colleague. Everyone else gets
     every order, the accountant included. */
  const scope = all;

  const short = useStockWarnings(all);

  const [search, setSearch] = React.useState("");
  const [tab, setTab] = React.useState<TabKey>("ALL");

  const rows = React.useMemo(() => {
    const matcher = TABS.find((t) => t.key === tab)!.match;
    const q = search.trim().toLowerCase();
    return scope.filter((o) => {
      if (!matcher(o)) return false;
      if (!q) return true;
      return (
        o.orderNo.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        (o.createdBy ?? "").toLowerCase().includes(q) ||
        (o.trackingNo ?? "").toLowerCase().includes(q)
      );
    });
  }, [scope, search, tab]);

  /* The Export button used to be a toast. The API builds the workbook from the
     same list query this screen ran, so the file is what is on the page. */
  const [exporting, setExporting] = React.useState(false);

  async function exportXlsx() {
    setExporting(true);
    try {
      await downloadXlsx("sales/orders/export", { q: search || undefined, status: status || undefined }, "sales-orders.xlsx");
      toast.success("Export ready", { description: "Orders downloaded as a spreadsheet." });
    } catch (e) {
      toast.error("Could not export", { description: await exportError(e) });
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "Sales" }, { label: "Orders" }]}
        title="Orders"
        subtitle={isRep ? "Your orders and where each one has reached" : "Every customer order"}
        actions={
          <>
            <Button variant="ghost" size="md" className="gap-1.5" onClick={exportXlsx} disabled={exporting}>
              {exporting ? <Loader2 className="size-4 animate-spin" /> : <Download />}
              <span className="hidden sm:inline">{exporting ? "Exporting…" : "Export"}</span>
            </Button>
            {/* The warehouse and anybody else without orders.create reads this
                screen; they do not write to it. Hiding the button is courtesy --
                the API refuses the POST either way. */}
            {can("orders.create") && (
              <Button variant="accent" size="md" className="gap-1.5" asChild>
                <Link href="/sales/orders/new"><Plus /> New Order</Link>
              </Button>
            )}
          </>
        }
      />

      {/* Stage tabs */}
      <div className="flex items-center gap-1.5 flex-wrap mb-4">
        {TABS.map((t) => {
          const count = scope.filter(t.match).length;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn(
                "px-3 py-1.5 rounded-full text-xs font-medium transition-colors",
                tab === t.key
                  ? "bg-navy-900 text-brand-yellow dark:bg-navy-800"
                  : "bg-white dark:bg-navy-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-navy-700 hover:border-slate-300"
              )}
            >
              {t.label} <span className="opacity-60">({count})</span>
            </button>
          );
        })}
      </div>

      <Card className="mb-4">
        <CardBody>
          <div className="relative">
            <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Order number, customer, or tracking number…"
              className="pl-9"
            />
          </div>
        </CardBody>
      </Card>

      {error && (
        <Card className="p-4 mb-4 border-danger/40">
          <div className="flex items-center gap-3">
            <AlertCircle className="size-5 text-danger shrink-0" />
            <div className="flex-1 min-w-0 font-medium text-navy-900 dark:text-white">{error}</div>
            <Button variant="secondary" size="sm" onClick={() => void load()}>Try again</Button>
          </div>
        </Card>
      )}

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={Search}
            title="Nothing here"
            description="No orders match this filter."
            action={
              can("orders.create") ? (
                <Button variant="accent" asChild>
                  <Link href="/sales/orders/new"><Plus /> New Order</Link>
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="space-y-2">
          {rows.map((o) => <OrderCard key={o.id} order={o} shortItems={short.get(o.id)} onDone={load} />)}
        </div>
      )}
    </>
  );
}

function OrderCard({ order, shortItems, onDone }: {
  order: Order; shortItems: number | undefined; onDone: () => void | Promise<void>;
}) {
  const balance = order.total - order.paidAmount;
  const paidPct = order.total > 0 ? Math.round((order.paidAmount / order.total) * 100) : 0;

  return (
    <Card className="hover:border-brand-yellow/40 transition-colors">
      <CardBody className="py-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          {/* Who + which */}
          <Link href={`/sales/orders/${order.id}`} className="flex items-center gap-3 flex-1 min-w-0 group">
            <Avatar initials={order.customerInitials} size="md" />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-navy-900 dark:text-white truncate group-hover:text-brand-yellow transition-colors">
                {order.customerName}
                {/* Who created it, in brackets -- the person's name, never the
                    role's (the owner, 30 Sep). */}
                {order.createdBy && (
                  <span className="font-normal text-slate-500 dark:text-slate-400"> ({order.createdBy})</span>
                )}
              </div>
              <div className="tabular text-2xs text-slate-500 dark:text-slate-400">
                {order.orderNo} · {formatDate(order.orderDate)} · {order.city}
              </div>
            </div>
          </Link>

          {/* Where it has reached */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <StatusPill variant={getStatusVariant(order.status)}>
              {statusLabel(order.status)}
            </StatusPill>
            <StockWarningMark shortItems={shortItems} />
            {order.deliveryState && order.deliveryState !== "NOT_DISPATCHED" && (
              <StatusPill variant={DELIVERY_STATE_VARIANT[order.deliveryState]}>
                {statusLabel(order.deliveryState)}
              </StatusPill>
            )}
            {order.channel && order.deliveryState && order.deliveryState !== "NOT_DISPATCHED" && (
              <span className="text-2xs text-slate-500 dark:text-slate-400">
                {[order.channelName, order.carrier].filter(Boolean).join(" · ")}
                {order.trackingNo !== "—" && <span className="tabular"> · {order.trackingNo}</span>}
              </span>
            )}
          </div>

          {/* Money */}
          <div className="flex items-center gap-4 lg:w-56 lg:justify-end">
            <div className="text-right">
              <div className="tabular text-sm font-bold text-navy-900 dark:text-white">
                {formatMoney(order.total)}
              </div>
              <div
                className={cn(
                  "tabular text-2xs font-medium",
                  balance === 0
                    ? "text-success"
                    : order.paidAmount > 0
                      ? "text-warning"
                      : "text-slate-400"
                )}
              >
                {balance === 0
                  ? "Paid"
                  : order.paidAmount > 0
                    ? `${paidPct}% paid · ${formatMoney(balance)} left`
                    : "Unpaid"}
              </div>
            </div>
            <QuickAction order={order} onDone={onDone} />
          </div>
        </div>
      </CardBody>
    </Card>
  );
}

/**
 * One button that does the obvious next thing for this order -- and actually
 * does it.
 *
 * Send and Delivered used to call toast.success and nothing else. The screen
 * said "Sent to Order Department", the order stayed exactly where it was, and
 * the only way to find out was to reload the page. Both now PATCH the status
 * and reload the list; the API decides whether the move is allowed and says so
 * if it is not.
 *
 * Print is new, and is the reason the row needed a third button: an order that
 * has been invoiced is one somebody wants to print from the list, not after
 * two more clicks.
 */
function QuickAction({ order, onDone }: { order: Order; onDone: () => void | Promise<void> }) {
  const [busy, setBusy] = React.useState(false);

  async function move(statusKey: string, saying: string) {
    setBusy(true);
    try {
      const res = await axios.patch<{ message: string }>(
        `${API_BASE_URL}/sales/orders/${order.id}/status`,
        { statusKey, reason: null },
        { headers: authHeader() }
      );
      toast.success(saying, { description: res.data.message });
      await onDone();
    } catch (e) {
      toast.error("Could not update the order", { description: apiMessage(e, "Please try again.") });
    } finally {
      setBusy(false);
    }
  }

  /* The bill. window.open carries no Authorization header, so the link has to
     be one that needs none -- and the raw Cloudinary URL is not it: PDF
     delivery is blocked on that account, so a stored link opens a 401. The API
     returns whichever link actually works. See lib/documents.ts. */
  /* THE BILL (27 Sep). Print opens the browser's print dialog on the bill,
     rebuilt from the database by the API and fetched with the sign-in header;
     Download saves it. No popup, no dependence on the Cloudinary copy being
     served -- the reason Print did nothing before is in lib/documents.ts. */
  async function printBill() {
    if (!order.invoiceId) return;
    setBusy(true);
    try {
      if (!(await printPdf(`/sales/invoices/${order.invoiceId}/pdf`)))
        toast.error("Could not open the bill", { description: "Try again in a moment." });
    } finally {
      setBusy(false);
    }
  }

  const spinner = <Loader2 className="size-4 animate-spin" />;

  if (order.status === "DRAFT") {
    return (
      <Button variant="accent" size="sm" className="gap-1 flex-shrink-0"
        disabled={busy} onClick={() => void move("SUBMITTED", "Sent for confirmation")}>
        {busy ? spinner : <Send />} Send
      </Button>
    );
  }

  if (order.status === "DISPATCHED") {
    return (
      <Button variant="accent" size="sm" className="gap-1 flex-shrink-0"
        disabled={busy} onClick={() => void move("DELIVERED", "Marked delivered")}>
        {busy ? spinner : <Check />} Delivered
      </Button>
    );
  }

  /* The mock had one ON_THE_WAY state; the database splits it into BOOKED /
     AWAITING / IN_TRANSIT / OUT_FOR_DELIVERY, so "still out there" is a set. */
  const inFlight =
    order.deliveryState !== null &&
    ["BOOKED", "AWAITING", "IN_TRANSIT", "OUT_FOR_DELIVERY"].includes(order.deliveryState);

  /* The channel the salesman confirms himself -- the hand delivery. Read off
     the channel's ConfirmedByRole in the database rather than its key, which is
     the same rule DeliveryController enforces on the way in. */
  if (order.channelConfirmedBy === "sales" && inFlight) {
    return (
      <Button variant="accent" size="sm" className="gap-1 flex-shrink-0"
        disabled={busy} onClick={() => void move("DELIVERED", "Marked delivered")}>
        {busy ? spinner : <Check />} Delivered
      </Button>
    );
  }

  if (inFlight) {
    return (
      <Button variant="secondary" size="sm" className="gap-1 flex-shrink-0" asChild>
        <Link href={`/sales/orders/${order.id}`}><Truck /> Track</Link>
      </Button>
    );
  }

  if (order.invoiceId) {
    return (
      <Button variant="secondary" size="sm" className="gap-1 flex-shrink-0"
        disabled={busy} onClick={() => void printBill()}
        aria-label={`Print bill ${order.invoiceNo ?? ""}`}>
        {busy ? spinner : <Printer />} Print
      </Button>
    );
  }

  return (
    <Button variant="ghost" size="icon-sm" className="flex-shrink-0" asChild>
      <Link href={`/sales/orders/${order.id}`} aria-label="Open order"><ChevronRight /></Link>
    </Button>
  );
}
