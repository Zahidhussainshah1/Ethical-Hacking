/* BitCops Studio - Research: keywords, competitors, outliers */
(function(){
const root = () => BC.$('#tab-research');
let sub = 'keywords';
let lastKw = null;

function shell(){
  root().innerHTML = `<div class="subtabs"><button data-sub="keywords">🔑 Keywords</button><button data-sub="competitors">👥 Competitors</button><button data-sub="outliers">🚀 Outliers</button><button data-sub="audit">🩺 Channel Audit</button></div><div id="rsBody"></div>`;
  BC.$$('#tab-research .subtabs button').forEach(b => b.onclick = () => { sub = b.dataset.sub; draw(); });
  draw();
}
function draw(){
  BC.$$('#tab-research .subtabs button').forEach(b => b.classList.toggle('active', b.dataset.sub===sub));
  ({keywords, competitors, outliers, audit})[sub]();
}

/* ---------- Keywords ---------- */
function keywords(){
  BC.$('#rsBody').innerHTML = `<div class="card"><h3>Keyword explorer</h3>
    <p class="small muted">YouTube ki apni search suggestions (free, unlimited). Jo log asal mein search karte hain wahi dikhta hai.</p>
    <div class="row"><input type="search" id="kwQ" class="grow" placeholder="maslan: ethical hacking, bug bounty, kali linux"><select id="kwHl" style="width:auto"><option value="en">English</option><option value="hi">Hindi/Urdu</option></select><button class="btn" id="kwGo">Search</button></div>
    <label style="display:flex;gap:6px;align-items:center;margin-top:8px"><input type="checkbox" id="kwDeep" checked style="width:auto"> Deep (a–z long-tail, ~27 requests)</label>
  </div>
  <div id="kwOut"></div>`;
  const go = () => runKeywords(BC.$('#kwQ').value.trim());
  BC.$('#kwGo').onclick = go; BC.$('#kwQ').onkeydown = e => { if(e.key==='Enter') go(); };
  const pre = BC.store.get('kwPrefill', ''); if(pre){ BC.store.del('kwPrefill'); BC.$('#kwQ').value = pre; runKeywords(pre); return; }
  if(lastKw){ BC.$('#kwQ').value = lastKw.q; renderKw(); }
}
async function runKeywords(q){
  if(!q) return;
  const out = BC.$('#kwOut'); out.innerHTML = '<div class="card empty">Suggestions aa rahi hain…</div>';
  const hl = BC.$('#kwHl').value, deep = BC.$('#kwDeep').checked;
  const seen = new Map(); const add = (arr, src) => arr.forEach((s, i) => { const k = s.toLowerCase(); const w = (src==='base' ? 3 : 1) * (10 - Math.min(i,9)); seen.set(k, (seen.get(k)||0) + w); });
  try{
    add(await BC.suggest(q, hl), 'base');
    if(deep){
      const extra = 'abcdefghijklmnopqrstuvwxyz'.split('').map(c => q+' '+c).concat(['how to '+q, q+' for beginners', q+' in urdu', q+' in hindi', 'what is '+q, q+' 2026']);
      for(let i=0;i<extra.length;i+=6){
        const res = await Promise.allSettled(extra.slice(i,i+6).map(x => BC.suggest(x, hl)));
        res.forEach(r => r.status==='fulfilled' && add(r.value, 'deep'));
        out.innerHTML = `<div class="card empty">${seen.size} keywords mil gaye…</div>`;
      }
    }
  }catch(e){ out.innerHTML = `<div class="card red">Suggestions nahi aayin: ${BC.esc(e.message)}</div>`; return; }
  const list = Array.from(seen.entries()).sort((a,b)=>b[1]-a[1]).map(x=>({k:x[0], w:x[1]}));
  lastKw = {q, list, top:null};
  renderKw();
}
function renderKw(){
  const {q, list, top} = lastKw; const max = list[0] ? list[0].w : 1;
  BC.$('#kwOut').innerHTML = `<div class="card"><div class="row between"><h3 style="margin:0">${list.length} keyword ideas for "${BC.esc(q)}"</h3>
    <div class="row"><button class="btn btn-sm btn-ghost" id="kwCopy">Copy as tags</button><button class="btn btn-sm btn-ghost" id="kwCsv">CSV</button><button class="btn btn-sm" id="kwAnalyze">Top videos analyze (1 search)</button></div></div>
    <p class="small muted">Bar = kitni dafa ye keyword suggestions mein upar aaya (popularity ka andaza). Kisi keyword par tap karein to us ka analysis hoga.</p>
    <div class="vlist" style="gap:4px">${list.slice(0,80).map(x => `<div class="bar" style="cursor:pointer" data-k="${BC.esc(x.k)}"><span style="width:52%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${BC.esc(x.k)}</span><div class="b" style="width:${Math.max(4, x.w/max*45)}%"></div></div>`).join('')}</div></div>
    <div id="kwTop">${top ? topHtml(top) : ''}</div>`;
  BC.$('#kwCopy').onclick = () => { const tags = []; let len = 0; for(const x of list){ if(len + x.k.length + 1 > 480) break; tags.push(x.k); len += x.k.length+1; } BC.copy(tags.join(', ')); };
  BC.$('#kwCsv').onclick = () => BC.download('keywords-'+q.replace(/\W+/g,'-')+'.csv', 'keyword,score\n'+list.map(x=>`"${x.k.replace(/"/g,'""')}",${x.w}`).join('\n'), 'text/csv');
  BC.$('#kwAnalyze').onclick = () => analyzeTop(q);
  BC.$$('#kwOut .bar').forEach(el => el.onclick = () => analyzeTop(el.dataset.k));
  if(top) bindTop();
}
async function analyzeTop(k){
  const box = BC.$('#kwTop'); box.innerHTML = '<div class="card empty">"'+BC.esc(k)+'" ki top videos analyze ho rahi hain…</div>';
  box.scrollIntoView({behavior:'smooth'});
  try{
    const s = await BC.yt('search', {params:{part:'snippet', q:k, type:'video', maxResults:20, regionCode:'PK', relevanceLanguage:'en'}, units:1, isSearch:true});
    const ids = (s.items||[]).map(x=>x.id.videoId);
    if(!ids.length){ box.innerHTML = '<div class="card empty">Koi video nahi mili.</div>'; return; }
    const raw = await BC.fetchVideosByIds(ids, 'snippet,statistics,contentDetails');
    const vids = raw.map(BC.videoFromApi);
    const chOf = Object.fromEntries(raw.map(v=>[v.id, v.snippet.channelId]));
    const chIds = [...new Set(Object.values(chOf))];
    const chs = {}; for(let i=0;i<chIds.length;i+=50){ const j = await BC.yt('channels', {params:{part:'snippet,statistics', id:chIds.slice(i,i+50).join(',')}}); (j.items||[]).forEach(c => chs[c.id] = c); }
    vids.forEach(v => { const c = chs[chOf[v.id]]; v.channel = c ? c.snippet.title : ''; v.subs = c ? +c.statistics.subscriberCount : 0; v.vpd = v.views / BC.daysAgo(v.publishedAt); });
    const order = Object.fromEntries(ids.map((id,i)=>[id,i])); vids.sort((a,b)=>order[a.id]-order[b.id]);
    lastKw.top = {k, vids};
    box.innerHTML = topHtml(lastKw.top); bindTop();
  }catch(e){ box.innerHTML = `<div class="card red">${BC.esc(e.message)}</div>`; }
}
function topHtml({k, vids}){
  const medViews = BC.median(vids.map(v=>v.views)), medSubs = BC.median(vids.map(v=>v.subs));
  const small = vids.filter(v => v.subs < 50000).length, fresh = vids.filter(v => BC.daysAgo(v.publishedAt) < 365).length;
  const inTitle = vids.filter(v => v.title.toLowerCase().includes(k.toLowerCase())).length;
  // opportunity: demand (median views) high, competition (big channels, exact-title matches) low
  const demand = Math.min(50, Math.log10(medViews+1)*10);
  const comp = (vids.length - small)/vids.length*25 + inTitle/vids.length*25;
  const opp = Math.round(Math.max(0, Math.min(100, demand + 50 - comp)));
  const tagFreq = {}; vids.forEach(v => (v.tags||[]).forEach(t => { const x = t.toLowerCase(); tagFreq[x] = (tagFreq[x]||0)+1; }));
  const topTags = Object.entries(tagFreq).sort((a,b)=>b[1]-a[1]).slice(0,30);
  return `<div class="card"><h3>"${BC.esc(k)}": top ${vids.length} YouTube results (Pakistan)</h3>
  <div class="grid g4"><div class="stat"><div class="l">Opportunity</div><div class="v"><span class="score ${BC.scoreClass(opp)}">${opp}</span></div></div>
  <div class="stat"><div class="l">Median views</div><div class="v">${BC.fmt(medViews)}</div></div>
  <div class="stat"><div class="l">Chhote channels (&lt;50K)</div><div class="v">${small}/${vids.length}</div></div>
  <div class="stat"><div class="l">Last 1 saal ki videos</div><div class="v">${fresh}/${vids.length}</div></div></div>
  <p class="small muted">Opportunity zyada = demand achhi hai aur chhote channels bhi rank kar rahe hain. Median channel size: ${BC.fmt(medSubs)} subs. Exact keyword title mein: ${inTitle}/${vids.length}.</p>
  <h3>Top videos ke tags (copy karne ke liye tap)</h3><div class="chips">${topTags.map(([t,n]) => `<span class="chip" data-tag="${BC.esc(t)}">${BC.esc(t)}<b>${n}</b></span>`).join('') || '<span class="small muted">Tags public nahi</span>'}</div>
  <div class="row" style="margin-top:10px"><button class="btn btn-sm btn-ghost" id="kwAi">Claude prompt copy (titles + plan)</button></div>
  <div class="tablewrap" style="margin-top:10px"><table><thead><tr><th>#</th><th>Video</th><th>Views</th><th>Views/day</th><th>Channel</th><th>Age</th></tr></thead><tbody>
  ${vids.map((v,i) => `<tr><td>${i+1}</td><td><a href="https://youtu.be/${BC.esc(v.id)}" target="_blank" rel="noopener">${BC.esc(v.title)}</a></td><td>${BC.fmt(v.views)}</td><td>${BC.fmt(v.vpd)}</td><td>${BC.esc(v.channel)}<div class="small muted">${BC.fmt(v.subs)} subs</div></td><td>${BC.ago(v.publishedAt)}</td></tr>`).join('')}
  </tbody></table></div></div>`;
}
function bindTop(){
  BC.$$('#kwTop [data-tag]').forEach(c => c.onclick = () => BC.copy(c.dataset.tag));
  const ai = BC.$('#kwAi'); if(ai) ai.onclick = () => BC.copy(BC.aiPrompt('keyword', {q:lastKw.top.k, suggestions:lastKw.list.map(x=>x.k), top:lastKw.top.vids}));
}

