import { comparePeriods, productPerformance, summaryProducts, orderHealth, adsSummary, liveSessions, dailySeries } from './index';
import type { CanonicalDataset, Platform, SummaryStage } from './model';
import type { DateRange, ComparisonMode } from './period';

export type SummaryPage = 'home' | 'products' | 'orders' | 'adsLive';
export type PageSnapshot = Omit<ReturnType<typeof buildPageSummary>, 'page'> & {page:string};
// Only computed aggregates leave the browser: never raw orders or customer details. SKU codes identify products.
export function buildPageSummary(dataset: CanonicalDataset, page: SummaryPage, range: DateRange, platforms: Platform[] | undefined, stage: SummaryStage, compareMode: ComparisonMode) {
  const filter = { range, platforms, stage };
  const cmp = comparePeriods(dataset, filter, compareMode);
  const keys = page === 'orders' ? ['orders', 'cancelledOrders', 'returnedOrders', 'refundedOrders', 'cancelRate', 'refundRate'] : page === 'adsLive' ? ['roas'] : ['gmv', 'netRevenue', 'orders', 'profit', 'margin', 'units', 'aov', 'roas', 'cancelRate', 'refundRate'];
  const metrics = Object.fromEntries(Object.entries(cmp.current.metrics).filter(([key]) => keys.includes(key)).map(([key, m]) => {
    const c = cmp.metrics[key as keyof typeof cmp.metrics];
    return [key, { value: m.value, unit: m.unit, status: m.status, previous: c.previous, changeRatio: c.percentageDelta, previousStatus: c.previousStatus }];
  }));
  let details: unknown = null;
  if (page === 'home') {
    const series = dailySeries(dataset, filter).filter(d => d.gmv !== null);
    const ranked = [...series].sort((a,b) => b.gmv! - a.gmv!);
    details = { daysWithRevenue: series.length, highestRevenueDay: ranked[0] ? {date:ranked[0].date, gmv:ranked[0].gmv} : null, lowestRevenueDay: ranked.length ? {date:ranked[ranked.length-1].date, gmv:ranked[ranked.length-1].gmv} : null };
  } else if (page === 'products') {
    const p = productPerformance(dataset, filter, cmp.previous.range);
    const ranked = [...p.rows].sort((a, b) => b.gmv - a.gmv);
    const summary = summaryProducts(dataset, filter);
    details = { productCount: p.rows.length, missingCogs: p.rows.filter(r => !r.hasCogs).length, lossMaking: p.rows.filter(r => r.profit.value !== null && r.profit.value < 0).length, unallocatedAdSpend: p.unallocatedAdSpend,
      topByRevenue: ranked.slice(0, 5).map((r, i) => ({ label: `${r.name || r.sku} (SKU ${r.sku})`, gmv: r.gmv, units: r.units, profit: r.profit.value, profitStatus: r.profit.status, cancelRate: r.cancelRate, growth: r.growth })),
      summaryReport: !p.rows.length ? { coverage: summary.coverage, period: summary.period, notes: summary.notes, listedProducts: summary.rows.length, topByRevenue: [...summary.rows].sort((a,b) => b.gmv-a.gmv).slice(0,5).map((r,i) => ({label: `${r.name || r.sku} (SKU ${r.sku})`, gmv:r.gmv, orders:r.orders, units:r.units, ctr:r.ctr, cvr:r.cvr})) } : undefined };
  } else if (page === 'orders') {
    const h = orderHealth(dataset, filter);
    details = { lifecycle: dataset.orders.length ? h.lifecycle : null, cancelRate: h.cancelRate, returnRate: h.returnRate, completionRate: h.completionRate, withoutReason: h.withoutReason, byPlatform: h.byPlatform, lifecycleAvailable: dataset.orders.length > 0 };
  } else if (page === 'adsLive') {
    const a = adsSummary(dataset, filter);
    const live = liveSessions(dataset, filter);
    details = { adsAvailable: a.available && a.rows.length > 0, ads: a.rows.length ? a.totals : null, campaigns: a.rows.length,
      topCampaignsBySpend: [...a.rows].sort((a,b) => (b.spend ?? 0)-(a.spend ?? 0)).slice(0,5).map((r,i) => ({ label:`Campaign #${i+1} by spend`, spend:r.spend, attributedRevenue:r.attributedRevenue, roas:r.roas, breakEvenRoas:r.breakEvenRoas, estimatedProfitAfterAds:r.estimatedProfitAfterAds, marginIsPartial:r.marginIsPartial, marginIsEstimate:r.marginIsEstimate })),
      losingCampaigns: a.rows.filter(r => r.estimatedProfitAfterAds !== null && r.estimatedProfitAfterAds < 0).length,
      liveSessions: live.length, live: live.slice(0, 12).map((r,i) => ({ label: `Live #${i+1}`, gmv: r.session.gmv ?? null, durationHours: r.durationHours, gmvPerHour:r.gmvPerHour, conversion:r.conversion, estimatedProfit:r.estimatedProfit, profitComplete:r.profitComplete, viewersUpOrdersDown:r.viewersUpOrdersDown })) };
  }
  return { page, range, platforms: platforms ?? ['all'], stage, coverage: cmp.current.coverage, previousCoverage: cmp.previous.coverage, metrics, details, conventions: 'Money: VND. Ratios: 0.1 = 10%. Null means missing, not zero. Identify products by their provided name first, with SKU only as optional context. Never invent product names. Profit can be partial. Ad-attributed revenue is not additional shop revenue.' };
}
