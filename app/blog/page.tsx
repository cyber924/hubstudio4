import type {Metadata} from 'next';
import {Webzine} from '@/components/webzine';
import {getPublicListing} from '@/lib/store';
import {listingParams,listingSeo,type ListingParams} from '@/lib/seo';
export const dynamic='force-dynamic';
export async function generateMetadata({searchParams}:{searchParams:Promise<ListingParams>}):Promise<Metadata>{
 const params=await searchParams,p=listingParams(params),data=await getPublicListing(p.theme,p.q,p.page),m=listingSeo(params,data.total);
 return {title:m.title,description:m.description,alternates:{canonical:m.canonical},robots:{index:m.index,follow:true},openGraph:{type:'website',url:m.canonical,siteName:'허브클라우드',title:m.title+' | 허브클라우드',description:m.description}};
}
export default async function Page({searchParams}:{searchParams:Promise<ListingParams>}){return <Webzine params={await searchParams}/>;}
