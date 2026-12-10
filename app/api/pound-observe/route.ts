import {NextResponse} from 'next/server';
import {getUser} from '@/lib/auth';
import {CONTENT_API,FIREBASE_WEB_API_KEY,HUB_PROJECT} from '@/lib/config';

export const dynamic='force-dynamic';
export async function GET(request:Request){
 const origin=request.headers.get('sec-fetch-site');
 if(origin && origin!=='same-origin' && origin!=='none')return NextResponse.json({error:'잘못된 요청 출처입니다.'},{status:403});
 const user=await getUser();
 if(!user)return NextResponse.json({error:'관리자 로그인이 필요합니다.'},{status:401});
 if(user.email.toLowerCase()!=='cyber924@naver.com')return NextResponse.json({error:'관리자 계정으로 로그인해 주세요.'},{status:403});
 let count:number|null=null,error='';
 try{
  const r=await fetch(CONTENT_API+':runAggregationQuery?key='+encodeURIComponent(FIREBASE_WEB_API_KEY),{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+user.token},body:JSON.stringify({structuredAggregationQuery:{structuredQuery:{from:[{collectionId:'hub4Posts'}],where:{fieldFilter:{field:{fieldPath:'owner'},op:'EQUAL',value:{stringValue:user.userId}}}},aggregations:[{alias:'total',count:{}}]}}),cache:'no-store',signal:AbortSignal.timeout(15000)});
  const data=await r.json();if(!r.ok||!Array.isArray(data)||data.some((x:any)=>x.error))throw new Error('Firestore 조회 제한 ('+r.status+')');
  const raw=data[0]?.result?.aggregateFields?.total?.integerValue;const n=Number(raw);if(raw===undefined||!Number.isSafeInteger(n)||n<0)throw new Error('건수 응답 확인 필요');count=n;
 }catch(e){error=e instanceof Error?e.message:'Firestore 조회 실패';}
 return NextResponse.json({projectId:HUB_PROJECT,databaseId:'(default)',adminEmail:user.email.toLowerCase(),uid:user.userId,collections:[{path:'hub4Posts',type:'블로그',count,countScope:'owner',sample:[],error}],storage:{status:'unconfigured',complete:false,scope:'Storage 조회 제외'}},{headers:{'Cache-Control':'no-store'}});
}
