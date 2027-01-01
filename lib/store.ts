import 'server-only';
import {cache} from 'react';
import {getUser} from './auth';
import {CONTENT_API,FIREBASE_WEB_API_KEY} from './config';
import type {Post,Article} from './types';
import {dailyThemes,excludedDailySlot} from './daily-editorial';
import legacyPosts from '@/migration/public-posts.json';

export function hasLegacyPosts(owner:string){return legacyPosts.length>0&&legacyPosts.every(p=>p.owner===owner);}

type Value={stringValue?:string;integerValue?:string;nullValue?:null};
type Doc={name:string;fields:Record<string,Value>;updateTime:string};
type Stored=Post&{updateTime:string};
const root=CONTENT_API.replace('https://firestore.googleapis.com/v1/','');
const collection='hub4Posts';
const encode=(x:unknown):Value=>x==null?{nullValue:null}:typeof x==='number'?{integerValue:String(x)}:{stringValue:String(x)};
const fields=(x:Record<string,unknown>)=>Object.fromEntries(Object.entries(x).map(([k,v])=>[k,encode(v)]));
const decode=(d:Doc)=>Object.fromEntries(Object.entries(d.fields).map(([k,v])=>[k,v.integerValue!==undefined?Number(v.integerValue):v.stringValue??null]));
class DBError extends Error{constructor(public status:number,message:string,public missingIndex=false){super(message);}}
export function storageErrorMessage(error:unknown){return error instanceof DBError?error.message:'저장소 연결을 확인한 뒤 다시 시도해 주세요.';}
async function call(path:string,token?:string,body?:unknown){
 const r=await fetch(CONTENT_API+path+('?key='+encodeURIComponent(FIREBASE_WEB_API_KEY)),{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(20000)});
 const raw=await r.json().catch(()=>null);const payload=Array.isArray(raw)?raw.find(x=>x?.error):raw;
 if(!r.ok||payload?.error){const error=payload?.error as {code?:number;status?:string;message?:string}|undefined;const code=error?.code||r.status;const status=path===':commit'&&error?.status==='FAILED_PRECONDITION'?409:code;const missingIndex=error?.status==='FAILED_PRECONDITION'&&/index/i.test(error.message||'');const messages:Record<number,string>={403:'Firebase가 공개 글 읽기를 거절했습니다. Firestore 규칙에서 hub4Posts의 published 글에 비로그인 조회를 허용해 주세요.',401:'로그인이 만료됐습니다. 다시 로그인해 주세요.',409:'다른 요청에서 글이 변경되었습니다. 새로고침 후 다시 시도해 주세요.',412:'다른 요청에서 글이 변경되었습니다. 새로고침 후 다시 시도해 주세요.'};console.error('[hub4:firestore]',{operation:path,status,code:error?.status,missingIndex});throw new DBError(status,messages[status]||'글 저장소 연결 실패 ('+code+').',missingIndex);}return raw;
}
async function identity(owner:string){const user=await getUser();if(!user||user.userId!==owner)throw new Error('내 글 관리 권한이 없습니다.');return user;}
async function doc(path:string,token?:string):Promise<Doc|null>{try{return await call('/'+path,token) as Doc;}catch(e){if(e instanceof DBError&&e.status===404)return null;throw e;}}
const write=(path:string,data:Record<string,unknown>,condition?:Record<string,unknown>)=>({update:{name:root+'/'+path,fields:fields(data)},...(condition?{currentDocument:condition}:{})});
function values(p:Post&{updateTime?:string}){const {review,updateTime,...data}=p;return data;}
async function indexedPosts(owner?:string,metadata=false):Promise<Stored[]>{
 const token=owner?(await identity(owner)).token:undefined;const output:Stored[]=[];let last:number|undefined;
 for(let page=0;page<50;page++){
  const filter={fieldFilter:{field:{fieldPath:owner?'owner':'status'},op:'EQUAL',value:{stringValue:owner||'published'}}};
  const rows=await call(':runQuery',token,{structuredQuery:{from:[{collectionId:collection}],...(metadata?{select:{fields:[{fieldPath:'id'},{fieldPath:'updated'},{fieldPath:'theme'},{fieldPath:'title'},{fieldPath:'published'}]}}:{}),where:filter,orderBy:[{field:{fieldPath:'id'},direction:'DESCENDING'}],limit:200,...(last!==undefined?{startAt:{values:[{integerValue:String(last)}],before:false}}:{})}}) as {document?:Doc}[];
  const docs=rows.filter(x=>x.document).map(x=>x.document!);for(const d of docs)output.push({...decode(d),review:null,updateTime:d.updateTime} as Stored);
  if(docs.length<200)return output;last=output[output.length-1].id;
 }throw new Error('조회 범위를 초과했습니다. 저장소 페이지 설정을 확인해 주세요.');
}
// Preserve the publication/owner constraint on every page; no private-data fallback.
async function unindexedPosts(owner?:string,metadata=false):Promise<Stored[]>{
 const token=owner?(await identity(owner)).token:undefined;const output:Stored[]=[];let last:string|undefined;
 for(let page=0;page<50;page++){
  const rows=await call(':runQuery',token,{structuredQuery:{from:[{collectionId:collection}],...(metadata?{select:{fields:[{fieldPath:'id'},{fieldPath:'updated'},{fieldPath:'theme'},{fieldPath:'title'},{fieldPath:'published'}]}}:{}),where:{fieldFilter:{field:{fieldPath:owner?'owner':'status'},op:'EQUAL',value:{stringValue:owner||'published'}}},limit:200,...(last?{startAt:{values:[{referenceValue:last}],before:false}}:{})}}) as {document?:Doc}[];
  const docs=rows.filter(x=>x.document).map(x=>x.document!);for(const d of docs)output.push({...decode(d),review:null,updateTime:d.updateTime} as Stored);
  if(docs.length<200)return output.sort((a,b)=>b.id-a.id);last=docs[docs.length-1].name;
 }throw new Error('조회 범위를 초과했습니다. 저장소 페이지 설정을 확인해 주세요.');
}
async function queryPosts(owner?:string,metadata=false):Promise<Stored[]>{
 try{return await indexedPosts(owner,metadata);}catch(error){if(!(error instanceof DBError&&error.missingIndex))throw error;return unindexedPosts(owner,metadata);}
}
export async function publicPosts(){return queryPosts(undefined,true);}
export async function listPosts(options:{owner?:string;theme?:string;q?:string;page?:number}={}){
 const page=Math.max(1,Math.floor(options.page||1));
 if(!options.owner&&!options.q){
  try{
  const status={fieldFilter:{field:{fieldPath:'status'},op:'EQUAL',value:{stringValue:'published'}}};
  const where=options.theme?{compositeFilter:{op:'AND',filters:[status,{fieldFilter:{field:{fieldPath:'theme'},op:'EQUAL',value:{stringValue:options.theme}}}]}}:status;
  const base={from:[{collectionId:collection}],where};
  const [rows,count]=await Promise.all([call(':runQuery',undefined,{structuredQuery:{...base,orderBy:[{field:{fieldPath:'id'},direction:'DESCENDING'}],limit:12,offset:(page-1)*12}}),call(':runAggregationQuery',undefined,{structuredAggregationQuery:{structuredQuery:base,aggregations:[{count:{},alias:'total'}]}})]);
  const docs=(rows as {document?:Doc}[]).filter(x=>x.document).map(x=>({...decode(x.document!),review:null,updateTime:x.document!.updateTime} as Stored));
  const total=Number((count as {result?:{aggregateFields?:{total?:Value}}}[])[0]?.result?.aggregateFields?.total?.integerValue||0);return {posts:docs,total,page};
  }catch(error){if(!(error instanceof DBError&&error.missingIndex))throw error;}
 }
 let posts=(await queryPosts(options.owner)).filter(p=>p.status!=='deleted' && !(p.status==='reserved'&&p.version===0&&p.title==='마일로 매일 발행 설정'));if(options.theme)posts=posts.filter(p=>p.theme===options.theme);if(options.q){const q=options.q.toLocaleLowerCase();posts=posts.filter(p=>(p.title+' '+p.description).toLocaleLowerCase().includes(q));}
 return {posts:posts.slice((page-1)*12,page*12),total:posts.length,page};
}
// Request-scoped memoization avoids duplicate metadata and body reads without
// caching personalized pages or retaining unpublished posts across requests.
export const getPublicListing=cache(async(theme:string,q:string,page:number)=>listPosts({theme:theme||undefined,q:q||undefined,page}));
const getPublicPost=cache(async(id:number):Promise<Stored|null>=>{
 const status={fieldFilter:{field:{fieldPath:'status'},op:'EQUAL',value:{stringValue:'published'}}};
 const query=(fieldPath:string,value:Record<string,string>,orderBy?:{field:{fieldPath:string};direction:string}[])=>call(':runQuery',undefined,{structuredQuery:{from:[{collectionId:collection}],where:{compositeFilter:{op:'AND',filters:[status,{fieldFilter:{field:{fieldPath},op:'EQUAL',value}}]}},...(orderBy?{orderBy}:{}),limit:1}}) as Promise<{document?:Doc}[]>;
 let rows:{document?:Doc}[];
 try{rows=await query('id',{integerValue:String(id)},[{field:{fieldPath:'id'},direction:'DESCENDING'}]);}
 catch(error){if(!(error instanceof DBError&&error.missingIndex))throw error;rows=await query('__name__',{referenceValue:root+'/'+collection+'/'+id});}
 const d=rows.find(x=>x.document?.name===root+'/'+collection+'/'+id)?.document;
 if(!d)return null;
 const p={...decode(d),review:null,updateTime:d.updateTime} as Stored;
 return p.status==='published'&&p.id===id?p:null;
});
export async function getPost(id:number,owner?:string):Promise<Stored|null>{
 if(!Number.isSafeInteger(id)||id<1)return null;
 // The public query returns an empty successful result for drafts or missing IDs.
 // Permission or storage failures propagate; do not misreport them as missing.
 if(!owner)return getPublicPost(id);
 const token=(await identity(owner)).token,d=await doc(collection+'/'+id,token);
 if(!d)return null;
 const p={...decode(d),review:null,updateTime:d.updateTime} as Stored;if(p.owner!==owner||p.status==='deleted')return null;
 const review=await doc(collection+'/'+id+'/private/review',token);p.review=review?String(decode(review).content):null;
 return p;
}
export async function previousTitles(theme:string,owner:string){const all=[...await queryPosts(),...await queryPosts(owner)];return Array.from(new Map(all.filter(p=>p.theme===theme&&p.status!=='deleted').map(p=>[p.id,p])).values()).sort((a,b)=>b.id-a.id).slice(0,100).map(p=>({title:p.title}));}
export async function reservePost(owner:string,theme:string,title:string){
 const user=await identity(owner);for(let attempt=0;attempt<5;attempt++){
  const c=await doc('hub4Counters/posts',user.token);const id=c?Number(decode(c).nextId)+1:1;if(!Number.isSafeInteger(id)||id<1)throw new Error('글 번호 카운터가 올바르지 않습니다.');const now=new Date().toISOString();
  const post:Post={id,owner,theme,title,description:'',content:'',status:'reserved',created:now,updated:now,published:null,review:null,version:0};
  try{await call(':commit',user.token,{writes:[write('hub4Counters/posts',{nextId:id,updated:now},c?{updateTime:c.updateTime}:{exists:false}),write(collection+'/'+id,values(post),{exists:false})]});return id;}catch(e){if(!(e instanceof DBError&&[409,412].includes(e.status)))throw e;}
 }throw new Error('동시에 글 번호를 확보하는 요청이 많습니다. 다시 시도해 주세요.');
}
// One-time import under the original author's Firebase session. Never overwrite
// completed, edited, unpublished or deleted posts, and never remap their IDs.
export async function importLegacyPosts(owner:string){
 if(!hasLegacyPosts(owner))throw new Error('기존 글 작성자 계정으로 로그인해 주세요.');
 const user=await identity(owner);
 const rows=await call(':runQuery',user.token,{structuredQuery:{from:[{collectionId:collection}],where:{fieldFilter:{field:{fieldPath:'owner'},op:'EQUAL',value:{stringValue:owner}}}}}) as {document?:Doc}[];
 const existing=new Map(rows.filter(x=>x.document).map(x=>{const d=x.document!;const p={...decode(d),review:null,updateTime:d.updateTime} as Stored;return [p.id,p];}));
 const backup=[...legacyPosts].sort((a,b)=>a.id-b.id);
 // Preflight all conflicts before importing the first article.
 for(const row of backup){const p=existing.get(row.id);if(p&&(p.created!==row.created||p.theme!==row.theme||(p.version===0&&p.status!=='reserved')))throw new Error('기존 글과 번호가 충돌합니다. 저장된 글을 덮어쓰지 않았습니다. 번호 '+row.id);}
 let imported=0;let skipped=0;
 for(const row of backup){
  let p=existing.get(row.id);if(p&&p.version>=1){skipped++;continue;}
  if(!p){
   for(let attempt=0;attempt<5;attempt++){
    const counter=await doc('hub4Counters/posts',user.token);const next=counter?Number(decode(counter).nextId)+1:1;
    if(next!==row.id){
     // Another tab may have imported this ID while we were running.
     const current=await doc(collection+'/'+row.id,user.token);
     if(current){const q={...decode(current),review:null,updateTime:current.updateTime} as Stored;if(q.owner===owner&&q.created===row.created&&q.theme===row.theme){p=q;break;}}
     throw new Error('글 번호 카운터가 백업과 다릅니다. 기존 글은 덮어쓰지 않았습니다.');
    }
    const reserved:Post={id:row.id,owner,theme:row.theme,title:row.title,description:'',content:'',status:'reserved',created:row.created,updated:row.updated,published:null,review:null,version:0};
    try{const result=await call(':commit',user.token,{writes:[write('hub4Counters/posts',{nextId:row.id,updated:new Date().toISOString()},counter?{updateTime:counter.updateTime}:{exists:false}),write(collection+'/'+row.id,values(reserved),{exists:false})]}) as {writeResults:{updateTime:string}[]};p={...reserved,updateTime:result.writeResults[1].updateTime};break;}catch(error){if(!(error instanceof DBError&&[409,412].includes(error.status)))throw error;}
   }
  }
  if(!p)throw new Error('동시 이전 요청이 많습니다. 잠시 후 다시 시도해 주세요.');
  if(p.version>=1){skipped++;continue;}
  await updatePost(p,{title:row.title,description:row.description,content:JSON.stringify(row.article),status:'published',created:row.created,updated:row.updated,published:row.published,version:1});imported++;
 }
 return {imported,skipped,total:backup.length};
}
export async function updatePost(post:Stored,patch:Partial<Post>){const user=await identity(post.owner);const next={...post,...patch};const {updateTime,...p}=next;const result=await call(':commit',user.token,{writes:[write(collection+'/'+post.id,values(p),{updateTime:post.updateTime})]}) as {writeResults:{updateTime:string}[]};return {...next,updateTime:result.writeResults[0].updateTime};}
// Preserve the public address, publication state and private review while keeping a revision.
export async function retitlePost(post:Stored,title:string){
 if(post.status!=='published')throw new Error('공개 글만 제목을 수정할 수 있습니다.');
 const user=await identity(post.owner);const article=JSON.parse(post.content) as Article;
 if(!title.trim()||title.length>60)throw new Error('제목이 올바르지 않습니다.');
 const now=new Date().toISOString();
 await call(':commit',user.token,{writes:[
  write(collection+'/'+post.id+'/revisions/'+post.version,{id:post.version,version:post.version,owner:post.owner,content:post.content,title:post.title,description:post.description,created:now},{exists:false}),
  write(collection+'/'+post.id,values({...post,title,content:JSON.stringify({...article,title}),updated:now,version:post.version+1}),{updateTime:post.updateTime})
 ]});
}
export async function saveReview(post:Stored,review:unknown){const user=await identity(post.owner);await call(':commit',user.token,{writes:[write(collection+'/'+post.id,values(post),{updateTime:post.updateTime}),write(collection+'/'+post.id+'/private/review',{content:JSON.stringify(review)})]});}
export async function listRevisions(id:number,owner:string){const user=await identity(owner);const rows=await call('/'+collection+'/'+id+':runQuery',user.token,{structuredQuery:{from:[{collectionId:'revisions'}],orderBy:[{field:{fieldPath:'version'},direction:'DESCENDING'}]}}) as {document?:Doc}[];return rows.filter(x=>x.document).map(x=>decode(x.document!)) as {id:number;created:string;version:number;content:string}[];}
export async function getRevision(id:number,revision:number,owner:string){if(!Number.isSafeInteger(revision)||revision<1)return null;const user=await identity(owner);const d=await doc(collection+'/'+id+'/revisions/'+revision,user.token);return d?decode(d) as {content:string}:null;}
export async function revisePost(post:Stored,article:Article){
 const user=await identity(post.owner);const now=new Date().toISOString();await call(':commit',user.token,{writes:[write(collection+'/'+post.id+'/revisions/'+post.version,{id:post.version,version:post.version,owner:post.owner,content:post.content,title:post.title,description:post.description,created:now},{exists:false}),write(collection+'/'+post.id,values({...post,title:article.title,description:article.description,content:JSON.stringify(article),updated:now,version:post.version+1,review:null}),{updateTime:post.updateTime}),{delete:root+'/'+collection+'/'+post.id+'/private/review'}]});
}


