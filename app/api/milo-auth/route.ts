import {NextResponse} from 'next/server';
import {sameOrigin} from '@/lib/request';
export async function POST(req:Request){
 if(!sameOrigin(req))return NextResponse.json({error:'요청 출처를 확인해주세요.'},{status:403});
 const key=process.env.POUND_FIREBASE_AUTH_KEY;if(!key)return NextResponse.json({error:'관제센터 로그인 연결 설정을 확인해주세요.'},{status:503});
 try{
  const body=await req.json();if(typeof body.password!=='string'||body.password.length<1||body.password.length>256)return NextResponse.json({error:'관리자 비밀번호를 확인해주세요.'},{status:400});
  const response=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(key),{method:'POST',headers:{'Content-Type':'application/json','Referer':'https://hubcloud.co.kr/'},body:JSON.stringify({email:'cyber924@naver.com',password:body.password,returnSecureToken:true}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
  const data=await response.json().catch(()=>null);
  if(!response.ok||!data?.idToken)return NextResponse.json({error:response.status===429?'로그인 시도가 많습니다. 잠시 후 다시 시도해주세요.':'관리자 비밀번호 또는 로그인 연결 설정을 확인해주세요.'},{status:response.status===429?429:401,headers:{'Cache-Control':'no-store'}});
  return NextResponse.json({idToken:data.idToken,expiresIn:data.expiresIn},{headers:{'Cache-Control':'no-store'}});
 }catch{return NextResponse.json({error:'관리자 로그인 연결을 확인해주세요.'},{status:502,headers:{'Cache-Control':'no-store'}});}
}
