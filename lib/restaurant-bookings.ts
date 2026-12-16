import 'server-only';
import {createHash} from 'node:crypto';
import {CONTENT_API,FIREBASE_WEB_API_KEY} from './config';
import type {BookingInput,BookingRecord} from './booking-validation';
const COLLECTION='hub4RestaurantBookings';
const ADMIN='cyber924@naver.com';
type Caller={userId:string;email:string;token:string};
type Value={stringValue?:string;integerValue?:string};
type FireDoc={name:string;fields:Record<string,Value>};
const field=(v:unknown):Value=>typeof v==='number'?{integerValue:String(v)}:{stringValue:String(v)};
const decode=(doc:FireDoc):BookingRecord=>({id:doc.name.split('/').pop()!,...Object.fromEntries(Object.entries(doc.fields).map(([k,v])=>[k,v.integerValue!==undefined?Number(v.integerValue):v.stringValue??'']))} as BookingRecord);
export const isBookingAdmin=(user:Caller|null)=>user?.email.toLowerCase()===ADMIN;
async function request(path:string,token:string,body?:unknown,method?:string){
 const res=await fetch(CONTENT_API+path+'?key='+encodeURIComponent(FIREBASE_WEB_API_KEY),{method:method||(body===undefined?'GET':'POST'),headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(15000)});
 const data=await res.json().catch(()=>null);
 if(!res.ok){const e=new Error(res.status===403?'예약 저장 권한 설정을 확인해 주세요.':'예약 저장소 요청을 완료하지 못했습니다.') as Error&{status:number};e.status=res.status;throw e;}
 return data;
}
export async function createBooking(input:BookingInput,user:Caller){
 const id=createHash('sha256').update(user.userId+':'+input.requestId).digest('hex').slice(0,40);
 const {consent,requestId,...values}=input;
 const data:BookingRecord={...values,id,userId:user.userId,status:'requested',createdAt:new Date().toISOString()};
 const fields=Object.fromEntries(Object.entries(data).map(([k,v])=>[k,field(v)]));
 const root=CONTENT_API.replace('https://firestore.googleapis.com/v1/','');
 try{await request(':commit',user.token,{writes:[{update:{name:root+'/'+COLLECTION+'/'+id,fields},currentDocument:{exists:false}}]});}
 catch(e){
  if(![400,409,412].includes((e as {status?:number}).status||0))throw e;
  // Repeated delivery of the same request ID must never create duplicates.
  const previous=decode(await request('/'+COLLECTION+'/'+id,user.token));
  if(previous.userId!==user.userId||Object.entries(values).some(([k,v])=>previous[k as keyof BookingRecord]!==v))throw e;
  return previous;
 }
 return data;
}
export async function listBookings(user:Caller){
 if(!isBookingAdmin(user))throw new Error('관리자만 예약 신청을 볼 수 있습니다.');
 const rows=await request(':runQuery',user.token,{structuredQuery:{from:[{collectionId:COLLECTION}],orderBy:[{field:{fieldPath:'createdAt'},direction:'DESCENDING'}],limit:100}}) as {document?:FireDoc}[];
 return rows.filter(r=>r.document).map(r=>decode(r.document!));
}
export async function updateBookingStatus(user:Caller,id:string,status:'cancelled'|'processed'){
 if(!isBookingAdmin(user)||!/^[a-f0-9]{40}$/.test(id)||!['cancelled','processed'].includes(status))throw new Error('관리 권한 또는 신청 번호를 확인해 주세요.');
 const root=CONTENT_API.replace('https://firestore.googleapis.com/v1/','');
 await request(':commit',user.token,{writes:[{update:{name:root+'/'+COLLECTION+'/'+id,fields:{status:field(status)}},updateMask:{fieldPaths:['status']},currentDocument:{exists:true}}]});
}