type Schedule = { publishAt:string; createdAt:string; dailyDate?:string };
async function scheduleDoc(id:number,token:string){
 const d=await doc(collection+'/'+id+'/private/schedule',token);
 if(!d)return null;
 const data=decode(d);const publishAt=String(data.publishAt||'');
 if(!Number.isFinite(Date.parse(publishAt)))return null;
 return {publishAt,createdAt:String(data.createdAt||''),dailyDate:String(data.dailyDate||''),updateTime:d.updateTime};
}
export async function listAgentPosts(owner:string){
 const user=await identity(owner);
 const posts=(await unindexedPosts(owner)).filter(p=>p.status!=='deleted' && !(p.status==='reserved'&&p.version===0&&p.title==='마일로 매일 발행 설정'));
 const schedules:Record<number,Schedule>={};
 const drafts=posts.filter(p=>p.status==='draft');
 for(let i=0;i<drafts.length;i+=12){
  const rows=await Promise.all(drafts.slice(i,i+12).map(async p=>({id:p.id,schedule:await scheduleDoc(p.id,user.token)})));
  for(const row of rows)if(row.schedule)schedules[row.id]={publishAt:row.schedule.publishAt,createdAt:row.schedule.createdAt};
 }
 return posts.map(({updateTime,review,...p})=>({...p,scheduledAt:schedules[p.id]?.publishAt||null}));
}
export async function saveScheduledDraft(post:Stored,patch:Partial<Post>,publishAt:string,allowElapsed=false,dailyDate=''){
 const user=await identity(post.owner);const time=Date.parse(publishAt);
 if(!Number.isFinite(time)||(!allowElapsed&&time<=Date.now()))throw new Error('예약 시각은 현재보다 이후여야 합니다.');
 const iso=new Date(time).toISOString();const now=new Date().toISOString();
 const next={...post,...patch,status:'draft',published:null,updated:now};
 const result=await call(':commit',user.token,{writes:[
  write(collection+'/'+post.id,values(next),{updateTime:post.updateTime}),
  write(collection+'/'+post.id+'/private/schedule',{publishAt:iso,createdAt:now,...(dailyDate?{dailyDate}:{})})
 ]}) as {writeResults:{updateTime:string}[]};
 return {...next,updateTime:result.writeResults[0].updateTime};
}
export async function scheduleExistingPost(post:Stored,publishAt:string){
 if(post.status!=='draft'||!post.content||post.version<1)throw new Error('완성된 미발행 글만 예약할 수 있습니다.');
 return saveScheduledDraft(post,{},publishAt);
}
export async function clearSchedule(post:Stored,patch:Partial<Post>={}){
 const user=await identity(post.owner);const next={...post,...patch,updated:new Date().toISOString()};
 const result=await call(':commit',user.token,{writes:[
  write(collection+'/'+post.id,values(next),{updateTime:post.updateTime}),
  {delete:root+'/'+collection+'/'+post.id+'/private/schedule'}
 ]}) as {writeResults:{updateTime:string}[]};
 return {...next,updateTime:result.writeResults[0].updateTime};
}
export async function publishDuePosts(owner:string){
 const user=await identity(owner);
 const posts=(await unindexedPosts(owner)).filter(p=>p.status==='draft');
 let published=0,failed=0;
 let dailyEnabled: boolean|undefined;
 for(let i=0;i<posts.length;i+=12){
  const group=await Promise.all(posts.slice(i,i+12).map(async post=>({post,schedule:await scheduleDoc(post.id,user.token)})));
  for(const {post,schedule} of group){
   if(!schedule)continue;
   try{
    if(excludedDailySlot(schedule.dailyDate,post.theme)){
     // Cancel only the obsolete automatic schedule; never delete the article or a manual reservation.
     await call(':commit',user.token,{writes:[{delete:root+'/'+collection+'/'+post.id+'/private/schedule',currentDocument:{updateTime:schedule.updateTime}}]});
     continue;
    }
    if(Date.parse(schedule.publishAt)>Date.now())continue;
    const now=new Date().toISOString();
    if(schedule.dailyDate){
     if(dailyEnabled===undefined){
      const anchor=await dailyAnchor(owner);
      const config=anchor?await dailyDoc(anchor,'milo_daily_config',user.token):null;
      dailyEnabled=!config||decode(config).enabled!=='false';
     }
     if(!dailyEnabled)continue;
    }
    await call(':commit',user.token,{writes:[
     write(collection+'/'+post.id,values({...post,status:'published',published:now,updated:now}),{updateTime:post.updateTime}),
     {delete:root+'/'+collection+'/'+post.id+'/private/schedule',currentDocument:{updateTime:schedule.updateTime}}
    ]});
    published++;
   }catch(error){failed++;console.error('[hub4:schedule]',post.id,(error as Error).message);}
  }
 }
 return {published,failed};
}


