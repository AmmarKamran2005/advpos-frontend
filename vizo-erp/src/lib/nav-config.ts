import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  ShoppingCart,
  Users,
  Truck,
  Package,
  Wallet,
  BarChart3,
  Send,
  PackageX,
  Settings2,
} from "lucide-react";

export type NavBadge = {
  text: string;
  variant: "success" | "warning" | "danger" | "info" | "accent" | "muted";
};

/**
 * Names a count the sidebar fetches at runtime.
 *
 * The alternative -- and what was here -- is a number typed into this file.
 * "Limit Alerts" carried a hard-coded 3 whether the queue held three orders,
 * none, or thirty. A badge that is always wrong is worse than no badge: people
 * stop believing the ones that are right.
 *
 * A live badge shows nothing at all while it is loading and nothing when the
 * count is zero, so it never claims work that is not there.
 */
export type LiveBadgeKey = "creditHolds" | "newOrders" | "newCustomers";

export type NavChild = {
  label: string;
  href: string;
  match: string;
  badge?: NavBadge;
  liveBadge?: LiveBadgeKey;
  /** Hidden unless the signed-in role holds at least one of these. */
  perms?: string[];
  /** Hidden for these roles even when they hold the permission. */
  hideForRoles?: string[];
};

export type NavNode =
  | { type: "section"; label: string; perms?: string[] }
  | {
      type: "item";
      label: string;
      icon: LucideIcon;
      href: string;
      match: string;
      badge?: NavBadge;
      liveBadge?: LiveBadgeKey;
      perms?: string[];
    }
  | {
      type: "group";
      label: string;
      icon: LucideIcon;
      match: string;
      children: NavChild[];
    };

/**
 * Labels here are the words the staff actually use — no accounting jargon on
 * screens the sales and order teams live in. The accounting group keeps the
 * standard statement names, because the accountant works by those.
 */
