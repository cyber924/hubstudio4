export type BookingInput={restaurantId:string;postId:number;date:string;time:string;guests:number;name:string;phone:string;consent:boolean;requestId:string};
export type BookingRecord=Omit<BookingInput,'consent'|'requestId'>&{id:string;userId:string;status:'requested'|'cancelled'|'processed';createdAt:string};
export function validateBooking(input:unknown, now=Date.now()):BookingInput{
 if(!input||typeof input!=='object')throw new Error('예약 신청 정보를 확인해 주세요.');
 const b=input as Record<string,unknown>;
 const restaurantId=String(b.restaurantId||''),postId=Number(b.postId),date=String(b.date||''),time=String(b.time||''),guests=Number(b.guests),name=String(b.name||'').trim(),phone=String(b.phone||'').replace(/[\s-]/g,''),requestId=String(b.requestId||'');
 if(!/^[a-z0-9-]{3,64}$/.test(restaurantId)||!Number.isSafeInteger(postId)||postId<1||!/^[0-9a-f-]{36}$/.test(requestId))throw new Error('식당 및 신청 정보를 확인해 주세요.');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw new Error('방문 날짜와 시간을 선택해 주세요.');
 const at=Date.parse(date+'T'+time+':00+09:00');
 if(!Number.isFinite(at)||at<=now||at>now+180*86400000||new Date(at+9*3600000).toISOString().slice(0,10)!==date)throw new Error('현재 이후 180일 이내의 유효한 방문 날짜와 시간을 선택해 주세요.');
 if(!Number.isInteger(guests)||guests<1||guests>20)throw new Error('인원은 1~20명으로 입력해 주세요.');
 if(name.length<2||name.length>40||/[\r\n<>]/.test(name))throw new Error('예약자 이름을 2~40자로 입력해 주세요.');
 if(!/^01[016789]\d{7,8}$/.test(phone))throw new Error('예약자 휴대폰 번호를 확인해 주세요.');
 if(b.consent!==true)throw new Error('예약 신청을 위한 개인정보 이용에 동의해 주세요.');
 return {restaurantId,postId,date,time,guests,name,phone,consent:true,requestId};
}
