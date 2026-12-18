/* A stock warning's Transfer and Purchase buttons open the ordinary forms with
   the items already on them. The list travels in the address as
   `items=<productId>:<qty>,...` and the form checks it against its own lookups,
   so a hand-edited link can only ever name items the form would offer. */

export type PrefillItem = { productId: number; qty: number };

export function prefillQuery(items: PrefillItem[]) {
  return items.map((i) => `${i.productId}:${i.qty}`).join(",");
}

/** What the current address asks a form to start with. Browser only. */
export function readPrefill() {
  const q = new URLSearchParams(window.location.search);
  const id = (key: string) => {
    const n = Number(q.get(key));
    return Number.isInteger(n) && n > 0 ? n : null;
  };
  const items = (q.get("items") ?? "").split(",").flatMap((part) => {
    const [productId, qty] = part.split(":").map(Number);
    return Number.isInteger(productId) && productId > 0 && Number.isInteger(qty) && qty > 0
      ? [{ productId, qty }] : [];
  });
  return { from: id("from"), to: id("to"), items, order: (q.get("order") ?? "").slice(0, 30) };
}
