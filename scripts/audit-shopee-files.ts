import fs from 'node:fs';
import path from 'node:path';
import * as X from 'xlsx';
import {importShopeeSalesAnalysis} from '../src/analytics/importers/shopeeSalesAnalysis';
const dir='C:/Users/My Asus/Downloads';
const files=[path.resolve('Báo cáo mẫu.xlsx'),...fs.readdirSync(dir).filter(n=>/^Shopee.*\.xlsx$/i.test(n)).map(n=>path.join(dir,n))];
for(const f of files){
 const w=X.read(fs.readFileSync(f),{type:'buffer'});
 const sheets=w.SheetNames.map(name=>({name,rows:X.utils.sheet_to_json(w.Sheets[name],{header:1,defval:''}) as unknown[][]}));
 const r=importShopeeSalesAnalysis({fileName:path.basename(f),sheets});
 const d=r.dataset;
 console.log(JSON.stringify({file:path.basename(f),sheets:sheets.length,ads:d.ads.length,live:d.liveSessions.length,affiliateVideo:d.affiliates.length,summaries:d.salesSummaries?.length,notes:d.importNotes,resultKeys:Object.keys(r),firstSource:sheets[3]?.rows.slice(0,3)}));
}
