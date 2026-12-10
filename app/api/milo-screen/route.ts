import {NextResponse} from 'next/server';
import {sameOrigin} from '@/lib/request';
export async function POST(req:Request){
 if(!sameOrigin(req))return NextResponse.json({error:'요청 출처를 확인해주세요.'},{status:403});
 const access=process.env.POUND_SITE_ACCESS_TOKEN,bridge=process.env.POUND_SCREEN_BRIDGE_KEY;
 if(!access||!bridge)return NextResponse.json({error:'관제센터 마일로 연결을 확인해 주세요.'},{status:503});
 try{
  const body=await req.json();if(typeof body.text!=='string'||!body.text.trim()||body.text.length>18000||typeof body.question!=='string'||body.question.length>1000||typeof body.title!=='string'||body.title.length>300)return NextResponse.json({error:'화면 내용을 확인해 주세요.'},{status:400});
  const r=await fetch('https://pound-operations.herestay-4226.chatgpt.site/api/hubcloud-screen',{method:'POST',headers:{'Content-Type':'application/json','OAI-Sites-Authorization':'Bearer '+access,'X-Hubcloud-Bridge-Key':bridge},body:JSON.stringify({text:body.text,question:body.question,title:body.title}),cache:'no-store',signal:AbortSignal.timeout(60000)});
  const data=await r.json().catch(()=>null);if(!r.ok||typeof data?.answer!=='string')return NextResponse.json({error:data?.error||'관제센터 마일로에 연결하지 못했습니다.'},{status:r.status>=400&&r.status<600?r.status:502});return NextResponse.json({answer:data.answer});
 }catch{return NextResponse.json({error:'관제센터 마일로 연결이 지연되었습니다. 다시 시도해주세요.'},{status:502});}
}
