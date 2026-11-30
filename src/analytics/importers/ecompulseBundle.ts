import {emptyDataset,type CanonicalDataset} from '../model';
import {toIsoDate,toNumber} from '../parse';
import type {WorkbookInput} from './orderExport';
import type {ReportImportResult} from './reportImporters';

// Explicit, versioned EcomPulse template. Unrelated multi-sheet exports keep their existing import path.
const specs = {
 Orders:{key:'orders',required:'orderId orderDate status',text:'orderId orderDate status rawStatus cancelReason returnReason customerId campaignId liveSessionId channel',num:'sellerVoucher refundAmount shippingFeeSeller platformFee paymentFee affiliateCommission'},
 Lines:{key:'orderLines',required:'orderId sku quantity grossAmount',text:'orderId sku productId productName comboId',num:'quantity grossAmount sellerDiscount platformDiscount refundAmount unitCogs'},
 Products:{key:'products',required:'sku name unitCogs',text:'sku productId name category subcategory',num:'unitCogs listPrice'},
 Ads:{key:'ads',required:'date campaignId spend',text:'date campaignId adName adType sku',num:'spend impressions clicks orders attributedRevenue'},
 Traffic:{key:'traffic',required:'date',text:'date sku',num:'visits impressions productViews productClicks addToCart'},
 Live:{key:'liveSessions',required:'sessionId date',text:'sessionId date startTime title',num:'durationMinutes viewers views avgWatchSeconds productClicks addToCart orders paidOrders cancelledOrders gmv'},
 Affiliate:{key:'affiliates',required:'date creatorId',text:'date creatorId contentId contentTitle contentType',num:'views clicks orders gmv commission buyers'},
 Keywords:{key:'keywords',required:'date keyword',text:'date keyword matchType adName sku productId',num:'bid avgPosition impressions clicks orders units gmv spend'},
 Suggestions:{key:'keywordSuggestions',required:'keyword',text:'keyword status',num:'searchVolume previousSearchVolume suggestedBid'},
 Campaigns:{key:'campaigns',required:'campaignId name startDate endDate',text:'campaignId name type startDate endDate',num:''},
 Changes:{key:'changeEvents',required:'id date type description',text:'id date type description sku',num:''},
 Costs:{key:'costs',required:'id date type amount',text:'id date type note',num:'amount'},
 Combos:{key:'combos',required:'comboId skus',text:'comboId name skus',num:'price'},
} as const;

export function importEcomPulseBundle(input:WorkbookInput):ReportImportResult|null {
 const marker=input.sheets.find(s=>s.name==='EcomPulse');
 if(marker?.rows[0]?.[0]!=='ECOMPULSE_BUNDLE_V1')return null;
 const platform=marker.rows[1]?.[1];
 if(platform!=='shopee'&&platform!=='tiktok')throw new Error('Sàn trong bộ file EcomPulse không hợp lệ.');
 const dataset=emptyDataset(`bundle-${platform}`,input.fileName);
 let imported=0;const columnsUsed:Record<string,string>={};
 for(const [name,spec] of Object.entries(specs)){
  const sheet=input.sheets.find(s=>s.name===`EP_${name}`);
  if(!sheet)throw new Error(`Thiếu sheet EP_${name}.`);
  const headers=sheet.rows[0]?.map(String)||[];
  const required=spec.required.split(' ');
  for(const field of required)if(!headers.includes(field))throw new Error(`EP_${name}: thiếu cột ${field}.`);
  const records:Record<string,unknown>[]=[];
  for(const [i,row] of sheet.rows.slice(1).entries()){
   if(row.every(v=>v===''||v==null))continue;
   const record:Record<string,unknown>={};
   for(const field of [...spec.text.split(' '),...spec.num.split(' ')].filter(Boolean)){
    const raw=row[headers.indexOf(field)];if(raw==null||raw==='')continue;
    if(spec.num.split(' ').includes(field)){
     const n=toNumber(raw);if(n===undefined||!Number.isFinite(n)||n<0)throw new Error(`EP_${name}, dòng ${i+2}: ${field} phải là số không âm.`);record[field]=n;
    }else record[field]=String(raw);
   }
   for(const field of required)if(record[field]===undefined)throw new Error(`EP_${name}, dòng ${i+2}: thiếu ${field}.`);
   for(const field of ['date','orderDate','startDate','endDate'])if(record[field]!==undefined){
    const date=toIsoDate(record[field]);if(!date)throw new Error(`EP_${name}: ngày không hợp lệ.`);record[field]=date;
   }
   if(name==='Combos')record.skus=String(record.skus).split('|').filter(Boolean);
   if(!['Lines','Combos','Products'].includes(name))record.platform=platform;
   if(name==='Orders'&&!['placed','paid','shipped','delivered','completed','cancelled','failed_delivery','returned','refunded','unknown'].includes(String(record.status)))throw new Error('Trạng thái đơn không hợp lệ.');
   if(name==='Lines'&&Number(record.quantity)<=0)throw new Error('Số lượng phải lớn hơn 0.');
   if(name==='Costs'&&!['packaging','staff','rent','tools','shipping','marketing','other'].includes(String(record.type)))throw new Error('Loại chi phí không hợp lệ.');
   records.push(record);
  }
  (dataset as unknown as Record<string,unknown>)[spec.key]=records;
  imported+=records.length;columnsUsed[`EP_${name}`]=`${records.length} dòng`;
 }
 const ids=new Set(dataset.orders.map(o=>o.orderId));
 if(!ids.size||ids.size!==dataset.orders.length)throw new Error('Bộ file không có đơn hoặc bị trùng mã đơn.');
 const products=new Set(dataset.products.map(p=>p.sku));
 if(dataset.orderLines.some(l=>!ids.has(l.orderId)||!products.has(l.sku)))throw new Error('Dòng sản phẩm có mã đơn/SKU không tồn tại.');
 const linked=new Set(dataset.orderLines.map(l=>l.orderId));
 if(dataset.orders.some(o=>!linked.has(o.orderId)))throw new Error('Đơn hàng thiếu dòng sản phẩm.');
 const dates=dataset.orders.map(o=>o.orderDate).sort();
 dataset.sources=[{fileName:input.fileName,platform,reportType:'ecompulse_bundle',importedAt:new Date().toISOString(),rowCount:imported}];
 const warnings:ReportImportResult['warnings']=[];
 dataset.importNotes=warnings;
 return {kind:'bundle',platform,label:'EcomPulse · Bộ dữ liệu nhiều sheet',sheetName:'EcomPulse',dataset,period:{start:dates[0],end:dates.at(-1)!},periodTotals:false,stats:{dataRows:imported,imported,skipped:0},warnings,columnsUsed};
}
