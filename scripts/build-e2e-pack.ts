import * as XLSX from 'xlsx';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {detectReport,importOrderExport} from '../src/analytics/importers/orderExport';
import {detectTableReport,importTableReport} from '../src/analytics/importers/reportImporters';
import {detectKeywordReport,importKeywordReport} from '../src/analytics/importers/keywordReport';
import {mergeIntoWorkspace} from '../src/analytics/workspace';
import {comparisonReport,financeComparisonDataset,comparisonGroups} from '../src/analytics/platformComparison';
import {parseInternalFinanceExcel} from '../src/utils/internalFinanceParser';

const root=path.resolve('outputs/EcomPulse-Test-20261128');
fs.mkdirSync(root,{recursive:true});
function book(file:string,sheets:Record<string,any[]>){
 const wb=XLSX.utils.book_new();
 for(const [name,rows] of Object.entries(sheets)){
  const ws=XLSX.utils.json_to_sheet(rows); const keys=Object.keys(rows[0]||{});
  ws['!cols']=keys.map(k=>({wch:Math.min(48,Math.max(18,k.length+2,...rows.slice(0,30).map(r=>String(r[k]??'').length+2)))}));
  if(ws['!ref']) ws['!autofilter']={ref:ws['!ref']};
  XLSX.utils.book_append_sheet(wb,ws,name);
 }
 const dest=path.join(root,file);fs.mkdirSync(path.dirname(dest),{recursive:true});XLSX.writeFile(wb,dest);
 return dest;
}
const products=[['KHAN-UOT-100','Khăn ướt không mùi 100 tờ',45000,18000,14],['SRM-TRA','Sữa rửa mặt trà xanh 150ml',130000,60000,8],['SERUM-B5','Serum phục hồi B5 30ml',249000,110000,7],['TA-BIM-M','Tã quần Bobby size M 60 miếng',329000,235000,6],['SON-LI-03','Son lì mịn môi #03',159000,90000,4],['HOP-TP-SET','Bộ 5 hộp đựng thực phẩm',99000,125000,3]];
const orders:any[]=[];const ads:any[]=[];const traffic:any[]=[];const live:any[]=[];const aff:any[]=[];const keywords:any[]=[];
for(const month of ['08','09']) for(const platform of ['shopee','tiktok']) for(let day=1;day<=28;day++){
 const date=`2025-${month}-${String(day).padStart(2,'0')}`;
 products.forEach(([sku,name,price,cost,base],i)=>{
  const quantity=Number(base)+(month==='09'?2:0)+(platform==='tiktok'?1:0);
  const status=day===7?'cancelled':day===14?'refunded':day===21?'placed':'completed';
  orders.push({order_id:`TEST-${platform}-${month}${day}-${i}`,order_date:date,platform,order_status:status,sku,product_name:name,category:i<3?'Chăm sóc cá nhân':'Gia dụng',quantity,unit_price:price,gross_revenue:quantity*Number(price),discount:1000*quantity,unit_cogs:cost});
  traffic.push({date,platform,sku,impressions:10000+i*100,product_views:900,product_clicks:600,add_to_cart:90,visits:750});
 });
 ads.push({date,platform,campaign:'TEST Search Serum',sku:'SERUM-B5',impressions:10000,clicks:500,orders:3,revenue:747000,spend:platform==='shopee'?100000:150000});
 aff.push({date,platform,creator_id:`TEST-CREATOR-${day%3}`,content_type:'video',content_id:`TEST-${platform}-${month}-${day}`,content_title:'Video mẫu Serum B5',views:5000,clicks:200,orders:2,gmv:498000,commission:49800});
 if(day%7===0)live.push({session_id:`LIVE-${platform}-${month}-${day}`,platform,title:'Phiên live thử nghiệm',start_time:date+' 20:00',duration_minutes:120,viewers:1000,views:1500,product_clicks:150,add_to_cart:50,orders:4,paid_orders:3,cancelled_orders:1,gmv:996000});
 if(platform==='shopee')keywords.push({Date:date,Keyword:'serum b5','Match type':'exact','Campaign name':'TEST Search Serum',SKU:'SERUM-B5',Bid:200,Impressions:10000,Clicks:500,Orders:3,'Units sold':3,GMV:747000,Cost:100000});
}
const files:string[]=[];
for(const p of ['shopee','tiktok'])files.push(book(`01_LUONG_SAN/01_Orders_${p}.xlsx`,{Orders:orders.filter(r=>r.platform===p)}));
files.push(book('01_LUONG_SAN/02_Catalog.xlsx',{Catalog:products.map(([sku,product_name,list_price,unit_cogs])=>({sku,product_name,list_price,unit_cogs,category:'Hàng tiêu dùng',subcategory:'Mẫu kiểm thử'}))}));
for(const [name,rows] of [['03_Ads',ads],['04_Traffic',traffic],['05_Live',live],['06_Affiliate',aff]] as const)files.push(book(`01_LUONG_SAN/${name}.xlsx`,{Data:rows as any[]}));
files.push(book('01_LUONG_SAN/07_Keywords_Shopee.xlsx',{Keywords:keywords,Suggestions:[{Keyword:'serum b5','Search volume':10000,'Previous search volume':8000,'Suggested bid':200,Status:'active'},{Keyword:'khăn ướt','Search volume':15000,'Previous search volume':18000,'Suggested bid':150,Status:'active'}]}));
function financeRows(source:any[]){return source.map(o=>({'Mã đơn hàng':o.order_id,'Ngày đặt hàng':o.order_date.split('-').reverse().join('/'),'Sàn TMĐT':o.platform==='shopee'?'Shopee':'TikTok Shop','Mã sản phẩm':o.sku,'Tên sản phẩm':o.product_name,'Ngành hàng':o.category,'Số lượng':o.quantity,'Đơn giá':o.unit_price,'Doanh thu trước giảm':o.gross_revenue,'Doanh thu sau giảm':o.gross_revenue-o.discount,'Giảm giá':o.discount,'Giá vốn':o.unit_cogs,'Trạng thái đơn hàng':({completed:'Đã giao',cancelled:'Đã hủy',refunded:'Đã hoàn tiền',placed:'Đang xử lý'} as any)[o.order_status]}));}
const finance=book('02_LUONG_NOI_BO/01_Doi_soat_khop.xlsx',{DonHangChiTiet:financeRows(orders)});
const changed=orders.map(o=>({...o}));changed.find(o=>o.order_date==='2025-09-01'&&o.platform==='shopee')!.gross_revenue+=100000;
book('02_LUONG_NOI_BO/02_Chenh_lech_co_chu_dich.xlsx',{DonHangChiTiet:financeRows(changed)});
book('03_TEST_RIENG/01_Nhap_lai_don_Shopee.xlsx',{Orders:orders.filter(o=>o.platform==='shopee')});
book('03_TEST_RIENG/02_Thieu_gia_von.xlsx',{Orders:orders.filter(o=>o.platform==='shopee').map(({unit_cogs,...o})=>o)});
book('03_TEST_RIENG/03_Dong_loi.xlsx',{Orders:[orders[0],{...orders[1],order_id:''},{...orders[2],order_date:'not-a-date'}]});
book('03_TEST_RIENG/04_Sai_dinh_dang.xlsx',{Unknown:[{foo:'Không phải báo cáo',bar:123}]});

