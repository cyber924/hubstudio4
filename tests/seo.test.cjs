const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.join(__dirname,'..'),modules=new Map();
function load(file){
 const f=path.resolve(root,file);if(modules.has(f))return modules.get(f).exports;
 const m={exports:{}};modules.set(f,m);
 const js=ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','module','exports',js)(s=>s.startsWith('.')?load(path.relative(root,path.resolve(path.dirname(f),s+'.ts'))):require(s),m,m.exports);
 return m.exports;
}
const seo=load('lib/seo.ts'),xml=load('lib/sitemap-xml.ts');
test('theme and pagination canonical match sitemap and UI links',()=>{
 const data=Array.from({length:13},()=>({theme:'food'}));
 const url=seo.listingPath('food',2);
 assert.equal(url,'/blog?theme=food&page=2');
 assert.ok(seo.listingUrls(data).includes(url));
 assert.ok(seo.listingSeo({theme:'food',page:'2'},13).canonical.endsWith(url));
 assert.equal(seo.listingSeo({theme:'food',page:'2'},13).index,true);
 assert.equal(seo.listingSeo({theme:'food',page:'3'},13).index,false);
});
test('search, invalid category, empty category excluded; page one normalized',()=>{
 assert.equal(seo.listingSeo({q:'제주'},1).index,false);
 assert.equal(seo.listingSeo({theme:'bad'},13).index,false);
 assert.equal(seo.listingSeo({theme:'food'},0).index,false);
 assert.equal(seo.listingPath('food',1),'/blog?theme=food');
 assert.equal(seo.listingParams({page:'Infinity'}).page,1);
 assert.equal(seo.listingParams({page:'2.5'}).page,1);
});
test('sitemap XML escapes all entity characters and omits invalid dates',()=>{
 const text=xml.serializeSitemap([{url:'https://hubcloud.co.kr/blog?theme=food&page=2',lastModified:'2026-12-21T00:00:00Z'},{url:'https://hubcloud.co.kr/blog/63',lastModified:'invalid'}]);
 assert.ok(text.includes('/blog?theme=food&amp;page=2'));
 assert.equal((text.match(/<lastmod>/g)||[]).length,1);
 assert.ok(!/&(?!(?:amp|lt|gt|quot|apos);)/.test(text));
});
