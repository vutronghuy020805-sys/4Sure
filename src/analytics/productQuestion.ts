import { productPerformance, summaryProducts, formatRangeVi } from './index';
import type { CanonicalDataset, Platform } from './model';
import type { DatasetFilter } from './filters';
import type { DateRange } from './period';

export function productChatData(dataset: CanonicalDataset, range: DateRange, platforms?: Platform[], filter?: DatasetFilter) {
  const perf = productPerformance(dataset, {...filter,range, platforms});
  const report = summaryProducts(dataset, {...filter,range, platforms});
  return {
    scope: perf.rows.length ? 'all_products_in_order_export' : 'listed_products_in_summary_only',
    products: perf.rows.length ? perf.rows.map(r => ({name:r.name, sku:r.sku, units:r.units, orders:r.orders, revenue:r.gmv, profit:r.profit.value, profitStatus:r.profit.status}))
      : report.rows.map(r => ({name:r.name, sku:r.sku, units:r.units, orders:r.orders, revenue:r.gmv, profit:null, profitStatus:'missing'})),
  };
}

export function answerProductQuestion(question: string, data: ReturnType<typeof productChatData>, range: DateRange, lang: 'vi' | 'en'): string | null {
  const q = question.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').toLowerCase();
  // Questions about reasons, other periods or conditions need contextual analysis.
  if (/tai sao|vi sao|nguyen nhan|so voi|thang truoc|hom qua|neu |why|last month|compare/.test(q)) return null;
  if (!/nhat|top\s*\d*|dan dau|highest|most|best.sell/.test(q)) return null;
  const units = /so luong|san luong|ban chay|ban nhieu|units|best.sell|most sold/.test(q);
  const revenue = /doanh thu|doanh so|revenue/.test(q);
  const profit = /loi nhuan|loi nhieu|lai nhieu|profit/.test(q);
  if ([units,revenue,profit].filter(Boolean).length !== 1) return null;
  const metric = units ? 'units' : revenue ? 'revenue' : 'profit';
  const rows = data.products.filter(r => r[metric] !== null).sort((a,b) => b[metric]! - a[metric]!);
  const vi = lang === 'vi';
  if (!rows.length) return vi ? 'Chưa đủ dữ liệu để xác định sản phẩm theo tiêu chí này trong khoảng ngày đang chọn.' : 'Not enough data to rank products for the selected period.';
  const top = q.match(/top\s*(\d+)/)?.[1];
  const count = top ? Math.min(10, Math.max(1, Number(top))) : rows.filter(r=>r[metric]===rows[0][metric]).length;
  const chosen = rows.slice(0,Math.min(count,10));
  const label = units ? (vi?'số lượng bán':'units sold') : revenue ? (vi?'doanh thu':'revenue') : (vi?'lợi nhuận':'profit');
  const lines = chosen.map(r => `**${r.name || r.sku}** — **${new Intl.NumberFormat(vi?'vi-VN':'en-US').format(r[metric]!)} ${units ? (vi?'sản phẩm':'units') : 'VND'}**${profit && r.profitStatus !== 'ok' ? (vi?' (ước tính chưa đủ chi phí)':' (partial estimate)') : ''}`);
  const scope = data.scope === 'listed_products_in_summary_only' ? (vi ? ' Chỉ xếp hạng các sản phẩm có trong báo cáo tổng hợp, chưa đại diện toàn shop.' : ' Ranking covers only products listed in the summary report.') : '';
  const missing = profit && data.products.some(r=>r.profit===null) ? (vi?' Một số sản phẩm thiếu giá vốn nên chưa được xếp hạng.':' Products without profit data are excluded.') : '';
  return `${vi?'Dẫn đầu về':'Highest'} **${label}** (${formatRangeVi(range)}):\n${lines.map((s,i)=>chosen.length>1?`${i+1}. ${s}`:s).join('\n')}\n${scope}${missing}`.trim();
}
