import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyThemes,excludedDailySlot,distinctDailyTitle} from '../lib/daily-editorial.ts';
import {groundedSmartTags,tagLink,validatePremiumArticle} from '../lib/premium-editorial.ts';
import {isFreeUnavailable,routeGemini} from '../lib/gemini-routing.ts';
test('2 non-overlapping slots per Korean calendar day, all three themes twice per three-day cycle',()=>{
 const dates=['2027-01-02','2027-01-03','2027-01-04'];
 const pairs=dates.map(dailyThemes);
 for(const pair of pairs)assert.equal(new Set(pair).size,2);
 for(const theme of ['travel','food','life'])assert.equal(pairs.flat().filter(t=>t===theme).length,2);
 for(const d of dates)for(const theme of ['travel','food','life'])assert.equal(excludedDailySlot(d,theme),!dailyThemes(d).includes(theme));
 assert.equal(excludedDailySlot(undefined,'product'),false);
 assert.equal(excludedDailySlot('2027-02-31','product'),false);
});
test('daily duplicate filter rejects exact and nearly identical titles',()=>{
 assert.equal(distinctDailyTitle('제주 여행, 겨울 바다 산책 코스',['제주 여행 겨울 바다 산책 코스']),false);
 assert.equal(distinctDailyTitle('강릉 커피 거리 걷기',['제주 여행 겨울 바다 산책 코스']),true);
});
const article={title:'제주 애월 여행, 겨울 바다 산책',description:'제주 애월 해변 안내',intro:'방문 전 기상 조건을 살피고 산책 코스와 숙성도 애월점 방문을 계획하세요.',sections:[{heading:'숙성도 애월점',paragraphs:['숙성도 애월점의 예약 조건을 확인하고 제주 애월 산책 코스를 선택하세요.'.repeat(45)],imageId:'one',caption:'참고 사진'},{heading:'겨울 바다',paragraphs:['바람을 확인하세요.'],imageId:'two',caption:'참고 사진'}],summary:'기상 조건과 예약 여부를 확인하세요.',tags:['제주','산책 코스','허위 상호'],premium:{comparison:{columns:['구분','확인'],rows:[['산책','기상'],['식사','예약']]},faq:[{question:'어디로 갈까요?',answer:'바람과 기상 조건을 확인한 후 이동하세요.'},{question:'예약이 필요한가요?',answer:'실시간 영업 여부와 예약 조건을 매장에 확인하세요.'}],checklist:['기상 예보 확인하기','식당 예약 여부 확인하기','편한 신발 준비하기'],smartTags:[{name:'숙성도 애월점',kind:'place'},{name:'제주',kind:'region'},{name:'산책 코스',kind:'keyword'},{name:'허위 상호',kind:'place'},{name:'https://evil.test',kind:'brand'},{name:'제주',kind:'region'}]}};
test('premium validates complete editorial structure and removes ungrounded and duplicate smart tags',()=>{
 const a=validatePremiumArticle(article);
 assert.equal(a.premium.smartTags.length,3);
 assert.equal(a.premium.smartTags[0].name,'숙성도 애월점');
 assert.match(tagLink(a.premium.smartTags[0]).url,/^https:\/\/map.naver.com\/p\/search\//);
 assert.equal(tagLink({name:'스마트폰',kind:'product'}).label,'상품 검색');
 assert.equal(tagLink({name:'제주',kind:'keyword'}).url,'/blog?q='+encodeURIComponent('제주'));
 assert.equal(groundedSmartTags({...article,premium:undefined}).length,2);
 assert.throws(()=>validatePremiumArticle({...article,premium:{...article.premium,faq:[]}}),/FAQ/);
 assert.throws(()=>validatePremiumArticle({...article,premium:{...article.premium,comparison:{columns:['A','B'],rows:[['A'],['B']]}}}),/비교표/);
});
test('free-first uses free and falls back to paid only for quota or temporary availability; paid workflow untouched',async()=>{
 assert.equal(isFreeUnavailable({status:429}),true);
 assert.equal(isFreeUnavailable({status:503}),true);
 assert.equal(isFreeUnavailable({name:'TimeoutError'}),true);
 assert.equal(isFreeUnavailable({status:400}),false);
 assert.equal(isFreeUnavailable({status:401}),false);
 const before={free:process.env.GEMINI_FREE_KEY,paid:process.env.GEMINI_API_KEY};
 process.env.GEMINI_FREE_KEY='test-free';process.env.GEMINI_API_KEY='test-paid';
 try{
  const calls=[];
  assert.equal(await routeGemini('test',true,async key=>{calls.push(key);return 'ok';}),'ok');
  assert.deepEqual(calls,['test-free']);
  await assert.rejects(()=>routeGemini('test',true,async key=>{assert.equal(key,'test-free');throw Object.assign(Error('bad request'),{status:400});}),/bad request/);
  calls.length=0;
  assert.equal(await routeGemini('test',true,async key=>{calls.push(key);if(key==='test-free')throw Object.assign(Error('quota'),{status:429});return 'ok';}),'ok');
  assert.deepEqual(calls,['test-free','test-paid']);
  assert.equal(await routeGemini('test',false,async key=>key),'test-paid');
 }finally{for(const [env,key] of [['GEMINI_FREE_KEY',before.free],['GEMINI_API_KEY',before.paid]]){if(key===undefined)delete process.env[env];else process.env[env]=key;}}
});
