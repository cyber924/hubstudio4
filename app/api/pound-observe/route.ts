import {NextResponse} from 'next/server';
import {getUser} from '@/lib/auth';
import {CONTENT_API,FIREBASE_WEB_API_KEY,HUB_PROJECT} from '@/lib/config';

function contentExcerpt(raw:unknown):string{if(typeof raw!=='string')return '';try{const a=JSON.parse(raw);return [a.intro,...(Array.isArray(a.sections)?a.sections.map((s:any)=>[s.heading,...(Array.isArray(s.paragraphs)?s.paragraphs:[])].filter((x:any)=>typeof x==='string').join('\n')):[]),a.summary].filter(x=>typeof x==='string').join('\n').slice(0,1200)}catch{return raw.slice(0,1200)}}

export const dynamic='force-dynamic';
export async function GET(request:Request){
 const origin=request.headers.get('sec-fetch-site');
 if(origin && origin!=='same-origin' && origin!=='none')return NextResponse.json({error:'잘못된 요청 출처입니다.'},{status:403});
 const user=await getUser();
 if(!user)return NextResponse.json({error:'관리자 로그인이 필요합니다.'},{status:401});
 if(user.email.toLowerCase()!=='cyber924@naver.com')return NextResponse.json({error:'관리자 계정으로 로그인해 주세요.'},{status:403});
 let count:number|null=null,error='';let publication:{items:{id:string;title:string;publishedAt:string|null;status:string;category:string}[];complete:boolean;error:string}={items:[],complete:false,error:''};
 try{
  const r=await fetch(CONTENT_API+':runAggregationQuery?key='+encodeURIComponent(FIREBASE_WEB_API_KEY),{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+user.token},body:JSON.stringify({structuredAggregationQuery:{structuredQuery:{from:[{collectionId:'hub4Posts'}],where:{fieldFilter:{field:{fieldPath:'owner'},op:'EQUAL',value:{stringValue:user.userId}}}},aggregations:[{alias:'total',count:{}}]}}),cache:'no-store',signal:AbortSignal.timeout(15000)});
  const data=await r.json();if(!r.ok||!Array.isArray(data)||data.some((x:any)=>x.error))throw new Error('Firestore 조회 제한 ('+r.status+')');
  const raw=data[0]?.result?.aggregateFields?.total?.integerValue;const n=Number(raw);if(raw===undefined||!Number.isSafeInteger(n)||n<0)throw new Error('건수 응답 확인 필요');count=n;
 }catch(e){error=e instanceof Error?e.message:'Firestore 조회 실패';}
 try{
  const query={from:[{collectionId:'hub4Posts'}],select:{fields:['title','published','status','theme','content'].map(fieldPath=>({fieldPath}))},where:{fieldFilter:{field:{fieldPath:'owner'},op:'EQUAL',value:{stringValue:user.userId}}},limit:501};
  const r=await fetch(CONTENT_API+':runQuery?key='+encodeURIComponent(FIREBASE_WEB_API_KEY),{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+user.token},body:JSON.stringify({structuredQuery:query}),cache:'no-store',signal:AbortSignal.timeout(20000)});
  const data=await r.json();if(!r.ok||!Array.isArray(data)||data.some((x:any)=>x.error))throw Error('발행 목록 조회 제한 ('+r.status+')');
  const docs=data.filter((x:any)=>x.document).map((x:any)=>x.document);publication={items:docs.slice(0,500).map((d:any)=>({id:String(d.name||'').split('/').pop()||'',title:String(d.fields?.title?.stringValue||'제목 없음').slice(0,250),publishedAt:d.fields?.published?.stringValue||d.fields?.published?.timestampValue||null,status:String(d.fields?.status?.stringValue||'미지정'),category:String(d.fields?.theme?.stringValue||'미지정'),...(d.fields?.status?.stringValue==='published'?{content:contentExcerpt(d.fields?.content?.stringValue)}:{})})).sort((a:any,b:any)=>String(b.publishedAt||'').localeCompare(String(a.publishedAt||''))),complete:docs.length<=500,error:''};
 }catch(e){publication.error=e instanceof Error?e.message:'발행 목록 확인 필요';}
 return NextResponse.json({projectId:HUB_PROJECT,databaseId:'(default)',adminEmail:user.email.toLowerCase(),uid:user.userId,collections:[{path:'hub4Posts',type:'블로그',count,countScope:'owner',sample:publication.items.slice(0,20).map(p=>({id:p.id,title:p.title,status:p.status,date:p.publishedAt,category:p.category,...(p.status==='published'?{visibility:'public',publishedAt:p.publishedAt,content:(p as any).content||''}:{}),fields:[],uses:0})),publication:{...publication,items:publication.items.map(({content,...item}:any)=>item)},error}],storage:{status:'unconfigured',complete:false,scope:'Storage 조회 제외'}},{headers:{'Cache-Control':'no-store'}});
}
