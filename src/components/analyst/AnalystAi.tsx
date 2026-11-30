import React,{useMemo} from 'react';
import {useSeller,type AnalystView} from '../seller/SellerContext';
import {usePlanning} from '../workspace/usePlanning';
import {PageAiSummary} from '../workspace/PageAiSummary';
import {FloatingDolphin} from '../workspace/FloatingDolphin';
import {analystAiContext} from '../../analytics/analystAiContext';

export function AnalystAi({view,title}:{view:AnalystView;title:string}){
 const {dataset,baseFilter,previousRange,lang}=useSeller();
 const p=usePlanning();
 const context=useMemo(()=>analystAiContext(dataset,view,title,baseFilter,previousRange,lang,{
  loaded:p?.loaded??false,
  plans:p?.plans.map(plan=>({month:plan.month,targetGmv:plan.targetGmv,platformTargets:plan.platformTargets,eventCount:plan.events.length})),
  actions:{total:p?.actions.length??0,byStatus:Object.fromEntries(['todo','doing','done','dropped'].map(status=>[status,p?.actions.filter(a=>a.status===status).length??0]))},
  changes:p?.changeEvents.map(e=>({date:e.date,type:e.type,platform:e.platform,sku:e.sku})),
 }),[dataset,view,title,baseFilter,previousRange,lang,p?.loaded,p?.plans,p?.actions,p?.changeEvents]);
 return <><PageAiSummary page="home" title={title} context={context}/><FloatingDolphin page="home" title={title} context={context}/></>;
}
