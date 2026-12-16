// Independent restaurant reference registry. It is never sent to the AI model.
import type { Article } from './types';
export type RestaurantProfile = {
 id:string; name:string; aliases:string[]; address:string; phone:string; hours:string;
 menu:string[]; highlight:string; sourceName:string; sourceUrl:string; checkedAt:string;
};
export const RESTAURANTS: readonly RestaurantProfile[] = [
 {id:'jeju-suksungdo-aewol',name:'숙성도 애월점',aliases:['숙성도 애월점','숙성도 애월'],address:'제주 제주시 애월읍 애월로1길 24-16',phone:'064-799-4231',hours:'매일 11:30–22:00',menu:['숙성 뼈등심','숙성 뼈목살','숙성 삼겹살'],highlight:'숙성육과 직원 구이 서비스 후기가 있는 가족 식사 후보입니다. 좌석·주차·그릴링은 방문 전 확인하세요.',sourceName:'테이블링 매장 안내',sourceUrl:'https://www.tabling.co.kr/place/677cd23666de5f0698894c68',checkedAt:'2026-12-17'},
 {id:'jeju-goijeong-aewol',name:'고이정',aliases:['고이정 애월본점','고이정 애월','고이정 보리짚불구이','고이정'],address:'제주 제주시 애월읍 애월로 6, A동 1층',phone:'064-799-0401',hours:'11:00–24:00 (주문 마감 23:00)',menu:['흑돼지 근고기','숙성 가브리살','김치찌개'],highlight:'짚불 초벌 구이와 한담해변 산책을 함께 즐기기 좋은 후보입니다. 좌석·주차 조건을 확인하세요.',sourceName:'한국관광공사·공개 매장 정보',sourceUrl:'https://korean.visitkorea.or.kr/detail/ms_detail.do?cotid=97dd7faf-bedb-4c98-b324-cd5d31aacc5d',checkedAt:'2026-12-17'},
 {id:'jeju-childonga-yusuam',name:'칠돈가 유수암점',aliases:['칠돈가 유수암점','칠돈가 새별오름점','칠돈가 애월점','칠돈가 애월직영점'],address:'제주 제주시 애월읍 유수암평화5길 8',phone:'0507-1440-1578',hours:'13:00–22:00 (주문 마감 21:00)',menu:['흑돼지 근고기','흑돼지 통오겹살','흑돼지 목살'],highlight:'새별오름·평화로 쪽 제주 서부 여행 중 들르기 좋은 후보입니다. 휴무일과 구이 서비스를 확인하세요.',sourceName:'다이닝코드 매장 안내',sourceUrl:'https://www.diningcode.com/profile.php?rid=edm28acumXS0',checkedAt:'2026-12-17'},
];
const normalize=(value:string)=>value.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
export function matchRestaurants(article:Article):RestaurantProfile[]{
 // Match the finished article, not the prompt. Only explicit names in headings,
 // in the correct geographic context; no generic-category or fuzzy match.
 const context=normalize([article.title,article.intro,...article.sections.map(s=>s.heading)].join(' '));
 if(!context.includes('애월')&&!context.includes('유수암')&&!context.includes('새별오름'))return [];
 const headings=article.sections.map(s=>normalize(s.heading));
 return RESTAURANTS.filter(r=>r.aliases.some(alias=>headings.some(h=>h.includes(normalize(alias)))));
}
export function getRestaurant(id:string){return RESTAURANTS.find(r=>r.id===id);}
