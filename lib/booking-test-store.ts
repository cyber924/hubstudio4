import 'server-only';
import {CONTENT_API,FIREBASE_WEB_API_KEY} from './config';
import {firebaseAuth} from './auth';
import {TEST_COLLECTION,type Ticket} from './booking-test';
type Field={stringValue?:string;integerValue?:string};
const encode=(v:string|number):Field=>typeof v==='number'?{integerValue:String(v)}:{stringValue:v};
const decode=(fields:Record<string,Field>)=>Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.integerValue!==undefined?Number(v.integerValue):v.stringValue]));
export async function persistBookingTest(t:Ticket){
 const email=process.env.MILOCHIEF_BOOKING_TEST_EMAIL,password=process.env.MILOCHIEF_BOOKING_TEST_PASSWORD,uid=process.env.MILOCHIEF_BOOKING_TEST_UID;
 if(!email||!password||!uid)throw Error('테스트 예약 저장소 연결 준비 중입니다.');
 const auth=await firebaseAuth('signInWithPassword',{email,password,returnSecureToken:true});
 if(auth.localId!==uid||!auth.idToken)throw Error('테스트 저장소 전용 계정을 확인할 수 없습니다.');
 const data={id:t.id,...t.booking,ownerId:uid,status:'test_received',source:'milochief_sandbox',createdAt:new Date().toISOString()};
 const root=CONTENT_API.replace('https://firestore.googleapis.com/v1/','');
 const url=CONTENT_API+'/'+TEST_COLLECTION+'/'+t.id+'?key='+encodeURIComponent(FIREBASE_WEB_API_KEY);
 const headers={'Content-Type':'application/json',Authorization:'Bearer '+auth.idToken};
 const r=await fetch(CONTENT_API+':commit?key='+encodeURIComponent(FIREBASE_WEB_API_KEY),{method:'POST',headers,body:JSON.stringify({writes:[{update:{name:root+'/'+TEST_COLLECTION+'/'+t.id,fields:Object.fromEntries(Object.entries(data).map(([k,v])=>[k,encode(v)]))},currentDocument:{exists:false}}]}),cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(!r.ok&&![400,409,412].includes(r.status))throw Error('테스트 예약 DB 저장 권한 또는 연결을 확인해 주세요.');
 // Read back the committed document, including idempotent retries. Never claim success on a write alone.
 const read=await fetch(url,{headers,cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(!read.ok)throw Error('테스트 예약 DB 저장 결과를 확인할 수 없습니다.');
 const saved=decode((await read.json()).fields||{});
 if(Object.entries(data).some(([k,v])=>k!=='createdAt'&&saved[k]!==v))throw Error('저장된 예약 정보가 실제 입력값과 일치하지 않습니다.');
 return {id:t.id,status:'test_received',dbVerified:true,...t.booking,createdAt:saved.createdAt};
}