/* ---------- Competitors ---------- */
const comps = () => BC.store.get('competitors', []);
async function resolveChannel(input){
  input = input.trim();
  let params = {part:'snippet,statistics,contentDetails'};
  const m = input.match(/channel\/(UC[\w-]{22})/) || input.match(/^(UC[\w-]{22})$/);
  const h = input.match(/@([\w.\-]+)/);
  if(m) params.id = m[1];
  else if(h) params.forHandle = '@'+h[1];
  else params.forHandle = '@'+input.replace(/^https?:\/\/(www\.)?youtube\.com\//,'').replace(/^@/,'');
  const j = await BC.yt('channels', {params});
  if(!j.items || !j.items.length) throw new Error('Channel nahi mila: '+input);
  return j.items[0];
}
function competitors(){
  const list = comps();
  BC.$('#rsBody').innerHTML = `<div class="card"><h3>Competitors track karein</h3>
    <p class="small muted">@handle, channel link ya UC… ID daalein. Har scan pichli 50 videos dekhta hai (2-3 units).</p>
    <div class="row"><input type="text" id="cpIn" class="grow" placeholder="@NetworkChuck ya https://youtube.com/@channel"><button class="btn" id="cpAdd">Add</button></div></div>
    <div class="card"><h3>🌱 Naye rising channels dhundo</h3>
    <p class="small muted">Sirf wo channels jo is date ke baad bane aur jin ke subscribers minimum se zyada hain. Har keyword = 2 searches (200 units).</p>
    <label class="small muted">Keywords (comma se alag)</label>
    <input type="text" id="nfKw" value="${BC.esc(BC.store.get('nfKw','ethical hacking, cyber security, bug bounty, kali linux, hacking tutorial, termux hacking, cyber security urdu'))}">
    <div class="row" style="margin-top:8px;gap:10px">
      <div class="grow"><label class="small muted">Channel bana ho is ke baad</label><input type="text" id="nfAfter" value="${BC.esc(BC.store.get('nfAfter','2025-10-01'))}" placeholder="YYYY-MM-DD"></div>
      <div class="grow"><label class="small muted">Minimum subscribers</label><input type="number" id="nfMin" value="${BC.store.get('nfMin',20000)}"></div>
    </div>
    <div class="row" style="margin-top:10px"><button class="btn" id="nfGo">Dhundo</button><span class="small muted" id="nfStat"></span></div>
    <div id="nfOut"></div></div>
    <div class="card"><div class="row between"><h3 style="margin:0">${list.length} competitors</h3>${list.length?'<button class="btn btn-sm" id="cpScanAll">Sab scan karo</button>':''}</div>
    <div class="tablewrap" style="margin-top:8px"><table><thead><tr><th>Channel</th><th>Subs</th><th>Bana</th><th>Videos</th><th>Median views</th><th>Last scan</th><th></th></tr></thead><tbody>
    ${list.map(c => `<tr><td><a target="_blank" rel="noopener" href="https://youtube.com/channel/${BC.esc(c.id)}">${BC.esc(c.title)}</a></td><td>${BC.fmt(c.subs)}</td><td class="small">${c.created?c.created.slice(0,7):'-'}</td><td>${BC.fmt(c.videos)}</td><td>${c.median!=null?BC.fmt(c.median):'-'}</td><td class="small">${c.scanAt?BC.ago(new Date(c.scanAt).toISOString()):'-'}</td><td><button class="btn btn-sm btn-ghost" data-scan="${BC.esc(c.id)}">Scan</button> <button class="btn btn-sm btn-ghost" data-rm="${BC.esc(c.id)}">✕</button></td></tr>`).join('') || '<tr><td colspan="7" class="muted">Abhi koi competitor nahi</td></tr>'}
    </tbody></table></div></div>`;
  BC.$('#cpAdd').onclick = async () => {
    const v = BC.$('#cpIn').value; if(!v.trim()) return;
    try{
      const c = await resolveChannel(v); const l = comps();
      if(l.find(x=>x.id===c.id)) return BC.toast('Ye pehle se list mein hai');
      l.push({id:c.id, title:c.snippet.title, subs:+c.statistics.subscriberCount, videos:+c.statistics.videoCount, uploads:c.contentDetails.relatedPlaylists.uploads, created:c.snippet.publishedAt});
      BC.store.set('competitors', l); competitors(); BC.toast(c.snippet.title+' add ho gaya');
    }catch(e){ BC.toast(e.message,'err'); }
  };
  BC.$('#nfGo').onclick = findNew; renderFound();
  BC.$$('[data-rm]').forEach(b => b.onclick = () => { BC.store.set('competitors', comps().filter(c=>c.id!==b.dataset.rm)); const sc = BC.store.get('scans',{}); delete sc[b.dataset.rm]; BC.store.set('scans', sc); competitors(); });
  BC.$$('[data-scan]').forEach(b => b.onclick = async () => { b.disabled = true; b.textContent='…'; try{ await scan(b.dataset.scan); competitors(); }catch(e){ BC.toast(e.message,'err'); b.disabled=false; b.textContent='Scan'; } });
  const all = BC.$('#cpScanAll'); if(all) all.onclick = async () => { if(BC._scanning) return BC.toast('Scan pehle se chal raha hai'); BC._scanning = true; all.disabled = true; for(const c of comps()){ all.textContent = 'Scanning '+c.title+'…'; try{ await scan(c.id); }catch(e){ BC.toast(c.title+': '+e.message,'err'); } } BC._scanning = false; competitors(); BC.toast('Scan mukammal. Outliers tab dekhein.'); };
}

const NICHE = /ethical hack|hacking|hacker|\bhack\b|cyber|infosec|bug ?bount|kali linux|pentest|penetration test|osint|termux|\bctf\b|malware|exploit|red ?team|blue ?team|\bsoc\b|phishing|white ?hat/i;
async function findNew(){
  const kws = BC.$('#nfKw').value.split(',').map(x=>x.trim()).filter(Boolean);
  const after = BC.$('#nfAfter').value.trim(); const min = +BC.$('#nfMin').value || 0;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(after)) return BC.toast('Date YYYY-MM-DD format mein likhein','err');
  BC.store.set('nfKw', BC.$('#nfKw').value); BC.store.set('nfAfter', after); BC.store.set('nfMin', min);
  const btn = BC.$('#nfGo'), st = BC.$('#nfStat'); btn.disabled = true;
  const pa = after+'T00:00:00Z'; const ids = new Set();
  try{
    for(const [i,kw] of kws.entries()){
      st.textContent = ` Searching ${i+1}/${kws.length}: ${kw}…`;
      // channels created after date (publishedAfter = channel creation for type=channel)
      const a = await BC.yt('search', {params:{part:'snippet', type:'channel', q:kw, publishedAfter:pa, maxResults:50, order:'viewCount'}, units:100, isSearch:true});
      (a.items||[]).forEach(x=>ids.add(x.snippet.channelId||x.id.channelId));
      // popular recent videos -> their channels
      const b = await BC.yt('search', {params:{part:'snippet', type:'video', q:kw, publishedAfter:pa, maxResults:50, order:'viewCount'}, units:100, isSearch:true});
      (b.items||[]).forEach(x=>ids.add(x.snippet.channelId));
    }
    st.textContent = ` ${ids.size} channels check ho rahe hain…`;
    const all = [...ids]; const found = [];
    for(let i=0;i<all.length;i+=50){
      const j = await BC.yt('channels', {params:{part:'snippet,statistics,contentDetails', id:all.slice(i,i+50).join(','), maxResults:50}});
      (j.items||[]).forEach(c => {
        const subs = +(c.statistics.subscriberCount||0);
        const text = c.snippet.title+' '+(c.snippet.description||'');
        if(c.snippet.publishedAt >= pa && subs >= min && !c.statistics.hiddenSubscriberCount && NICHE.test(text))
          found.push({id:c.id, title:c.snippet.title, subs, videos:+c.statistics.videoCount, views:+c.statistics.viewCount, uploads:c.contentDetails.relatedPlaylists.uploads, created:c.snippet.publishedAt, country:c.snippet.country||'', handle:c.snippet.customUrl||'', desc:(c.snippet.description||'').slice(0,300)});
      });
    }
    const prev = BC.store.get('nfFound', []).filter(c => c.created >= pa && c.subs >= min && NICHE.test(c.title+' '+c.desc) && !found.find(f=>f.id===c.id));
    const merged = found.concat(prev);
    merged.sort((x,y)=>y.subs-x.subs);
    BC.store.set('nfFound', merged);
    st.textContent = ` Is search mein ${found.length} mile (${ids.size} check hue). Kul list: ${merged.length}`;
    renderFound();
  }catch(e){ BC.toast(e.message,'err'); st.textContent=''; }
  btn.disabled = false;
}
function renderFound(){
  const found = BC.store.get('nfFound', []); const have = new Set(comps().map(c=>c.id));
  const out = BC.$('#nfOut'); if(!out) return;
  if(!found.length){ out.innerHTML = ''; return; }
  out.innerHTML = `<div class="row between" style="margin-top:10px"><span class="small muted">Naya channel = ${BC.esc(BC.store.get('nfAfter',''))} ke baad bana, ${BC.fmt(BC.store.get('nfMin',0))}+ subs</span><button class="btn btn-sm" id="nfAll">Sab competitors mein add karo</button></div>
  <div class="tablewrap" style="margin-top:8px"><table><thead><tr><th>Channel</th><th>Subs</th><th>Bana</th><th>Videos</th><th>Total views</th><th></th></tr></thead><tbody>
  ${found.map(c=>`<tr><td><a target="_blank" rel="noopener" href="https://youtube.com/channel/${BC.esc(c.id)}">${BC.esc(c.title)}</a> <span class="small muted">${BC.esc(c.handle)} ${BC.esc(c.country)}</span><div class="small muted">${BC.esc(c.desc)}</div></td><td>${BC.fmt(c.subs)}</td><td class="small">${c.created.slice(0,10)}</td><td>${BC.fmt(c.videos)}</td><td>${BC.fmt(c.views)}</td><td>${have.has(c.id)?'<span class="small muted">✔ added</span>':`<button class="btn btn-sm btn-ghost" data-nfadd="${BC.esc(c.id)}">+ Add</button>`}</td></tr>`).join('')}
  </tbody></table></div>`;
  const add = list => { const l = comps(); list.forEach(c=>{ if(!l.find(x=>x.id===c.id)) l.push({id:c.id, title:c.title, subs:c.subs, videos:c.videos, uploads:c.uploads, created:c.created}); }); BC.store.set('competitors', l); competitors(); };
  BC.$$('[data-nfadd]').forEach(b => b.onclick = () => { add(found.filter(c=>c.id===b.dataset.nfadd)); BC.toast('Competitors mein add ho gaya'); });
  BC.$('#nfAll').onclick = () => { add(found); BC.toast(found.length+' channels add ho gaye'); };
}
async function scan(id){
  const l = comps(); const c = l.find(x=>x.id===id); if(!c) return;
  const j = await BC.yt('playlistItems', {params:{part:'contentDetails', playlistId:c.uploads, maxResults:50}});
  const ids = (j.items||[]).map(x=>x.contentDetails.videoId);
  const vids = (await BC.fetchVideosByIds(ids, 'snippet,statistics,contentDetails')).map(BC.videoFromApi);
  const med = BC.median(vids.filter(v=>BC.daysAgo(v.publishedAt)>3).map(v=>v.views)) || 1;
  const scans = BC.store.get('scans', {});
  scans[id] = {at:Date.now(), median:med, vids:vids.map(v=>({id:v.id, title:v.title, views:v.views, publishedAt:v.publishedAt, duration:v.duration, thumb:v.thumb, tags:(v.tags||[]).slice(0,15)}))};
  BC.store.set('scans', scans);
  const fresh = comps(); const fc = fresh.find(x=>x.id===id); if(fc){ fc.median = med; fc.scanAt = Date.now(); BC.store.set('competitors', fresh); }
}

