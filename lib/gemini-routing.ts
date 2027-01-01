// Free quota is reserved for the site's public scheduled editorial workflow.
type Tier = 'free' | 'paid';
export function geminiKeys(fallbackKey?: string) {
  const valid = (s?: string) => {const k=s?.trim();return k && !['YOUR_GEMINI_API_KEY','MY_GEMINI_API_KEY'].includes(k) ? k : undefined;};
  const paid = valid(process.env.GEMINI_API_KEY) || valid(fallbackKey);
  const free = valid(process.env.GEMINI_FREE_KEY);
  return {paid, free: free && free !== paid ? free : undefined};
}
export function geminiStatus() { const {paid,free}=geminiKeys();return {freeConfigured:!!free,paidConfigured:!!paid}; }
export function isQuotaError(error: unknown) {
  const e=error as {status?:unknown;code?:unknown;statusCode?:unknown;cause?:{status?:unknown;code?:unknown};response?:{status?:unknown};message?:unknown};
  return [e?.status,e?.code,e?.statusCode,e?.cause?.status,e?.cause?.code,e?.response?.status].some(x=>x===429||x==='429'||x==='RESOURCE_EXHAUSTED') || /RESOURCE_EXHAUSTED|quota exceeded|rate limit exceeded/i.test(typeof e?.message==='string'?e.message:'');
}
// Only the automatic free-first workflow can fail over on temporary availability errors.
export function isFreeUnavailable(error:unknown){
 const e=error as {status?:unknown;statusCode?:unknown;code?:unknown;name?:unknown;cause?:{code?:unknown};response?:{status?:unknown}};
 return isQuotaError(error)||[e?.status,e?.statusCode,e?.response?.status].some(x=>[408,500,502,503,504].includes(Number(x)))||e?.name==='TimeoutError'||e?.name==='AbortError'||['ECONNRESET','ETIMEDOUT','EAI_AGAIN','ENOTFOUND','UND_ERR_CONNECT_TIMEOUT','UND_ERR_SOCKET'].includes(String(e?.cause?.code||e?.code||''));
}
let freeCooldownUntil=0;
function logUsage(site:string,tier:Tier,ok:boolean,fallback:boolean,result?:unknown) {
 const u=(result as {usageMetadata?:{promptTokenCount?:number;candidatesTokenCount?:number;totalTokenCount?:number}}|undefined)?.usageMetadata;
 const number=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
 console.info('GEMINI_ROUTE_USAGE',JSON.stringify({site,day:new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date()),tier,ok,fallback,inputTokens:number(u?.promptTokenCount),outputTokens:number(u?.candidatesTokenCount),totalTokens:number(u?.totalTokenCount)}));
}
export async function routeGemini<T>(site:string,freeFirst:boolean,invoke:(key:string)=>Promise<T>,fallbackKey?:string):Promise<T>{
 const {paid,free}=geminiKeys(fallbackKey);
 const attempt=async(tier:Tier,key:string,fallback=false)=>{try{const result=await invoke(key);logUsage(site,tier,true,fallback,result);return result;}catch(e){logUsage(site,tier,false,fallback);throw e;}};
 if(freeFirst&&free&&Date.now()>=freeCooldownUntil){
  try{return await attempt('free',free);}catch(e){if(!isFreeUnavailable(e)||!paid)throw e;freeCooldownUntil=Date.now()+60000;return attempt('paid',paid,true);}
 }
 if(paid)return attempt('paid',paid,!!(freeFirst&&free&&Date.now()<freeCooldownUntil));
 if(freeFirst&&free)return attempt('free',free);
 throw Object.assign(new Error('Gemini 서버 키를 확인해 주세요.'),{status:503,code:'GEMINI_API_KEY_MISSING'});
}
