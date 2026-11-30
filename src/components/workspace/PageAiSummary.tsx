import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles, RefreshCw } from 'lucide-react';
import { AiMarkdown as ReactMarkdown } from './AiMarkdown';
import { useSeller } from '../seller/SellerContext';
import { buildPageSummary, type SummaryPage, type PageSnapshot } from '../../analytics/pageSummary';
import { aiChat, unavailableMessage, type AiReply } from '../../utils/aiClient';
import { onAiPrivacyChange, getAiPrivacyMode, cloudAiAllowed, blockedMessage } from '../../utils/aiPrivacy';
import { accountKey } from '../../utils/accountScope';
import { formatRangeVi } from '../../analytics';

const titles = { home: ['Tổng quan', 'Overview'], products: ['Sản phẩm', 'Products'], orders: ['Đơn hàng', 'Orders'], adsLive: ['Quảng cáo & Live', 'Ads & Live'] };
const cache = new Map<string, Promise<AiReply>>();
async function boundedReply(request: Parameters<typeof aiChat>[0]): Promise<AiReply> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([aiChat(request), new Promise<AiReply>(resolve => { timer = setTimeout(() => resolve({source: 'unavailable', text: unavailableMessage(request.language)}), 55000); })]);
  } finally { clearTimeout(timer); }
}
export function PageAiSummary({ page, context, title }: { page: SummaryPage; context?:PageSnapshot; title?:string }) {
  const { dataset, range, platforms, stage, compareMode, lang, goTo } = useSeller();
  const vi = lang === 'vi';
  const [revision, setRevision] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; reply: AiReply } | null>(null);
  useEffect(() => onAiPrivacyChange(() => { cache.clear(); setRevision(n => n + 1); }), []);
  const snapshot = useMemo(() => context ?? buildPageSummary(dataset, page, range, platforms, stage, compareMode), [context, dataset, page, range, platforms, stage, compareMode]);
  const mode = getAiPrivacyMode();
  const allowed = mode === 'privacy_ai' || cloudAiAllowed();
  const key = accountKey(JSON.stringify([snapshot, lang, mode, revision, attempt]));
  useEffect(() => {
    if (!allowed) return;
    let active = true;
    // Debounce filter changes; share in-flight work across tab switches and StrictMode.
    const timer = setTimeout(() => {
      let pending = cache.get(key);
      if (!pending) {
        pending = boundedReply({ language: lang, history: [], analyticsData: snapshot,
          message: `Summarize the ${snapshot.page} page in ${lang === 'vi' ? 'Vietnamese' : 'English'} in at most 220 words. Use three short sections: Key findings, Risks / missing data, Next actions (translate headings). Cover all important supplied metrics and page details, not just revenue. Cite 3–5 exact figures with units and valid period comparisons. Respect partial/missing coverage; never treat missing values as zero, infer causes, invent benchmarks or claim all products/sessions are covered by a top list. Suggest 2 concrete checks grounded in these figures. Do not mention unrelated pages. No greeting.` });
        cache.set(key, pending);
        if (cache.size > 24) cache.delete(cache.keys().next().value!);
      }
      pending.then(reply => { if (reply.source === 'unavailable') cache.delete(key); if (active) setResult({ key, reply }); }).catch(() => {cache.delete(key);if(active)setResult({key,reply:{source:'unavailable',text:unavailableMessage(lang)}});});
    }, 350);
    return () => { active = false; clearTimeout(timer); };
  }, [key, allowed]);
  const reply = result?.key === key ? result.reply : null;
  const loading = allowed && !reply;
  return <section className="mb-5 rounded-2xl border border-primary/20 bg-surface p-5 sm:p-6 shadow-card" aria-label={vi ? 'Tóm tắt AI của trang' : 'Page AI summary'} aria-busy={loading}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="flex items-center gap-2 text-lg font-bold text-fg"><Sparkles className="h-5 w-5 text-primary" />{vi ? 'Dolphin AI · ' : 'Dolphin AI · '}{title ?? titles[page][vi ? 0 : 1]}</h2>
        <p className="mt-1 text-xs text-muted">{formatRangeVi(range)} · {platforms?.join(', ') || (vi ? 'Tất cả sàn' : 'All platforms')}</p></div>
      {allowed && <button type="button" disabled={loading} onClick={() => setAttempt(n => n+1)} className="flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm text-primary hover:bg-primary-soft disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />{vi ? 'Tóm tắt lại' : 'Refresh'}</button>}
    </div>
    {!allowed && <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted">{Object.entries(snapshot.metrics).slice(0, 4).map(([name, m]) => {
      const labels: Record<string, string> = { gmv: 'Doanh thu', netRevenue: 'Thực nhận', orders: 'Đơn hàng', profit: 'Lợi nhuận', cancelledOrders: 'Đơn hủy', returnedOrders: 'Đơn trả', refundedOrders: 'Đơn hoàn tiền', roas: 'ROAS' };
      return <span key={name}>{vi ? labels[name] || name : name}: <b className="text-fg">{m.value === null ? (vi ? 'Chưa đủ dữ liệu' : 'Unavailable') : new Intl.NumberFormat(vi ? 'vi-VN' : 'en-US', {maximumFractionDigits: 2}).format(m.unit === 'ratio' ? m.value * 100 : m.value) + (m.unit === 'vnd' ? ' ₫' : m.unit === 'ratio' ? '%' : '')}</b>{m.status === 'partial' ? ' *' : ''}</span>;
    })}</div>}
    <div className="mt-4 text-sm leading-7 text-fg" aria-live="polite">
      {loading ? <p className="text-muted">{vi ? 'AI đang tổng hợp điểm nổi bật, rủi ro và việc nên làm…' : 'Summarizing findings, risks and next actions…'}</p> : !allowed ? <><p>{blockedMessage(lang)}</p><button className="mt-2 min-h-10 font-semibold text-primary" onClick={() => goTo('settings')}>{vi ? 'Cài đặt AI' : 'AI settings'} →</button></> : reply && <div className="space-y-2 [&_h2]:font-bold [&_h3]:font-bold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"><ReactMarkdown>{reply.text}</ReactMarkdown></div>}
    </div>
    {reply && (reply.source === 'cloud' || reply.source === 'local_llm') && <p className="mt-4 border-t border-line pt-3 text-xs text-muted">{vi ? 'AI tổng hợp từ số liệu của bộ lọc hiện tại. Hãy đối chiếu các bảng bên dưới trước khi quyết định.' : 'AI summary of the current filters. Verify against the tables below before acting.'}</p>}
  </section>;
}
