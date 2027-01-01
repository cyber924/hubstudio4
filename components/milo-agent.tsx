"use client";
import VoiceCommand from '../components/VoiceCommand';
import {useIndexAudit,AuditResultView,AuditBadge,AuditOverview} from './IndexAudit';
import { useCallback, useEffect, useState } from 'react';
import type { Post } from '@/lib/types';
import { THEMES, themeName } from '@/lib/types';

type AgentPost = Post & { scheduledAt: string | null };
type TitleAuditResult = {id:number;status:string;before?:string;after?:string;reason?:string};
type Message = { role: 'user' | 'assistant'; text: string };
type Plan = { reply: string; intent: string; id?: number; title?: string; theme?: string; publishAt?: string; saveDraft?: boolean };
const koreanTime = (date: string | Date) => new Intl.DateTimeFormat('ko-KR', { timeZone:'Asia/Seoul', dateStyle:'medium', timeStyle:'short' }).format(new Date(date));

async function api(url: string, body?: Record<string, unknown>) {
  const r = await fetch(url, body ? { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body), cache:'no-store' } : { cache:'no-store' });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || '요청을 처리하지 못했습니다.');
  return data;
}

export function MiloAgent({ configured, isAdmin }: { configured: boolean; isAdmin:boolean }) {
  const [messages, setMessages] = useState<Message[]>([{ role:'assistant', text:'안녕하세요. 블로그 제작과 콘텐츠 관리를 돕는 마일로입니다. 만들고 싶은 글이나 예약할 시간을 말씀해 주세요.' }]);
  const [input, setInput] = useState('');
  const audit=useIndexAudit('https://hubcloud.co.kr');
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState('');
  const [titleResults,setTitleResults]=useState<TitleAuditResult[]>([]);
  const [titleProgress,setTitleProgress]=useState('');
  const [posts, setPosts] = useState<AgentPost[]>([]);
  const [filter, setFilter] = useState<'all'|'published'|'draft'|'scheduled'>('all');
  const [page, setPage] = useState(1);
  const [refreshing, setRefreshing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState('');
  const [daily, setDaily] = useState<{enabled:boolean;completed:number;failed:number;lastError?:string;freeConfigured?:boolean;paidConfigured?:boolean} | null>(null);
  const [dailyBusy, setDailyBusy] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState('');
  const [scheduleId, setScheduleId] = useState<number | null>(null);
  const [scheduleValue, setScheduleValue] = useState('');

  const refresh = useCallback(async () => {
    setRefreshing(true);
    let scheduleWarning = '';
    try {
      try {
        const dueResponse = await fetch('/api/agent/due', { method:'POST', cache:'no-store', signal:AbortSignal.timeout(8000) });
        const due = await dueResponse.json().catch(() => ({}));
        if (!dueResponse.ok || due.failed) scheduleWarning = '예약 확인에 실패한 항목이 있습니다. 잠시 후 다시 확인해 주세요.';
      } catch {
        scheduleWarning = '예약 확인이 지연되고 있습니다. 글 목록은 계속 이용할 수 있습니다.';
      }
      const data = await api('/api/agent');
      setPosts(data.posts || []);
      setUpdatedAt(koreanTime(new Date()));
      setError(scheduleWarning);
    } catch (e) { setError((e as Error).message); }
    finally { setRefreshing(false); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  const refreshDaily = useCallback(async () => {
    try { setDaily(await api('/api/agent/daily')); } catch (error) { setError((error as Error).message || '매일 발행 상태를 불러오지 못했습니다.'); }
  }, []);
  useEffect(() => {
    void refreshDaily();
    const update = () => { void refreshDaily(); void refresh(); };
    window.addEventListener('milo-daily-updated', update);
    return () => window.removeEventListener('milo-daily-updated', update);
  }, [refreshDaily, refresh]);
  async function changeDaily(enabled: boolean) {
    if (dailyBusy) return;
    setDailyBusy(true);
    try {
      await api('/api/agent/daily', {action: enabled ? 'enable' : 'disable'});
      await refreshDaily();
      if (enabled) window.dispatchEvent(new Event('milo-daily-start'));
    } catch (error) { setError((error as Error).message); }
    finally { setDailyBusy(false); }
  }
  useEffect(() => {
    const tick = () => setNow(koreanTime(new Date()));
    tick(); const timer = window.setInterval(tick, 30000);
    return () => window.clearInterval(timer);
  }, []);
  const say = (text: string) => setMessages(prev => [...prev, { role:'assistant', text }]);

  async function createPost(plan: Plan) {
    const theme = THEMES.some(t => t.id === plan.theme) ? plan.theme : 'life';
    setBusy('글 번호를 준비하고 있습니다');
    const reserved = await api('/api/action', { action:'reserve', theme, title:plan.title, key });
    try {
      setBusy('이미지를 선택하고 글을 작성하고 있습니다');
      const result = await api('/api/action', { action:'generate', id:reserved.id, count:3, tone:'친근한 정보형', directions:'', key, ...(plan.publishAt ? {publishAt:plan.publishAt} : {}), ...(plan.saveDraft ? {saveDraft:true} : {}) });
      return { id:result.id as number, scheduledAt:result.scheduledAt as string | null, draft:!!result.draft };
    } catch (e) {
      throw new Error(`글 #${reserved.id} 생성에 실패했습니다. ${(e as Error).message} 내 글 관리에서 상태를 확인해 주세요.`);
    }
  }

  async function runPostAction(action: string, id: number, publishAt?: string) {
    if (action === 'schedule' || action === 'cancelSchedule') return api('/api/agent', { action, id, ...(publishAt ? {publishAt} : {}) });
    return api('/api/action', { action, id, key });
  }
  async function sendMessage(text?: string) {
    const message = (text ?? input).trim();
    if (!message || busy) return;
    setInput(''); setError('');
    setMessages(prev => [...prev, {role:'user', text:message}]);
    setBusy('요청을 살펴보고 있습니다');
    try {
      const plan = await api('/api/agent', { action:'chat', message, key }) as Plan;
      if (plan.intent === 'create') {
        const created = await createPost(plan);
        say(created.scheduledAt
          ? `글 #${created.id}을 만들고 ${koreanTime(created.scheduledAt)}에 예약했습니다. 작성자가 로그인해 사이트에 접속하면 시간이 지난 예약을 발행합니다.`
          : created.draft ? `글 #${created.id}을 미발행 초안으로 저장했습니다. 오른쪽 콘텐츠 목록에서 확인하세요.`
          : `글 #${created.id}을 만들고 공개 발행했습니다. 오른쪽 콘텐츠 목록에서 확인하세요.`);
      } else if (['publish','unpublish','delete','schedule','cancelSchedule','review'].includes(plan.intent) && plan.id) {
        setBusy('요청한 작업을 처리하고 있습니다');
        const result = await runPostAction(plan.intent, plan.id, plan.publishAt);
        if (plan.intent === 'review') {
          const findings = result.review?.findings?.length ?? 0;
          say(`글 #${plan.id} 검수를 마쳤습니다. 점수 ${result.review?.score ?? '확인 불가'}점, 확인 항목 ${findings}개입니다. 내 글 관리에서 자세히 볼 수 있습니다.`);
        } else say(`글 #${plan.id}: ${({publish:'공개 발행',unpublish:'발행 취소',delete:'삭제',schedule:'예약 설정',cancelSchedule:'예약 취소'} as Record<string,string>)[plan.intent]}을 완료했습니다.`);
      } else say(plan.reply || '요청을 확인했습니다.');
      await refresh();
    } catch (e) { say((e as Error).message); await refresh(); }
    finally { setBusy(''); }
  }
  async function reportAudit(text:string) {
    if(busy || !isAdmin) return;
    setMessages(prev=>[...prev,{role:'user',text}]);
    setBusy('마일로가 확인 결과를 정리하고 있습니다');
    try {
      const result=await api('/api/agent',{action:'chat',message:text,key}) as Plan;
      say(result.intent==='answer' ? (result.reply || '보고 내용을 받지 못했습니다.') : '운영 작업으로 인식되어 실행하지 않았습니다. 표시된 점검 수치를 확인해 주세요.');
    } catch(error) { say('마일로 보고 실패: '+(error as Error).message); }
    finally { setBusy(''); }
  }
  async function optimizeTitles(ids:number[]) {
    if(!isAdmin||busy||!ids.length)return;
    setBusy('공개 기사 제목을 본문과 대조하고 있습니다');setError('');
    const collected:TitleAuditResult[]=[];
    try{
      for(let offset=0;offset<ids.length;offset+=3){
        setTitleProgress(`제목 점검 ${offset}/${ids.length}`);
        const data=await api('/api/agent/titles',{ids:ids.slice(offset,offset+3),key});
        if(!Array.isArray(data.results))throw new Error('제목 점검 결과를 확인하지 못했습니다.');
        collected.push(...data.results);
        setTitleResults(previous=>[...previous.filter(p=>!data.results.some((r:TitleAuditResult)=>r.id===p.id)),...data.results]);
        setTitleProgress(`제목 점검 ${Math.min(offset+3,ids.length)}/${ids.length}`);
      }
      const changes=collected.filter(r=>r.status==='변경').length;
      say(`제목 점검 완료: ${collected.length}건 중 ${changes}건을 변경했습니다. 확인이 필요한 기사는 결과에서 살펴봐 주세요.`);
    }catch(e){setError(`제목 점검이 중단됐습니다. 완료 ${collected.length}/${ids.length}건. ${(e as Error).message}`);}
    finally{setBusy('');await refresh();}
  }

  async function manage(action: string, id: number) {
    if (busy) return;
    if (action === 'delete' && !window.confirm('이 글을 삭제하시겠습니까?')) return;
    setBusy('콘텐츠를 처리하고 있습니다');
    try { await runPostAction(action,id); await refresh(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(''); }
  }
  async function saveSchedule() {
    if (!scheduleId || !scheduleValue || busy) return;
    const publishAt = `${scheduleValue}:00+09:00`;
    if (!Number.isFinite(Date.parse(publishAt)) || Date.parse(publishAt) <= Date.now()) { setError('현재 이후의 한국 시간으로 예약해 주세요.'); return; }
    setBusy('예약을 저장하고 있습니다');
    try { await runPostAction('schedule', scheduleId, publishAt); setScheduleId(null); setScheduleValue(''); await refresh(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(''); }
  }

  const auditItems=posts.filter(p=>p.status==='published').map(p=>({path:'/blog/'+p.id,title:p.title}));
  const visible = posts.filter(post => filter === 'all' || filter === 'scheduled' && post.status === 'draft' && !!post.scheduledAt || filter === 'draft' && post.status === 'draft' && !post.scheduledAt || filter === 'published' && post.status === 'published');
  const pageSize = 8;
  const totalPages = Math.max(1, Math.ceil(visible.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pagePosts = visible.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const count = (kind: string) => posts.filter(p => kind === 'published' ? p.status === 'published' : kind === 'scheduled' ? p.status === 'draft' && !!p.scheduledAt : p.status === 'draft' && !p.scheduledAt).length;

  return <div className="milo-grid">
    <section className="milo-chat" aria-label="마일로 에이전트 대화">
      <div className="milo-panel-head"><div><span className="eyebrow">YOUR BLOG PARTNER</span><h2>마일로 에이전트</h2><p>만들고 싶은 이야기와 할 일을 편하게 말씀해 주세요.</p></div><span className="milo-live">● 준비됨</span></div>
      <div className="milo-messages" aria-live="polite">{messages.map((m,i)=><div key={i} className={'milo-message '+m.role}><span>{m.role==='assistant'?'✦ 마일로':'나'}</span><p>{m.text}</p></div>)}{busy&&<div className="milo-message assistant"><span>✦ 마일로</span><p>{busy}…</p></div>}</div>
      <div className="milo-daily">
        <div><strong>✦ 마일로 에이전트 매일 발행</strong><p>매일 오전 8시 · 여행 · 맛집 · 생활정보 중 2건 순환</p><small>작성자 로그인 접속 시 당일 발행과 다음 날 글 준비가 진행됩니다. 끄면 자동 발행이 보류됩니다.</small><p>Gemini 무료 {daily?.freeConfigured?'연결 설정됨':'미등록'} · 유료 {daily?.paidConfigured?'연결 설정됨':'미등록'} · 공개 자동 발행 단계 무료 우선, 한도 초과·일시 장애 시 유료 전환</p><small>비공개 글·채팅과 기존 제목 확인은 유료 경로 유지. 연결 표시는 키 등록 여부이며 실제 호출 성공을 뜻하지 않습니다.</small>{daily?.enabled && <p>오늘·내일 준비 {daily.completed}/4개{daily.failed ? ` · 확인 필요 ${daily.failed}개` : ''}</p>}{daily?.lastError && <small className="milo-daily-error">{daily.lastError}</small>}</div>
        <div><button type="button" className="button blue small" disabled={dailyBusy || !daily} onClick={()=>changeDaily(!daily?.enabled)}>{dailyBusy?'처리 중…':daily?.enabled?'매일 발행 끄기':'매일 발행 시작'}</button>{!!daily?.enabled && !!daily.failed && <button type="button" className="button outline small" disabled={dailyBusy} onClick={()=>changeDaily(true)}>실패 항목 다시 시도</button>}</div>
      </div>
      <div className="milo-examples"><button type="button" disabled={!!busy} onClick={()=>sendMessage('허브클라우드에서 어떤 일을 할 수 있어?')}>서비스 소개</button><button type="button" disabled={!!busy} onClick={()=>sendMessage('내 콘텐츠 현황을 알려줘')}>내 글 현황</button><button type="button" disabled={!!busy} onClick={()=>setInput('내일 오전 8시에 발행할 블로그를 만들어줘. 주제: ')}>예약 글 만들기</button></div>
      {!configured&&<label className="field-label">Gemini API 키<input type="password" value={key} onChange={e=>setKey(e.target.value)} autoComplete="off" placeholder="이번 요청에 사용할 키" /><small>입력한 키는 저장하지 않습니다.</small></label>}
      <VoiceCommand disabled={!!busy} onText={t=>setInput(v=>(v.trim()?v+" ":"")+t)}/><form className="milo-compose" onSubmit={e=>{e.preventDefault();void sendMessage();}}><textarea value={input} onChange={e=>setInput(e.target.value)} placeholder="예: 제주 여행 블로그를 만들고 내일 오전 8시에 발행해줘" rows={2} disabled={!!busy}/><button className="button blue" disabled={!!busy||!input.trim()}>보내기</button></form>
    </section>
    <section className="milo-content" aria-label="콘텐츠 관리">
      <div className="milo-panel-head"><div><span className="eyebrow">CONTENT MANAGER</span><h2>내 콘텐츠</h2><p>대화와 별개로 내 글과 예약 상태를 관리합니다.</p></div><button className="button outline small" disabled={refreshing} onClick={()=>void refresh()}>{refreshing ? "불러오는 중…" : "새로고침"}</button></div>
      <div className="milo-clock"><span>현재 한국 시간</span><strong>{now || '확인 중'}</strong><small>예약 시각이 지난 뒤 작성자가 로그인하여 사이트에 접속하면 자동 발행됩니다.</small></div>
      <div className="milo-stats"><div><span>공개 발행</span><b>{count('published')}</b></div><div><span>미발행</span><b>{count('draft')}</b></div><div><span>예약 대기</span><b>{count('scheduled')}</b></div></div>
      <div className="milo-tabs">{([['all','전체'],['published','발행'],['draft','미발행'],['scheduled','예약']] as const).map(([id,label])=><button key={id} className={filter===id?'active':''} onClick={()=>{setFilter(id);setPage(1);}}>{label}</button>)}</div>
      {error&&<div className="alert error" role="alert">{error}</div>}
      <div className="milo-updated" role="status">{refreshing ? "콘텐츠를 새로 확인하고 있습니다…" : updatedAt ? `최근 확인 · ${updatedAt}` : "콘텐츠를 불러오고 있습니다."}</div>
      {isAdmin&&<div><button type="button" disabled={!!audit.progress || !!busy || !auditItems.length} onClick={()=>void audit.runMany(auditItems.map(item=>item.path))}>내 공개 기사 전체 일괄 점검</button> <span role="status">{audit.progress}</span><AuditOverview items={auditItems} results={audit.results} busy={!!audit.progress||!!busy} onReport={text=>void reportAudit(text)}/></div>}
      {isAdmin&&<div className="milo-title-review"><button type="button" className="button outline small" disabled={!!busy||!auditItems.length} onClick={()=>{const seen=new Set(titleResults.map(r=>r.id));void optimizeTitles(posts.filter(p=>p.status==='published'&&!seen.has(p.id)).map(p=>p.id));}}>공개 기사 제목 일괄 최적화</button><span role="status"> {titleProgress}</span>{!!titleResults.length&&<details><summary>제목 점검 결과 {titleResults.length}건 · 변경 {titleResults.filter(r=>r.status==='변경').length}건</summary>{titleResults.map(r=><p key={r.id}>#{r.id} · {r.status}{r.after?' · '+r.before+' → '+r.after:''}{r.reason?' · '+r.reason:''}</p>)}</details>}</div>}
      <div className="milo-posts">{visible.length ? pagePosts.map(post=><article className="milo-post" key={post.id}>
        <div className="milo-post-meta"><span>NO. {post.id} · {themeName(post.theme)}</span><span className={'milo-status '+(post.status==='published'?'published':'')}>{post.scheduledAt?'예약 대기':post.status==='published'?'발행 완료':post.status==='draft'?'미발행':post.status==='failed'?'생성 실패':post.status==='generating'?'생성 중':'생성 대기'}</span></div>
        <h3>{post.title}</h3>{isAdmin&&post.status==='published'&&<><button type="button" className="button outline small" disabled={!!busy} onClick={()=>void optimizeTitles([post.id])}>제목 최적화</button><AuditBadge result={audit.results['/blog/'+post.id]}/><button type="button" disabled={!!audit.progress||!!busy} onClick={()=>void audit.run('/blog/'+post.id)}>AI 점검</button>{audit.results['/blog/'+post.id]&&<AuditResultView result={audit.results['/blog/'+post.id]} onExplain={text=>void reportAudit(text)}/>}</>}{post.scheduledAt&&<p>발행 예정 · {koreanTime(post.scheduledAt)}</p>}
        <div className="milo-post-actions"><a href={'/my?post='+post.id}>상세 관리</a>{post.status==='published'&&<><a href={'/blog/'+post.id}>공개 글</a><button disabled={!!busy} onClick={()=>manage('unpublish',post.id)}>발행 취소</button></>}
          {post.status==='draft'&&<><button disabled={!!busy} onClick={()=>manage('publish',post.id)}>지금 발행</button><button disabled={!!busy} onClick={()=>{setScheduleId(post.id);setScheduleValue('');}}>예약 {post.scheduledAt?'변경':'발행'}</button>{post.scheduledAt&&<button disabled={!!busy} onClick={()=>manage('cancelSchedule',post.id)}>예약 취소</button>}</>}
          <button className="danger" disabled={!!busy} onClick={()=>manage('delete',post.id)}>삭제</button></div>
        {scheduleId===post.id&&<div className="milo-schedule"><label>예약 날짜와 시간 <span>한국 시간</span><input type="datetime-local" value={scheduleValue} onChange={e=>setScheduleValue(e.target.value)}/></label><div><button className="button blue small" disabled={!!busy||!scheduleValue} onClick={saveSchedule}>예약 저장</button><button className="button outline small" onClick={()=>setScheduleId(null)}>닫기</button></div></div>}
      </article>):<div className="milo-empty">표시할 콘텐츠가 없습니다.<br/>마일로에게 첫 글을 부탁해 보세요.</div>}</div>
      {visible.length > pageSize && <nav className="milo-pagination" aria-label="콘텐츠 페이지"><button disabled={currentPage <= 1} onClick={()=>setPage(currentPage-1)}>이전</button><span>{currentPage} / {totalPages} · {visible.length}건</span><button disabled={currentPage >= totalPages} onClick={()=>setPage(currentPage+1)}>다음</button></nav>}
    </section>
  </div>;
}

