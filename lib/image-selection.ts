import type {ImageAsset} from './types';

export function validateImageSelection(value:unknown,images:ImageAsset[],count:number):string[]{
 if(!Array.isArray(value)||value.length!==count||!value.every(id=>typeof id==='string'))
  throw new Error('이미지를 '+count+'개 선택해 주세요. 이미지허브에서 직접 선택한 뒤 다시 시도할 수 있습니다.');
 const ids=value as string[];
 const available=new Set(images.map(image=>image.id));
 if(new Set(ids).size!==count||ids.some(id=>!available.has(id)))
  throw new Error('중복되거나 사용할 수 없는 이미지가 선택되었습니다. 공개 이미지를 다시 선택해 주세요.');
 return ids;
}

// Use only existing public catalog IDs when the model returns an incomplete selection.
export function fallbackImageSelection(value:unknown,images:ImageAsset[],count:number,topic:string):string[]{
 const available=new Map(images.map(image=>[image.id,image]));
 const selected=Array.isArray(value)?Array.from(new Set(value.filter((id):id is string=>typeof id==='string'&&available.has(id)))).slice(0,count):[];
 const words=topic.toLowerCase().split(/[^가-힣a-z0-9]+/i).filter(word=>word.length>=2);
 const ranked=images.map((image,index)=>{const text=(image.title+' '+image.tags.join(' ')+' '+image.prompt).toLowerCase();return {image,index,score:words.reduce((n,word)=>n+(text.includes(word)?1:0),0)};}).sort((a,b)=>b.score-a.score||a.index-b.index);
 for(const {image} of ranked){if(selected.length>=count)break;if(!selected.includes(image.id))selected.push(image.id);}
 return validateImageSelection(selected,images,count);
}
