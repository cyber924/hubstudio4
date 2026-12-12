"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {createAdMetrics} from '../lib/ad-metrics';
type Ad = { id:string; headline: string; image: string; link: string; button: string; metricsConfig?:{projectId:string;apiKey:string} };
export default function MiloAdSlot({ slot, contentId, children }: { slot: string; contentId?: string; children: ReactNode }) {
  const [ad, setAd] = useState<Ad | null>(null);
  const [resolved, setResolved] = useState(false);
  const [loaded,setLoaded]=useState(false), [visible,setVisible]=useState(false), [pageVisible,setPageVisible]=useState(true);
  const section=useRef<HTMLElement|null>(null), recorded=useRef(false), metrics=useRef<ReturnType<typeof createAdMetrics>|null>(null);
  useEffect(() => {
    setAd(null);setResolved(false);setLoaded(false);setVisible(false);recorded.current=false;
    const controller = new AbortController();
    fetch("https://miload-ai.vercel.app/api/ad?slot=" + encodeURIComponent(slot) + (contentId ? "&content=" + encodeURIComponent(contentId) : ""), { signal: controller.signal })
      .then(r => r.ok && r.status !== 204 ? r.json() : null)
      .then(data => { if (!data || typeof data.image !== "string" || !data.image.startsWith("data:image/jpeg;base64,")) return;
        try { const u = new URL(data.link); if (u.protocol !== "https:" && u.protocol !== "http:") return; setAd(data); } catch { /* retain existing ad */ } })
      .catch(() => {})
      .finally(() => { if (!controller.signal.aborted) setResolved(true); });
    return () => controller.abort();
  }, [slot, contentId]);
  useEffect(()=>{if(!ad?.metricsConfig||!contentId||!ad.id)return;const tracker=createAdMetrics(ad.metricsConfig,contentId,ad.id);metrics.current=tracker;return()=>{tracker.stop();if(metrics.current===tracker)metrics.current=null;};},[ad,contentId]);
  useEffect(()=>{const update=()=>setPageVisible(document.visibilityState==='visible');update();document.addEventListener('visibilitychange',update);return()=>document.removeEventListener('visibilitychange',update);},[]);
  useEffect(()=>{if(!ad||!section.current)return;const observer=new IntersectionObserver(entries=>setVisible(entries.some(x=>x.isIntersecting&&x.intersectionRatio>=0.5)),{threshold:[0,0.5]});observer.observe(section.current);return()=>observer.disconnect();},[ad]);
  useEffect(()=>{if(!ad||!loaded||!visible||!pageVisible||recorded.current)return;const timer=window.setTimeout(()=>{if(document.visibilityState==='visible'&&!recorded.current){recorded.current=true;metrics.current?.record('impression');}},1000);return()=>window.clearTimeout(timer);},[ad,loaded,visible,pageVisible]);
  if (!ad && !resolved) return <section aria-label="광고 불러오는 중" aria-busy="true" style={{minHeight:240,background:"#fff",border:"1px solid #e5e7eb",borderRadius:16}} />;
  if (!ad) return <>{children}</>;
  return <section ref={section} aria-label="광고" style={{background:"#fff",border:"1px solid #e5e7eb",borderRadius:16,padding:16}}>
    <span style={{display:"block",color:"#7b817b",fontSize:10,marginBottom:8}}>광고</span>
    <a href={ad.link} onClick={()=>metrics.current?.record('click')} onAuxClick={()=>metrics.current?.record('click')} target="_blank" rel="sponsored noopener noreferrer" style={{display:"block",color:"inherit",textDecoration:"none"}}>
      <img src={ad.image} onLoad={()=>setLoaded(true)} alt={ad.headline || "광고 이미지"} style={{width:"100%",height:"auto",borderRadius:10,display:"block"}} />
      {ad.headline && <strong style={{display:"block",marginTop:12,fontSize:14}}>{ad.headline}</strong>}
      <span style={{display:"block",marginTop:10,fontSize:12}}>{ad.button || "자세히 보기"} ↗</span>
    </a>
  </section>;
}

