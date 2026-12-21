import {permanentRedirect} from 'next/navigation';
import {Webzine} from '@/components/webzine';
import {listingParams,listingPath,type ListingParams} from '@/lib/seo';
import {ORIGIN} from '@/lib/config';
export const dynamic='force-dynamic';
export const metadata={alternates:{canonical:'/'}};
export default async function Page({searchParams}:{searchParams:Promise<ListingParams>}){const params=await searchParams,p=listingParams(params);if(params.theme!==undefined||params.q!==undefined||params.page!==undefined)permanentRedirect(listingPath(p.theme,p.page,p.q));return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify({"@context":"https://schema.org","@type":"WebSite","name":"HUB CLOUD","url":ORIGIN+'/'}).replace(/</g,'\\u003c')}} /><Webzine params={params} home/></>;}
