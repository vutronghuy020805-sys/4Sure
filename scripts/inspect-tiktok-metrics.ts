import fs from 'node:fs';
import * as X from 'xlsx';
import {importTikTokShopMetrics} from '../src/analytics/importers/tiktokShopMetrics';
import {computeKpis} from '../src/analytics/kpiEngine';
const file=process.argv[2];
const w=X.read(fs.readFileSync(file),{type:'buffer'});
const r=importTikTokShopMetrics({fileName:file.split(/[\\/]/).at(-1)!,sheets:w.SheetNames.map(name=>({name,rows:X.utils.sheet_to_json(w.Sheets[name],{header:1,defval:''}) as unknown[][]}))});
if(!r)throw new Error('Not detected');
const k=computeKpis(r.dataset,{range:r.period!,stage:'placed'});
fs.mkdirSync('outputs/tiktok-real-report',{recursive:true});
const out=X.utils.book_new();
X.utils.book_append_sheet(out,X.utils.json_to_sheet(r.dataset.dailyMetrics.map(d=>({date:d.date,platform:d.platform,...d.sourceMetrics}))), 'Du_lieu_ngay');
X.utils.book_append_sheet(out,X.utils.json_to_sheet(r.dataset.periodTotals!.map(t=>({start:t.start,end:t.end,...t.sourceMetrics}))), 'Tong_ky');
X.utils.book_append_sheet(out,X.utils.json_to_sheet(r.warnings.map(w=>({Ghi_chu:w.vi}))), 'Luu_y');
for(const name of out.SheetNames){const s=out.Sheets[name];s['!cols']=Array.from({length:31},()=>({wch:name==='Luu_y'?110:24}));if(s['!ref'])s['!autofilter']={ref:s['!ref']};}
X.writeFile(out,'outputs/tiktok-real-report/TikTok_Key_metrics_chuan_hoa.xlsx');
fs.writeFileSync('outputs/tiktok-real-report/Kiem-tra.json',JSON.stringify({period:r.period,stats:r.stats,kpis:Object.fromEntries(Object.entries(k.metrics).map(([name,m])=>[name,{value:m.value,status:m.status}])),warnings:r.warnings},null,2));
console.log(JSON.stringify({period:r.period,stats:r.stats,gmv:k.metrics.gmv.value,orders:k.metrics.orders.value,cvr:k.metrics.cvr.value}));