export const navigation: NavNode[] = [
  {
    type: "item",
    label: "Dashboard",
    icon: LayoutDashboard,
    href: "/dashboard",
    match: "dashboard",
  },



    { type: "section", label: "Stock" },
  {
    type: "group",
    label: "Stock",
    icon: Package,
    match: "inventory",
    children: [
      /* ITEMS ARE NOT THE ORDER DESK'S. The owner's rule, 21 September: the
         Order Department works Stock in Hand, Transfers, Stock Correction and
         Stock History -- and never sees the item catalogue, Categories or
         Brands, and cannot create any of them. Items therefore has its OWN
         right, products.view, instead of hanging off stock.view (which the
         order desk needs for the four screens below). Migration 23 makes the
         grants. */
      { label: "Items",            href: "/inventory/products",     match: "inventory.products",     perms: ["products.view"] },
      { label: "Categories",       href: "/inventory/categories",   match: "inventory.categories",   perms: ["products.manage"] },
      { label: "Brands",           href: "/inventory/brands",       match: "inventory.brands",       perms: ["products.manage"] },
      { label: "Stock in Hand",    href: "/inventory/stock-levels", match: "inventory.stock-levels", perms: ["stock.view"] },
      { label: "Transfers",        href: "/inventory/transfers",    match: "inventory.transfers",    perms: ["stock.transfer"] },
      { label: "Stock Correction", href: "/inventory/adjustments",  match: "inventory.adjustments",  perms: ["stock.correct"] },
      { label: "Stock History",    href: "/inventory/movements",    match: "inventory.movements",    perms: ["stock.view"] },
    ],
  },

  
  { type: "section", label: "Daily Work" },
  {
    type: "group",
    label: "Sales",
    icon: ShoppingCart,
    match: "sales",
    children: [
      /* newOrders: orders created since this person last opened the list
         (Super Admin, accountant, order desk -- SidebarBadgesController). */
      { label: "Orders",          href: "/sales/orders",       match: "sales.orders",   perms: ["orders.view"], liveBadge: "newOrders" },
      { label: "Sale Invoices",   href: "/sales/invoices",     match: "sales.invoices", perms: ["invoices.view"] },
      { label: "Counter Sale",    href: "/sales/direct",       match: "sales.direct",   perms: ["sales.direct"] },
      { label: "Sales Returns",   href: "/sales/returns",      match: "sales.returns",  perms: ["returns.sales"] },
      { label: "Limit Alerts",    href: "/sales/credit-holds", match: "sales.credit-holds", perms: ["limits.manage"], liveBadge: "creditHolds" },
      /* The rep's own money screen (the owner, 1 Nov). Accounts confirms on
         Confirm Collections, so it is not on their menu. */
      { label: "Payment Collection", href: "/sales/collections", match: "sales.collections", perms: ["orders.view"], hideForRoles: ["accountant", "order-dept"] },
    ],
  },
  {
    type: "group",
    label: "Purchases",
    icon: Truck,
    match: "purchases",
    children: [
      /* Super Admin only since 26 Sep (only that role holds purchases.view,
         and the API and proxy.ts refuse everyone else by role). No "Stock
         Received": a purchase order is received the moment it is saved. */
      { label: "Orders to Supplier", href: "/purchases/orders",   match: "purchases.orders",   perms: ["purchases.view"] },
      { label: "Purchase Invoices",  href: "/purchases/invoices", match: "purchases.invoices", perms: ["purchases.view"] },
      { label: "Logistics Companies", href: "/purchases/logistics", match: "purchases.logistics", perms: ["purchases.view"] },
    ],
  },
  /* PACKING IS BACK, as a different screen entirely. The pre-chain queue this
     used to be -- its own PACKED status, the only place stock ever came off a
     shelf -- was retired 22 September (migration 21); stock leaves at
     Dispatched now, from the place the order screen asks for. What reopened
     23 September at the same address is the Order Department's own home page:
     three dropdowns down to one order, its lines with the Super Admin's own
     price and an editable quantity, then the courier step Dispatch already
     had. Same two roles as Dispatch, because it ends in the same action. */
  {
    type: "item",
    label: "Packing",
    icon: Package,
    href: "/packing",
    match: "packing",
    perms: ["delivery.manage"],
  },
  {
    type: "item",
    label: "Dispatch",
    icon: Send,
    href: "/dispatch",
    match: "dispatch",
    perms: ["delivery.manage"],
  },
  {
    type: "item",
    label: "Claims",
    icon: PackageX,
    href: "/claims",
    match: "claims",
    perms: ["claims.view"],
  },
  {
    type: "item",
    label: "Delivery",
    icon: Truck,
    href: "/delivery",
    match: "delivery",
    perms: ["delivery.view"],
  },
  /* "Delivered" is no longer its own item (the owner, 26 September). It was
     the same /delivery screen pre-filtered to DELIVERED, and /delivery keeps
     its status filter and its ?status= link, so delivered orders are still
     one tap away -- without a second menu entry for one screen. */

  { type: "section", label: "People" },
  {
    type: "group",
    label: "People",
    icon: Users,
    match: "parties",
    children: [
      { label: "Customers",       href: "/parties/customers", match: "parties.customers", perms: ["customers.view"], liveBadge: "newCustomers" },
      { label: "Suppliers",       href: "/parties/suppliers", match: "parties.suppliers", perms: ["suppliers.manage", "purchases.view"] },
      /* Off the sales panel's menu (the owner, 30 Sep). A rep still logs a
         visit from the customer's own page; the list is the office's. */
      { label: "Customer Visits", href: "/parties/visits",    match: "parties.visits",    perms: ["visits.view"], hideForRoles: ["sales"] },
    ],
  },



  { type: "section", label: "Account", perms: ["money.view", "ledger.view"] },
  {
    type: "group",
    label: "Account",
    icon: Wallet,
    match: "accounting",
    children: [
      { label: "Confirm Collections", href: "/accounting/collections",  match: "accounting.collections", perms: ["money.manage"] },
      { label: "Vouchers",         href: "/accounting/vouchers",        match: "accounting.vouchers", perms: ["money.view"] },
      { label: "Expenses",         href: "/accounting/expenses",        match: "accounting.expenses", perms: ["expenses.manage"] },
      /* Every customer's and every staff member's account, from the books
         (26 September). Super Admin and Accountant: proxy.ts and the API
         both say so by role; ledger.view keeps them off anybody else's menu. */
      { label: "Customer Ledgers", href: "/ledgers/customers",          match: "accounting.customer-ledgers", perms: ["ledger.view"] },
      { label: "Staff Ledgers",    href: "/ledgers/staff",              match: "accounting.staff-ledgers",    perms: ["ledger.view"] },
      { label: "Account List",     href: "/accounting/coa",             match: "accounting.coa",      perms: ["ledger.view"] },
      { label: "Ledgers",          href: "/accounting/ledgers",         match: "accounting.ledgers",  perms: ["ledger.view"] },
      /* The Super Admin's and, since 27 Oct, the accountant's. */
      { label: "Manual Entries",   href: "/accounting/journal-entries", match: "accounting.je",       perms: ["ledger.manage"], hideForRoles: ["order-dept", "sales"] },
      /* It existed only as a link on a voucher; it is on the menu now that a
         statement can actually be started and loaded from it (E3, 27 Sep). */
      { label: "Bank Reconciliation", href: "/accounting/reconciliation", match: "accounting.recon", perms: ["ledger.manage"] },
      /* Trial Balance removed from the menu on the owner's word (27 Sep). */
      { label: "Income Statement", href: "/accounting/profit-loss",     match: "accounting.pl",       perms: ["statements.view"] },
      { label: "Balance Sheet",    href: "/accounting/balance-sheet",   match: "accounting.bs",       perms: ["statements.view"] },
      { label: "Year End",         href: "/accounting/period-close",    match: "accounting.pc",       perms: ["statements.view"] },
    ],
  },

  { type: "section", label: "Insights", perms: ["reports.view"] },
  {
    type: "group",
    label: "Reports",
    icon: BarChart3,
    match: "reports",
    children: [
      { label: "All Reports",     href: "/reports",                match: "reports.lib",      perms: ["reports.full"] },
      { label: "Sales Summary",   href: "/reports/sales-summary",  match: "reports.sales",    perms: ["reports.view"] },
      { label: "Top Customers",   href: "/reports/top-customers",  match: "reports.top-cust", perms: ["reports.full"] },
      /* Built 27 Sep (round E) -- they were "Not built" cards on /reports. A rep
         sees his own row / his own invoices; the API scopes it. */
      { label: "Sales by Salesperson", href: "/reports/sales-by-rep",     match: "reports.by-rep",     perms: ["reports.view"] },
      { label: "Sales by Product",     href: "/reports/sales-by-product", match: "reports.by-product", perms: ["reports.view"] },
      { label: "Recovery — Customers", href: "/reports/aging/customer", match: "reports.ar-aging", perms: ["reports.full"] },
      { label: "Recovery — Suppliers", href: "/reports/aging/supplier", match: "reports.ap-aging", perms: ["reports.full"] },
      /* Supplier Ledger: Super Admin and accountant (ledger.view). Purchase
         Summary: purchase prices, the Super Admin alone (purchases.view). */
      { label: "Supplier Ledger",  href: "/reports/supplier-ledger",  match: "reports.sup-ledger", perms: ["ledger.view"] },
      { label: "Purchase Summary", href: "/reports/purchase-summary", match: "reports.purchases",  perms: ["purchases.view"] },
      { label: "Slow Selling",    href: "/reports/slow-moving",    match: "reports.slow",     perms: ["stock.view"] },
      { label: "Not Selling",     href: "/reports/dead-stock",     match: "reports.dead",     perms: ["stock.view"] },
    ],
  },

  { type: "section", label: "Setup", perms: ["setup.manage", "users.manage", "activity.view"] },
  {
    type: "group",
    label: "Setup",
    icon: Settings2,
    match: "admin",
    children: [
      { label: "Locations",        href: "/admin/locations",     match: "admin.locations",  perms: ["setup.manage"] },
      { label: "Account Types",    href: "/admin/account-types", match: "admin.acctypes",   perms: ["setup.manage"] },
      { label: "Numbering",        href: "/admin/numbering",     match: "admin.numbering",  perms: ["setup.manage"] },
      { label: "Couriers",         href: "/admin/couriers",      match: "admin.couriers",   perms: ["setup.manage"] },
      { label: "Users",            href: "/admin/users",         match: "admin.users",      perms: ["users.manage"] },
      { label: "Roles",            href: "/admin/roles",         match: "admin.roles",      perms: ["users.manage"] },
      { label: "Settings",         href: "/admin/settings",      match: "admin.settings",   perms: ["setup.manage"] },
      { label: "Document Store",   href: "/admin/documents",     match: "admin.documents",  perms: ["setup.manage"] },
      { label: "Backup & Restore", href: "/admin/backup",        match: "admin.backup",     perms: ["backup.manage"] },
      { label: "Activity History", href: "/admin/audit-log",     match: "admin.audit",      perms: ["activity.view"] },
    ],
  },
];

