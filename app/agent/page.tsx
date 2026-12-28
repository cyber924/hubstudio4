import Link from 'next/link';
import { getUser, loginPath } from '@/lib/auth';
import { MiloAgent } from '@/components/milo-agent';
import './agent.css';

export const dynamic = 'force-dynamic';
export const metadata = { title:'마일로 에이전트', robots:{ index:false, follow:false } };

export default async function AgentPage() {
  const user = await getUser();
  return <main className="shell workspace milo-workspace">
    <div className="milo-intro"><span className="eyebrow">MEET MILO</span><h1>당신의 이야기에, 마일로를 더하다.</h1><p>대화로 콘텐츠를 만들고, 한곳에서 발행과 예약을 관리하세요.</p></div>
    {user?.email.toLowerCase()==='cyber924@naver.com'&&<a className="button outline" href="/restaurant-bookings">식당 예약 신청 관리</a>}
    {user ? <MiloAgent configured={!!process.env.GEMINI_API_KEY} isAdmin={user.email?.toLowerCase()==='cyber924@naver.com'} /> : <div className="login-panel"><span className="empty-symbol">✦</span><h2>마일로와 함께하려면 로그인해 주세요.</h2><p>로그인하면 내 글의 제작과 예약, 관리를 이용할 수 있습니다.</p><Link className="button blue" href={loginPath('/agent')}>이메일로 로그인</Link></div>}
  </main>;
}
