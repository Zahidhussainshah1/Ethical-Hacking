/* BitCops Studio - Dashboard */
(function(){
const root = () => BC.$('#tab-dashboard');

BC.lineChart = (canvas, labels, series) => {
  const dpr = window.devicePixelRatio || 1, W = canvas.clientWidth || 600, H = canvas.clientHeight || 180;
  canvas.width = W*dpr; canvas.height = H*dpr;
  const c = canvas.getContext('2d'); c.scale(dpr,dpr); c.clearRect(0,0,W,H);
  const pad = {l:38,r:8,t:10,b:20};
  const all = series.flatMap(s=>s.data); const max = Math.max(1, ...all);
  c.strokeStyle = '#2A323C'; c.fillStyle = '#8B949E'; c.font = '10px Inter'; c.lineWidth = 1;
  for(let i=0;i<=3;i++){ const y = pad.t + (H-pad.t-pad.b)*i/3; c.beginPath(); c.moveTo(pad.l,y); c.lineTo(W-pad.r,y); c.stroke(); c.fillText(BC.fmt(max*(1-i/3)), 2, y+3); }
  const n = labels.length; const x = i => pad.l + (W-pad.l-pad.r) * (n<=1 ? 0 : i/(n-1));
  [0, Math.floor(n/2), n-1].forEach(i => { if(labels[i]) c.fillText(labels[i].slice(5), Math.min(x(i)-12, W-40), H-4); });
  series.forEach(s => {
    const y = v => pad.t + (H-pad.t-pad.b) * (1 - v/max);
    c.strokeStyle = s.color; c.lineWidth = 2; c.beginPath();
    s.data.forEach((v,i) => i ? c.lineTo(x(i), y(v)) : c.moveTo(x(i), y(v))); c.stroke();
    if(s.fill){ c.lineTo(x(n-1), H-pad.b); c.lineTo(x(0), H-pad.b); c.closePath(); c.fillStyle = s.fill; c.fill(); }
  });
};

function signedOutView(){
  root().innerHTML = `<div class="card"><h2>BitCops Studio mein khush aamdeed 👋</h2>
  <p>Ye aapka <b>free</b> YouTube manager hai: SEO, thumbnails, analytics, keyword aur competitor research. Koi credits nahi. YouTube ki official free API (rozana 10,000 units) istemal hoti hai.</p>
  <div class="row"><button class="btn" id="dSign">Sign in with Google</button><button class="btn btn-ghost" id="dSetup">Setup guide</button></div>
  <p class="small muted" style="margin-top:10px">Aapka login sirf aapke browser mein rehta hai. Koi server, koi password, koi API key share nahi hoti.</p></div>`;
  BC.$('#dSign').onclick = () => BC.signIn().catch(e=>BC.toast(e.message,'err'));
  BC.$('#dSetup').onclick = () => BC.goTab('setup');
}

async function render(force){
  if(!BC.isSignedIn() && !BC.store.get('channel')) return signedOutView();
  const el = root();
  el.innerHTML = `<div class="card" id="chCard"><div class="empty">Channel load ho raha hai…</div></div>
  <div class="card"><div class="row between"><h3>Last 28 days</h3><span class="small muted" id="anaNote"></span></div><div class="grid g4" id="anaStats"></div><canvas class="chart" id="anaChart" style="margin-top:10px"></canvas></div>
  <div class="grid g2">
    <div class="card"><h3>🔥 Views mil rahe hain (last check se)</h3><div id="gainers" class="vlist"><div class="empty small">Videos tab ek dafa load karein; agli dafa yahan dikhega kaunsi video views le rahi hai.</div></div></div>
    <div class="card"><h3>🛠 SEO kaam chahiye</h3><div id="needs" class="vlist"></div></div>
  </div>
  <div class="card"><h3>🏆 Top videos (28 days)</h3><div id="topVids"></div></div>
  <div class="grid g2">
    <div class="card"><h3>🔎 Log kya search karke aaye (28 days)</h3><div id="searchTerms" class="small muted">Load ho raha hai…</div></div>
    <div class="card"><h3>🚦 Traffic sources (28 days)</h3><div id="trafficSrc" class="small muted">Load ho raha hai…</div></div>
  </div>
  <div class="card"><h3>📅 Kis din zyada views aate hain (last 90 days)</h3><div id="bestDays" class="small muted">Load ho raha hai…</div></div>`;
  try{
    const ch = BC.isSignedIn() ? await BC.loadChannel(force) : BC.store.get('channel');
    BC.state.channel = ch;
    const st = ch.statistics;
    BC.$('#chCard').innerHTML = `<div class="row"><img src="${BC.esc(ch.snippet.thumbnails.default.url)}" style="width:52px;height:52px;border-radius:50%"><div class="grow"><h2 style="margin:0">${BC.esc(ch.snippet.title)}</h2><div class="small muted">${BC.esc(ch.snippet.customUrl||'')}</div></div><button class="btn btn-sm btn-ghost" id="dRefresh">↻ Refresh</button><button class="btn btn-sm btn-ghost" id="dSwitch">⇄ Channel badlein</button></div>
    <div class="grid g4" style="margin-top:12px">
      <div class="stat"><div class="l">Subscribers</div><div class="v">${st.hiddenSubscriberCount?'hidden':BC.fmtFull(st.subscriberCount)}</div></div>
      <div class="stat"><div class="l">Total views</div><div class="v">${BC.fmtFull(st.viewCount)}</div></div>
      <div class="stat"><div class="l">Videos</div><div class="v">${BC.fmtFull(st.videoCount)}</div></div>
      <div class="stat"><div class="l">API used today</div><div class="v">${BC.fmtFull(BC.quota().used)}</div></div>
    </div>`;
    BC.$('#dRefresh').onclick = () => render(true);
    BC.$('#dSwitch').onclick = () => { BC.signOut(); BC.signIn().then(() => render(true)).catch(e => BC.toast(e.message,'err')); };
  }catch(e){ BC.$('#chCard').innerHTML = `<div class="red">${BC.esc(e.message)}</div>`; return; }

  renderLocal();
  if(BC.isSignedIn()) loadAnalytics().catch(e => { BC.$('#anaNote').textContent = 'Analytics: '+e.message; });
}

function renderLocal(){
  let vids = BC.state.videos.length ? BC.state.videos : (BC.store.get('videos',{}).list || []);
  if(!vids.length){ BC.$('#needs').innerHTML = '<div class="empty small">Videos tab khol kar videos load karein.</div>'; return; }
  const longs = vids.filter(v => v.duration > 180 && !v.live && v.privacy !== 'private');
  const needs = longs.map(v => Object.assign({}, v, {seo: BC.seoCheck(v).score})).sort((a,b) => (a.seo - b.seo) || (b.views - a.views)).slice(0,6);
  BC.$('#needs').innerHTML = needs.map(v => rowHtml(v, `<span class="score ${BC.scoreClass(v.seo)}">${v.seo}</span>`)).join('');
  // gainers from snapshots
  const snaps = BC.store.get('snaps', []);
  if(snaps.length >= 2){
    const last = snaps[snaps.length-1]; let prev = null;
    for(let i=snaps.length-2;i>=0;i--){ if(last.at - snaps[i].at >= 3*3600e3){ prev = snaps[i]; break; } }
    prev = prev || snaps[snaps.length-2];
    const hrs = Math.max(0.1, (last.at - prev.at)/3600e3);
    const g = vids.map(v => ({v, d: (last.v[v.id]||0) - (prev.v[v.id]||0)})).filter(x => x.d > 0).sort((a,b) => b.d - a.d).slice(0,8);
    BC.$('#gainers').innerHTML = `<div class="small muted">Pichle ${hrs<48 ? hrs.toFixed(1)+' ghante' : (hrs/24).toFixed(1)+' din'} mein:</div>` + (g.length ? g.map(x => rowHtml(x.v, `<span class="score hi">+${BC.fmt(x.d)}</span>`)).join('') : '<div class="empty small">Abhi koi naye views nahi.</div>');
  }
  BC.$$('#tab-dashboard .vrow').forEach(r => r.onclick = () => BC.openEditor(r.dataset.id));
}
function rowHtml(v, right){
  return `<div class="vrow" data-id="${BC.esc(v.id)}"><img loading="lazy" src="${BC.esc(v.thumb)}" alt=""><div class="meta"><div class="t">${BC.esc(v.title)}</div><div class="s">${BC.fmt(v.views)} views · ${BC.ago(v.publishedAt)}</div></div>${right||''}</div>`;
}

async function loadAnalytics(){
  const end = new Date(Date.now() - 864e5), start = new Date(Date.now() - 29*864e5);
  const base = {startDate: BC.isoDate(start), endDate: BC.isoDate(end)};
  const daily = await BC.ytAnalytics(Object.assign({}, base, {metrics:'views,estimatedMinutesWatched,averageViewDuration,subscribersGained,subscribersLost', dimensions:'day', sort:'day'}));
  const rows = daily.rows || [];
  const sum = i => rows.reduce((a,r) => a + (+r[i]||0), 0);
  const avgDur = rows.length ? rows.reduce((a,r)=>a+(+r[3]||0)*(+r[1]||0),0) / Math.max(1,sum(1)) : 0;
  BC.$('#anaStats').innerHTML = `
    <div class="stat"><div class="l">Views</div><div class="v">${BC.fmtFull(sum(1))}</div></div>
    <div class="stat"><div class="l">Watch hours</div><div class="v">${BC.fmtFull(Math.round(sum(2)/60))}</div></div>
    <div class="stat"><div class="l">Avg view duration</div><div class="v">${BC.durTxt(Math.round(avgDur))}</div></div>
    <div class="stat"><div class="l">Subs gained</div><div class="v">+${BC.fmtFull(sum(4)-sum(5))}</div></div>`;
  BC.$('#anaNote').textContent = 'YouTube data ~2 din peeche hota hai';
  BC.lineChart(BC.$('#anaChart'), rows.map(r=>r[0]), [{data: rows.map(r=>+r[1]), color:'#00FF88', fill:'rgba(0,255,136,.08)'}]);
  loadExtra(base).catch(e => { const el = BC.$('#searchTerms'); if(el) el.textContent = e.message; });
  // top videos
  const top = await BC.ytAnalytics(Object.assign({}, base, {metrics:'views,estimatedMinutesWatched,averageViewPercentage,subscribersGained', dimensions:'video', sort:'-views', maxResults:10}));
  const trows = top.rows || [];
  if(!trows.length){ BC.$('#topVids').innerHTML = '<div class="empty small">Data nahi mila.</div>'; return; }
  const byId = Object.fromEntries((BC.state.videos||[]).map(v=>[v.id,v]));
  const missing = trows.map(r=>r[0]).filter(id => !byId[id]);
  if(missing.length){ (await BC.fetchVideosByIds(missing,'snippet')).forEach(v => byId[v.id] = {id:v.id, title:v.snippet.title, thumb:(v.snippet.thumbnails.medium||{}).url}); }
  let ctr = {};
  try{
    const c = await BC.ytAnalytics(Object.assign({}, base, {metrics:'videoThumbnailImpressions,videoThumbnailImpressionsClickRate', dimensions:'video', filters:'video=='+trows.map(r=>r[0]).join(','), maxResults:10}));
    (c.rows||[]).forEach(r => ctr[r[0]] = {imp:+r[1], rate:+r[2]});
  }catch(e){ /* CTR metrics not available for every channel */ }
  const hasCtr = Object.keys(ctr).length > 0;
  BC.$('#topVids').innerHTML = `<div class="tablewrap"><table><thead><tr><th>Video</th><th>Views</th><th>Watch h</th><th>Avg %</th><th>Subs</th>${hasCtr?'<th>Impr.</th><th>CTR</th>':''}</tr></thead><tbody>${trows.map(r => {
    const v = byId[r[0]] || {title:r[0]}; const c = ctr[r[0]];
    return `<tr data-id="${BC.esc(r[0])}" style="cursor:pointer"><td>${BC.esc(v.title)}</td><td>${BC.fmtFull(r[1])}</td><td>${(r[2]/60).toFixed(1)}</td><td>${(+r[3]).toFixed(0)}%</td><td>+${r[4]}</td>${hasCtr?`<td>${c?BC.fmt(c.imp):'-'}</td><td>${c?(c.rate*(c.rate<1?100:1)).toFixed(1)+'%':'-'}</td>`:''}</tr>`;
  }).join('')}</tbody></table></div>`;
  BC.$$('#topVids tr[data-id]').forEach(tr => tr.onclick = () => BC.openEditor(tr.dataset.id));
}

async function loadExtra(base){
  const st = await BC.ytAnalytics(Object.assign({}, base, {metrics:'views', dimensions:'insightTrafficSourceDetail', filters:'insightTrafficSourceType==YT_SEARCH', sort:'-views', maxResults:25})).catch(() => ({rows:[]}));
  const el = BC.$('#searchTerms'); if(el) el.innerHTML = (st.rows||[]).length ? '<div class="chips">'+st.rows.map(r=>`<span class="chip" data-q="${BC.esc(r[0])}">${BC.esc(r[0])}<b>${r[1]}</b></span>`).join('')+'</div><p class="muted" style="margin-top:6px">Ye asal search terms hain jin se aapki videos mili. Chip par tap = Research mein khulega. Inhi par nayi videos banayein.</p>' : 'Abhi data nahi.';
  BC.$$('#searchTerms [data-q]').forEach(c => c.onclick = () => { BC.store.set('kwPrefill', c.dataset.q); BC.goTab('research'); });
  const ts = await BC.ytAnalytics(Object.assign({}, base, {metrics:'views,estimatedMinutesWatched', dimensions:'insightTrafficSourceType', sort:'-views'})).catch(() => ({rows:[]}));
  const tot = (ts.rows||[]).reduce((a,r)=>a+r[1],0) || 1;
  const tel = BC.$('#trafficSrc'); if(tel) tel.innerHTML = (ts.rows||[]).map(r => `<div class="bar" style="margin:4px 0"><span style="width:42%">${BC.esc(BC.trafficName(r[0]))}</span><div class="b" style="width:${Math.max(2, r[1]/tot*45)}%"></div><span class="mono">${Math.round(r[1]/tot*100)}% · ${BC.fmt(r[1])}</span></div>`).join('') || 'Data nahi.';
  const d90 = await BC.ytAnalytics({startDate: BC.isoDate(new Date(Date.now()-91*864e5)), endDate: base.endDate, metrics:'views', dimensions:'day', sort:'day'}).catch(() => ({rows:[]}));
  const names = ['Itwar','Peer','Mangal','Budh','Jumeraat','Jumma','Hafta']; const sum = [0,0,0,0,0,0,0], cnt = [0,0,0,0,0,0,0];
  (d90.rows||[]).forEach(r => { const d = new Date(r[0]+'T12:00:00Z').getUTCDay(); sum[d] += +r[1]; cnt[d]++; });
  const avg = sum.map((s,i) => cnt[i] ? s/cnt[i] : 0); const mx = Math.max(1, ...avg); const best = avg.indexOf(Math.max(...avg));
  const bel = BC.$('#bestDays'); if(bel) bel.innerHTML = avg.map((a,i) => `<div class="bar" style="margin:4px 0"><span style="width:20%">${names[i]}${i===best?' ⭐':''}</span><div class="b" style="width:${Math.max(2, a/mx*65)}%"></div><span class="mono">${Math.round(a)}/din</span></div>`).join('') + `<p class="muted" style="margin-top:6px">Nayi video ${names[best]} se ek din pehle ya usi din subah upload karna behtar rahega.</p>`;
}

BC.on('tab', t => { if(t==='dashboard') render(false); });
BC.on('signedin', () => { if(BC.store.get('tab','dashboard')==='dashboard') render(false); });
BC.on('videos', () => { if(BC.$('#tab-dashboard').classList.contains('active') && BC.$('#needs')) renderLocal(); });
BC.renderDashboard = render;
})();
