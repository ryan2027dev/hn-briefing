const http=require('http');
const https=require('https');
const port=process.env.PORT||3000;
const SOURCE=(process.env.SOURCE||'v2ex').toLowerCase();
function esc(s){return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function getJSON(url,cb){https.get(url,{headers:{'User-Agent':'hn-briefing/1.0'}},r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>{try{cb(null,JSON.parse(d));}catch(e){cb(e);}});}).on('error',cb);}
function fetchItems(cb){
 if(SOURCE==='v2ex'){
  return getJSON('https://www.v2ex.com/api/topics/hot.json',(err,j)=>{
   if(err)return cb(err);
   const items=(Array.isArray(j)?j:[]).slice(0,30).map(t=>({title:t.title,url:t.url,author:t.member&&t.member.username,points:t.replies,created_at:new Date((t.created||0)*1000).toISOString()}));
   cb(null,'V2EX',items);
  });
 }
 const since=Math.floor(Date.now()/1000)-2*24*60*60;
 getJSON('https://hn.algolia.com/api/v1/search_by_date?tags=story&hitsPerPage=30&numericFilters=created_at_i>'+since,(err,j)=>{
  if(err)return cb(err);
  const items=(j.hits||[]).map(h=>({title:h.title,url:h.url||('https://news.ycombinator.com/item?id='+h.objectID),author:h.author,points:h.points,created_at:h.created_at}));
  cb(null,'HN Algolia',items);
 });
}
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');
 if(u.pathname==='/health'){res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8'});return res.end('ok');}
 if(u.pathname==='/briefing'){
  return fetchItems((err,source,items)=>{
   if(err){res.writeHead(502,{'Content-Type':'application/json'});return res.end(JSON.stringify({error:String(err)}));}
   const updated=new Date().toISOString();
   if(u.searchParams.get('format')==='json'){res.writeHead(200,{'Content-Type':'application/json; charset=utf-8'});return res.end(JSON.stringify({source,updated_at:updated,count:items.length,items},null,2));}
   const lis=items.map(i=>'<li><a href="'+esc(i.url)+'">'+esc(i.title)+'</a> <small>'+esc(i.created_at)+' - '+esc(i.author)+' - '+esc(i.points)+' replies</small></li>').join('\n');
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
   return res.end('<!doctype html><html><head><meta charset="utf-8"><title>'+esc(source)+' Briefing</title></head><body><h1>'+esc(source)+' Briefing</h1><p>Source: '+esc(source)+' - '+items.length+' stories - updated_at: '+updated+'</p><ol>'+lis+'</ol></body></html>');
  });
 }
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
 res.end('<!doctype html><html><head><meta charset="utf-8"><title>Briefing</title></head><body><h1>Briefing ('+esc(SOURCE)+')</h1><ul><li><a href="/health">/health</a></li><li><a href="/briefing">/briefing</a></li></ul></body></html>');
});
server.listen(port,()=>console.log('briefing source='+SOURCE+' listening on '+port));