/* ---------- Outliers ---------- */
function outliers(){
  const scans = BC.store.get('scans', {}); const cl = Object.fromEntries(comps().map(c=>[c.id,c]));
  // include own channel too
  const own = (BC.state.videos.length ? BC.state.videos : (BC.store.get('videos',{}).list||[]));
  let all = [];
  Object.entries(scans).forEach(([cid, s]) => s.vids.forEach(v => { if(BC.daysAgo(v.publishedAt) > 3) all.push(Object.assign({}, v, {channel:(cl[cid]||{}).title||cid, score:v.views/Math.max(1,s.median)})); }));
  if(own.length){ const m = BC.median(own.map(v=>v.views)) || 1; own.forEach(v => all.push(Object.assign({}, v, {channel:'⭐ BitCops (aap)', score:v.views/m}))); }
  const minScore = +(BC.store.get('outMin', 2));
  const onlyLong = BC.store.get('outLong', true);
  all = all.filter(v => v.score >= minScore && (!onlyLong || v.duration > 180)).sort((a,b)=>b.score-a.score);
  BC.$('#rsBody').innerHTML = `<div class="card"><h3>Outlier videos</h3>
    <p class="small muted">Wo videos jo apne channel ki normal (median) views se kai guna zyada chali. Inke topics aur packaging (title + thumbnail) se agli video ka idea lein.</p>
    <div class="row"><label style="margin:0">Kam az kam</label><select id="ouMin" style="width:auto">${[1.5,2,3,5,10].map(x=>`<option ${x==minScore?'selected':''} value="${x}">${x}x</option>`).join('')}</select>
    <label style="display:flex;gap:6px;align-items:center;margin:0"><input type="checkbox" id="ouLong" ${onlyLong?'checked':''} style="width:auto"> Sirf long videos</label>
    <button class="btn btn-sm btn-ghost" id="ouAi" ${all.length?'':'disabled'}>Claude se 10 video ideas (prompt copy)</button></div></div>
    ${!Object.keys(scans).length ? '<div class="card empty">Pehle Competitors tab mein channels add karke Scan karein.</div>' : ''}
    <div class="vlist">${all.slice(0,60).map(v => `<a class="vrow" style="text-decoration:none;color:inherit" target="_blank" rel="noopener" href="https://youtu.be/${BC.esc(v.id)}"><img loading="lazy" src="${BC.esc(v.thumb)}" alt=""><div class="meta"><div class="t">${BC.esc(v.title)}</div><div class="s">${BC.esc(v.channel)} · ${BC.fmt(v.views)} views · ${BC.ago(v.publishedAt)}</div></div><span class="score hi">${v.score.toFixed(1)}x</span></a>`).join('')}</div>`;
  BC.$('#ouMin').onchange = e => { BC.store.set('outMin', +e.target.value); outliers(); };
  BC.$('#ouLong').onchange = e => { BC.store.set('outLong', e.target.checked); outliers(); };
  BC.$('#ouAi').onclick = () => BC.copy(BC.aiPrompt('ideas', all.filter(v=>!v.channel.startsWith('⭐')).slice(0,25)));
}


