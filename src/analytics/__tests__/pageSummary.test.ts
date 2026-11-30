import { describe, it, expect } from 'vitest';
import { buildPageSummary } from '../pageSummary';
import { baseFixture, SEPT_1_2 } from './fixtures';
describe('page summary aggregates', () => {
  it('respects platform and date filters', () => {
    const d = baseFixture();
    const all = buildPageSummary(d, 'orders', SEPT_1_2, undefined, 'placed', 'previous');
    const shop = buildPageSummary(d, 'orders', SEPT_1_2, ['shopee'], 'placed', 'previous');
    expect((all.details as any).lifecycle.total).toBe(4);
    expect((shop.details as any).lifecycle.total).toBe(2);
    const empty = buildPageSummary(d, 'orders', {start:'2024-01-01', end:'2024-01-02'}, undefined, 'placed', 'previous');
    expect((empty.details as any).lifecycle.total).toBe(0);
  });
  it('never sends customer details or raw order identifiers', () => {
    const d = baseFixture();
    d.products[0].name = 'PRIVATE_PRODUCT_NAME';
    d.orders[0].customerId = 'PRIVATE_CUSTOMER';
    for (const page of ['home', 'products', 'orders', 'adsLive'] as const) {
      const text = JSON.stringify(buildPageSummary(d, page, SEPT_1_2, undefined, 'placed', 'previous'));
      expect(text).not.toContain('PRIVATE_CUSTOMER');
      expect(text).not.toContain('orderId');
      expect(text).not.toContain('customerId');
    }
  });
  it('preserves missing ads and missing cost data', () => {
    const d = baseFixture();
    const ads = buildPageSummary(d, 'adsLive', SEPT_1_2, undefined, 'placed', 'previous');
    expect((ads.details as any).ads).toBeNull();
    const products = buildPageSummary(d, 'products', SEPT_1_2, undefined, 'placed', 'previous');
    expect((products.details as any).missingCogs).toBe(1);
    expect(products.metrics.profit.status).not.toBe('ok');
  });
});
