import { describe, it, expect } from 'vitest';
import { productChatData, answerProductQuestion } from '../productQuestion';
import { buildDemoCanonicalDataset } from '../../data/demoCanonicalDataset';
import { productPerformance } from '../productEngine';

const range = {start:'2025-09-01',end:'2025-09-30'};
const dataset = buildDemoCanonicalDataset();
const data = productChatData(dataset, range);
describe('direct product questions', () => {
  it('ranks the full catalog by units, not the revenue shortlist', () => {
    const winner = [...productPerformance(dataset,{range}).rows].sort((a,b)=>b.units-a.units)[0];
    expect(winner.name).toContain('Khăn ướt');
    for (const question of ['sp nào bán với số lượng nhiều nhất','số lượng bán nhiều nhất á','sản phẩm bán chạy nhất']) {
      const text = answerProductQuestion(question,data,range,'vi');
      expect(text).toContain(winner.name);
      expect(text).toContain(new Intl.NumberFormat('vi-VN').format(winner.units));
      expect(text).not.toContain('Serum');
    }
  });
  it('keeps revenue ranking distinct', () => {
    const winner = [...data.products].sort((a,b)=>b.revenue-a.revenue)[0];
    expect(answerProductQuestion('sp doanh thu cao nhất',data,range,'vi')).toContain(winner.name);
  });
  it('uses the selected platform', () => {
    const filtered = productChatData(dataset, range, ['shopee']);
    const winner = [...filtered.products].sort((a,b)=>b.units!-a.units!)[0];
    expect(answerProductQuestion('sp bán chạy nhất',filtered,range,'vi')).toContain(winner.name);
  });
  it('does not guess reasons or another period', () => {
    expect(answerProductQuestion('tại sao sp này bán chạy nhất',data,range,'vi')).toBeNull();
    expect(answerProductQuestion('sp bán chạy nhất tháng trước',data,range,'vi')).toBeNull();
  });
});
