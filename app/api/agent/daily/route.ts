import { getUser } from '@/lib/auth';
import { sameOrigin } from '@/lib/request';
import { dailyStatus, setDailyEnabled, claimDailyWork, reserveDailyPost, finishDailyWork, getPost, updatePost } from '@/lib/store';
import {geminiStatus} from '@/lib/gemini-routing';
import { POST as performAction } from '@/app/api/action/route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;
const reply = (data: unknown, status=200) => Response.json(data, {status, headers:{'Cache-Control':'no-store'}});
export async function GET() {
  const user = await getUser();
  if(!user) return reply({error:'로그인이 필요합니다.'},401);
  try { return reply({...await dailyStatus(user.userId),...geminiStatus()}); }
  catch(error) { return reply({error:(error as Error).message || '매일 발행 상태를 확인하지 못했습니다.'},503); }
}
export async function POST(req:Request) {
  if(!sameOrigin(req)) return reply({error:'허용되지 않은 요청입니다.'},403);
  const user = await getUser();
  if(!user) return reply({error:'로그인이 필요합니다.'},401);
  let body:Record<string,unknown>;
  try { body=await req.json(); } catch { return reply({error:'요청 형식을 확인해 주세요.'},400); }
  if(body.action==='enable'||body.action==='disable'){
    try{return reply(await setDailyEnabled(user.userId,body.action==='enable'));}
    catch(error){return reply({error:(error as Error).message||'설정을 저장하지 못했습니다.'},503);}
  }
  if(body.action!=='tick')return reply({error:'지원하지 않는 요청입니다.'},400);
  if(!geminiStatus().freeConfigured&&!geminiStatus().paidConfigured)return reply({error:'매일 발행에는 서버의 Gemini 연결이 필요합니다.'},503);
  let job:Awaited<ReturnType<typeof claimDailyWork>>=null;
  try {
    job=await claimDailyWork(user.userId);
    if(!job)return reply({worked:false});
    const invoke=async(payload:Record<string,unknown>)=>{
      const inner=new Request(req.url,{method:'POST',headers:{'content-type':'application/json',origin:req.headers.get('origin')||'',host:req.headers.get('host')||''},body:JSON.stringify(payload)});
      const res=await performAction(inner);
      const data=await res.json();
      if(!res.ok)throw new Error(data.error||'글 생성에 실패했습니다.');
      return data;
    };
    if(!job.postId){
      const topics=await invoke({action:'topics',theme:job.theme,interest:'최근 글과 겹치지 않는 새로운 주제. 독자가 실제로 해결할 구체적인 질문과 다양한 지역·상황을 선정',daily:true});
      const first=topics.topics?.find((t:{title?:string})=>typeof t.title==='string'&&t.title.trim());
      if(!first)throw new Error('새 주제를 추천받지 못했습니다.');
      await reserveDailyPost(user.userId,job,String(first.title).slice(0,180));
    }
    const existing=await getPost(job.postId,user.userId);
    if(!existing)throw new Error('준비 중인 글을 찾지 못했습니다.');
    if(existing.status==='published'||existing.status==='draft'){
      await finishDailyWork(user.userId,job,true);
      return reply({worked:true,id:job.postId});
    }
    if(existing.status==='generating'){
      if(Date.now()-Date.parse(existing.updated)<300000)throw new Error('글 생성이 진행 중입니다. 잠시 후 다시 확인합니다.');
      await updatePost(existing,{status:'failed',updated:new Date().toISOString()});
    }
    const publishAt=job.day+'T08:00:00+09:00';
    await invoke({action:'generate',id:job.postId,count:3,tone:'친근한 정보형',directions:'독자에게 실제 도움이 되는 구체적인 정보, 비교 기준, 방문 또는 이용 전 확인 사항, 검색 의도에 맞는 제목. 기존 글과 중복되지 않게 작성',publishAt,daily:true,dailyDate:job.day});
    await finishDailyWork(user.userId,job,true);
    return reply({worked:true,id:job.postId});
  } catch(error) {
    const message=(error as Error).message||'매일 발행 글을 준비하지 못했습니다.';
    if(job)await finishDailyWork(user.userId,job,false,message).catch(()=>{});
    return reply({error:message},503);
  }
}

