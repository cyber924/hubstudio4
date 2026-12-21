export type SitemapEntry={url:string;lastModified?:string};
function escapeXml(value:string):string{
 return value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
}
export function serializeSitemap(entries:readonly SitemapEntry[]):string{
 const rows=entries.map(({url,lastModified})=>{const ms=lastModified?Date.parse(lastModified):NaN;return '<url><loc>'+escapeXml(url)+'</loc>'+(Number.isFinite(ms)?'<lastmod>'+new Date(ms).toISOString()+'</lastmod>':'')+'</url>';});
 return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+rows.join('\n')+'\n</urlset>\n';
}
