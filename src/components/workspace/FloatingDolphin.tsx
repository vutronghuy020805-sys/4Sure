import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Send, X, Trash2, Grip, Loader2 } from 'lucide-react';
import Markdown from 'react-markdown';
import { AiMarkdown } from './AiMarkdown';
import { useSeller } from '../seller/SellerContext';
import { buildPageSummary, type SummaryPage, type PageSnapshot } from '../../analytics/pageSummary';
import { answerProductQuestion, productChatData } from '../../analytics/productQuestion';
import { aiChat, type AiReply } from '../../utils/aiClient';
import { accountKey } from '../../utils/accountScope';
import { cloudAiAllowed, getAiPrivacyMode, onAiPrivacyChange } from '../../utils/aiPrivacy';
import { formatRangeVi } from '../../analytics';
import dolphin from '../../assets/images/ecompulse_dolphin_logo.png';

type Point = { x: number; y: number };
type Message = { role: 'user' | 'assistant'; content: string; error?: boolean };
const names = { home: 'Tổng quan', products: 'Sản phẩm', orders: 'Đơn hàng', adsLive: 'Quảng cáo & Live' };
function clamp(p: Point): Point {
  return { x: Math.max(8, Math.min(p.x, window.innerWidth - 72)), y: Math.max(8, Math.min(p.y, window.innerHeight - 72)) };
}

export function FloatingDolphin({ page, context, title }: { page: SummaryPage; context?:PageSnapshot; title?:string }) {
  const { dataset, range, platforms, stage, compareMode, lang, goTo, baseFilter } = useSeller();
  const snapshot = useMemo(() => context ?? buildPageSummary(dataset, page, range, platforms, stage, compareMode), [context,dataset, page, range, platforms, stage, compareMode]);
  const products = useMemo(() => productChatData(dataset, range, platforms, baseFilter), [dataset, range, platforms,baseFilter]);
  return <DolphinChat products={products} key={accountKey(JSON.stringify([snapshot, lang]))} page={page} title={title} snapshot={snapshot} lang={lang} settings={() => goTo('settings')} />;
}

