'use client';
import React,{useEffect,useRef,useState} from 'react';
export default function VoiceCommand({onText,disabled=false}:{onText:(text:string)=>void;disabled?:boolean}){
 const [active,setActive]=useState(false),[error,setError]=useState('');const recognition=useRef<any>(null),cb=useRef(onText);cb.current=onText;
 useEffect(()=>()=>{if(recognition.current){recognition.current.onresult=null;recognition.current.onend=null;recognition.current.abort();}},[]);
 function toggle(){if(active){recognition.current?.stop();return;}const C=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition;if(!C){setError('이 브라우저는 음성 인식을 지원하지 않습니다.');return;}const r=new C();recognition.current=r;r.lang='ko-KR';r.interimResults=false;r.continuous=false;r.onstart=()=>setActive(true);r.onend=()=>setActive(false);r.onerror=(e:any)=>{setActive(false);setError(e.error==='not-allowed'?'마이크 사용 권한을 허용해주세요.':e.error==='no-speech'?'음성이 들리지 않았습니다. 다시 시도해주세요.':'음성을 인식하지 못했습니다. 다시 시도해주세요.');};r.onresult=(e:any)=>{const text=Array.from(e.results as any[]).map((x:any)=>x[0]?.transcript||'').join(' ').trim();if(text)cb.current(text);};setError('');try{r.start();}catch{setError('마이크를 시작하지 못했습니다.');}}
 return <span className="inline-flex flex-col gap-1"><button type="button" disabled={disabled} onClick={toggle} aria-pressed={active} aria-label={active?'음성 입력 종료':'음성 명령'} className="rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-50">{active?'듣는 중 · 종료':'🎙 음성 명령'}</button>{error&&<span role="alert" className="text-xs text-red-500">{error}</span>}</span>;
}
