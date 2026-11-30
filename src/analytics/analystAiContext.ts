import {compareRanges,breakdown,productIntelligence,comboAnalytics,orderHealth,funnel,calendarPerformance,adsIntelligence,keywordIntelligence,liveAudit,videoAffiliate,rootCause,anomalyScan,findOpportunities,advancedStats,customerIntelligence,assessDataQuality} from './index';
import type {CanonicalDataset,DatasetFilter,DateRange,Lang} from './index';
import type {PageSnapshot} from './pageSummary';

/** Only aggregate engine outputs. Strip drill-down identifiers and bound payload size. */
export function compactAiContext(value:unknown,depth=0):unknown {
 if(value==null||typeof value==='number'||typeof value==='boolean')return value;
 if(typeof value==='string')return value.slice(0,450);
 if(depth>7)return '[details omitted]';
 if(Array.isArray(value))return {items:value.slice(0,8).map(v=>compactAiContext(v,depth+1)),totalCount:value.length,truncated:value.length>8};
 if(typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([key])=>!['customerIds','customerId','orderIds','orderId','raw','evidence','sourceRows','owner','email','phone','address'].includes(key)).slice(0,50).map(([k,v])=>[k,compactAiContext(v,depth+1)]));
 return undefined;
}

export function analystAiContext(dataset:CanonicalDataset,view:string,title:string,filter:DatasetFilter,previousRange:DateRange,lang:Lang,planning?:unknown):PageSnapshot {
 const actualFilter=['anomaly','campaign','stats'].includes(view)?{...filter,stage:'placed' as const}:filter;
 const cmp=compareRanges(dataset,actualFilter,previousRange);
 let details:unknown;
 switch(view){
  case 'category':details=breakdown(dataset,actualFilter,'category',previousRange,lang);break;
  case 'productsCombo':details={products:productIntelligence(dataset,actualFilter,previousRange),combos:comboAnalytics(dataset,actualFilter,previousRange)};break;
  case 'orderHealth':details=orderHealth(dataset,actualFilter);break;
  case 'funnel':details={current:funnel(dataset,actualFilter),previous:funnel(dataset,{...actualFilter,range:previousRange})};break;
  case 'campaign':details=calendarPerformance(dataset,actualFilter);break;
  case 'ads':details=adsIntelligence(dataset,actualFilter);break;
  case 'keywords':details=keywordIntelligence(dataset,actualFilter);break;
  case 'live':details=liveAudit(dataset,actualFilter);break;
  case 'video':details=videoAffiliate(dataset,actualFilter,previousRange);break;
  case 'rootCause':details=rootCause(dataset,actualFilter,previousRange,'gmv',lang);break;
  case 'anomaly':details={scan:anomalyScan(dataset,actualFilter,'gmv'),opportunities:findOpportunities(dataset,actualFilter,previousRange)};break;
  case 'stats':details=advancedStats(dataset,actualFilter,previousRange);break;
  case 'customers':details=customerIntelligence(dataset,{range:filter.range,platforms:filter.platforms});break;
  case 'planning':case 'actions':case 'changeImpact':details={planning,baseline:cmp.current.metrics,scope:'Saved plan/action aggregates only. Local unsaved form choices are not supplied.'};break;
  case 'dataQuality':case 'mapping':details={quality:assessDataQuality(dataset),scope:'Dataset-wide data quality, not restricted by date/category.'};break;
  default:details={profit:cmp.current.profit,byPlatform:breakdown(dataset,actualFilter,'platform',previousRange,lang)};
 }
 const metrics=Object.fromEntries(Object.entries(cmp.current.metrics).filter(([k])=>['gmv','netRevenue','orders','units','profit','margin','roas','cancelRate','refundRate'].includes(k)).map(([key,m])=>{
  const c=cmp.metrics[key as keyof typeof cmp.metrics];return [key,{value:m.value,unit:m.unit,status:m.status,previous:c.previous,changeRatio:c.percentageDelta,previousStatus:c.previousStatus}];
 }));
 return {page:`Analyst · ${title}`,range:filter.range,platforms:filter.platforms??['all'],stage:actualFilter.stage??'placed',coverage:cmp.current.coverage,previousCoverage:cmp.previous.coverage,metrics,
  details:{view,filters:actualFilter,previousRange,analysis:compactAiContext(details),scopeNote:'Global workspace filters only. Nested drill-down, selected comparison sessions, custom simulation sliders, selected report type and unsaved forms are not supplied. Do not claim to have analyzed those local selections. Root cause/anomaly baseline is GMV. Statistics include sale days. Customers use platform/date and ignore product-category filters.'},
  conventions:'Money VND; ratios 0.1=10%; null means missing. Lists explicitly report truncation, never infer whole-shop leaders from them. Product names first. Explain only this page. What-if page: baseline only, no current simulation result supplied. Never invent causes, benchmarks, plan targets or missing records.'};
}
