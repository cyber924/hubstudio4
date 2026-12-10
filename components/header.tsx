import {AgentScheduleCheck} from '@/components/agent-schedule-check';
import {getUser,loginPath} from '@/lib/auth';
import {Logout} from '@/components/logout';
import {hasLegacyPosts} from '@/lib/store';
import {LegacyImport} from '@/components/legacy-import';
import {MiloRestoreButton} from '@/components/floating-milo';
export async function Header(){const user=await getUser();return <><AgentScheduleCheck enabled={!!user}/><header className="header"><a className="brand" href="/" aria-label="허브클라우드 홈"><span className="brand-icon">H<span aria-hidden="true">☁</span></span><span className="wordmark">HUB <b>CLOUD</b><small>허브클라우드</small></span></a><nav aria-label="주 메뉴"><a href="/blog">공개 웹진</a><a href="/studio">제작 스튜디오</a><a href="/agent">마일로 에이전트</a><a href="/my">내 글 관리</a></nav><div className="header-user"><MiloRestoreButton/>{user?<><span className="user-name">{user.fullName||user.email?.split('@')[0]}</span><Logout/>{hasLegacyPosts(user.userId)&&<LegacyImport owner={user.userId}/>}</>:<a className="button small dark" href={loginPath('/studio')} target="_top">로그인</a>}</div></header></>}

