// Food editorial profile only. No changes to shared AI calling, image
// storage, publishing schedule, or any other category.
export const FOOD_EDITORIAL_VERSION = 'visit-guide-v1' as const;

export function foodTopicGuidance(theme:string) {
 if(theme!=='food') return '';
 return '\n맛집·카페 주제는 독자의 실제 방문 목적을 중심으로 선정한다. 자료가 뒷받침하는 지역과 메뉴에 가족·부모님·아이·친구·혼밥 등 방문 유형과 좌석·주차·청결·그릴링·분위기 등 실질적 선택 기준 중 관련 있는 요소를 결합한다. 예: 지역과 메뉴, 부모님을 모시고 갈 때 확인할 조건. 주제마다 방문 목적과 선택 기준을 달리하고 기존 제목의 단순 단어 바꾸기를 피한다. 지역과 메뉴가 명시된 맛집 추천 요청은 일반 선택 가이드보다 실제 상호가 있는 구체적인 추천 기사 주제를 우선 제안한다. 이미지와 식당 추천은 독립적으로 판단하고 사진은 주제에 대한 참고 자료로만 사용한다. 존재하지 않는 상호나 실제 경험·후기를 꾸며내지 않는다.';
}

export function foodImageGuidance(theme:string) {
 if(theme!=='food') return '';
 return '\n맛집·카페 글은 주제와 직접 관련된 음식·식사 상황·매장 분위기를 설명하는 자산을 우선 선택한다. 서로 다른 관점의 이미지를 골라 편집 품질을 높인다. 생성 이미지나 일반 음식 사진을 특정 식당의 실제 촬영 사진이라고 단정하지 않는다.';
}

export function articleLengthGuide(theme:string,count:number) {
 if(theme!=='food') return {length:'1200~2000자',paragraphs:'2~3개의 충분한 문단',guidance:''};
 return {
   length:'1800~2200자(도입·본문·마무리 합계 약 2000자, 공백 포함, 2000자를 중심으로 간결하고 충실하게)',
   paragraphs:count<=2?'4~5개의 충실한 문단':count===3?'3개의 충실한 문단':'2~3개의 충실한 문단',
   guidance:'\n맛집 방문 가이드의 편집 방향: 먼저 이미지나 별도 DB에 구애받지 않고 지역, 메뉴, 일행의 취향과 방문 목적을 종합해 모델이 알고 있는 실제 식당·카페 후보를 자연스럽게 추천한다. 지역 맛집 추천이라면 일반적인 선택 요령만 나열하지 말고 서로 다른 실제 상호를 가진 식당을 추천하며, 각 식당의 정확한 상호와 지점명을 가능한 범위에서 섹션 heading에 그대로 표시한다. 예를 들어 세 섹션이라면 일반적으로 세 곳의 추천 후보를 정리한다. 식당별 주요 메뉴, 알려진 위치와 특징, 부모님이나 가족에게 추천하는 이유, 확인이 필요한 좌석·주차·직원 그릴링·운영시간·가격 등을 구체적으로 설명한다. 꼭 필요한 조건만 자연스럽게 다루고 주제와 관계없는 조건을 억지로 넣지 않는다. 모델이 알고 있는 상호는 추천 후보로 제시하되 실제 최신 영업 상태나 서비스가 검증된 것으로 표현하지 않는다. 정확한 세부 사항을 확신할 수 없으면 추정값 대신 방문 전 확인할 항목을 명시한다. 추가 요청에 출처가 있는 확인 자료가 제공되면 이를 보충 정보로 활용한다. 사진은 추천 업소의 실제 촬영 사진이 아닌 주제 참고 이미지로 간주하고 캡션은 실제 이미지에 맞게 쓴다. 실제 방문·시식·고객 후기처럼 꾸미지 않고 AI 분석 기반 추천으로 작성한다. 존재하지 않는 상호나 URL은 만들어내지 않는다. 추천된 식당별 차이를 분명하게 설명하고, 도입과 결론에서 어떤 일행에게 어떤 후보가 맞는지 자연스럽게 정리한다. 공백 포함 2000자 안팎으로 중복 없이 읽기 좋은 전문 웹진 문체로 구성한다.'
 };
}

// Food-only serialization guidance. Do not change model, temperature or shared validation.
export function foodImageContract(theme:string,ids:string[]) {
 if(theme!=='food') return '';
 return '\n출력 형식: sections 배열은 정확히 '+ids.length+'개. paragraphs는 비어 있지 않은 문자열 배열, heading과 caption은 문자열이다. 각 섹션의 imageId는 다음 순서대로 정확히 복사하고, ID를 생략하거나 사진 제목으로 바꾸거나 새 ID를 만들지 않는다: '+JSON.stringify(ids)+'. 각 사진의 설명은 그 사진에 맞게 작성한다.';
}
