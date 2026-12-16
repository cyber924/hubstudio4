import {getUser} from '@/lib/auth';
import {sameOrigin} from '@/lib/request';
import {getPost} from '@/lib/store';
import {matchRestaurants} from '@/lib/restaurants';
import {validateBooking} from '@/lib/booking-validation';
import {createBooking,isBookingAdmin,updateBookingStatus} from '@/lib/restaurant-bookings';
import type {Article} from '@/lib/types';
export const runtime='nodejs';
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function POST(req:Request){
 if(process.env.RESTAURANT_BOOKINGS_ENABLED!=='true')return reply({error:'예약 접수 준비 중입니다.'},503);
 if(!sameOrigin(req))return reply({error:'허용되지 않은 요청입니다.'},403);
 const user=await getUser();if(!user)return reply({error:'로그인 후 예약 신청을 이용해 주세요.'},401);
 try{
  const body=await req.json();
  if(body.action==='status'){
   if(!isBookingAdmin(user))return reply({error:'관리자만 처리할 수 있습니다.'},403);
   await updateBookingStatus(user,String(body.id),body.status);
   return reply({ok:true});
  }
  const input=validateBooking(body),post=await getPost(input.postId);
  if(!post||post.theme!=='food'||!matchRestaurants(JSON.parse(post.content) as Article).some(r=>r.id===input.restaurantId))return reply({error:'해당 글에 연결된 식당만 신청할 수 있습니다.'},400);
  const saved=await createBooking(input,user);
  return reply({ok:true,id:saved.id,status:saved.status});
 }catch(e){return reply({error:e instanceof Error?e.message:'신청을 완료하지 못했습니다.'},400);}
}
