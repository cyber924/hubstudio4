import {sameOrigin} from '@/lib/request';
import {verifyBookingTestTicket,testInputMatches,TICKET_HEADER} from '@/lib/booking-test';
import {persistBookingTest} from '@/lib/booking-test-store';
import {getPost} from '@/lib/store';
import {matchRestaurants} from '@/lib/restaurants';
import type {Article} from '@/lib/types';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const reply=(b:unknown,status=200)=>Response.json(b,{status,headers:{'Cache-Control':'no-store'}});
export async function POST(req:Request){
 if(!sameOrigin(req))return reply({error:'허용되지 않은 요청입니다.'},403);
 const ticket=verifyBookingTestTicket(req.headers.get(TICKET_HEADER));
 if(!ticket)return reply({error:'관리자 전용 테스트 인증이 필요합니다.'},403);
 try{
  const body=await req.json();
  if(!testInputMatches(body,ticket))return reply({error:'승인된 테스트 예약과 입력값이 일치하지 않습니다.'},400);
  const post=await getPost(ticket.booking.postId);
  if(!post||post.theme!=='food'||!matchRestaurants(JSON.parse(post.content) as Article).some(r=>r.id===ticket.booking.restaurantId))return reply({error:'해당 글에서 식당 카드를 확인하지 못했습니다.'},400);
  return reply({ok:true,...await persistBookingTest(ticket)});
 }catch(e){return reply({error:e instanceof Error?e.message:'저장 결과를 확인하지 못했습니다.'},503)}
}
