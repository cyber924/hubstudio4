import {latestPublicPosts,plainLabel} from '@/lib/public-intro';
import {ORIGIN} from '@/lib/config';
export const dynamic='force-dynamic';
export async function GET(){
 try{const latest=await latestPublicPosts();const lines=['# 허브클라우드','','> 여행, 맛집, 생활과 취향을 다루는 공개 웹진과 콘텐츠 제작 서비스입니다.','','## 주요 페이지','- [서비스 소개]('+ORIGIN+'/about)','- [공개 웹진]('+ORIGIN+'/blog)','- [사이트맵]('+ORIGIN+'/sitemap.xml)','','## 최근 공개 기사',...latest.map(p=>'- ['+plainLabel(p.title)+']('+ORIGIN+'/blog/'+p.id+')')];return new Response(lines.join('\n')+'\n',{headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'public, max-age=0, s-maxage=60, stale-while-revalidate=120'}});}catch{return new Response('안내 정보를 일시적으로 불러올 수 없습니다.\n',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});}
}
