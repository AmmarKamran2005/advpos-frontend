"use client";

import * as React from "react";
import { Trash2, Lock, Plus, ChevronsUpDown } from "lucide-react";
import { Card, CardBody } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from "@/components/ui/command";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * The day's expenses as a table
 * ─────────────────────────────────────────────────────────────────────────────
 * The owner asked for "Excel-like input boxes": open a date and type as many
 * expenses as the day had. Since 27 Oct it looks and works like the Voucher
 * Book (accounting/vouchers/table) -- the same table, the same cells, the same
 * searchable account picker, and a "+ Add row" button under it. There is no
 * payment method (the owner, 1 Nov): the paid-from account says cash or bank.
 *
 * EVERY ACCOUNT ON BOTH SIDES (the owner, 8 Nov). The Expense head and Paid
 * from cells offer every account of the chart, every customer and supplier and
 * every member of staff, grouped -- Paid from leads with Cash on Hand, Meezan
 * and Faysal, the head with the Expenses group. No vendor column: vendors are
 * gone. A head that is somebody's salary account says whose -- that line lands
 * on their staff ledger (the owner, 1 Nov).
 *
 *   - Tab moves right (the browser's own order). Enter does too; Enter in the
 *     last cell of the last row adds the next row, the way the old book moved
 *     down the grid. Shift+Enter goes back. Up / Down move between rows in the
 *     same column, in the text cells.
 *   - "+ Add row" adds an empty row. Rows left completely empty are ignored
 *     when the sheet is saved.
 *   - Every row can be deleted.
 *   - A row is checked as soon as the cursor leaves it (and every row when
 *     Save is pressed); the problem is shown under the row, not in a toast.
 *
 * On a narrow screen the table scrolls sideways inside its card, as the
 * Voucher Book does; the page itself never does.
 *
 * The page owns the rows; this component only draws them and reports edits.
 */

/**
 * One choice in an account cell -- GET /expense-sheets/lookups. `key` is
 * "a:{accountId}", "p:{partyId}" (a customer or supplier on its control
 * account) or "s:{staffId}" (a member of staff on 2140).
 */
export type AccountOption = {
  key: string; label: string; group: string; accountId: number;
  partyId: number | null; staffId: number | null; hint: string;
  /** For a head: whose salary account it is, if anybody's. */
  staffName?: string | null;
};

/** One side of a line: the account, and the person on it if any. */
export type Side = { accountId: number; partyId: number | null; staffId: number | null };

export function sideKey(s: Side) {
  return s.partyId ? `p:${s.partyId}` : s.staffId ? `s:${s.staffId}` : s.accountId ? `a:${s.accountId}` : "";
}

export function sideOf(o: AccountOption): Side {
  return { accountId: o.accountId, partyId: o.partyId, staffId: o.staffId };
}

export const EMPTY_SIDE: Side = { accountId: 0, partyId: null, staffId: null };

export type GridRow = {
  /** Stable React key -- the line id for a saved line, a random one for a new row. */
  key: string;
  id?: number;
  expenseNo?: string;
  head: Side;
  description: string;
  paid: Side;
  /** Kept as typed, so "12." is not rewritten to "12" under the cursor. */
  amount: string;
  /** Already in the ledger on its own (a pre-sheet expense): shown, never edited. */
  locked?: boolean;
  /** Reversed on its own before sheets existed: printed struck through, not counted. */
  excluded?: boolean;
  /** Names as the API sent them, for read-only rows. */
  headName?: string;
  headCode?: string;
  paidFrom?: string;
  status?: string;
};

export type Field = "expenseAccountId" | "description" | "paidFromAccountId" | "amount" | "row";
export type RowErrors = Partial<Record<Field, string>>;

/* The cells a cursor can stop in, in reading order. */
const COLS: Exclude<Field, "row">[] = ["expenseAccountId", "description", "paidFromAccountId", "amount"];

export function newRowKey() {
  return `n${Math.random().toString(36).slice(2, 10)}`;
}

export function parseAmount(s: string): number {
  const n = Number.parseFloat(s.replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
}

/** Nothing typed into it: a fresh row, or one cleared out. */
export function isBlank(r: GridRow) {
  return !r.id && !r.head.accountId && !r.description.trim() && !r.amount.trim();
}

/** The same rules the API applies, so a mistake is caught while typing. */
export function validateRow(r: GridRow): RowErrors {
  if (r.locked || isBlank(r)) return {};
  const e: RowErrors = {};
  if (!r.head.accountId) e.expenseAccountId = "Pick an expense head";
  if (r.description.length > 500) e.description = "Keep the description under 500 characters";
  if (!r.paid.accountId) e.paidFromAccountId = "Pick the account it was paid from";
  else if (sideKey(r.paid) === sideKey(r.head)) e.paidFromAccountId = "It cannot be paid from the account it is booked to";
  const amount = parseAmount(r.amount);
  if (!r.amount.trim() || amount <= 0) e.amount = "Enter an amount above zero";
  return e;
}

export function ExpenseGrid({
  rows,
  editable,
  heads,
  paidFrom,
  errors,
  showAllErrors,
  onRowsChange,
  onClearError,
  defaultPaid,
}: {
  rows: GridRow[];
  editable: boolean;
  heads: AccountOption[];
  paidFrom: AccountOption[];
  /** Server-side refusals by row key. */
  errors: Record<string, RowErrors>;
  /** After Save is pressed every row shows its problems, visited or not. */
  showAllErrors: boolean;
  onRowsChange: (rows: GridRow[]) => void;
  onClearError: (rowKey: string, field: Field) => void;
  defaultPaid: Side;
}) {
  const gridRef = React.useRef<HTMLDivElement>(null);
  /* Rows the cursor has left: only those show their own mistakes before Save,
     so a row is not painted red while it is still being typed. */
  const [visited, setVisited] = React.useState<Set<string>>(() => new Set());

  /** An empty row paid from the same account as the row above it. */
  const blankRow = React.useCallback(
    (list: GridRow[]): GridRow => {
      const prevPaid = [...list].reverse().find((r) => r.paid.accountId)?.paid ?? defaultPaid;
      return { key: newRowKey(), head: EMPTY_SIDE, description: "", paid: prevPaid, amount: "" };
    },
    [defaultPaid]
  );

  function update(index: number, patch: Partial<GridRow>, field: Field) {
    const next = rows.map((r, i) => (i === index ? { ...r, ...patch } : r));
    onClearError(rows[index].key, field);
    onRowsChange(next);
  }

  function addRow() {
    const next = [...rows, blankRow(rows)];
    onRowsChange(next);
    focusCell(next.length - 1, 0);
  }

  function remove(index: number) {
    const next = rows.filter((_, i) => i !== index);
    /* Never an empty table on an open sheet -- one blank row to type into. */
    onRowsChange(editable && !next.some((r) => !r.locked) ? [...next, blankRow(next)] : next);
  }

  function focusCell(row: number, col: number) {
    const go = () => {
      const el = gridRef.current?.querySelector<HTMLElement>(`[data-cell="${row}-${col}"]`);
      if (!el) return false;
      el.focus();
      if (el instanceof HTMLInputElement) el.select();
      return true;
    };
    /* Straight away when the cell is already there; if a row is still being
       added, once React has drawn it. (A timeout, not requestAnimationFrame,
       which a background tab never runs.) */
    if (!go()) setTimeout(go, 0);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLElement>, row: number, col: number) {
    const isText = e.currentTarget instanceof HTMLInputElement;
    if (e.key === "Enter") {
      e.preventDefault();
      if (e.shiftKey) {
        if (col > 0) focusCell(row, col - 1);
        else if (row > 0) focusCell(row - 1, COLS.length - 1);
      } else if (col < COLS.length - 1) {
        focusCell(row, col + 1);
      } else if (row < rows.length - 1) {
        focusCell(row + 1, 0);
      } else {
        addRow();
      }
    } else if (isText && e.key === "ArrowDown" && row < rows.length - 1) {
      e.preventDefault();
      focusCell(row + 1, col);
    } else if (isText && e.key === "ArrowUp" && row > 0) {
      e.preventDefault();
      focusCell(row - 1, col);
    }
  }

  function onRowBlur(e: React.FocusEvent<HTMLTableRowElement>, key: string) {
    /* Leaving the row altogether, not moving between its own cells. A
       popover's list is portalled outside the row, so a click into it is not
       "leaving" either. */
    const to = e.relatedTarget as Node | null;
    if (e.currentTarget.contains(to)) return;
    if (to instanceof Element && to.closest("[data-radix-popper-content-wrapper]")) return;
    setVisited((v) => (v.has(key) ? v : new Set(v).add(key)));
  }

  const lineTotal = rows.filter((r) => !isBlank(r) && !r.excluded).reduce((s, r) => s + parseAmount(r.amount), 0);
  let lineNo = 0;

  return (
    <Card>
      <div ref={gridRef} className="overflow-x-auto">

        <table className="w-full text-sm min-w-[52rem] table-fixed">
          <thead className="bg-slate-50 dark:bg-navy-800 text-2xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <tr>
              <th className="px-2 py-2 text-left w-10">#</th>
              <th className="px-2 py-2 text-left w-64">Expense head</th>
              <th className="px-2 py-2 text-left">Description</th>
              <th className="px-2 py-2 text-left w-60">Paid from</th>
              <th className="px-2 py-2 text-right w-36">Amount</th>
              <th className="px-2 py-2 w-10" />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={6} className="px-3 py-3 text-center text-xs text-slate-400">No expenses on this day.</td></tr>
            )}
            {rows.map((r, i) => {
              const blank = isBlank(r);
              if (!blank) lineNo++;
              const shown = showAllErrors || visited.has(r.key) ? validateRow(r) : {};
              const errs: RowErrors = { ...shown, ...(errors[r.key] ?? {}) };
              const messages = Object.values(errs).filter(Boolean) as string[];
              const readOnly = !editable || r.locked;

              return (
                <React.Fragment key={r.key}>
                  <tr
                    onBlur={(e) => onRowBlur(e, r.key)}
                    className={cn(
                      "border-t border-slate-100 dark:border-navy-700 align-top",
                      readOnly && "bg-slate-50/40 dark:bg-navy-900/30",
                      r.excluded && "opacity-60",
                      messages.length > 0 && "bg-danger/5"
                    )}
                  >
                    {/* the line number -- a padlock on a line that cannot be
                        typed over on a sheet that otherwise can */}
                    <td className={cn("px-2 tabular text-slate-400", readOnly ? "py-2" : "py-1.5 pt-3")}>
                      {editable && r.locked
                        ? <Lock className="size-3 text-slate-400 mt-0.5" aria-label="Posted on its own" />
                        : blank ? "" : lineNo}
                    </td>

                    {/* expense head */}
                    <td className={readOnly ? "px-2 py-2" : "px-2 py-1.5"}>
                      {readOnly ? (
                        <span className="font-medium text-navy-900 dark:text-white">
                          {r.headName ?? heads.find((h) => h.key === sideKey(r.head))?.label ?? "—"}
                          {r.expenseNo && <span className="block text-2xs tabular text-slate-400">{r.expenseNo}</span>}
                        </span>
                      ) : (
                        <OptionPicker
                          cell={`${i}-0`}
                          options={heads}
                          value={sideKey(r.head)}
                          /* A line booked to an account that is not offered any
                             more keeps its name visible until it is changed. */
                          strayName={r.head.accountId && !heads.some((h) => h.key === sideKey(r.head))
                            ? `${r.headName ?? "Closed account"} — change this` : null}
                          placeholder="Choose head…"
                          invalid={!!errs.expenseAccountId}
                          label={`Expense head, line ${i + 1}`}
                          onChange={(o) => { update(i, { head: sideOf(o) }, "expenseAccountId"); focusCell(i, 1); }}
                        />
                      )}
                    </td>

                    {/* description */}
                    <td className={readOnly ? "px-2 py-2 text-slate-500 dark:text-slate-400" : "px-2 py-1.5"}>
                      {readOnly ? (r.description || "—") : (
                        <Input
                          data-cell={`${i}-1`}
                          aria-label={`Description, line ${i + 1}`}
                          aria-invalid={!!errs.description}
                          value={r.description}
                          maxLength={500}
                          placeholder="What was it for?"
                          onChange={(e) => update(i, { description: e.target.value }, "description")}
                          onKeyDown={(e) => onKeyDown(e, i, 1)}
                        />
                      )}
                    </td>

                    {/* paid from */}
                    <td className={readOnly ? "px-2 py-2 text-slate-700 dark:text-slate-200" : "px-2 py-1.5"}>
                      {readOnly ? (r.paidFrom ?? paidFrom.find((o) => o.key === sideKey(r.paid))?.label ?? "—") : (
                        <OptionPicker
                          cell={`${i}-2`}
                          options={paidFrom}
                          value={sideKey(r.paid)}
                          strayName={r.paid.accountId && !paidFrom.some((o) => o.key === sideKey(r.paid))
                            ? `${r.paidFrom ?? "Closed account"} — change this` : null}
                          placeholder="Paid from…"
                          invalid={!!errs.paidFromAccountId}
                          label={`Paid from, line ${i + 1}`}
                          onChange={(o) => { update(i, { paid: sideOf(o) }, "paidFromAccountId"); focusCell(i, 3); }}
                        />
                      )}
                    </td>

                    {/* amount */}
                    <td className={readOnly ? "px-2 py-2 text-right" : "px-2 py-1.5"}>
                      {readOnly ? (
                        <span className={cn("tabular font-semibold text-navy-900 dark:text-white",
                          r.excluded && "line-through text-slate-400 dark:text-slate-500")}>
                          {formatMoney(parseAmount(r.amount), { decimals: 2 })}
                        </span>
                      ) : (
                        <Input
                          data-cell={`${i}-3`}
                          aria-label={`Amount, line ${i + 1}`}
                          aria-invalid={!!errs.amount}
                          inputMode="decimal"
                          autoComplete="off"
                          className="text-right tabular"
                          value={r.amount}
                          placeholder="0.00"
                          onChange={(e) => {
                            /* Digits, one point, two places. Commas typed by habit are dropped. */
                            const v = e.target.value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");
                            const [whole, frac] = v.split(".");
                            update(i, { amount: frac !== undefined ? `${whole}.${frac.slice(0, 2)}` : whole }, "amount");
                          }}
                          onKeyDown={(e) => onKeyDown(e, i, 3)}
                        />
                      )}
                    </td>

                    {/* delete */}
                    <td className={readOnly ? "px-2 py-2" : "px-2 py-1.5"}>
                      {(editable && r.locked) || r.excluded ? (
                        <span title={`${r.excluded ? "Reversed on its own" : "Posted on its own"} before day sheets existed. It cannot be changed here.`}
                          className="inline-flex text-slate-400 mt-0.5">
                          <Lock className="size-3" />
                        </span>
                      ) : editable && (
                        <Button variant="ghost" size="icon-sm" tabIndex={-1} aria-label={`Delete line ${i + 1}`}
                          title="Delete this line" onClick={() => remove(i)}>
                          <Trash2 className="size-4 text-danger" />
                        </Button>
                      )}
                    </td>
                  </tr>

                  {messages.length > 0 && (
                    <tr className="bg-danger/5">
                      <td />
                      <td colSpan={5} className="px-2 pb-2 text-xs text-danger" role="alert">{messages.join(" · ")}</td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <CardBody className="border-t border-slate-200 dark:border-navy-700 flex flex-wrap items-center justify-between gap-3">
        {editable ? (
          <Button variant="secondary" size="sm" className="gap-1.5" onClick={addRow}>
            <Plus /> Add row
          </Button>
        ) : <span />}
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs tabular">
          <span className="text-slate-500">Lines <b className="text-navy-900 dark:text-white">{lineNo}</b></span>
          <span className="text-slate-500">Day total <b className="text-danger">{formatMoney(lineTotal, { decimals: 2 })}</b></span>
        </div>
      </CardBody>
    </Card>
  );
}

/**
 * An account cell: type a name or code, pick one -- grouped the way the API
 * sends them (Cash & Bank, Customers, Suppliers, Staff, then the chart).
 */
function OptionPicker({
  cell, options, value, strayName, placeholder, invalid, label, onChange,
}: {
  cell: string;
  options: AccountOption[];
  value: string;
  strayName: string | null;
  placeholder: string;
  invalid: boolean;
  label: string;
  onChange: (o: AccountOption) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const chosen = options.find((o) => o.key === value) ?? null;
  const text = chosen ? chosen.label : strayName;
  const groups = React.useMemo(() => {
    const m = new Map<string, AccountOption[]>();
    for (const o of options) m.set(o.group, [...(m.get(o.group) ?? []), o]);
    return [...m.entries()];
  }, [options]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-cell={cell}
          aria-label={invalid ? `${label} (required)` : label}
          className={cn(
            "w-full h-9 px-3 rounded-lg border bg-white dark:bg-navy-800 text-left text-sm flex items-center gap-2 transition-all",
            "focus:outline-none focus:border-brand-yellow focus:shadow-glow-yellow hover:border-brand-yellow",
            invalid ? "border-danger" : "border-slate-200 dark:border-navy-700"
          )}
        >
          <span className={cn("flex-1 truncate", text ? "text-navy-900 dark:text-white" : "text-slate-400")}>
            {text ?? placeholder}
          </span>
          {chosen?.staffName && <span className="text-2xs text-info-dark dark:text-info-light shrink-0">staff ledger</span>}
          {chosen && chosen.group !== "Expenses" && chosen.group !== "Cash & Bank" && (
            <span className="text-2xs text-slate-400 shrink-0">{chosen.group}</span>
          )}
          <ChevronsUpDown className="size-3.5 text-slate-400 shrink-0" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(92vw,28rem)] p-0" align="start">
        <Command>
          <CommandInput placeholder="Type a name or code…" />
          <CommandList className="max-h-80">
            <CommandEmpty>None found.</CommandEmpty>
            {groups.map(([group, list]) => (
              <CommandGroup key={group} heading={group}>
                {list.map((o) => (
                  <CommandItem key={o.key} value={`${o.label} ${o.hint} ${o.group} ${o.staffName ?? ""}`}
                    onSelect={() => { onChange(o); setOpen(false); }}>
                    <span className="flex-1 truncate text-sm">{o.label}</span>
                    {o.staffName && <span className="text-2xs text-info-dark dark:text-info-light shrink-0">→ {o.staffName}&apos;s ledger</span>}
                    <span className="text-2xs tabular text-slate-400 shrink-0">{o.hint}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
