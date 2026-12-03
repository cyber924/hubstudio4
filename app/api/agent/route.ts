import { getUser } from '@/lib/auth';
import { sameOrigin } from '@/lib/request';
import { ai } from '@/lib/ai';
import { getPost, listAgentPosts, scheduleExistingPost, clearSchedule } from '@/lib/store';
import { THEMES } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;
const response = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export async function GET() {
  const user = await getUser();
  if (!user) return response({ error: '로그인이 필요합니다.' }, 401);
  try {
    const posts = await listAgentPosts(user.userId);
    return response({ posts, now: new Date().toISOString() });
  } catch (error) { return response({ error: (error as Error).message || '콘텐츠를 불러오지 못했습니다.' }, 503); }
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return response({ error: '허용되지 않은 요청입니다.' }, 403);
  const user = await getUser();
  if (!user) return response({ error: '로그인이 필요합니다.' }, 401);
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return response({ error: '요청을 확인해 주세요.' }, 400); }
  try {
    if (body.action === 'schedule' || body.action === 'cancelSchedule') {
      const id = Number(body.id);
      if (!Number.isSafeInteger(id) || id < 1) throw new Error('글 번호를 확인해 주세요.');
      const post = await getPost(id, user.userId);
      if (!post) return response({ error: '내 글을 찾을 수 없습니다.' }, 404);
      if (body.action === 'schedule') {
        const publishAt = String(body.publishAt || '');
        if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(publishAt)) throw new Error('예약 날짜와 시간을 확인해 주세요.');
        await scheduleExistingPost(post, publishAt);
      } else {
        if (post.status !== 'draft') throw new Error('예약 대기 중인 미발행 글만 취소할 수 있습니다.');
        await clearSchedule(post);
      }
      return response({ ok: true });
    }
    if (body.action !== 'chat') return response({ error: '지원하지 않는 요청입니다.' }, 400);
    const message = String(body.message || '').trim().slice(0, 1500);
    if (!message) throw new Error('메시지를 입력해 주세요.');
    const now = new Date();
    const currentKst = new Intl.DateTimeFormat('ko-KR', {timeZone:'Asia/Seoul',dateStyle:'full',timeStyle:'short'}).format(now);
    const posts = await listAgentPosts(user.userId);
    const context = posts.slice(0, 50).map(p => ({ id:p.id, title:p.title, status:p.status, scheduledAt:p.scheduledAt }));
    const key = typeof body.key === 'string' ? body.key : undefined;
    const prompt = `당신은 허브클라우드의 마일로 에이전트입니다. 현재 한국시간: ${currentKst}, 현재 ISO: ${now.toISOString()}.
사용자 요청: ${message}
이 서비스는 공개 웹진, 이미지허브를 활용한 블로그 제작, 내 글 관리, 접속 시 예약 발행을 제공합니다.
예약 글은 작성자가 로그인하여 사이트에 접속할 때 시각이 지났으면 발행됩니다. 접속하지 않으면 정각 발행을 보장하지 않습니다.
사용자의 글 목록: ${JSON.stringify(context)}
응답은 한국어 JSON 하나: {"reply":"답변","intent":"answer|create|publish|unpublish|delete|schedule|cancelSchedule|review","id":정수 또는 null,"title":"제목 또는 빈 문자열","theme":"travel|food|life|product|golf","publishAt":"명시된 미래 예약 시각의 ISO 문자열(한국 +09:00) 또는 빈 문자열"}.
블로그 제작을 명확히 요청한 경우에만 create, 글 번호나 정확히 일치하는 하나의 내 글을 지정한 관리 요청만 해당 intent를 반환하세요.
사용자가 날짜와 시간을 명시하고 예약을 요청한 경우만 publishAt을 설정하세요. 날짜나 시간이 애매하면 answer로 물으세요.
조회·소개·운영 현황 요청은 목록을 참고해 answer로 답하세요. 없는 기능, 실제 실행 완료, 외부 사실 검증을 지어내지 마세요.
'즉시 발행', '지금 발행', '바로 발행'은 예약이 아닌 즉시 발행입니다. 주제로 블로그를 만들어 발행하라는 요청은 create입니다.
시각은 요청 내용을 기준으로 한국 시간으로 계산하고 예약이 아니라면 publishAt은 빈 문자열입니다.`;
    const plan = await ai(prompt, key);
    const allowed = new Set(['answer','create','publish','unpublish','delete','schedule','cancelSchedule','review']);
    let intent = allowed.has(String(plan.intent)) ? String(plan.intent) : 'answer';
    const wantsNew = /주제로|주제.*(?:글|블로그)|(?:글|블로그).*(?:만들|작성|생성)/.test(message);
    const immediate = /(?:즉시|바로|지금)\s*(?:발행|공개)|(?:발행|공개).*?(?:즉시|바로|지금)/.test(message);
    if (wantsNew && (intent === 'publish' || intent === 'answer') && plan.title) intent = 'create';
    const id = Number(plan.id);
    if (['publish','unpublish','delete','schedule','cancelSchedule','review'].includes(intent) && (!Number.isSafeInteger(id) || !posts.some(p => p.id === id))) {
      return response({ reply:'관리할 글 번호 또는 정확한 제목을 알려주세요.', intent:'answer' });
    }
    const theme = THEMES.some(t => t.id === plan.theme) ? String(plan.theme) : 'life';
    const title = String(plan.title || '').trim().slice(0, 180);
    const wantsSchedule = !immediate && (intent === 'schedule' || /예약|내일|모레|다음\s*주|오전|오후|\d{1,2}\s*시(?:\s*\d{1,2}\s*분)?/.test(message));
    const publishAt = wantsSchedule ? String(plan.publishAt || '') : '';
    if (intent === 'create' && !title) return response({ reply:'어떤 주제로 블로그를 만들까요?', intent:'answer' });
    if ((intent === 'schedule' || (intent === 'create' && wantsSchedule)) && (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|\+09:00)$/.test(publishAt) || !Number.isFinite(Date.parse(publishAt)) || Date.parse(publishAt) <= now.getTime())) {
      return response({ reply:'예약할 날짜와 시간을 한국 시간으로 알려주세요. 예: 내일 오전 8시', intent:'answer' });
    }
    const explicit: Record<string, RegExp> = {
      publish: /발행|공개/, unpublish: /발행\s*취소|비공개|공개\s*(중지|취소)/,
      delete: /삭제|지워|제거/, schedule: /예약/, cancelSchedule: /예약.*취소|취소.*예약/,
      review: /검수|검토|점검/,
    };
    if (explicit[intent] && !explicit[intent].test(message)) return response({ reply:'실행할 작업을 조금 더 구체적으로 알려주세요.', intent:'answer' });
    const saveDraft = intent === 'create' && /초안|미발행|비공개/.test(message) && !publishAt;
    return response({ reply:String(plan.reply || '요청을 확인했습니다.').slice(0,1200), intent, id:Number.isSafeInteger(id)?id:null, title, theme, publishAt, saveDraft });
  } catch (error) { return response({ error:(error as Error).message || '마일로 요청을 처리하지 못했습니다.' }, 400); }
}
