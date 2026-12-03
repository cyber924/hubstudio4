import { getUser } from '@/lib/auth';
import { sameOrigin } from '@/lib/request';
import { publishDuePosts } from '@/lib/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function POST(req: Request) {
  if (!sameOrigin(req)) return Response.json({ error: '허용되지 않은 요청입니다.' }, { status: 403 });
  const user = await getUser();
  if (!user) return Response.json({ published: 0 }, { headers: { 'Cache-Control': 'no-store' } });
  try { return Response.json(await publishDuePosts(user.userId), { headers: { 'Cache-Control': 'no-store' } }); }
  catch (error) { return Response.json({ error: (error as Error).message || '예약을 확인하지 못했습니다.' }, { status: 503 }); }
}