function DolphinChat({ page, snapshot, lang, settings, products, title }: { products: ReturnType<typeof productChatData>; page: SummaryPage; title?:string; snapshot: PageSnapshot; lang: 'vi' | 'en'; settings: () => void }) {
  const vi = lang === 'vi';
  const positionKey = accountKey('dolphin-position');
  const [position, setPosition] = useState<Point>(() => {
    try { const p = JSON.parse(localStorage.getItem(positionKey) || 'null'); if (Number.isFinite(p?.x) && Number.isFinite(p?.y)) return clamp(p); } catch { /* optional preference */ }
    return clamp({x: window.innerWidth - 88, y: window.innerHeight - 150});
  });
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const [, setPrivacyRevision] = useState(0);
  const generation = useRef(0);
  const pending = useRef(false);
  const drag = useRef<{ start: Point; origin: Point; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const launcher = useRef<HTMLButtonElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const resize = () => setPosition(p => clamp(p));
    window.addEventListener('resize', resize);
    const unsubscribe = onAiPrivacyChange(() => { generation.current++; pending.current = false; setBusy(false); setPrivacyRevision(n => n+1); });
    return () => { generation.current++; window.removeEventListener('resize', resize); unsubscribe(); };
  }, []);
  useEffect(() => { try { localStorage.setItem(positionKey, JSON.stringify(position)); } catch { /* optional preference */ } }, [position, positionKey]);
  useEffect(() => { if (open) textarea.current?.focus(); }, [open]);
  useEffect(() => { bottom.current?.scrollIntoView({block: 'nearest'}); }, [messages, busy, open]);
  const allowed = getAiPrivacyMode() === 'privacy_ai' || cloudAiAllowed();
  const close = () => { setOpen(false); launcher.current?.focus(); };
  const ask = async (value: string) => {
    const question = value.trim();
    if (!question || pending.current || !allowed) return;
    const direct = answerProductQuestion(question, products, snapshot.range, lang);
    if (direct) { setMessages(m => [...m, {role:'user',content:question}, {role:'assistant',content:direct}]); setInput(''); return; }
    pending.current = true;
    const request = ++generation.current;
    const history = messages.filter(m => !m.error).slice(-6).map(({role,content}) => ({role,content}));
    setMessages(m => [...m, {role:'user', content:question}]); setInput(''); setBusy(true);
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const reply = await Promise.race<AiReply>([
        aiChat({message: question, history, analyticsData: {...snapshot, productCatalog: products, answerInstructions: 'Answer the exact question first. Use product names, not SKU alone. Units sold, orders, revenue and profit are different metrics. Use the full productCatalog for rankings, never infer the shop leader from topByRevenue. Keep answers to 2-4 short sentences unless detail is requested. Do not add unrelated KPIs.'}, language: lang}),
        new Promise(resolve => { timer = setTimeout(() => resolve({source:'unavailable', text:vi ? 'AI phản hồi quá lâu. Bạn hãy gửi lại câu hỏi.' : 'AI timed out. Please try again.'}), 55000); }),
      ]);
      if (request === generation.current) setMessages(m => [...m, {role:'assistant', content:reply.text, error:reply.source === 'unavailable' || reply.source === 'blocked'}]);
    } catch {
      if (request === generation.current) setMessages(m => [...m, {role:'assistant', content:vi ? 'Không thể kết nối AI. Vui lòng thử lại.' : 'Unable to connect. Please retry.', error:true}]);
    } finally {
      clearTimeout(timer);
      if (request === generation.current) { pending.current = false; setBusy(false); textarea.current?.focus(); }
    }
  };
  const width = Math.min(400, window.innerWidth - 16);
  const height = Math.min(560, window.innerHeight - 24);
  const left = Math.max(8, Math.min(position.x - width + 64, window.innerWidth - width - 8));
  const top = Math.max(8, Math.min(position.y - height - 12, window.innerHeight - height - 8));
  const suggestions = vi ? ['Điểm nào cần chú ý nhất?', 'Tôi nên làm gì tiếp theo?', 'Dữ liệu còn thiếu gì?'] : ['What stands out?', 'What should I do next?', 'What data is missing?'];
  return createPortal(<div onKeyDown={e => { if (e.key === 'Escape' && open) { e.stopPropagation(); close(); } }}>
    {open && <section role="dialog" aria-label="Dolphin AI" className="fixed z-[80] flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl text-fg" style={{left, top, width, height}}>
      <header className="flex items-center gap-3 border-b border-line bg-primary-soft px-4 py-3">
        <img src={dolphin} alt="" className="h-10 w-10 rounded-xl object-cover" />
        <div className="min-w-0 flex-1"><h2 className="font-bold">Dolphin AI</h2><p className="truncate text-xs text-muted">{title ?? (vi ? names[page] : page)} · {formatRangeVi(snapshot.range)}</p></div>
        <button type="button" className="rounded-lg p-2 hover:bg-surface" aria-label={vi ? 'Xóa hội thoại' : 'Clear conversation'} onClick={() => {generation.current++; pending.current=false; setBusy(false); setMessages([]);}}><Trash2 size={17}/></button>
        <button type="button" className="rounded-lg p-2 hover:bg-surface" onClick={close} aria-label={vi ? 'Đóng chat' : 'Close chat'}><X size={20}/></button>
      </header>
      <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-4" role="log" aria-live="polite" aria-relevant="additions text">
        {!messages.length && <div className="text-sm leading-6"><p className="font-semibold">{vi ? 'Chào bạn! Tôi là Dolphin 🐬' : 'Hi! I’m Dolphin 🐬'}</p><p className="mt-1 text-muted">{vi ? 'Hỏi tôi về số liệu của trang đang xem. Tôi sẽ giúp bạn tìm điểm đáng chú ý và việc nên làm.' : 'Ask about the figures on this page and what to do next.'}</p><div className="mt-4 flex flex-wrap gap-2">{suggestions.map(q => <button key={q} disabled={!allowed || busy} onClick={() => ask(q)} className="rounded-xl border border-line px-3 py-2 text-left text-xs hover:bg-primary-soft disabled:opacity-50">{q}</button>)}</div></div>}
        {messages.map((m,i) => <div key={i} className={`rounded-xl px-3 py-2 text-sm leading-6 break-words ${m.role === 'user' ? 'ml-7 bg-primary-soft' : 'mr-2 bg-surface-2'} ${m.error ? 'border border-warn' : ''}`}><p className="mb-1 text-xs font-semibold text-muted">{m.role === 'user' ? (vi ? 'Bạn' : 'You') : 'Dolphin'}</p><div className="[&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-2 [&_pre]:overflow-x-auto">{m.role === 'assistant' ? <AiMarkdown>{m.content}</AiMarkdown> : <Markdown>{m.content}</Markdown>}</div></div>)}
        {busy && <p className="flex items-center gap-2 text-sm text-muted"><Loader2 size={16} className="animate-spin"/>{vi ? 'Dolphin đang phân tích…' : 'Dolphin is thinking…'}</p>}
        <div ref={bottom}/>
      </div>
      <footer className="border-t border-line p-3">
        {!allowed ? <button onClick={settings} className="min-h-11 w-full rounded-xl bg-primary-soft px-3 text-sm text-primary">{vi ? 'Bật AI trong Cài đặt → Quyền riêng tư AI' : 'Enable AI in Settings → AI privacy'}</button> : <form className="flex items-end gap-2" onSubmit={e => {e.preventDefault(); ask(input);}}>
          <textarea ref={textarea} value={input} onChange={e => setInput(e.target.value)} maxLength={2000} rows={2} aria-label={vi ? 'Câu hỏi cho Dolphin' : 'Question for Dolphin'} placeholder={vi ? 'Hỏi Dolphin về trang này…' : 'Ask Dolphin about this page…'} className="min-w-0 flex-1 resize-none rounded-xl border border-line bg-surface px-3 py-2 text-sm focus:outline-primary" onKeyDown={e => {if(e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing){e.preventDefault(); ask(input);}}}/>
          <button type="submit" disabled={busy || !input.trim()} aria-label={vi ? 'Gửi câu hỏi' : 'Send question'} className="mb-1 rounded-xl bg-primary p-3 text-white disabled:opacity-40"><Send size={18}/></button>
        </form>}
        <p className="mt-2 text-[11px] text-muted">{vi ? 'AI có thể sai. Đối chiếu số liệu trước khi quyết định.' : 'AI can make mistakes. Check figures before acting.'}</p>
      </footer>
    </section>}
    <button ref={launcher} type="button" aria-label={vi ? 'Mở Dolphin AI. Kéo để di chuyển; dùng phím mũi tên để đổi vị trí.' : 'Open Dolphin AI. Drag or use arrow keys to move.'} aria-expanded={open} title={vi ? 'Dolphin AI · Kéo để di chuyển' : 'Dolphin AI · Drag to move'} className="fixed z-[81] h-16 w-16 touch-none select-none rounded-full border-2 border-cyan-300 bg-slate-950 p-1 shadow-xl focus-visible:ring-4 focus-visible:ring-primary cursor-grab active:cursor-grabbing" style={{left:position.x,top:position.y}}
      onPointerDown={e => {if(e.button !== 0)return; e.currentTarget.setPointerCapture(e.pointerId); suppressClick.current=false; drag.current={start:{x:e.clientX,y:e.clientY},origin:position,moved:false};}}
      onPointerMove={e => {const d=drag.current;if(!d)return;const dx=e.clientX-d.start.x,dy=e.clientY-d.start.y;if(Math.hypot(dx,dy)>5)d.moved=true;if(d.moved)setPosition(clamp({x:d.origin.x+dx,y:d.origin.y+dy}));}}
      onPointerUp={() => {suppressClick.current=!!drag.current?.moved;drag.current=null;}}
      onPointerCancel={() => {drag.current=null;suppressClick.current=true;}}
      onClick={() => {if(suppressClick.current){suppressClick.current=false;return;}setOpen(o=>!o);}}
      onKeyDown={e => {const step:Record<string,Point>={ArrowLeft:{x:-20,y:0},ArrowRight:{x:20,y:0},ArrowUp:{x:0,y:-20},ArrowDown:{x:0,y:20}};if(step[e.key]){e.preventDefault();setPosition(p=>clamp({x:p.x+step[e.key].x,y:p.y+step[e.key].y}));}}}>
      <img src={dolphin} alt="" draggable={false} className="pointer-events-none h-full w-full rounded-full object-cover"/><span className="absolute -bottom-1 -right-1 rounded-full bg-primary p-1 text-white"><Grip size={12}/></span>
    </button>
  </div>, document.body);
}
