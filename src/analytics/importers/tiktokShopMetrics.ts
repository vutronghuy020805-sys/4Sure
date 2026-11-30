import {emptyDataset} from '../model';
import {normalizeHeader,toIsoDate,toIsoPeriod,toNumber} from '../parse';
import type {WorkbookInput} from './orderExport';
import type {ReportImportResult} from './reportImporters';

/** Seller Center Shop Analytics key metrics; not an order export or settlement. */
export function importTikTokShopMetrics(input:WorkbookInput):ReportImportResult|null {
  const norm=(v:unknown)=>normalizeHeader(String(v??''));
  const sheet=input.sheets.find(s=>s.rows.some(r=>norm(r[0])===norm('Dữ liệu theo ngày')) && s.rows.some(r=>norm(r[0]).startsWith(norm('Ngày phân tích:'))));
  if(!sheet)return null;
  const index=sheet.rows.findIndex(r=>norm(r[0])===norm('Ngày')&&r.some(c=>norm(c)==='gmv')&&r.some(c=>norm(c)===norm('Số món bán ra')));
  if(index<0)return null;
  const headers=sheet.rows[index].map(String);
  const periodCell=sheet.rows.flat().find(v=>String(v).startsWith('Ngày phân tích:'));
  const period=toIsoPeriod(String(periodCell??'').replace(/^Ngày phân tích:\s*/,''));
  if(!period)throw new Error('Không xác định được kỳ Ngày phân tích của TikTok.');
  const ds=emptyDataset(`tiktok-key-metrics:${period.start}:${period.end}`,input.fileName);
  const warnings=[{vi:'Báo cáo tổng hợp TikTok: không có đơn/SKU chi tiết, giá vốn, phí, số đơn hủy hoặc tiền thực nhận. GMV không phải Tổng doanh thu; không dùng Tổng doanh thu làm tiền về.',en:'TikTok summary: no order/SKU detail, costs, fees, cancellations or payouts. GMV and total revenue are separate.'},
  {vi:'CVR nguồn này được đối chiếu theo Khách hàng / Khách truy cập. Khách và truy cập duy nhất không cộng dồn giữa các ngày; chỉ dòng tổng đúng kỳ cho biết số duy nhất cả kỳ.',en:'Source CVR uses buyers / visitors. Daily distinct counts are not period-distinct counts.'}];
  const metrics=(row:unknown[])=>Object.fromEntries(headers.slice(1).map((h,i)=>[h,toNumber(row[i+1])]));
  const get=(m:Record<string,number|undefined>,h:string)=>m[h];
  const seen=new Set<string>(); let skipped=0;
  for(const row of sheet.rows.slice(index+1)){
    if(row.every(c=>c===''))continue;
    const date=toIsoDate(row[0]);
    if(!date||date<period.start||date>period.end||seen.has(date)){skipped++;continue;}
    seen.add(date);const m=metrics(row);
    ds.dailyMetrics.push({date,platform:'tiktok',placedGmv:get(m,'GMV'),placedOrders:get(m,'Đơn hàng'),units:get(m,'Số món bán ra'),refundedGmv:get(m,'Hoàn tiền'),buyers:get(m,'Khách hàng'),visits:get(m,'Khách truy cập'),productClicks:get(m,'Lượt nhấp vào sản phẩm'),sourceMetrics:m,conversionBasis:'buyers_visitors'});
  }
  const total=sheet.rows.slice(0,index).find(r=>norm(r[0])===norm('Tổng giá trị'));
  if(total){const m=metrics(total);ds.periodTotals=[{platform:'tiktok',stage:'placed',...period,gmv:m.GMV,orders:m['Đơn hàng'],buyers:m['Khách hàng'],visits:m['Khách truy cập'],refundedGmv:m['Hoàn tiền'],productClicks:m['Lượt nhấp vào sản phẩm'],sourceMetrics:m,conversionBasis:'buyers_visitors',reportedCvr:m['Tỷ lệ chuyển đổi']}];
    for(const [header,key] of [['GMV','placedGmv'],['Đơn hàng','placedOrders'],['Số món bán ra','units'],['Hoàn tiền','refundedGmv']] as const){
      if(m[header]!==undefined && Math.abs(ds.dailyMetrics.reduce((s,d)=>s+(d[key]??0),0)-m[header]!)>0.01)warnings.push({vi:`Tổng theo ngày không khớp dòng tổng: ${header}. Hãy đối chiếu file gốc.`,en:`Daily sum differs from period total: ${header}.`});
    }
  }
  if(!ds.dailyMetrics.length)throw new Error('Không có dòng ngày TikTok hợp lệ.');
  const days=Math.round((Date.parse(period.end)-Date.parse(period.start))/86400000)+1;
  if(seen.size<days)warnings.push({vi:`File chỉ có ${seen.size}/${days} ngày trong kỳ; không tự điền ngày vắng thành 0.`,en:`Only ${seen.size}/${days} days supplied; absent days are not filled with zeros.`});
  if(skipped)warnings.push({vi:`Bỏ qua ${skipped} dòng ngày không hợp lệ/trùng/ngoài kỳ.`,en:`Skipped ${skipped} invalid/duplicate/out-of-period rows.`});
  ds.importNotes=warnings;
  return {kind:'shop_metrics',platform:'tiktok',label:'TikTok Shop Analytics · Key metrics',sheetName:sheet.name,dataset:ds,period,periodTotals:false,stats:{dataRows:ds.dailyMetrics.length+skipped,imported:ds.dailyMetrics.length,skipped},warnings,columnsUsed:Object.fromEntries(headers.slice(1).map(h=>[h,h]))};
}
