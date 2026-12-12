type Config={projectId:string;apiKey:string};
type Batch={id:string;source:'hubcloud';contentId:string;adId:string;impressions:number;clicks:number;queuedAt:number};
const prefix='miload-metric-v1:';
const memory=new Map<string,Batch>();
function put(batch:Batch){memory.set(batch.id,batch);try{localStorage.setItem(prefix+batch.id,JSON.stringify(batch));}catch{}}
function remove(id:string){memory.delete(id);try{localStorage.removeItem(prefix+id);}catch{}}
function pending():Batch[]{const rows=new Map(memory);try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(!k?.startsWith(prefix))continue;try{const b=JSON.parse(localStorage.getItem(k)||'null') as Batch;if(b&&b.id===k.slice(prefix.length)&&Date.now()-b.queuedAt>60000)rows.set(b.id,b);}catch{}}}catch{}return [...rows.values()].filter(b=>{if(!Number.isFinite(b.queuedAt)||Date.now()-b.queuedAt>7*86400000){remove(b.id);return false;}return true;}).slice(0,20);}
async function send(batch:Batch,config:Config){
 if(config.projectId!=='lunai-ai'||!/^AIza[\w-]+$/.test(config.apiKey)||!/^[a-f0-9-]{36}$/.test(batch.id)||!/^[1-9][0-9]{0,14}$/.test(batch.contentId)||!/^[\w-]{1,80}$/.test(batch.adId))return;
 const root=`projects/${config.projectId}/databases/(default)/documents`,url=`https://firestore.googleapis.com/v1/${root}:commit?key=${encodeURIComponent(config.apiKey)}`;
 const fields={source:{stringValue:'hubcloud'},contentId:{stringValue:batch.contentId},adId:{stringValue:batch.adId},impressions:{integerValue:String(batch.impressions)},clicks:{integerValue:String(batch.clicks)}};
 try{const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({writes:[{update:{name:`${root}/miload_metric_batches/${batch.id}`,fields},updateTransforms:[{fieldPath:'createdAt',setToServerValue:'REQUEST_TIME'}],currentDocument:{exists:false}}]}),keepalive:true});if(r.ok||r.status===409||r.status===412)remove(batch.id);else if(r.status===400){const d=await r.json().catch(()=>null);if(d?.error?.status==='ALREADY_EXISTS')remove(batch.id);}}catch{/* retain batch for a later visit */}
}
export function createAdMetrics(config:Config,contentId:string,adId:string){
 let current:Batch|null=null,busy=false,seenImpression=false,seenClick=false;
 const flush=async()=>{current=null;if(busy)return;busy=true;try{for(const batch of pending())await send(batch,config);}finally{busy=false;}};
 const record=(kind:'impression'|'click')=>{if(kind==='impression'&&seenImpression||kind==='click'&&seenClick)return;if(kind==='impression')seenImpression=true;else seenClick=true;
  if(!current)current={id:crypto.randomUUID(),source:'hubcloud',contentId,adId,impressions:0,clicks:0,queuedAt:Date.now()};if(kind==='impression')current.impressions=1;else current.clicks=1;current.queuedAt=Date.now();put(current);};
 const timer=window.setInterval(()=>void flush(),60000);const onHide=()=>void flush();window.addEventListener('pagehide',onHide);void flush();
 return {record,stop(){window.clearInterval(timer);window.removeEventListener('pagehide',onHide);void flush();}};
}
