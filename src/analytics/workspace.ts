/**
 * Workspace merge: combines imported files into one canonical dataset.
 * Re-importing an overlapping export replaces the orders it contains (latest file wins),
 * so the same order is never counted twice.
 */
import { emptyDataset, type CanonicalDataset, type CostSettings, type Order, type OrderLine, type Product } from './model';

const WORKSPACE_ID = 'workspace';

function keyed<T>(rows: T[], key: (r: T) => string): Map<string, T> {
  return new Map(rows.map((r) => [key(r), r]));
}

function mergeKeyed<T>(base: T[], incoming: T[], key: (r: T) => string): T[] {
  const map = keyed(base, key);
  for (const r of incoming) map.set(key(r), r);
  return Array.from(map.values());
}

function mergeProduct(a: Product | undefined, b: Product): Product {
  if (!a) return b;
  return {
    ...a,
    name: a.name ?? b.name,
    // A newer catalog/order file updates category and niche.
    category: b.category ?? a.category,
    subcategory: b.subcategory ?? a.subcategory,
    productId: a.productId ?? b.productId,
    listPrice: b.listPrice ?? a.listPrice,
    // A cost present in the newer file updates the catalog.
    unitCogs: b.unitCogs ?? a.unitCogs,
  };
}

export function mergeIntoWorkspace(base: CanonicalDataset | null, incoming: CanonicalDataset): CanonicalDataset {
  const ws = base ? { ...base } : emptyDataset(WORKSPACE_ID, 'Dữ liệu của shop');
  ws.id = WORKSPACE_ID;

  // Orders: key by platform + id. An id that already belongs to another platform gets prefixed.
  const orderKey = (o: Order) => `${o.platform}|${o.orderId}`;
  const baseById = new Map(ws.orders.map((o) => [o.orderId, o.platform]));
  const renamed = new Map<string, string>();
  const incomingOrders = incoming.orders.map((o) => {
    const owner = baseById.get(o.orderId);
    if (owner && owner !== o.platform) {
      const id = `${o.platform}:${o.orderId}`;
      renamed.set(o.orderId, id);
      return { ...o, orderId: id };
    }
    return o;
  });
  const incomingLines: OrderLine[] = incoming.orderLines.map((l) => (renamed.has(l.orderId) ? { ...l, orderId: renamed.get(l.orderId)! } : l));

  const replaced = new Set(incomingOrders.map(orderKey));
  const replacedIds = new Set(incomingOrders.map((o) => o.orderId));
  const keptOrders = ws.orders.filter((o) => !replaced.has(orderKey(o)));
  ws.orders = [...keptOrders, ...incomingOrders];
  ws.orderLines = [...ws.orderLines.filter((l) => !replacedIds.has(l.orderId)), ...incomingLines];

  const products = keyed(ws.products, (p) => p.sku);
  for (const p of incoming.products) products.set(p.sku, mergeProduct(products.get(p.sku), p));
  ws.products = Array.from(products.values());

  ws.combos = mergeKeyed(ws.combos, incoming.combos, (c) => c.comboId);
  ws.campaigns = mergeKeyed(ws.campaigns, incoming.campaigns, (c) => c.campaignId);
  ws.ads = mergeKeyed(ws.ads, incoming.ads, (a) => `${a.periodStart ?? ''}|${a.date}|${a.platform}|${a.campaignId ?? ''}|${a.adName ?? ''}|${a.sku ?? ''}`);
  ws.liveSessions = mergeKeyed(ws.liveSessions, incoming.liveSessions, (s) => `${s.platform}|${s.sessionId}`);
  ws.affiliates = mergeKeyed(ws.affiliates, incoming.affiliates, (a) => `${a.periodStart ?? ''}|${a.date ?? ''}|${a.platform}|${a.creatorId}|${a.contentId ?? ''}`);
  ws.traffic = mergeKeyed(ws.traffic, incoming.traffic, (t) => `${t.periodStart ?? ''}|${t.date}|${t.platform}|${t.sku ?? ''}`);
  if (ws.keywords?.length || incoming.keywords?.length) {
    ws.keywords = mergeKeyed(ws.keywords ?? [], incoming.keywords ?? [], (k) => `${k.periodStart ?? ''}|${k.date}|${k.platform}|${k.adName ?? ''}|${k.sku ?? ''}|${k.keyword}|${k.matchType ?? ''}`);
  }
  if (ws.keywordSuggestions?.length || incoming.keywordSuggestions?.length) {
    // A planner export is a snapshot: the newer file replaces the keywords it lists.
    ws.keywordSuggestions = mergeKeyed(ws.keywordSuggestions ?? [], incoming.keywordSuggestions ?? [], (k) => `${k.platform}|${k.keyword}`);
  }
  ws.salesSummaries = mergeKeyed(ws.salesSummaries ?? [], incoming.salesSummaries ?? [], (r) => `${r.platform}|${r.periodStart ?? ''}|${r.date}|${r.stage}|${r.dimension}|${r.channel}|${r.key}`);
  ws.dailyMetrics = mergeKeyed(ws.dailyMetrics, incoming.dailyMetrics, (d) => `${d.date}|${d.platform}`);
  if (ws.reportedFigures?.length || incoming.reportedFigures?.length) {
    ws.reportedFigures = mergeKeyed(ws.reportedFigures ?? [], incoming.reportedFigures ?? [], (r) => `${r.platform}|${r.start}|${r.end}|${r.stage}|${r.source}|${r.scope}|${r.key}|${r.field}`);
  }
  if (ws.periodTotals?.length || incoming.periodTotals?.length) {
    ws.periodTotals = mergeKeyed(ws.periodTotals ?? [], incoming.periodTotals ?? [], (t) => `${t.platform}|${t.start}|${t.end}|${t.stage}`);
  }
  const incomingCostIds=new Set(incoming.costs.filter(c=>c.id).map(c=>`${c.platform}|${c.id}`));
  ws.costs = [...ws.costs.filter(c=>!c.id||!incomingCostIds.has(`${c.platform}|${c.id}`)), ...incoming.costs];
  ws.settlements = [...ws.settlements, ...incoming.settlements];
  ws.changeEvents = mergeKeyed(ws.changeEvents, incoming.changeEvents, (c) => c.id);
  ws.sources = [...ws.sources, ...incoming.sources];
  ws.importNotes = mergeKeyed(ws.importNotes || [], incoming.importNotes || [], (n) => n.vi);
  ws.estimatedFields = Array.from(new Set([...(ws.estimatedFields || []), ...(incoming.estimatedFields || [])]));
  return ws;
}

/**
 * Returns a new dataset object carrying these settings (engines cache per object).
 * User catalog overrides (category / niche per SKU) are applied to the products.
 */
export function withCostSettings(dataset: CanonicalDataset, settings: CostSettings | undefined): CanonicalDataset {
  const cat = settings?.skuCategory ?? {};
  const sub = settings?.skuSubcategory ?? {};
  if (Object.keys(cat).length === 0 && Object.keys(sub).length === 0) return { ...dataset, costSettings: settings };
  const bySku = new Map(dataset.products.map((p) => [p.sku, p]));
  for (const sku of new Set([...Object.keys(cat), ...Object.keys(sub)])) {
    const p = bySku.get(sku) ?? { sku };
    bySku.set(sku, { ...p, category: cat[sku] ?? p.category, subcategory: sub[sku] ?? p.subcategory });
  }
  return { ...dataset, products: Array.from(bySku.values()), costSettings: settings };
}
