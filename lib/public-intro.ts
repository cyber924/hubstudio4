import {listPosts} from '@/lib/store';
export async function latestPublicPosts(){
 const {posts}=await listPosts({page:1});
 return posts.filter(p=>p.status==='published'&&Number.isSafeInteger(p.id)&&p.id>0&&p.title).slice(0,6).map(p=>({id:p.id,title:p.title}));
}
export function plainLabel(value:string){return value.replace(/[\r\n\[\]]/g,' ').replace(/\s+/g,' ').trim();}
