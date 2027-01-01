import type {Article,PremiumArticle,SmartTag} from './types';
export const premiumFormat=',"premium":{"comparison":{"columns":["구분","비교 기준","확인 사항"],"rows":[["대상1","차이점","확인할 내용"],["대상2","차이점","확인할 내용"]]},"faq":[{"question":"독자의 질문","answer":"구체적인 답변"}],"checklist":["실행 전 확인할 사항"],"smartTags":[{"name":"본문에 실제 등장한 검색 대상","kind":"place|region|product|brand|keyword"}]}';
export const premiumGuidance= '\n고급 웹진: 도입·본문·요약·비교표·FAQ·체크리스트를 합쳐 공백 포함 2000~3000자. 제목은 검색 의도에 맞는 지역/대상과 선택 이유를 자연스럽게 담아 45자 이내로 쓴다. 본문 문단은 구체적이고 반복 없이 구성한다. premium.comparison은 2~4열, 2~5행이며 항목별 실질적 차이를 보여준다. premium.faq는 독자가 궁금해할 서로 다른 질문과 답변 2~4개, checklist는 행동 가능한 사항 3~5개. premium.smartTags는 본문(제목·서론·소제목·문단·요약)에 실제로 등장하는 구체적인 검색어 3~6개와 kind(place 식당/관광지, region 지역, product 제품, brand 브랜드, keyword 일반 키워드)를 정확하게 기록한다. URL, 전화번호, 허위 정보나 단순 홍보 문구는 태그에 넣지 않는다. 실시간 확인한 것처럼 쓰지 말고 확실하지 않은 영업·요금·예약은 방문 전 확인이 필요한 내용으로 구분한다. 실제 검색 출처 URL을 꾸며내지 않는다.';
const normalize=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const kinds=['place','region','product','brand','keyword'] as const;
const clean=(s:unknown,max:number,min=1):s is string=>typeof s==='string'&&s.trim().length>=min&&s.trim().length<=max&&!/[<>]/u.test(s);
const tagName=(s:unknown):s is string=>clean(s,42,2)&&!(/https?:|www\.|[@\n\r]|\d{2,4}[- .]\d{3,4}[- .]\d{4}/iu.test(s));
function bodyText(a:Article){return [a.title,a.description,a.intro,...a.sections.flatMap(s=>[s.heading,...s.paragraphs]),a.summary].join(' ');}
export function groundedSmartTags(a:Article):SmartTag[]{
 const body=normalize(bodyText(a));const found:SmartTag[]=[];const seen=new Set<string>();
 const raw=Array.isArray(a.premium?.smartTags)?a.premium.smartTags:[];
 const add=(name:unknown,kind:unknown)=>{
  if(!tagName(name)||!kinds.includes(kind as SmartTag['kind']))return;
  const n=normalize(name);if(n.length<2||seen.has(n)||!body.includes(n))return;
  seen.add(n);found.push({name:name.trim(),kind:kind as SmartTag['kind']});
 };
 for(const v of raw){if(v&&typeof v==='object')add(v.name,v.kind);}
 for(const t of Array.isArray(a.tags)?a.tags:[])add(t,'keyword');
 return found.slice(0,8);
}
export function tagLink(tag:SmartTag){
 const q=encodeURIComponent(tag.name);
 if(tag.kind==='place'||tag.kind==='region')return {url:'https://map.naver.com/p/search/'+q,label:'지도 검색'};
 if(tag.kind==='product')return {url:'https://search.shopping.naver.com/search/all?query='+q,label:'상품 검색'};
 if(tag.kind==='brand')return {url:'https://search.naver.com/search.naver?query='+q,label:'브랜드 검색'};
 return {url:'/blog?q='+q,label:'관련 글 검색'};
}
export function validatePremiumArticle(article:Article):Article{
 const p=article.premium as PremiumArticle|undefined;
 if(!p||typeof p!=='object'||!p.comparison||!Array.isArray(p.comparison.columns)||p.comparison.columns.length<2||p.comparison.columns.length>4||!p.comparison.columns.every(c=>clean(c,45))||!Array.isArray(p.comparison.rows)||p.comparison.rows.length<2||p.comparison.rows.length>5||!p.comparison.rows.every(r=>Array.isArray(r)&&r.length===p.comparison.columns.length&&r.every(c=>clean(c,240))))throw new Error('고급 블로그 비교표 형식이 올바르지 않습니다.');
 if(!Array.isArray(p.faq)||p.faq.length<2||p.faq.length>4||!p.faq.every(f=>f&&clean(f.question,140)&&clean(f.answer,600,10)))throw new Error('고급 블로그 FAQ 형식이 올바르지 않습니다.');
 if(!Array.isArray(p.checklist)||p.checklist.length<3||p.checklist.length>5||!p.checklist.every(c=>clean(c,200,5)))throw new Error('고급 블로그 체크리스트 형식이 올바르지 않습니다.');
 const smartTags=groundedSmartTags(article);
 if(smartTags.length<3)throw new Error('본문에서 확인할 수 있는 스마트 태그가 3개 미만입니다.');
 const length=[article.intro,...article.sections.flatMap(s=>[s.heading,...s.paragraphs]),article.summary,...p.comparison.rows.flat(),...p.faq.flatMap(f=>[f.question,f.answer]),...p.checklist].join(' ').length;
 if(length<1600||length>5500)throw new Error('고급 블로그 본문 분량이 적절하지 않습니다.');
 return {...article,premium:{comparison:p.comparison,faq:p.faq,checklist:p.checklist,smartTags}};
}
