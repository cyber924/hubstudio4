import {getUser,loginPath} from '@/lib/auth';
import {isBookingAdmin,listBookings} from '@/lib/restaurant-bookings';
import {BookingAdmin} from '@/components/booking-admin';
export const dynamic='force-dynamic';
export const metadata={title:'식당 예약 신청 관리',robots:{index:false,follow:false}};
export default async function ReservationAdmin(){
 const user=await getUser();
 if(process.env.RESTAURANT_BOOKINGS_ENABLED!=='true')return <main className="rb-page"><h1>식당 예약 신청 관리</h1><p>예약 저장소 보안 규칙 확인 후 활성화됩니다.</p></main>;
 if(!user)return <main className="rb-page"><p>관리자 로그인이 필요합니다.</p><a href={loginPath('/restaurant-bookings')}>로그인</a></main>;
 if(!isBookingAdmin(user))return <main className="rb-page"><p>관리자 전용 화면입니다.</p></main>;
 try{return <main className="rb-page"><h1>식당 예약 신청 관리</h1><p>접수된 신청을 확인하세요. 현재 식당 자동 전달이나 예약 확정 기능은 제공하지 않습니다.</p><BookingAdmin initial={await listBookings(user)}/></main>;}
 catch{return <main className="rb-page"><h1>식당 예약 신청 관리</h1><p className="rb-invalid">예약 데이터 저장 권한을 확인해 주세요.</p></main>;}
}
