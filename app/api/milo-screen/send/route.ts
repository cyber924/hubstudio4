import {NextResponse} from 'next/server';
import {sameOrigin} from '@/lib/request';
export async function POST(req:Request){
 if(!sameOrigin(req))return NextResponse.json({error:'요청 출처를 확인해주세요.'},{status:403});
 const access=process.env.POUND_SITE_ACCESS_TOKEN,token=req.headers.get('authorization');
 if(!access)return NextResponse.json({error:'관제센터 연결을 확인해주세요.'},{status:503});
 if(!token?.startsWith('Bearer ')||token.length>12000)return NextResponse.json({error:'관제센터 관리자 로그인이 필요합니다.'},{status:401});
 try{
  const b=await req.json();if(typeof b.requestId!=='string'||!/^[-0-9a-f]{36}$/i.test(b.requestId)||typeof b.title!=='string'||b.title.length>300||typeof b.url!=='string'||typeof b.answer!=='string'||!b.answer.trim()||b.answer.length>10000)return NextResponse.json({error:'전송할 요약을 확인해주세요.'},{status:400});
  const url=new URL(b.url);if(!['https://hubcloud.co.kr','https://www.hubcloud.co.kr'].includes(url.origin))return NextResponse.json({error:'허브클라우드 주소만 전송할 수 있습니다.'},{status:400});url.search='';url.hash='';
  const r=await fetch('https://pound-operations.herestay-4226.chatgpt.site/api/agent-workspace',{method:'POST',headers:{'Content-Type':'application/json','OAI-Sites-Authorization':'Bearer '+access,'Authorization':token},body:JSON.stringify({action:'screen-record',requestId:b.requestId,title:b.title,url:url.href,answer:b.answer}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(30000)});
  const result=await r.json().catch(()=>null);if(!r.ok||!result?.saved)return NextResponse.json({error:result?.error||'관제센터에 전송하지 못했습니다.'},{status:r.status>=400&&r.status<600?r.status:502});return NextResponse.json({saved:true,id:result.id});
 }catch{return NextResponse.json({error:'관제센터 연결이 지연되었습니다. 다시 시도해주세요.'},{status:502});}
}
