import {describe,it,expect} from 'vitest';
import {importEcomPulseBundle} from '../importers/ecompulseBundle';
import {mergeIntoWorkspace} from '../workspace';
import {emptyDataset} from '../model';
const input=()=>({fileName:'test.xlsx',sheets:[
 {name:'EcomPulse',rows:[['ECOMPULSE_BUNDLE_V1'],['platform','shopee']]},
 ...Object.entries({Orders:[['orderId','orderDate','status'],['O1','2026-09-01','completed']],Lines:[['orderId','sku','quantity','grossAmount'],['O1','A',1,100]],Products:[['sku','name','unitCogs'],['A','Product A',20]],Ads:[['date','campaignId','spend']],Traffic:[['date']],Live:[['sessionId','date']],Affiliate:[['date','creatorId']],Keywords:[['date','keyword']],Suggestions:[['keyword']],Campaigns:[['campaignId','name','startDate','endDate']],Changes:[['id','date','type','description']],Costs:[['id','date','type','amount'],['C1','2026-09-01','packaging',5]],Combos:[['comboId','skus']]}).map(([name,rows])=>({name:`EP_${name}`,rows}))
]});
describe('versioned workbook bundles',()=>{
 it('imports sheets together and repeat import does not double orders or costs',()=>{
  const d=importEcomPulseBundle(input())!.dataset;
  const merged=mergeIntoWorkspace(d,d);
  expect(merged.orders).toHaveLength(1);expect(merged.orderLines).toHaveLength(1);expect(merged.costs).toHaveLength(1);
  expect(merged.costs[0].amount).toBe(5);
 });
 it('ignores unrelated workbooks',()=>expect(importEcomPulseBundle({fileName:'x.xlsx',sheets:[]})).toBeNull());
 it('rejects missing required sheets, broken references and invalid amounts atomically',()=>{
  const f=input();f.sheets=f.sheets.filter(s=>s.name!=='EP_Products');expect(()=>importEcomPulseBundle(f)).toThrow('Thiếu sheet');
  const broken=input();broken.sheets.find(s=>s.name==='EP_Lines')!.rows[1][0]='missing';expect(()=>importEcomPulseBundle(broken)).toThrow('không tồn tại');
  const invalid=input();invalid.sheets.find(s=>s.name==='EP_Costs')!.rows[1][3]=-1;expect(()=>importEcomPulseBundle(invalid)).toThrow('không âm');
 });
 it('does not collapse legitimate legacy costs without identifiers',()=>{
  const d=emptyDataset('x','x');d.costs=[{date:'2026-09-01',type:'other',amount:5}];
  expect(mergeIntoWorkspace(d,d).costs).toHaveLength(2);
 });
});
