import { computeKpis } from './kpiEngine';
import { sliceDataset } from './filters';
import { adsSummary } from './adsLiveEngine';
import { productPerformance } from './productEngine';
import { emptyDataset, type CanonicalDataset, type Platform, type OrderStatus } from './model';
import type { DateRange } from './period';
import type { ParsedInternalFinanceData } from '../types/internalFinance';

export type ComparisonValue = { value: number | null; partial?: boolean };
export type ComparisonReport = { values: Record<string, ComparisonValue>; products: {sku:string;name:string;units:number;gmv:number;profit:number|null}[]; hasData:boolean };
export const comparisonGroups = [
  {title:'1 · Doanh thu và đơn hàng', rows:[['gmv','Doanh thu đặt hàng','vnd'],['netRevenue','Doanh thu sau hủy/hoàn','vnd'],['orders','Số đơn đặt','count'],['completedOrders','Đơn đã giao/hoàn tất','count'],['aov','Giá trị đơn trung bình','vnd']]},
  {title:'2 · Chi phí và lợi nhuận',rows:[['cogs','Giá vốn','vnd'],['platformFee','Phí sàn','vnd'],['paymentFee','Phí thanh toán','vnd'],['shipping','Vận chuyển shop chịu','vnd'],['sellerDiscount','Giảm giá shop chịu','vnd'],['otherCosts','Chi phí khác','vnd'],['profit','Lợi nhuận đóng góp','vnd'],['margin','Biên lợi nhuận','ratio']]},
  {title:'3 · Hoàn hàng, hủy đơn và rủi ro',rows:[['cancelledOrders','Đơn hủy / giao thất bại','count'],['cancelRate','Tỷ lệ hủy','ratio'],['returnedOrders','Đơn trả hàng','count'],['refundedOrders','Đơn hoàn tiền','count'],['refundRate','Tỷ lệ trả / hoàn','ratio'],['refund','Số tiền hoàn','vnd'],['missingCogs','SKU thiếu giá vốn','count']]},
  {title:'4 · SKU và hiệu quả sản phẩm',rows:[['skuCount','SKU có phát sinh đơn','count'],['units','Số lượng bán','count'],['losingSku','SKU có lợi nhuận âm (đã tính được)','count']]},
  {title:'5 · Quảng cáo và Affiliate',rows:[['adSpend','Chi phí quảng cáo','vnd'],['adRevenue','Doanh thu quy đổi từ quảng cáo','vnd'],['adOrders','Đơn quy đổi từ quảng cáo','count'],['roas','ROAS','multiple'],['affiliate','Hoa hồng Affiliate','vnd'],['affiliateRevenue','Doanh thu quy đổi Affiliate','vnd']]},
];

export function comparisonReport(dataset: CanonicalDataset, range: DateRange, platform: Platform): ComparisonReport {
  const filter={range,platforms:[platform]};
  const slice=sliceDataset(dataset,filter);
  const hasData=!!(slice.orders.length || slice.dailyMetrics.length);
  const k=computeKpis(dataset,filter);
  const values:Record<string,ComparisonValue>={};
  for(const [key,m] of Object.entries(k.metrics)) values[key]={value:hasData?m.value:null,partial:m.status==='partial'};
  for(const line of k.profit?.lines || []) if(!['gmv','netRevenue','profit'].includes(line.key)) values[line.key]={value:hasData && !['missing','unallocated'].includes(line.source)?line.amount:null,partial:['assumed','user_rate'].includes(line.source)};
  const products=productPerformance(dataset,filter).rows;
  values.skuCount={value:slice.orders.length?products.length:null};
  values.losingSku={value:products.some(p=>p.profit.value!==null)?products.filter(p=>p.profit.value!==null&&p.profit.value<0).length:null,partial:products.some(p=>p.profit.status!=='ok')};
  values.missingCogs={value:slice.orders.length?products.filter(p=>!p.hasCogs).length:null};
  const ads=adsSummary(dataset,filter);
  values.adRevenue={value:ads.rows.length?ads.totals.attributedRevenue:null};
  values.adOrders={value:ads.rows.length?ads.totals.orders:null};
  values.affiliateRevenue={value:slice.affiliates.some(r=>r.gmv!==undefined)?slice.affiliates.reduce((s,r)=>s+(r.gmv||0),0):null};
  return {values,hasData,products:products.map(p=>({sku:p.sku,name:p.name,units:p.units,gmv:p.gmv,profit:p.profit.value}))};
}

/** Import order-grain finance records without inventing fees or attributed ad revenue. */
export function financeComparisonDataset(data: ParsedInternalFinanceData): CanonicalDataset {
  const ds=emptyDataset('finance-comparison',data.fileName);
  const statuses:Record<string,OrderStatus>={DELIVERED:'completed',CANCELLED:'cancelled',REFUNDED:'refunded',PROCESSING:'placed',FAILED_DELIVERY:'failed_delivery'};
  const seen=new Map<string,OrderStatus>();
  for(const row of data.orderData || []) {
    const p=row.platform.toLowerCase();const platform:Platform=p.includes('shopee')?'shopee':p.includes('tiktok')?'tiktok':p.includes('lazada')?'lazada':'other';
    const parts=row.order_date.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    const date=parts?`${parts[3]}-${parts[2]}-${parts[1]}`:row.order_date;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date))continue;
    const id=`${platform}:${row.order_id}`;
    const status=statuses[row.order_status]||'unknown';
    if(!seen.has(id)){ds.orders.push({orderId:id,platform,orderDate:date,status});seen.set(id,status);}
    else if(seen.get(id)!==status){ds.orders.find(o=>o.orderId===id)!.status='unknown';}
    ds.orderLines.push({orderId:id,sku:row.sku,productName:row.product_name,quantity:row.quantity,grossAmount:row.gross_revenue,sellerDiscount:row.discount,unitCogs:row.cogs});
    if(!ds.products.some(p=>p.sku===row.sku))ds.products.push({sku:row.sku,name:row.product_name});
    if(row.ad_cost!==undefined)ds.ads.push({date,platform,spend:row.ad_cost});
  }
  return ds;
}
