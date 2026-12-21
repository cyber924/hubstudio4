import {ORIGIN} from './config';
import {THEMES,themeName} from './types';
export type ListingParams=Record<string,string|string[]|undefined>;
export const PAGE_SIZE=12;
const one=(v:unknown)=>typeof v==='string'?v:'';
export function listingParams(params:ListingParams){
 const raw=one(params.theme),theme=THEMES.find(t=>t.id===raw)?.id||'',q=one(params.q).trim().slice(0,100),n=Number(one(params.page));
 const page=Number.isSafeInteger(n)&&n>0?Math.min(n,10000):1;
 return {theme,q,page,invalidTheme:Boolean(params.theme&&!theme)};
}
export function listingPath(theme='',page=1,q=''){
 const p=new URLSearchParams();if(theme)p.set('theme',theme);if(q)p.set('q',q);if(page>1)p.set('page',String(page));
 return '/blog'+(p.size?'?'+p.toString():'');
}
export function listingSeo(params:ListingParams,total:number){
 const p=listingParams(params),title=(p.theme?themeName(p.theme)+' 웹진':'공개 웹진')+(p.page>1?' · '+p.page+'페이지':'');
 const description=p.theme?themeName(p.theme)+' 전문 이야기와 방문 및 생활 정보. 허브클라우드의 공개 콘텐츠를 만나보세요.':'여행, 맛집, 생활과 취향의 이야기를 읽는 허브클라우드 공개 웹진.';
 const canonical=ORIGIN+listingPath(p.theme,p.page,p.q);
 return {title,description,canonical,index:!p.q&&!p.invalidTheme&&total>0&&p.page<=Math.ceil(total/PAGE_SIZE)};
}
export function listingUrls(posts:readonly {theme?:string}[]){
 const urls:string[]=['/','/blog'];
 for(const theme of ['',...THEMES.map(t=>t.id)]){
  const count=theme?posts.filter(p=>p.theme===theme).length:posts.length;
  for(let page=1;page<=Math.ceil(count/PAGE_SIZE);page++)urls.push(listingPath(theme,page));
 }
 return [...new Set(urls)];
}
