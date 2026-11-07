import * as React from "react";

/* ───────────────────────────────────────────────────────────────────────────
   EVERY ACCOUNT, GROUPED, FOR A <select> (the owner, 8 Nov: "paid from ka
   jahan jahan drop downs ha hr jagah pehla Cash on Hand, Meezan and Faysal hi
   ayega, likin ... pora db ma jitna bhi accounts honga sab ana chahye ...
   category group by krke").

   Cash & Bank leads, with Cash on Hand, Meezan and Faysal first; then the
   chart's own groups. Group headings themselves take no postings, so they are
   left out. Plain markup -- no hooks -- so it renders inside any SelectNative.
   ─────────────────────────────────────────────────────────────────────────── */

export type ChartAccount = { id: number; code: string; name: string; isGroup: boolean; type: string; group?: string };

const LEADING = ["1101", "1111", "1113"];
const GROUP_ORDER = ["Expenses", "Assets", "Liabilities", "Capital", "Revenue"];

/** The postable accounts in picker order, as [heading, accounts] pairs. */
export function groupAccounts(accounts: ChartAccount[]): [string, ChartAccount[]][] {
  const postable = accounts.filter((a) => !a.isGroup);
  const rank = (a: ChartAccount) => (LEADING.includes(a.code) ? LEADING.indexOf(a.code) : 99);
  const cash = postable.filter((a) => a.type === "Cash & Bank")
    .sort((a, b) => rank(a) - rank(b) || a.code.localeCompare(b.code));
  const rest = postable.filter((a) => a.type !== "Cash & Bank");
  const groups: [string, ChartAccount[]][] = [["Cash & Bank", cash]];
  for (const g of GROUP_ORDER) {
    const list = rest.filter((a) => (a.group ?? "Other") === g);
    if (list.length) groups.push([g, list]);
  }
  const other = rest.filter((a) => !GROUP_ORDER.includes(a.group ?? "Other"));
  if (other.length) groups.push(["Other", other]);
  return groups.filter(([, list]) => list.length > 0);
}

/** The first account in picker order -- Cash on Hand when it is there. */
export function firstAccountId(accounts: ChartAccount[]) {
  return groupAccounts(accounts)[0]?.[1][0]?.id ?? 0;
}

/** <optgroup>s for a SelectNative: every postable account, grouped. */
export function AccountOptionGroups({ accounts }: { accounts: ChartAccount[] }) {
  return (
    <>
      {groupAccounts(accounts).map(([group, list]) => (
        <optgroup key={group} label={group}>
          {list.map((a) => <option key={a.id} value={a.id}>{a.code} {a.name}</option>)}
        </optgroup>
      ))}
    </>
  );
}
