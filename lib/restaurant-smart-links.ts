// Extract only a venue explicitly named in a food article's section.
// A map search is a navigation aid, not a verification of the business.
export type RestaurantSearch = {name:string;query:string};
const contextWords=/(식당|맛집|카페|브런치|레스토랑|음식점|매장|가게|고깃집|고기집|베이커리|식사|주점|다이닝|주차|예약|메뉴|요리)/u;
const generic=/(^|\s)(?:추천|가이드|방문|정리|요약|선택|소개|특징|정보|주의사항|체크리스트|결론|이용\s*팁|식당|맛집|카페|브런치|식사|음식|여행|분위기|인테리어|주차|메뉴|예약)(?:\s|$)/u;
const skipHeading=/^(?:도입|마무리|결론|요약|방문\s*(?:팁|가이드)|자주\s*묻는\s*질문)$/u;
export function restaurantSearchForSection(heading:string,paragraphs:string[]):RestaurantSearch|null {
 if(typeof heading!=='string'||!Array.isArray(paragraphs))return null;
 const title=heading.replace(/^\s*(?:제?\s*\d+\s*[.)·:：]|[①-⑳])\s*/u,'').trim();
 if(!title||skipHeading.test(title))return null;
 const content=paragraphs.filter((p):p is string=>typeof p==='string').join(' ');
 if(!contextWords.test(content))return null;
 let name='', region='';
 const labelled=title.match(/^(?:식당명|상호명|업체명|카페명)\s*[:：]\s*([^|｜\n]+)/u);
 const quoted=title.match(/['‘“「『]([^'’”」』\n]{2,40})['’”」』]/u);
 if(labelled)name=labelled[1].trim();
 else if(quoted){
  name=quoted[1].trim();
  const prefix=title.slice(0,quoted.index).trim();
  if(/^[가-힣]{2,8}$/u.test(prefix)&&content.includes(prefix)&&!generic.test(prefix))region=prefix;
 } else {
  const separated=title.match(/^(.{2,40}?)\s*(?:[|｜]|\s[-–—]\s)/u);
  if(!separated)return null;
  name=separated[1].trim();
 }
 name=name.replace(/\s*\([^()]{1,30}\)\s*$/u,'').trim();
 if(name.length<2||name.length>36||/[<>\[\]{}\n\r]|https?:|www\./iu.test(name)||generic.test(name))return null;
 // Matching the written name in the section prevents making up businesses.
 const compact=(s:string)=>s.normalize('NFKC').replace(/\s+/g,'').toLowerCase();
 if(!compact(content).includes(compact(name)))return null;
 const query=region&&!compact(name).includes(compact(region))?region+' '+name:name;
 return {name,query};
}
export function restaurantMapSearchUrl(query:string){
 return 'https://map.naver.com/p/search/'+encodeURIComponent(query);
}
