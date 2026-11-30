import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import * as X from 'xlsx';
import {buildDemoCanonicalDataset} from '../src/data/demoCanonicalDataset';
import {emptyDataset,type CanonicalDataset,type Platform} from '../src/analytics/model';
import {importEcomPulseBundle} from '../src/analytics/importers/ecompulseBundle';
import {mergeIntoWorkspace} from '../src/analytics/workspace';
import {comparisonReport,financeComparisonDataset,comparisonGroups} from '../src/analytics/platformComparison';
import {computeKpis} from '../src/analytics/kpiEngine';
import {parseInternalFinanceExcel} from '../src/utils/internalFinanceParser';

const root=path.resolve('outputs/EcomPulse-2-files');fs.mkdirSync(root,{recursive:true});
const demo=JSON.parse(JSON.stringify(buildDemoCanonicalDataset()),(_key,value)=>typeof value==='string'?value.replace(/^2025-/,'2026-'):value) as CanonicalDataset;
const sum=(rows:any[],key:string)=>rows.reduce((s,r)=>s+(r[key]??0),0);
const range={start:'2026-09-01',end:'2026-09-30'};
const pair:any[]=[];
const sections={Orders:'orders',Lines:'orderLines',Products:'products',Ads:'ads',Traffic:'traffic',Live:'liveSessions',Affiliate:'affiliates',Keywords:'keywords',Suggestions:'keywordSuggestions',Campaigns:'campaigns',Changes:'changeEvents',Costs:'costs',Combos:'combos'} as const;
for(const platform of ['shopee','tiktok'] as const){
 const ds=emptyDataset(`test-${platform}`,'DỮ LIỆU GIẢ LẬP');
 ds.orders=demo.orders.filter(o=>o.platform===platform).map(o=>({...o,refundAmount:o.refundAmount??0}));
 const ids=new Set(ds.orders.map(o=>o.orderId));
 ds.products=demo.products.map(p=>({...p,unitCogs:p.unitCogs??92000}));
 const costBySku=new Map(ds.products.map(p=>[p.sku,p.unitCogs!]));
 ds.orderLines=demo.orderLines.filter(l=>ids.has(l.orderId)).map(l=>({...l,unitCogs:l.unitCogs??costBySku.get(l.sku)!}));
 ds.combos=demo.combos;
 ds.campaigns=demo.campaigns.filter(c=>!c.platform||c.platform===platform).map(c=>({...c,platform}));
 ds.ads=demo.ads.filter(a=>a.platform===platform);
 ds.traffic=demo.traffic.filter(t=>t.platform===platform);
 ds.liveSessions=demo.liveSessions.filter(l=>l.platform===platform);
 ds.affiliates=demo.affiliates.filter(a=>a.platform===platform);
 ds.changeEvents=demo.changeEvents.filter(e=>!e.platform||e.platform===platform).map(e=>({...e,platform,description:e.description.replace('(chưa nhập giá vốn)','(đã bổ sung giá vốn mẫu)')}));
 // Allocate monthly overheads explicitly; packaging follows actual non-cancelled orders.
 ds.costs=demo.costs.map((c,i)=>({...c,id:`TEST-${platform}-COST-${i}`,platform,amount:c.type==='packaging'?ds.orders.filter(o=>o.orderDate===c.date&&!['cancelled','failed_delivery'].includes(o.status)).length*3500:Math.round(c.amount*(platform==='shopee'?.55:.45)),note:`GIẢ LẬP ${platform}: ${c.note??c.type}`}));
 ds.keywords=ds.ads.map(a=>({date:a.date,platform,keyword:`${a.sku} mua chính hãng`,matchType:'exact' as const,adName:a.adName,sku:a.sku,bid:1200,avgPosition:2,impressions:a.impressions,clicks:a.clicks,orders:a.orders,units:a.orders,gmv:a.attributedRevenue,spend:a.spend}));
 ds.keywordSuggestions=ds.products.map((p,i)=>({platform,keyword:p.name!,searchVolume:10000+i*200,previousSearchVolume:8000+i*250,suggestedBid:900+i*50}));
 const wb=X.utils.book_new();
 const add=(name:string,rows:any[])=>{assert(rows.length,`${name} empty`);const ws=X.utils.json_to_sheet(rows.map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,Array.isArray(v)?v.join('|'):v]))));ws['!cols']=Object.keys(rows[0]).map(k=>({wch:/name|title|description|note|Huong_dan|Ghi_chu/i.test(k)?55:23}));if(ws['!ref'])ws['!autofilter']={ref:ws['!ref']};X.utils.book_append_sheet(wb,ws,name);};
 X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet([['ECOMPULSE_BUNDLE_V1'],['platform',platform],['synthetic',true],['start','2026-07-01'],['end','2026-09-30']]),'EcomPulse');
 add('HUONG_DAN',[
  {Buoc:1,Huong_dan:'DỮ LIỆU GIẢ LẬP. Không phải file xuất thật của sàn. Dùng workspace thử nghiệm sạch để không trộn số thật.'},
  {Buoc:2,Huong_dan:'Nhập nguyên cả 2 workbook vào Phân tích sàn → Dữ liệu trên bản ứng dụng có hỗ trợ ECOMPULSE_BUNDLE_V1.'},
  {Buoc:3,Huong_dan:'Chọn 01–30/09/2026. Dữ liệu lịch sử 01/07–30/09/2026 hỗ trợ so sánh, RFM và phân tích xu hướng. Không chọn hôm nay.'},
  {Buoc:4,Huong_dan:'So sánh: chọn Shopee/TikTok cùng kỳ. Kết quả chuẩn từng sàn/tháng nằm ở KET_QUA; số liệu không tính dựa vào công thức AI.'},
  {Buoc:5,Huong_dan:'Tài chính nội bộ: nhập lại chính workbook này; bộ đọc chỉ lấy các sheet NoiBo_. Mỗi lần nhập xem một sàn, không tự gộp hai file nội bộ.'},
  {Buoc:6,Huong_dan:'So sánh hai luồng: nhập workbook của cùng sàn. Đối chiếu GMV/số đơn/SKU; một số trường phí/attribution chưa được bộ chuyển đổi nội bộ hỗ trợ nên có thể thiếu hoặc khác lợi nhuận.'},
  {Buoc:7,Huong_dan:'Giá vốn đầy đủ 14 SKU; phí/hoàn/chi phí Ads có số liệu. Chi phí quản lý chung không thể gán chính xác từng SKU, nên lợi nhuận SKU vẫn có thể có ghi chú.'},
  {Buoc:8,Huong_dan:'Ads/LIVE/Video/Affiliate là các nguồn quy đổi từ đơn hiện có, không cộng vào GMV shop. Từ khóa phân rã Ads, không cộng thêm chi phí.'},
  {Buoc:9,Huong_dan:'Nhà phân tích: kiểm tra ngành hàng, combo, khách hàng, phễu, chiến dịch, từ khóa, LIVE, Affiliate, bất thường, What-If, thống kê, tác động thay đổi và xuất báo cáo.'},
  {Buoc:10,Huong_dan:'Kế hoạch/việc cần làm: tự nhập mục tiêu, hạn và người phụ trách trong ứng dụng. Mô hình AI/API, email, đăng nhập cần cấu hình riêng; Excel không bật dịch vụ này.'},
  {Buoc:11,Huong_dan:'Dolphin: hỏi sản phẩm bán nhiều nhất, doanh thu cao nhất, SKU đang lỗ. Đối chiếu XEP_HANG. Chọn Top theo đúng số lượng/doanh thu/lợi nhuận.'},
  {Buoc:12,Huong_dan:'Đây là bộ dữ liệu seller, không phải báo cáo hoa hồng tài khoản creator TikTok riêng. Chức năng chỉ hỗ trợ báo cáo tổng hợp đặc thù và kiểm thử dữ liệu lỗi không được giả lập là đã kiểm thử đầy đủ.'},
  {Buoc:13,Huong_dan:'Nhập lại một file: số đơn và chi phí không được tăng gấp đôi. Không thay tên sheet/cột của bộ mẫu. Khách đều là mã giả, không có PII.'},
 ]);
 for(const [name,key] of Object.entries(sections))add(`EP_${name}`,(ds as any)[key]);
 // Dedicated finance records; per-unit COGS, order fees not repeated on multiple lines.
 const orderMap=new Map(ds.orders.map(o=>[o.orderId,o]));
 const financeAds=new Map<string,number>();
 for(const date of new Set(ds.orders.map(o=>o.orderDate))){
  const lines=ds.orderLines.filter(l=>orderMap.get(l.orderId)!.orderDate===date);
  const spend=sum(ds.ads.filter(a=>a.date===date),'spend'),gross=sum(lines,'grossAmount');let allocated=0;
  lines.forEach((l,i)=>{const amount=i===lines.length-1?spend-allocated:Math.floor(spend*l.grossAmount/gross);allocated+=amount;financeAds.set(`${l.orderId}|${l.sku}`,amount);});
 }
 const grossMap=new Map(ds.orders.map(o=>[o.orderId,ds.orderLines.filter(l=>l.orderId===o.orderId).reduce((s,l)=>s+l.grossAmount,0)]));
 add('NoiBo_DonHang',ds.orderLines.map(l=>{const o=orderMap.get(l.orderId)!;return {ad_cost:financeAds.get(`${l.orderId}|${l.sku}`)??0,'Mã đơn hàng':o.orderId,'Ngày đặt hàng':o.orderDate.split('-').reverse().join('/'),'Sàn TMĐT':platform==='shopee'?'Shopee':'TikTok Shop','Mã sản phẩm':l.sku,'Tên sản phẩm':l.productName,'Ngành hàng':ds.products.find(p=>p.sku===l.sku)?.category,'Số lượng':l.quantity,'Đơn giá':l.grossAmount/l.quantity,'Doanh thu trước giảm':l.grossAmount,'Doanh thu sau giảm':l.grossAmount-(l.sellerDiscount??0),'Giảm giá':l.sellerDiscount??0,'Giá vốn':l.unitCogs,'Phí vận chuyển':(o.shippingFeeSeller??0)*l.grossAmount/(grossMap.get(o.orderId)||1),'Trạng thái đơn hàng':({completed:'Đã giao',delivered:'Đã giao',cancelled:'Đã hủy',failed_delivery:'Giao thất bại',returned:'Đã hoàn tiền',refunded:'Đã hoàn tiền',placed:'Đang xử lý',paid:'Đang xử lý',shipped:'Đang xử lý',unknown:'Đang xử lý'} as const)[o.status]};}));
 const firstBuy=new Map<string,string>();for(const o of ds.orders)if(o.customerId&&(!firstBuy.has(o.customerId)||firstBuy.get(o.customerId)!>o.orderDate))firstBuy.set(o.customerId,o.orderDate);
 add('NoiBo_DoanhThu',[...new Set(ds.orders.map(o=>o.orderDate))].sort().map(date=>{
  const os=ds.orders.filter(o=>o.orderDate===date),orderIds=new Set(os.map(o=>o.orderId)),lines=ds.orderLines.filter(l=>orderIds.has(l.orderId));
  const delivered=new Set(os.filter(o=>['completed','delivered'].includes(o.status)).map(o=>o.orderId));
  const sessions=sum(ds.traffic.filter(t=>t.date===date),'visits');
  return {'Ngày phát sinh':date.split('-').reverse().join('/'),'Số đơn':os.length,'Doanh thu gộp':sum(lines,'grossAmount'),'Doanh thu thuần':lines.filter(l=>delivered.has(l.orderId)).reduce((s,l)=>s+l.grossAmount-(l.sellerDiscount??0),0),'Khách mua':new Set(os.map(o=>o.customerId)).size,'Khách mua mới':new Set(os.filter(o=>firstBuy.get(o.customerId!)===date).map(o=>o.customerId)).size,'Lượt view sản phẩm':sum(ds.traffic.filter(t=>t.date===date),'productViews'),'Lượt truy cập':sessions,'CR (%)':sessions?os.length/sessions:0};
 }));
 add('NoiBo_SanPham',ds.products.map(p=>{const lines=ds.orderLines.filter(l=>l.sku===p.sku&&['completed','delivered'].includes(orderMap.get(l.orderId)!.status));return {'Tên sản phẩm':p.name,'SKU / Mã SP':p.sku,'Trạng thái':'Đang bán','Doanh thu (VNĐ)':lines.reduce((s,l)=>s+l.grossAmount-(l.sellerDiscount??0),0),'Lượt click':sum(ds.traffic.filter(t=>t.sku===p.sku),'productClicks')};}));
 add('NoiBo_TrafficSource',[...new Set(ds.orders.map(o=>o.channel??'organic'))].map(channel=>{const os=ds.orders.filter(o=>(o.channel??'organic')===channel&&['completed','delivered'].includes(o.status));const orderIds=new Set(os.map(o=>o.orderId));return {'Kênh':channel,'Doanh số':ds.orderLines.filter(l=>orderIds.has(l.orderId)).reduce((s,l)=>s+l.grossAmount-(l.sellerDiscount??0),0),'Tỷ lệ chuyển đổi':0};}));
 add('NoiBo_Livestream',ds.liveSessions.map(l=>({'ID Live':l.sessionId,'Tiêu đề Live':l.title,'DT (VND)':l.gmv,'Thời lượng xem TB':`00:00:${String(Math.round(l.avgWatchSeconds??30)).padStart(2,'0')}`})));
 add('NoiBo_KOL_Aff',ds.affiliates.filter(a=>a.contentType==='affiliate').map(a=>({'Người tiếp thị':a.creatorId,'Nền tảng KOL':platform,'Doanh số mang về':a.gmv,'Hoa hồng dự kiến':a.commission})));
 const expected:any[]=[];const rankings:any[]=[];
 for(const month of ['07','08','09']){const r={start:`2026-${month}-01`,end:`2026-${month}-${month==='09'?'30':'31'}`};const c=comparisonReport(ds,r,platform);
  for(const g of comparisonGroups)for(const [key,label,unit] of g.rows)expected.push({Thang:month,San:platform,Nhom:g.title,Chi_so:label,Don_vi:unit,Gia_tri:c.values[key]?.value??'Chưa đủ dữ liệu',Ghi_chu:c.values[key]?.partial?'Một phần / ước tính':''});
  c.products.sort((a,b)=>b.units-a.units).forEach((p,i)=>rankings.push({Thang:month,Hang_so_luong:i+1,...p}));
 }
 add('KET_QUA',expected);add('XEP_HANG',rankings);
 const file=path.join(root,platform==='shopee'?'EcomPulse_SHOPEE_Full.xlsx':'EcomPulse_TIKTOK_Full.xlsx');X.writeFile(wb,file,{compression:true});
 const bytes=fs.readFileSync(file);const saved=X.read(bytes,{type:'buffer'});
 const result=importEcomPulseBundle({fileName:path.basename(file),sheets:saved.SheetNames.map(name=>({name,rows:X.utils.sheet_to_json(saved.Sheets[name],{header:1,defval:''}) as unknown[][]}))})!;
 assert(result);assert.equal(result.dataset.orders.length,ds.orders.length);assert.equal(result.dataset.orderLines.length,ds.orderLines.length);
 const again=mergeIntoWorkspace(result.dataset,result.dataset);assert.equal(again.orders.length,ds.orders.length);assert.equal(again.costs.length,ds.costs.length);
 const a=comparisonReport(result.dataset,range,platform);const b=comparisonReport(ds,range,platform);assert.deepEqual(a.values,b.values);
 assert.equal(a.values.missingCogs.value,0);assert.notEqual(a.values.profit.value,null);
 const finance=await parseInternalFinanceExcel({name:path.basename(file),size:bytes.length,arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)} as File);
 assert.equal(finance.orderData?.length,ds.orderLines.length);
 assert.equal(sum(finance.orderData!,'ad_cost'),sum(ds.ads,'spend'));
 assert(finance.liveData.length>0,'Internal live not parsed');assert(finance.kocData.length>0,'Internal affiliate not parsed');
 assert.equal(finance.revenueData.length,92);
 const fc=comparisonReport(financeComparisonDataset(finance),range,platform);assert.equal(fc.values.gmv.value,a.values.gmv.value);assert.equal(fc.values.orders.value,a.values.orders.value);
 pair.push(result.dataset);
 console.log(JSON.stringify({file,orders:ds.orders.length,lines:ds.orderLines.length,products:ds.products.length,ads:ds.ads.length,live:ds.liveSessions.length,affiliate:ds.affiliates.length,customers:new Set(ds.orders.map(o=>o.customerId)).size,september:a.values,financeSheets:finance.detectedSheets}));
}
const both=mergeIntoWorkspace(pair[0],pair[1]);assert.equal(both.orders.length,pair[0].orders.length+pair[1].orders.length);
assert.equal(computeKpis(both,{range}).metrics.gmv.value,computeKpis(pair[0],{range}).metrics.gmv.value!+computeKpis(pair[1],{range}).metrics.gmv.value!);
console.log('PASS: workbook round trip, full fees/COGS, no duplicate costs, finance GMV/order reconciliation, two-platform merge.');