/* ---------- Channel audit (free, uses cached video list) ---------- */
function audit(){
  const vids = (BC.state.videos.length ? BC.state.videos : (BC.store.get('videos',{}).list||[])).filter(v => v.privacy === 'public' && !v.live);
  if(!vids.length){ BC.$('#rsBody').innerHTML = '<div class="card empty">Pehle Videos tab mein videos load karein.</div>'; return; }
  const longs = vids.filter(v => v.duration > 180);
  const titleCount = {}; vids.forEach(v => { const k = v.title.toLowerCase().trim(); titleCount[k] = (titleCount[k]||0)+1; });
  const rules = [
    ['SEO score 80 se kam', v => v.duration > 180 && BC.seoCheck(v).score < 80],
    ['Koi tag nahi', v => !v.tags.length],
    ['Description 250 characters se chhoti', v => v.description.length < 250],
    ['Hashtags nahi', v => !/#\w+/.test(v.description)],
    ['Doosri videos ka link nahi', v => !/youtu\.?be|youtube\.com\/(watch|playlist)/.test(v.description)],
    ['BitCops contact / CTA nahi', v => !/whatsapp|bitcops\.net|subscribe/i.test(v.description)],
    ['Chapters nahi (8+ min video)', v => v.duration >= 480 && !/(?:^|\n)0?0:00\s/.test(v.description)],
    ['Title bohat lamba (75+)', v => v.title.length > 75],
    ['Title bohat chhota (30 se kam)', v => v.title.length < 30],
    ['Same title doosri video ka bhi', v => titleCount[v.title.toLowerCase().trim()] > 1],
    ['HD thumbnail nahi', v => v.hasMaxres === false]
  ];
  const res = rules.map(([name, fn]) => ({name, list: vids.filter(fn)}));
  const avg = Math.round(longs.reduce((a,v) => a + BC.seoCheck(v).score, 0) / Math.max(1, longs.length));
  BC.$('#rsBody').innerHTML = `<div class="card"><h3>Channel audit</h3>
    <div class="grid g4"><div class="stat"><div class="l">Public videos</div><div class="v">${vids.length}</div></div>
    <div class="stat"><div class="l">Avg SEO (long)</div><div class="v"><span class="score ${BC.scoreClass(avg)}">${avg}</span></div></div>
    <div class="stat"><div class="l">80+ wali (long)</div><div class="v">${longs.filter(v => BC.seoCheck(v).score >= 80).length}/${longs.length}</div></div>
    <div class="stat"><div class="l">Masail</div><div class="v">${res.reduce((a,r)=>a+r.list.length,0)}</div></div></div>
    <p class="small muted">Har masle par tap karein: videos ki list khulegi, video par tap = editor.</p></div>
    ${res.map((r,i) => `<details class="card"><summary><b>${r.list.length ? '⚠️' : '✅'} ${BC.esc(r.name)}</b> <span class="score ${r.list.length?'lo':'hi'}">${r.list.length}</span></summary>
      <div class="vlist" style="margin-top:8px">${r.list.slice(0,60).map(v => `<div class="vrow" data-id="${BC.esc(v.id)}"><img loading="lazy" src="${BC.esc(v.thumb)}" alt=""><div class="meta"><div class="t">${BC.esc(v.title)}</div><div class="s">${BC.fmt(v.views)} views · ${BC.durTxt(v.duration)}</div></div></div>`).join('')}</div></details>`).join('')}`;
  BC.$$('#rsBody .vrow').forEach(r => r.onclick = () => BC.openEditor(r.dataset.id));
}

BC.on('tab', t => { if(t==='research'){ if(BC.store.get('kwPrefill','')) sub = 'keywords'; if(!BC.$('#rsBody')) shell(); else draw(); } });
})();