function kstDay(date=new Date()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
 return ['year','month','day'].map(k=>parts.find(p=>p.type===k)?.value).join('-');
}
function nextDay(day:string){return new Date(Date.parse(day+'T00:00:00Z')+86400000).toISOString().slice(0,10);}
async function dailyAnchor(owner:string,create=false){
 const posts=await unindexedPosts(owner);const existing=posts.sort((a,b)=>a.id-b.id)[0];
 if(existing)return existing.id;
 if(!create)return null;
 return reservePost(owner,'travel','마일로 매일 발행 설정');
}
async function dailyDoc(anchor:number,name:string,token:string){return doc(collection+'/'+anchor+'/private/'+name,token);}
export async function dailyStatus(owner:string){
 const user=await identity(owner);const anchor=await dailyAnchor(owner);
 if(!anchor)return {enabled:true,completed:0,failed:0};
 const config=await dailyDoc(anchor,'milo_daily_config',user.token);
 const enabled=!config||decode(config).enabled!=='false';
 const today=kstDay();const tomorrow=nextDay(today);
 const docs=await Promise.all([today,tomorrow].flatMap(day=>dailyThemes(day).map(theme=>dailyDoc(anchor,'milo_daily_'+day+'_'+theme,user.token))));
 const values=docs.map(d=>d?decode(d):null);
 return {enabled,completed:values.filter(x=>x?.status==='done').length,failed:values.filter(x=>x?.status==='failed').length,lastError:String(values.find(x=>x?.status==='failed')?.error||''),today,tomorrow};
}
export async function setDailyEnabled(owner:string,enabled:boolean){
 const user=await identity(owner);const anchor=await dailyAnchor(owner,true);
 if(!anchor)return {enabled:false};
 const path=collection+'/'+anchor+'/private/milo_daily_config';
 await call(':commit',user.token,{writes:[write(path,{enabled:enabled?'true':'false',updated:new Date().toISOString()})]});
 if(enabled){
  const today=kstDay();
  for(const day of [today,nextDay(today)])for(const theme of dailyThemes(day)){
   const jobPath=collection+'/'+anchor+'/private/milo_daily_'+day+'_'+theme;
   const entry=await doc(jobPath,user.token);
   if(entry&&decode(entry).status==='failed'){
    const old=decode(entry);
    await call(':commit',user.token,{writes:[write(jobPath,{...old,attempt:0,retryAfter:0},{updateTime:entry.updateTime})]}).catch(()=>{});
   }
  }
 }
 return {enabled};
}
type DailyClaim={anchor:number;day:string;theme:string;jobPath:string;jobTime:string;postId:number;attempt:number};
export async function claimDailyWork(owner:string):Promise<DailyClaim|null>{
 const user=await identity(owner);const anchor=await dailyAnchor(owner,true);if(!anchor)return null;
 const config=await dailyDoc(anchor,'milo_daily_config',user.token);if(config&&decode(config).enabled==='false')return null;
 const today=kstDay();const tomorrow=nextDay(today);
 for(const day of [today,tomorrow])for(const theme of dailyThemes(day)){
  const name='milo_daily_'+day+'_'+theme;const path=collection+'/'+anchor+'/private/'+name;
  const d=await dailyDoc(anchor,name,user.token);const prev=d?decode(d):{};const now=Date.now();
  if(prev.status==='done')continue;
  if(prev.status==='processing'&&Number(prev.leaseUntil)>now)continue;
  if(prev.status==='failed'&&(Number(prev.attempt)||0)>=3)continue;
  if(prev.status==='failed'&&Number(prev.retryAfter)>now)continue;
  const attempt=(Number(prev.attempt)||0)+1;
  try {
   const result=await call(':commit',user.token,{writes:[write(path,{status:'processing',day,theme,leaseUntil:now+480000,postId:Number(prev.postId)||0,attempt},d?{updateTime:d.updateTime}:{exists:false})]}) as {writeResults:{updateTime:string}[]};
   return {anchor,day,theme,jobPath:path,jobTime:result.writeResults[0].updateTime,postId:Number(prev.postId)||0,attempt};
  }catch(error){if(error instanceof DBError&&[409,412].includes(error.status))return null;throw error;}
 }
 return null;
}
export async function reserveDailyPost(owner:string,job:DailyClaim,title:string){
 const user=await identity(owner);
 for(let attempt=0;attempt<5;attempt++){
  const c=await doc('hub4Counters/posts',user.token);const id=c?Number(decode(c).nextId)+1:1;
  const now=new Date().toISOString();
  const post:Post={id,owner,theme:job.theme,title,description:'',content:'',status:'reserved',created:now,updated:now,published:null,review:null,version:0};
  try{
   const result=await call(':commit',user.token,{writes:[
    write('hub4Counters/posts',{nextId:id,updated:now},c?{updateTime:c.updateTime}:{exists:false}),
    write(collection+'/'+id,values(post),{exists:false}),
    write(job.jobPath,{status:'processing',day:job.day,theme:job.theme,leaseUntil:Date.now()+480000,postId:id,attempt:job.attempt},{updateTime:job.jobTime})
   ]}) as {writeResults:{updateTime:string}[]};
   job.postId=id;job.jobTime=result.writeResults[2].updateTime;return id;
  }catch(error){if(!(error instanceof DBError&&[409,412].includes(error.status)))throw error;
   const current=await doc(job.jobPath,user.token);if(!current||current.updateTime!==job.jobTime)throw new Error('다른 창에서 이미 처리 중입니다.');
  }
 }
 throw new Error('글 번호를 확보하지 못했습니다.');
}
export async function finishDailyWork(owner:string,job:DailyClaim,success:boolean,errorMessage=''){
 const user=await identity(owner);
 await call(':commit',user.token,{writes:[write(job.jobPath,{
  status:success?'done':'failed',day:job.day,theme:job.theme,postId:job.postId,attempt:job.attempt,
  retryAfter:success?0:Date.now()+60000,updated:new Date().toISOString(),error:errorMessage.slice(0,200)
 },{updateTime:job.jobTime})]});
}

