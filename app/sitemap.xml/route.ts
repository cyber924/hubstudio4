import {publicPosts} from '@/lib/store';
import {ORIGIN} from '@/lib/config';
import {listingUrls} from '@/lib/seo';
import {serializeSitemap,type SitemapEntry} from '@/lib/sitemap-xml';
export const dynamic='force-dynamic';
export async function GET(){
 try{
  const posts=await publicPosts();
  const entries=new Map<string,SitemapEntry>();
  for(const path of [...listingUrls(posts),'/about'])entries.set(ORIGIN+path,{url:ORIGIN+path});
  for(const p of posts){if(!Number.isSafeInteger(p.id)||p.id<1)continue;const url=ORIGIN+'/blog/'+p.id;entries.set(url,{url,lastModified:p.updated});}
  return new Response(serializeSitemap([...entries.values()]),{headers:{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'public, max-age=0, s-maxage=60, stale-while-revalidate=120'}});
 }catch(error){
  console.error('[hub4:sitemap]',error);
  return new Response('Sitemap temporarily unavailable',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','Retry-After':'60'}});
 }
}
