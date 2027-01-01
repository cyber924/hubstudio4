// Deterministic Korean-calendar rotation: two distinct themes per scheduled day.
const pairs = [['travel','food'],['food','life'],['life','travel']] as const;
export function dailyThemes(day:string):readonly string[] {
 const date=Date.parse(day+'T00:00:00Z');
 if(!Number.isFinite(date)||new Date(date).toISOString().slice(0,10)!==day)return [];
 return pairs[((Math.floor(date/86400000)%3)+3)%3];
}
// Legacy automatic slots outside the new rotation stay saved as unscheduled drafts.
export function excludedDailySlot(day:string|undefined,theme:string){
 const themes=day?dailyThemes(day):[];
 return themes.length>0&&!themes.includes(theme);
}
const compact=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
function grams(s:string){return new Set(Array.from({length:Math.max(0,s.length-1)},(_,i)=>s.slice(i,i+2)));}
export function distinctDailyTitle(title:string,previous:string[]){
 const a=compact(title);if(a.length<4)return false;
 const aa=grams(a);
 return !previous.some(p=>{const b=compact(p);if(!b)return false;if(a===b)return true;const bb=grams(b);let common=0;for(const g of aa)if(bb.has(g))common++;return 2*common/(aa.size+bb.size)>=0.78;});
}