// The existing owner-only private subcollection keeps these records separate from posts.
export async function saveMiloScreenSummary(owner:string,record:{requestId:string;title:string;url:string;answer:string;question:string}){
 const user=await identity(owner);
 if(user.email.toLowerCase()!=='cyber924@naver.com')throw new Error('관리자 계정으로 로그인해 주세요.');
 const posts=(await queryPosts(owner)).filter(p=>Number.isSafeInteger(p.id)&&p.owner===owner&&p.status!=='deleted').sort((a,b)=>a.id-b.id);
 if(!posts.length)throw new Error('요약을 저장할 관리자 소유 글이 없습니다. 내 글 관리에서 글을 먼저 확인해 주세요.');
 const base=collection+'/'+posts[0].id+'/private/',recordPath=base+'milo-summary-'+record.requestId,indexPath=base+'milo-summary-index';
 for(let attempt=0;attempt<5;attempt++){
  const existing=await doc(recordPath,user.token);if(existing){const saved=decode(existing);if(saved.requestId===record.requestId&&saved.title===record.title&&saved.url===record.url&&saved.answer===record.answer&&saved.question===record.question)return {id:record.requestId,storedAt:String(saved.createdAt||''),postId:posts[0].id};throw new Error('같은 기록 ID에 다른 내용이 있습니다.');}
  const previous=await doc(indexPath,user.token);let entries:Array<{id:string;createdAt:string}> = [];
  if(previous){try{const parsed=JSON.parse(String(decode(previous).entries||'[]'));if(!Array.isArray(parsed))throw Error();entries=parsed;}catch{throw new Error('요약 기록 목록을 읽지 못했습니다.');}}
  if(entries.length>=5000)throw new Error('요약 기록이 많아 목록 정리가 필요합니다.');
  const createdAt=new Date().toISOString(),entry={id:record.requestId,createdAt};
  try{
   await call(':commit',user.token,{writes:[write(recordPath,{...record,owner,createdAt,kind:'milo-screen-summary'},{exists:false}),write(indexPath,{entries:JSON.stringify([...entries,entry]),updated:createdAt},previous?{updateTime:previous.updateTime}:{exists:false})]});
   return {id:record.requestId,storedAt:createdAt,postId:posts[0].id};
  }catch(e){if(!(e instanceof DBError&&[409,412].includes(e.status)))throw e;}
 }
 throw new Error('요약 저장 요청이 겹쳤습니다. 다시 저장해 주세요.');
}
