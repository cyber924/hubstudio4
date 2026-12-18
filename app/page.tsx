import {Webzine} from '@/components/webzine';
export const dynamic='force-dynamic';
export const metadata={alternates:{canonical:'/'}};
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify({"@context":"https://schema.org","@type":"WebSite","name":"HUB CLOUD","url":"https://hubcloud.co.kr/"})}} /><Webzine params={await searchParams} home/></>;}