/** Check if a current "match" key matches a target. e.g. "sales.orders" matches "sales" */
export function isActiveMatch(current: string | undefined, target: string) {
  if (!current || !target) return false;
  return current === target || current.startsWith(target + ".");
}

/** Below this, a group is not worth an accordion — show the links directly. */
const FLATTEN_AT = 2;

/**
 * Trim the tree down to what this role may see.
 *
 * Groups left with only a link or two are flattened into plain links: a role
 * with three screens should not have to open three accordions to reach them.
 * Section headings with nothing under them are dropped.
 */
export function navigationFor(can: (permission: string) => boolean, role?: string): NavNode[] {
  /* Takes the predicate rather than a role, so the menu is driven by the
     permission list the API put in the token. Edit a role in Setup > Roles and
     the sidebar follows on next sign-in -- no code change, no second copy of
     the permission matrix in the bundle. */
  const allowed = (perms?: string[]) => !perms || perms.length === 0 || perms.some(can);

  const visible: NavNode[] = [];

  for (const node of navigation) {
    if (node.type === "item") {
      if (allowed(node.perms)) visible.push(node);
      continue;
    }

    if (node.type === "group") {
      const children = node.children.filter(
        (c) => allowed(c.perms) && !(role && c.hideForRoles?.includes(role))
      );
      if (children.length === 0) continue;

      if (children.length <= FLATTEN_AT) {
        for (const child of children) {
          visible.push({
            type: "item",
            label: child.label,
            icon: node.icon,
            href: child.href,
            match: child.match,
            badge: child.badge,
            liveBadge: child.liveBadge,
          });
        }
      } else {
        visible.push({ ...node, children });
      }
      continue;
    }

    visible.push(node);
  }

  // Drop section headings with nothing under them.
  return visible.filter((node, i) => {
    if (node.type !== "section") return true;
    const next = visible[i + 1];
    return next !== undefined && next.type !== "section";
  });
}
