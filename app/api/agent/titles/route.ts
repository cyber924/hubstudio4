import {sameOrigin} from '@/lib/request';
import {getUser} from '@/lib/auth';
import {getPost,retitlePost} from '@/lib/store';
import {acceptedTitle,suggestTitles} from '@/lib/title-audit';
import type {Article} from '@/lib/types';
export const runtime='nodejs';
export const maxDuration=300;
export async function POST(req:Request){
 if(!sameOrigin(req))return Response.json({error:'허용되지 않은 요청입니다.'},{status:403});
 const user=await getUser();
 if(!user)return Response.json({error:'로그인이 필요합니다.'},{status:401});
 if(user.email.toLowerCase()!=='cyber924@naver.com')return Response.json({error:'관리자만 이용할 수 있습니다.'},{status:403});
 let body:any;try{body=await req.json();}catch{return Response.json({error:'요청 형식 오류'},{status:400});}
 const ids:number[]=Array.isArray(body.ids)?Array.from(new Set<number>(body.ids.map((x:unknown)=>Number(x)))):[];
 if(!ids.length||ids.length>3||ids.some(id=>!Number.isSafeInteger(id)||id<1))return Response.json({error:'기사 번호를 1~3개 선택해 주세요.'},{status:400});
 try{
  const posts=await Promise.all(ids.map(id=>getPost(id,user.userId)));
  const items=posts.filter((p):p is NonNullable<typeof p>=>!!p&&p.status==='published').map(p=>({post:p,article:JSON.parse(p.content) as Article}));
  if(!items.length)return Response.json({results:ids.map(id=>({id,status:'확인 필요',reason:'공개 글을 찾을 수 없습니다.'}))});
  const proposals=await suggestTitles(items.map(({post,article})=>({id:post.id,article})),typeof body.key==='string'?body.key:undefined);
  const results=[] as {id:number;status:string;before?:string;after?:string;reason?:string}[];
  for(const id of ids){
   const item=items.find(x=>x.post.id===id),candidate=proposals.find(x=>x&&x.id===id);
   if(!item||!candidate){results.push({id,status:'확인 필요',reason:'본문 또는 제안 결과를 확인하지 못했습니다.'});continue;}
   const before=item.post.title,after=acceptedTitle(item.article,candidate);
   if(!after){results.push({id,status:candidate.change===false?'유지':'확인 필요',before,reason:candidate.change===false?'기존 제목 유지':'제안 근거를 확인하지 못했습니다.'});continue;}
   try{await retitlePost(item.post,after);results.push({id,status:'변경',before,after,reason:String(candidate.reason||'본문과 제목 일치').slice(0,180)});}
   catch{results.push({id,status:'확인 필요',before,reason:'저장 중 변경이 감지되었거나 저장하지 못했습니다.'});}
  }
  return Response.json({results},{headers:{'Cache-Control':'no-store'}});
 }catch(error){console.error('[hub4:title-audit]',error instanceof Error?error.message:'failed');return Response.json({error:'제목 점검을 완료하지 못했습니다. 기존 제목은 유지됩니다.'},{status:503,headers:{'Cache-Control':'no-store'}});}
}
