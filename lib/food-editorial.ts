// Food editorial profile only. No changes to shared AI calling, image
// storage, publishing schedule, or any other category.
export const FOOD_EDITORIAL_VERSION = 'visit-guide-v1' as const;

export function foodTopicGuidance(theme:string) {
 if(theme!=='food') return '';
 return '\n맛집·카페 주제는 독자의 실제 방문 목적을 중심으로 선정한다. 자료가 뒷받침하는 지역과 메뉴에 가족·부모님·아이·친구·혼밥 등 방문 유형과 좌석·주차·청결·그릴링·분위기 등 실질적 선택 기준 중 관련 있는 요소를 결합한다. 예: 지역과 메뉴, 부모님을 모시고 갈 때 확인할 조건. 주제마다 방문 목적과 선택 기준을 달리하고 기존 제목의 단순 단어 바꾸기를 피한다. 구체적 지역은 사용자 요청 또는 이미지 메타데이터에 근거할 때만 사용하며, 특정 식당명·실제 후기·사진 속 식당을 근거 없이 지어내지 않는다. 정보가 없는 경우 특정 식당 추천을 가장하지 않고 실용적인 선택 가이드로 제목을 제안한다.';
}

export function foodImageGuidance(theme:string) {
 if(theme!=='food') return '';
 return '\n맛집·카페 글은 주제와 직접 관련된 음식·식사 상황·매장 분위기를 설명하는 자산을 우선 선택한다. 서로 다른 관점의 이미지를 골라 편집 품질을 높인다. 생성 이미지나 일반 음식 사진을 특정 식당의 실제 촬영 사진이라고 단정하지 않는다.';
}

export function articleLengthGuide(theme:string,count:number) {
 if(theme!=='food') return {length:'1200~2000자',paragraphs:'2~3개의 충분한 문단',guidance:''};
 return {
   length:'1800~2200자(도입·본문·마무리 합계 약 2000자, 공백 포함, 목표 2000자 이상으로 충실하게)',
   paragraphs:count<=2?'4~5개의 충실한 문단':count===3?'3~4개의 충실한 문단':'2~3개의 충실한 문단',
   guidance:'\n맛집 방문 가이드의 편집 방향: 단순 맛집 나열이나 검색어 반복보다 독자가 식당을 선택할 수 있게 한다. 도입에서 어떤 방문 목적에 적합한 정보인지 설명하고, 본문에서 주제에 관련된 메뉴 특성, 일행의 취향·식사 환경·접근성과 비교 기준, 실제로 방문 전에 확인할 내용을 구체적으로 풀어낸다. 꼭 필요한 조건만 자연스럽게 다루고 주제와 관계없는 조건을 억지로 넣지 않는다. 추천 의견과 확인된 사실을 구분한다. 마지막에는 독자가 선택할 수 있는 실용적인 결론을 제시한다. 실제 방문·시식·고객 후기처럼 꾸미지 말고 AI 분석 기반의 방문 가이드로 작성한다. 실시간 장소 검색이 연결된 상태가 아니므로 검증된 출처 자료 없이 상호명, 주소, 전화, 영업시간, 가격, 직원 그릴링 제공 여부, 주차·입식 여부, 실제 인기·대기 시간·고객 평가를 단정하지 않는다. 지역과 메뉴가 주어진 경우 그에 맞는 선택 가이드를 작성하고, 정확한 업소명이 확인되지 않았다면 특정 업소를 만들어 추천하거나 사진을 실제 식당 사진처럼 설명하지 않는다. 모르는 항목은 독자가 확인할 질문과 방법으로 제공한다. 각 섹션의 문단을 한두 문장으로 끝내지 말고 구체적인 판단 기준과 예를 들어 충분히 설명한다. 같은 내용을 여러 섹션에서 반복하지 말고 읽기 좋은 전문 웹진 문체로 구성한다.'
 };
}

// Food-only serialization guidance. Do not change model, temperature or shared validation.
export function foodImageContract(theme:string,ids:string[]) {
 if(theme!=='food') return '';
 return '\n출력 형식: sections 배열은 정확히 '+ids.length+'개. paragraphs는 비어 있지 않은 문자열 배열, heading과 caption은 문자열이다. 각 섹션의 imageId는 다음 순서대로 정확히 복사하고, ID를 생략하거나 사진 제목으로 바꾸거나 새 ID를 만들지 않는다: '+JSON.stringify(ids)+'. 각 사진의 설명은 그 사진에 맞게 작성한다.';
}
