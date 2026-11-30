import React, {useMemo,useState} from 'react';
import {Scale, ShoppingCart, Wallet, ShieldCheck, Package, Megaphone} from 'lucide-react';
import {ShopeeLogo, TikTokShopLogo, LazadaLogo} from '../PlatformLogos';
import '../../styles/comparison.css';

const groupIcons=[ShoppingCart,Wallet,ShieldCheck,Package,Megaphone];
function PlatformBadge({platform,title}:{platform:Platform;title:string}) {
 const Logo=platform==='shopee'?ShopeeLogo:platform==='tiktok'?TikTokShopLogo:LazadaLogo;
 return <span className="comparison-brand"><Logo className="h-7 w-7" alt=""/><span>{title}</span></span>;
}
import {comparisonGroups, comparisonReport, financeComparisonDataset} from '../../analytics/platformComparison';
import {type CanonicalDataset,type DateRange,type Platform,PLATFORM_LABELS,fmtByUnit,type MetricUnit} from '../../analytics';
import type {ParsedInternalFinanceData} from '../../types/internalFinance';
import {parseInternalFinanceExcel} from '../../utils/internalFinanceParser';
import {useWorkspaceData} from './useWorkspaceData';

export function ComparisonPanel({dataset,initialRange,finance:initialFinance}: {dataset:CanonicalDataset;initialRange:DateRange;finance?:ParsedInternalFinanceData|null}) {
  const [mode,setMode]=useState<'platforms'|'tracks'>('platforms');
  const [source,setSource]=useState<'marketplace'|'finance'>(initialFinance?'finance':'marketplace');
  const [left,setLeft]=useState<Platform>('shopee');const [right,setRight]=useState<Platform>('tiktok');
  const [range,setRange]=useState(initialRange);
  const [uploaded,setUploaded]=useState<ParsedInternalFinanceData|null>(null);
  const [busy,setBusy]=useState(false);const [error,setError]=useState('');
  const [skuQuery,setSkuQuery]=useState('');
  const finance=uploaded||initialFinance;
  const internal=useMemo(()=>finance?financeComparisonDataset(finance):null,[finance]);
  const base=source==='finance'?internal:dataset;
  const a=useMemo(()=>comparisonReport(mode==='tracks'?dataset:base||dataset,range,left),[mode,dataset,base,range,left]);
  const b=useMemo(()=>comparisonReport(mode==='tracks'?internal||dataset:base||dataset,range,mode==='tracks'?left:right),[mode,dataset,internal,base,range,left,right]);
  const invalid=range.start>range.end;
  const needFinance=(mode==='tracks'||source==='finance')&&!internal;
  const aTitle=mode==='tracks'?`Luồng Sàn · ${PLATFORM_LABELS[left]}`:PLATFORM_LABELS[left];
  const bTitle=mode==='tracks'?`Luồng Nội bộ · ${PLATFORM_LABELS[left]}`:PLATFORM_LABELS[right];
  const skuRows=useMemo(()=>{
    const leftMap=new Map(a.products.map(p=>[p.sku,p]));const rightMap=new Map(b.products.map(p=>[p.sku,p]));
    return [...new Set([...leftMap.keys(),...rightMap.keys()])].map(sku=>({sku,a:leftMap.get(sku),b:rightMap.get(sku)})).filter(r=>`${r.sku} ${r.a?.name||''} ${r.b?.name||''}`.toLocaleLowerCase().includes(skuQuery.toLocaleLowerCase()));
  },[a,b,skuQuery]);
  const selectClass='min-h-10 rounded-lg border border-line bg-surface px-3 text-sm';
  return <div className="comparison-page space-y-5 text-fg" data-left={left} data-right={mode==='tracks'?'internal':right}>
    <div className="comparison-hero"><span className="comparison-hero-icon"><Scale size={30}/></span><div><h2 className="text-xl font-bold">So sánh hiệu quả kinh doanh</h2><p className="mt-1 text-sm text-muted">Đặt hai nguồn dữ liệu cạnh nhau trong cùng khoảng ngày. Chênh lệch = cột phải − cột trái, không đồng nghĩa tốt hơn.</p></div></div>
    <div className="comparison-filters flex flex-wrap gap-3 rounded-xl border border-line bg-surface p-4">
      <label className="text-sm">Chế độ<br/><select className={selectClass} value={mode} onChange={e=>setMode(e.target.value as typeof mode)}><option value="platforms">Hai sàn</option><option value="tracks">Đối chiếu hai luồng</option></select></label>
      {mode==='platforms'&&<label className="text-sm">Nguồn<br/><select className={selectClass} value={source} onChange={e=>setSource(e.target.value as typeof source)}><option value="marketplace">Luồng Phân tích Sàn</option><option value="finance">Luồng Tài chính nội bộ</option></select></label>}
      <label className="text-sm">{mode==='tracks'?'Sàn cần đối chiếu':'Sàn bên trái'}<br/><select className={selectClass} value={left} onChange={e=>{const p=e.target.value as Platform;setLeft(p);if(p===right)setRight(left);}}>{['shopee','tiktok','lazada'].map(p=><option key={p} value={p}>{PLATFORM_LABELS[p as Platform]}</option>)}</select></label>
      {mode==='platforms'&&<label className="text-sm">Sàn bên phải<br/><select className={selectClass} value={right} onChange={e=>setRight(e.target.value as Platform)}>{['shopee','tiktok','lazada'].filter(p=>p!==left).map(p=><option key={p} value={p}>{PLATFORM_LABELS[p as Platform]}</option>)}</select></label>}
      <label className="text-sm">Từ ngày<br/><input className={selectClass} type="date" value={range.start} onChange={e=>e.target.value&&setRange(r=>({...r,start:e.target.value}))}/></label>
      <label className="text-sm">Đến ngày<br/><input className={selectClass} type="date" value={range.end} onChange={e=>e.target.value&&setRange(r=>({...r,end:e.target.value}))}/></label>
    </div>
    {(mode==='tracks'||source==='finance')&&<div className="rounded-xl border border-line bg-surface p-4 text-sm"><label className="font-semibold">{busy?'Đang đọc file…':'Nhập file Tài chính nội bộ để so sánh'}<input disabled={busy} type="file" accept=".xlsx,.xls,.csv" className="mt-2 block max-w-full" onChange={async e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;setBusy(true);setError('');try{const d=await parseInternalFinanceExcel(f);setUploaded(d);}catch{setError('Không đọc được file. Vui lòng kiểm tra định dạng.');}finally{setBusy(false);}}}/></label><p className="mt-2 text-muted">{finance?.fileName || 'Chưa có file nội bộ.'} Cần dữ liệu đơn hàng có ngày, sàn và SKU. Các bảng tổng hợp không có ngày/sàn không được tự phân bổ.</p>{internal&&!internal.orders.length&&<p className="mt-2 text-warn">File chưa có đơn hàng chi tiết hợp lệ để đối chiếu. Hãy nhập báo cáo đơn có ngày và sàn.</p>}</div>}
    {error&&<p role="alert" className="text-red-600">{error}</p>}
    {invalid?<p role="alert">Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.</p>:needFinance?<p className="text-muted">Nhập file nội bộ để hiển thị số liệu so sánh.</p>:<>
      <p className="comparison-notice rounded-lg bg-info-soft p-3 text-sm">Cơ sở: đơn đặt trong kỳ, gồm cả đơn hủy. Giá vốn và phí thiếu được ghi “Chưa đủ dữ liệu”; dấu * là số liệu ước tính/chưa đầy đủ. Luồng nội bộ được chuẩn hóa về cùng cách tính, không dùng lợi nhuận ước tính mặc định từ báo cáo tổng hợp. Doanh thu Ads/Affiliate là doanh thu quy đổi, không cộng thêm vào doanh thu shop.</p>
      {(!a.hasData||!b.hasData)&&<p className="text-sm text-warn">{!a.hasData?aTitle:bTitle}: chưa có dữ liệu bán hàng trong kỳ. Hãy nhập dữ liệu cho đủ hai bên; không suy ra sàn này có doanh thu bằng 0.</p>}
      {comparisonGroups.map((group,index)=>{const Icon=groupIcons[index];return <section key={group.title} className="comparison-card rounded-xl border border-line bg-surface p-4"><h3 className="mb-3 font-bold"><span className="comparison-group-icon"><Icon size={22}/></span>{group.title}</h3><div className="overflow-x-auto"><table className="comparison-metrics w-full min-w-[620px] text-sm"><thead><tr className="border-b border-line text-left"><th className="p-2">Chỉ số</th><th className="p-2 text-right comparison-left"><PlatformBadge platform={left} title={aTitle}/></th><th className="p-2 text-right comparison-right"><PlatformBadge platform={mode==='tracks'?left:right} title={bTitle}/></th><th className="p-2 text-right">Chênh lệch</th></tr></thead><tbody>{group.rows.map(([key,label,unit])=>{
        const x=a.values[key],y=b.values[key];const delta=x?.value!=null&&y?.value!=null?y.value-x.value:null;
        const format=(v:typeof x)=>v?.value==null?'Chưa đủ dữ liệu':`${fmtByUnit(v.value,unit as MetricUnit,'vi')}${v.partial?' *':''}`;
        return <tr key={key} className="border-b border-line last:border-0"><td className="p-2">{label}</td><td className="p-2 text-right tabular-nums comparison-left" data-missing={x?.value==null}>{format(x)}</td><td className="p-2 text-right tabular-nums comparison-right" data-missing={y?.value==null}>{format(y)}</td><td className="p-2 text-right font-semibold tabular-nums"><span className="comparison-delta" data-sign={delta===null?'missing':delta>0?'positive':delta<0?'negative':'zero'}>{delta===null?'—':`${delta>0?'+':''}${unit==='ratio'?`${(delta*100).toLocaleString('vi-VN',{maximumFractionDigits:2})} điểm %`:fmtByUnit(delta,unit as MetricUnit,'vi')}${x?.partial||y?.partial?' *':''}`}</span></td></tr>;
      })}</tbody></table></div></section>})}
      <section className="comparison-card rounded-xl border border-line bg-surface p-4"><h3 className="font-bold">SKU · Sản phẩm bán nhiều nhất</h3><p className="my-2 text-sm text-muted">Xếp theo số lượng bán trong toàn bộ dữ liệu đơn của từng bên. Không ghép sản phẩm chỉ vì trùng tên.</p><div className="grid gap-4 md:grid-cols-2">{[[aTitle,a],[bTitle,b]].map(([title,r],side)=><div className={side===0?'comparison-ranking comparison-left':'comparison-ranking comparison-right'} key={side}><h4 className="font-semibold"><PlatformBadge platform={side===0||mode==='tracks'?left:right} title={title as string}/></h4>{(r as typeof a).products.length?<ol className="mt-2 space-y-2">{[...(r as typeof a).products].sort((x,y)=>y.units-x.units).slice(0,5).map((p,i)=><li key={p.sku} className="flex justify-between gap-3 text-sm"><span>{i+1}. {p.name}<small className="block text-muted">{p.sku}</small></span><b>{p.units.toLocaleString('vi-VN')} SP</b></li>)}</ol>:<p className="text-sm text-muted">Cần đơn hàng chi tiết theo SKU.</p>}</div>)}</div></section>
      <section className="comparison-card rounded-xl border border-line bg-surface p-4"><h3 className="font-bold">Đối chiếu từng SKU</h3><p className="my-2 text-sm text-muted">Ghép theo mã SKU giống hệt. Mã khác nhau giữa hai sàn được giữ riêng; “—” nghĩa là chưa có dòng tương ứng, không phải 0. Lợi nhuận SKU là ước tính, có thể thiếu phí và quảng cáo chưa phân bổ.</p><input aria-label="Tìm SKU hoặc tên sản phẩm" placeholder="Tìm SKU hoặc tên sản phẩm…" value={skuQuery} onChange={e=>setSkuQuery(e.target.value)} className={`${selectClass} mb-3 w-full sm:max-w-sm`}/><div className="max-h-[440px] overflow-auto"><table className="comparison-skus min-w-[800px] w-full text-sm"><thead><tr className="border-b border-line"><th className="p-2 text-left">Sản phẩm / SKU</th><th className="p-2 comparison-left">{aTitle}<br/>Số lượng · Doanh thu · Lợi nhuận*</th><th className="p-2 comparison-right">{bTitle}<br/>Số lượng · Doanh thu · Lợi nhuận*</th></tr></thead><tbody>{skuRows.map(r=><tr key={r.sku} className="border-b border-line"><td className="p-2">{r.a?.name||r.b?.name}<small className="block text-muted">{r.sku}</small></td>{[r.a,r.b].map((p,i)=><td key={i} className={`p-2 text-right tabular-nums ${i===0?'comparison-left':'comparison-right'}`}>{p?`${p.units.toLocaleString('vi-VN')} SP · ${fmtByUnit(p.gmv,'vnd','vi')} · ${p.profit===null?'Chưa đủ dữ liệu':fmtByUnit(p.profit,'vnd','vi')}`:'—'}</td>)}</tr>)}</tbody></table>{!skuRows.length&&<p className="p-3 text-sm text-muted">Không có SKU phù hợp.</p>}</div></section>
    </>}
  </div>;
}

export function FinanceComparison({finance}:{finance:ParsedInternalFinanceData}) {
  const ws=useWorkspaceData({legacyData:null,legacyPlatform:null});
  const internal=useMemo(()=>financeComparisonDataset(finance),[finance]);
  const dates=internal.orders.map(o=>o.orderDate).sort();
  if(ws.loading)return <p>Đang đọc dữ liệu Luồng Sàn…</p>;
  const range=ws.bounds || {start:dates[0]||new Date().toISOString().slice(0,10),end:dates.at(-1)||new Date().toISOString().slice(0,10)};
  return <div className="space-y-3">{!ws.dataset&&<p className="text-sm text-warn">Luồng Sàn chưa có dữ liệu đã lưu. Bạn vẫn có thể chọn nguồn Tài chính nội bộ để so sánh hai sàn.</p>}<ComparisonPanel dataset={ws.dataset||{...internal,orders:[],orderLines:[],ads:[],products:[]}} initialRange={range} finance={finance}/></div>;
}
