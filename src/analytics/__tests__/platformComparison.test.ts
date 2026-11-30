import {describe,it,expect} from 'vitest';
import {baseFixture,SEPT_1_2} from './fixtures';
import {comparisonReport,financeComparisonDataset} from '../platformComparison';
import type {ParsedInternalFinanceData} from '../../types/internalFinance';
describe('platform comparison',()=>{
  it('separates platforms and never counts an absent platform as zero',()=>{
    const ds=baseFixture();
    const a=comparisonReport(ds,SEPT_1_2,'shopee'), b=comparisonReport(ds,SEPT_1_2,'tiktok'),missing=comparisonReport(ds,SEPT_1_2,'lazada');
    expect(a.values.orders.value).toBe(2);expect(b.values.orders.value).toBe(2);
    expect(missing.values.orders.value).toBeNull();expect(missing.values.gmv.value).toBeNull();
    expect(a.products.some(p=>p.sku==='C')).toBe(false);
    expect(a.values.adRevenue.value).toBeNull();
  });
  it('keeps unknown costs missing and filters dates',()=>{
    const r=comparisonReport(baseFixture(),SEPT_1_2,'tiktok');
    expect(r.values.missingCogs.value).toBeGreaterThan(0);
    expect(r.values.paymentFee.value).toBeNull();
    expect(comparisonReport(baseFixture(),{start:'2024-01-01',end:'2024-01-02'},'shopee').hasData).toBe(false);
  });
  it('normalizes finance lines but counts one order only once',()=>{
    const row={order_id:'O1',order_date:'01/09/2025',platform:'Shopee',sku:'A',product_name:'A',quantity:2,gross_revenue:100,discount:0,order_status:'DELIVERED'};
    const ds=financeComparisonDataset({fileName:'finance',orderData:[row,{...row,sku:'B'}]} as unknown as ParsedInternalFinanceData);
    expect(ds.orders).toHaveLength(1);expect(ds.orderLines).toHaveLength(2);
    expect(ds.orderLines[0].unitCogs).toBeUndefined();
    expect(comparisonReport(ds,SEPT_1_2,'shopee').values.orders.value).toBe(1);
  });
});
