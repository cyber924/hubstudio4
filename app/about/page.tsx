import Link from 'next/link';
import {latestPublicPosts} from '@/lib/public-intro';
export const dynamic='force-dynamic';
export const metadata={title:'서비스 소개',description:'허브클라우드의 공개 웹진과 콘텐츠 제작 서비스를 소개합니다.',alternates:{canonical:'/about'}};
export default async function AboutPage(){
 const latest=await latestPublicPosts().catch(()=>null);
 return <main style={{maxWidth:1040,margin:'0 auto',padding:'56px 24px',lineHeight:1.8}}>
  <p>HUB CLOUD · 서비스 소개</p><h1>허브클라우드</h1>
  <p>허브클라우드는 여행, 맛집, 생활과 취향을 주제로 이야기를 전하는 공개 웹진입니다. 이미지와 글을 함께 살펴보고 관심 있는 주제의 콘텐츠를 읽을 수 있습니다.</p>
  <h2>서비스 이용하기</h2><p>공개 웹진에서 글을 읽고, 제작 스튜디오에서 콘텐츠를 만들며 마일로 에이전트를 이용할 수 있습니다. 제작과 관리 기능은 로그인 등 필요한 이용 조건이 적용됩니다.</p>
  <p><Link href="/blog">공개 웹진</Link> · <Link href="/studio">제작 스튜디오</Link> · <Link href="/agent">마일로 에이전트</Link></p>
  <h2>최근 공개 기사</h2>{latest===null?<p>최근 글을 일시적으로 불러올 수 없습니다.</p>:latest.length?<ul>{latest.map(p=><li key={p.id}><Link href={'/blog/'+p.id}>{p.title}</Link></li>)}</ul>:<p>공개된 기사가 없습니다.</p>}
  <p>AI가 생성한 정보는 오류가 있을 수 있으므로 중요한 내용은 원자료를 확인해 주세요.</p>
 </main>;
}
