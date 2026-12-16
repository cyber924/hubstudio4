'use client';
import {useState} from 'react';
import type {BookingRecord} from '@/lib/booking-validation';
import {getRestaurant} from '@/lib/restaurants';
import './restaurant-cards.css';
const label={requested:'신청 접수',processed:'관리자 처리 완료',cancelled:'취소'};
export function BookingAdmin({initial}:{initial:BookingRecord[]}){
 const [rows,setRows]=useState(initial),[busy,setBusy]=useState(''),[error,setError]=useState('');
 async function update(id:string,status:'cancelled'|'processed'){if(busy)return;setBusy(id);setError('');try{const r=await fetch('/api/restaurant-bookings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'status',id,status})});const d=await r.json();if(!r.ok||!d.ok)throw new Error(d.error||'변경 실패');setRows(old=>old.map(x=>x.id===id?{...x,status}:x));}catch(e){setError(e instanceof Error?e.message:'변경 실패');}finally{setBusy('');}}
 return <>{error&&<p className="rb-invalid" role="alert">{error}</p>}<div className="rb-list">{rows.length===0&&<p className="rb-empty">접수된 예약 신청이 없습니다.</p>}{rows.map(r=><article className="rb-item" key={r.id}><h3>{getRestaurant(r.restaurantId)?.name||r.restaurantId} · {label[r.status]}</h3><p>{r.date} {r.time} · {r.guests}명</p><p>{r.name} · <a href={'tel:'+r.phone}>{r.phone}</a></p><p>신청일 {new Date(r.createdAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})} · <a href={'/blog/'+r.postId}>관련 글</a></p>{r.status==='requested'&&<div className="rb-actions"><button disabled={!!busy} onClick={()=>update(r.id,'processed')}>처리 완료</button><button disabled={!!busy} onClick={()=>update(r.id,'cancelled')}>취소</button></div>}</article>)}</div></>;
}