// Read the actual saved workbooks through application importers, not builder objects.
function input(file:string){const wb=XLSX.read(fs.readFileSync(file),{type:"buffer"});return {fileName:path.basename(file),sheets:wb.SheetNames.map(name=>({name,rows:XLSX.utils.sheet_to_json(wb.Sheets[name],{header:1,defval:''}) as unknown[][]}))};}
function parse(file:string){const i=input(file),o=detectReport(i);if(o.kind==='orders')return importOrderExport(i,o);const k=detectKeywordReport(i);if(k)return importKeywordReport(i,k);const t=detectTableReport(i);assert(t,`Unrecognized ${file}`);return importTableReport(i,t);}
let dataset:any=null;const validation:any[]=[];
for(const file of files){const r=parse(file);dataset=mergeIntoWorkspace(dataset,r.dataset);validation.push({file:path.basename(file),kind:('kind' in r ? r.kind : 'orders'),stats:r.stats});}
assert.equal(dataset.orders.length,672);assert.equal(dataset.ads.length,112);assert.equal(dataset.liveSessions.length,16);assert.equal(dataset.affiliates.length,112);
const duplicate=mergeIntoWorkspace(dataset,parse(files[0]).dataset);assert.equal(duplicate.orders.length,672);
const raw=fs.readFileSync(finance);const parsed=await parseInternalFinanceExcel({name:path.basename(finance),size:raw.length,arrayBuffer:async()=>raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength)} as File);
assert.equal(parsed.orderData?.length,672);
const expected:any[]=[];const rankings:any[]=[];
for(const month of ['08','09'])for(const platform of ['shopee','tiktok'] as const){
 const range={start:`2025-${month}-01`,end:`2025-${month}-${month==='08'?'31':'30'}`};
 const report=comparisonReport(dataset,range,platform),internal=comparisonReport(financeComparisonDataset(parsed),range,platform);
 const sum=orders.filter(o=>o.platform===platform&&o.order_date.startsWith(`2025-${month}`)).reduce((s,o)=>s+o.gross_revenue,0);
 assert.equal(report.values.gmv.value,sum);assert.equal(internal.values.gmv.value,sum);assert.equal(report.values.orders.value,168);
 const ranked=[...report.products].sort((a,b)=>b.units-a.units);assert.equal(ranked[0].sku,'KHAN-UOT-100');
 for(const group of comparisonGroups)for(const [key,label,unit] of group.rows){const v=report.values[key];expected.push({Thang:`2025-${month}`,San:platform,Nhom:group.title,Chi_so:label,Don_vi:unit,Gia_tri:v?.value??'THIẾU DỮ LIỆU',Mot_phan:v?.partial?'Có':'Không'});}
 ranked.forEach((p,i)=>rankings.push({Thang:`2025-${month}`,San:platform,Hang_so_luong:i+1,Ten:p.name,SKU:p.sku,So_luong:p.units,GMV:p.gmv,Loi_nhuan:p.profit??'THIẾU DỮ LIỆU'}));
}
book('04_KET_QUA_KY_VONG.xlsx',{SoSanh:expected,XepHang:rankings});
fs.writeFileSync(path.join(root,'KIEM_TRA_TU_DONG.json'),JSON.stringify({orders:dataset.orders.length,ads:dataset.ads.length,live:dataset.liveSessions.length,affiliates:dataset.affiliates.length,internalOrders:parsed.orderData?.length,duplicateOrders:duplicate.orders.length,files:validation},null,2));
console.log(JSON.stringify({root,orders:dataset.orders.length,files:files.length,validated:true}));


