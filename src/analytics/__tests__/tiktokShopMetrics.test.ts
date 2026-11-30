import {describe,it,expect} from 'vitest';
import {importTikTokShopMetrics} from '../importers/tiktokShopMetrics';
import {computeKpis} from '../kpiEngine';
import {mergeIntoWorkspace} from '../workspace';
const fixture=()=>({fileName:'Shop Analytics_Key metrics_20990101.xlsx',sheets:[{name:'Sheet1',rows:[
 ['Ngày phân tích: 01/09/2026-02/09/2026','Ngày so sánh: 01/08/2026-02/08/2026'],
 ['Tổng quan dữ liệu'],
 ['', 'GMV','Đơn hàng','Khách hàng','Số món bán ra','Hoàn tiền','Tổng doanh thu','Khách truy cập','Lượt nhấp vào sản phẩm','Tỷ lệ chuyển đổi'],
 ['Tổng giá trị',300,3,2,4,20,350,10,15,.2],
 ['Dữ liệu theo ngày'],
 ['Ngày','GMV','Đơn hàng','Khách hàng','Số món bán ra','Hoàn tiền','Tổng doanh thu','Khách truy cập','Lượt nhấp vào sản phẩm','Tỷ lệ chuyển đổi'],
 ['01/09/2026',100,1,1,1,0,120,6,8,1/6],
 ['02/09/2026',200,2,2,3,20,230,7,7,2/7],
]}]});
describe('TikTok shop metrics',()=>{
 it('uses analysis period, preserves distinct totals and separate revenue, never creates orders',()=>{
  const r=importTikTokShopMetrics(fixture())!;
  expect(r.period).toEqual({start:'2026-09-01',end:'2026-09-02'});
  expect(r.dataset.orders).toHaveLength(0);
  const k=computeKpis(r.dataset,{range:r.period!,stage:'placed'});
  expect(k.metrics.gmv.value).toBe(300);
  expect(k.metrics.orders.value).toBe(3);
  expect(k.metrics.cvr.value).toBe(.2);
  expect(r.dataset.periodTotals![0].sourceMetrics!['Tổng doanh thu']).toBe(350);
  expect(r.dataset.dailyMetrics[0].paidGmv).toBeUndefined();
  expect(mergeIntoWorkspace(r.dataset,r.dataset).dailyMetrics).toHaveLength(2);
 });
 it('keeps missing values and absent days, skips duplicates with warning',()=>{
  const f=fixture();f.sheets[0].rows[6][1]='-';f.sheets[0].rows[7]=[...f.sheets[0].rows[6]];
  const r=importTikTokShopMetrics(f)!;
  expect(r.dataset.dailyMetrics).toHaveLength(1);
  expect(r.dataset.dailyMetrics[0].placedGmv).toBeUndefined();
  expect(r.stats.skipped).toBe(1);
  expect(r.warnings.some(w=>w.vi.includes('1/2'))).toBe(true);
 });
 it('does not recognize unrelated reports',()=>expect(importTikTokShopMetrics({fileName:'tiktok.xlsx',sheets:[{name:'s',rows:[['GMV','Đơn hàng'],[1,2]]}]})).toBeNull());
});
