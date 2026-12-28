import {publicPosts} from '@/lib/store';
export async function latestPublicPosts(){
 const posts=await publicPosts();
 const time=(value:unknown)=>typeof value==='string'&&Number.isFinite(Date.parse(value))?Date.parse(value):0;
 return posts.filter(p=>Number.isSafeInteger(p.id)&&p.id>0&&p.title)
  .sort((a,b)=>time(b.published)-time(a.published)||b.id-a.id).slice(0,6).map(p=>({id:p.id,title:p.title}));
}
export function plainLabel(value:string){return value.replace(/[\r\n\[\]]/g,' ').replace(/\s+/g,' ').trim();}
