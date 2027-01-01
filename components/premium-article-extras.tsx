import './premium-article-extras.css';
import type {Article} from '@/lib/types';
import {groundedSmartTags,tagLink} from '@/lib/premium-editorial';
import {restaurantSearchForSection,restaurantMapSearchUrl} from '@/lib/restaurant-smart-links';
export function ArticleSmartTags({article,theme}:{article:Article;theme:string}){
 const tags=groundedSmartTags(article).map(tag=>({...tag,...tagLink(tag)}));
 const places=theme==='food'?article.sections.flatMap(s=>{const place=restaurantSearchForSection(s.heading,s.paragraphs);return place?[{name:place.name,kind:'place' as const,url:restaurantMapSearchUrl(place.query),label:'지도 검색'}]:[];}):[];
 const unique=[...new Map([...tags,...places].map(tag=>[tag.name.normalize('NFKC').replace(/\s+/g,'').toLowerCase(),tag])).values()].slice(0,10);
 if(!unique.length)return null;
 return <aside className="article-smart-panel" data-milo-smart-ignore="" aria-label="스마트 태그"><h2>스마트 태그</h2><div className="article-smart-list">{unique.map(tag=><span key={tag.name} className="milo-smart-tag" role="group" aria-label={tag.name+' 관련 검색'}><span className="milo-smart-tag-name">{tag.name}</span><a href={tag.url} {...(tag.url.startsWith('https:')?{target:'_blank',rel:'noopener noreferrer'}:{})}>{tag.label}</a></span>)}</div><small>지도·상품 검색 결과와 실제 이용 조건은 확인 후 이용해 주세요.</small></aside>;
}
export function PremiumArticleExtras({article}:{article:Article}){
 const p=article.premium;if(!p||!Array.isArray(p.comparison?.columns)||!Array.isArray(p.comparison?.rows)||!Array.isArray(p.faq)||!Array.isArray(p.checklist))return null;
 return <div className="premium-editorial-extras" data-milo-smart-ignore="">
  <section><h2>한눈에 비교하기</h2><div className="premium-table-scroll" tabIndex={0} role="region" aria-label="비교표"><table><thead><tr>{p.comparison.columns.map((c,i)=><th key={i} scope="col">{c}</th>)}</tr></thead><tbody>{p.comparison.rows.map((r,i)=><tr key={i}>{r.map((c,j)=><td key={j}>{c}</td>)}</tr>)}</tbody></table></div></section>
  <section><h2>이용 전 체크리스트</h2><ul className="premium-checklist">{p.checklist.map((c,i)=><li key={i}>{c}</li>)}</ul></section>
  <section><h2>자주 묻는 질문</h2>{p.faq.map((f,i)=><details key={i}><summary>{f.question}</summary><p>{f.answer}</p></details>)}</section>
 </div>;
}
