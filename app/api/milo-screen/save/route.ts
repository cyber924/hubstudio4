import {NextResponse} from 'next/server';
import {getUser} from '@/lib/auth';
import {sameOrigin} from '@/lib/request';
import {saveMiloScreenSummary} from '@/lib/store';
export async function POST(req:Request){
 if(!sameOrigin(req))return NextResponse.json({error:'요청 출처를 확인해주세요.'},{status:403});
 const user=await getUser();if(!user||user.email.toLowerCase()!=='cyber924@naver.com')return NextResponse.json({error:'허브클라우드 관리자 계정으로 로그인해 주세요.'},{status:401});
 try{
  const body=await req.json();
  if(typeof body.requestId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.requestId)||typeof body.title!=='string'||!body.title.trim()||body.title.length>300||typeof body.answer!=='string'||!body.answer.trim()||body.answer.length>10000||typeof body.question!=='string'||body.question.length>1000||typeof body.url!=='string')return NextResponse.json({error:'요약 기록을 확인해 주세요.'},{status:400});
  const url=new URL(body.url);if(!['https://hubcloud.co.kr','https://www.hubcloud.co.kr'].includes(url.origin))return NextResponse.json({error:'허브클라우드 주소만 저장할 수 있습니다.'},{status:400});
  url.search='';url.hash='';
  const saved=await saveMiloScreenSummary(user.userId,{requestId:body.requestId,title:body.title,url:url.href,answer:body.answer,question:body.question});
  return NextResponse.json({saved:true,id:saved.id,storedAt:saved.storedAt});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:'요약을 저장하지 못했습니다.'},{status:500});}
}
