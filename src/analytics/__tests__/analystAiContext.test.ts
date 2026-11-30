import {describe,it,expect} from 'vitest';
import {analystAiContext,compactAiContext} from '../analystAiContext';
import {baseFixture,SEPT_1_2} from './fixtures';
import {computeKpis} from '../kpiEngine';
import {productChatData} from '../productQuestion';
const previous={start:'2025-08-01',end:'2025-08-02'};
describe('analyst AI page context',()=>{
 it('builds page-specific context for every analyst feature without raw customer identifiers',()=>{
  const ds=baseFixture();
  for(const view of ['overview','alerts','category','productsCombo','revenueProfit','orderHealth','funnel','campaign','ads','keywords','live','video','rootCause','anomaly','changeImpact','planning','actions','reports','customers','whatIf','stats','dataQuality','mapping']){
   const result=analystAiContext(ds,view,view,{range:SEPT_1_2},previous,'vi');
   expect(result.page).toBe(`Analyst · ${view}`);
   expect(JSON.stringify(result.details)).not.toContain('customerIds');
  }
 });
 it('uses the same category/platform scope and explicit comparison period as the view',()=>{
  const ds=baseFixture();const filter={range:SEPT_1_2,platforms:['shopee' as const],categories:['no-such-category']};
  const result=analystAiContext(ds,'productsCombo','Products',filter,previous,'vi');
  expect(result.metrics.gmv.value).toBe(computeKpis(ds,filter).metrics.gmv.value);
  expect(productChatData(ds,SEPT_1_2,filter.platforms,filter).products).toHaveLength(0);
  expect((result.details as any).previousRange).toEqual(previous);
 });
 it('removes drill-down identity lists and labels truncated arrays',()=>{
  const result=compactAiContext({customerIds:['private'],evidence:{orderId:'secret'},rows:Array.from({length:15},(_,i)=>({gmv:i,customerId:'secret'}))}) as any;
  expect(result.customerIds).toBeUndefined();expect(result.evidence).toBeUndefined();
  expect(result.rows).toMatchObject({totalCount:15,truncated:true});
  expect(result.rows.items).toHaveLength(8);expect(JSON.stringify(result)).not.toContain('secret');
 });
});
