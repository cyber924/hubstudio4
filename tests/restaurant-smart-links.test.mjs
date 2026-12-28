import test from 'node:test';
import assert from 'node:assert/strict';
import {restaurantSearchForSection as find,restaurantMapSearchUrl} from '../lib/restaurant-smart-links.ts';
test('finds restaurant names in real-style quoted headings and searches with region',()=>{
 const x=find("판교 '플랩잭팬트리 백현점' - 푸짐한 팬케이크와 가족 친화적 분위기",['판교 백현동 카페거리 근처에 위치한 플랩잭팬트리 백현점은 브런치 메뉴가 있습니다.']);
 assert.deepEqual(x,{name:'플랩잭팬트리 백현점',query:'판교 플랩잭팬트리 백현점'});
 assert.equal(restaurantMapSearchUrl(x.query),'https://map.naver.com/p/search/'+encodeURIComponent(x.query));
});
test('works with named venues including branches and headings with separators',()=>{
 assert.equal(find('숙성도 애월점 | 숙성 흑돼지와 편안한 그릴링',['숙성도 애월점은 흑돼지 식당입니다.'])?.name,'숙성도 애월점');
 assert.equal(find('고이정 | 보리짚불 초벌과 한담해변 여행 동선',['고이정은 흑돼지 맛집입니다.'])?.name,'고이정');
 assert.equal(find('칠돈가 유수암점(새별오름점) | 두툼한 근고기',['칠돈가 유수암점은 고기 메뉴가 있습니다.'])?.name,'칠돈가 유수암점');
 assert.equal(find("과천 '마이알레' - 식물원 분위기의 힐링 가든 브런치",['과천에 위치한 마이알레는 온실 카페입니다.'])?.query,'과천 마이알레');
 assert.equal(find("김포 '뱀부15-8' - 대형 식물원 카페",['김포에 위치한 뱀부15-8은 브런치 카페입니다.'])?.name,'뱀부15-8');
});
test('does not invent a venue from a generic heading or absent business',()=>{
 assert.equal(find('아이와 함께하는 카페 선택 가이드',['가족이 카페에서 편하게 식사할 수 있는지 살펴보세요.']),null);
 assert.equal(find("제주 '없는식당' - 맛집",['이 글은 제주에서 카페를 선택하는 방법을 소개합니다.']),null);
 assert.equal(find('방문 전 확인 사항 | 좌석과 주차',['방문 전 확인 사항으로 주차와 매장을 확인합니다.']),null);
 assert.equal(find('맛집 추천 | 가족 식사',['맛집 추천 전에 가족 식사 메뉴를 확인하세요.']),null);
});
