import 'server-only';
import {createHmac,timingSafeEqual} from 'node:crypto';
export const TEST_CARD='jeju-suksungdo-aewol';
export const TEST_COLLECTION='hub4RestaurantBookingTests';
export const TICKET_HEADER='x-milochief-booking-test';
export type Ticket={aud:'hubcloud-booking-test',id:string,exp:number,booking:{restaurantId:string,postId:number,date:string,time:string,name:string,guests:number}};
export function verifyBookingTestTicket(raw:string|null,now=Date.now()):Ticket|null{
 const key=process.env.MILOCHIEF_BOOKING_TEST_SECRET;
 if(!key||key.length<32||!raw||raw.length>2500)return null;
 try{
  const [payload,sig,extra]=raw.split('.');if(!payload||!sig||extra)return null;
  const actual=Buffer.from(sig,'base64url'),expected=createHmac('sha256',key).update(payload).digest();if(actual.length!==expected.length||!timingSafeEqual(actual,expected))return null;
  const t=JSON.parse(Buffer.from(payload,'base64url').toString('utf8')) as Ticket,b=t.booking;
  if(t.aud!=='hubcloud-booking-test'||!/^[0-9a-f-]{36}$/.test(t.id)||!Number.isSafeInteger(t.exp)||t.exp<now||t.exp>now+180000)return null;
  if(!b||b.restaurantId!==TEST_CARD||b.postId!==63||!/^\d{4}-\d{2}-\d{2}$/.test(b.date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(b.time)||typeof b.name!=='string'||b.name.length<2||b.name.length>40||/[\r\n<>]/.test(b.name)||!Number.isInteger(b.guests)||b.guests<1||b.guests>20)return null;
  const ts=Date.parse(b.date+'T'+b.time+':00+09:00');if(!Number.isFinite(ts)||ts<=now||ts>now+180*86400000||new Date(ts+9*3600000).toISOString().slice(0,10)!==b.date)return null;
  return t;
 }catch{return null}
}
export function testInputMatches(body:unknown,t:Ticket){
 if(!body||typeof body!=='object')return false;
 const b=body as Record<string,unknown>;
 return Object.keys(t.booking).every(k=>b[k]===t.booking[k as keyof Ticket['booking']])&&Object.keys(b).length===Object.keys(t.booking).length;
}
