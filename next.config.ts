import type {NextConfig} from 'next';
const config:NextConfig={
  poweredByHeader:false,
  async redirects(){
    return ['hubstudio4.vercel.app','www.hubcloud.co.kr'].map(host=>({source:'/:path*',has:[{type:'host' as const,value:host}],destination:'https://hubcloud.co.kr/:path*',permanent:true}));
  },
};
export default config;
