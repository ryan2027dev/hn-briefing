const http = require('http');
const https = require('https');
const port = process.env.PORT || 3000;
function esc(s){return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function fetchHN(cb){
  const since = Math.floor(Date.now()/1000) - 2*24*60*60;
  const url = 'https://hn.algolia.com/api/v1/search_by_date?tags=story&hitsPerPage=30&numericFilters=created_at_i>' + since;
  https.get(url, {headers:{'User-Agent':'hn-briefing/1.0'}}, (r)=>{
    let d=''; r.on('data',c=>d+=c); r.on('end',()=>{
      try{ const j=JSON.parse(d); cb(null, j.hits||[]); }catch(e){ cb(e); }
    });
  }).on('error', cb);
}
const server = http.createServer((req,res)=>{
  const u = new URL(req.url, 'http://localhost');
  if(u.pathname === '/health'){
    res.writeHead(200, {'Content-Type':'text/plain; charset=utf-8'});
    return res.end('ok');
  }
  if(u.pathname === '/briefing'){
    return fetchHN((err,hits)=>{
      if(err){ res.writeHead(502, {'Content-Type':'application/json'}); return res.end(JSON.stringify({error:String(err)})); }
      const items = hits.map(h=>({title:h.title, url:h.url || ('https://news.ycombinator.com/item?id='+h.objectID), author:h.author, points:h.points, created_at:h.created_at}));
      if(u.searchParams.get('format') === 'json'){
        res.writeHead(200, {'Content-Type':'application/json; charset=utf-8'});
        return res.end(JSON.stringify({source:'HN Algolia', range:'last 2 days', count:items.length, items}, null, 2));
      }
      const lis = items.map(i=>'<li><a href="'+esc(i.url)+'">'+esc(i.title)+'</a> <small>'+esc(i.created_at)+' - '+esc(i.author)+' - '+esc(i.points)+' points</small></li>').join('\n');
      res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'});
      return res.end('<!doctype html><html><head><meta charset="utf-8"><title>HN Briefing</title></head><body><h1>HN Briefing - last 2 days</h1><p>Source: HN Algolia - '+items.length+' stories</p><ol>'+lis+'</ol></body></html>');
    });
  }
  res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'});
  res.end('<!doctype html><html><head><meta charset="utf-8"><title>HN Briefing</title></head><body><h1>HN Briefing</h1><ul><li><a href="/health">/health</a></li><li><a href="/briefing">/briefing</a></li><li><a href="/briefing?format=json">/briefing?format=json</a></li></ul></body></html>');
});
server.listen(port, ()=>console.log('hn-briefing listening on '+port));
