/* BitCops Studio - Videos: list, SEO editor, thumbnail upload, bulk tools */
(function(){
const root = () => BC.$('#tab-videos');
const ui = { q:'', type:'long', sort:'score', selected:new Set() };

function shell(){
  root().innerHTML = `
  <div class="card">
    <div class="row between"><h2 style="margin:0">Videos</h2>
      <div class="row"><button class="btn btn-sm btn-ghost" id="vReload">↻ YouTube se reload</button><button class="btn btn-sm btn-ghost" id="vBackups">Backups</button></div></div>
    <div class="row" style="margin-top:10px">
      <input type="search" id="vQ" class="grow" placeholder="Search title / tag…" style="flex:2;min-width:160px">
      <select id="vType" style="width:auto"><option value="long">Long videos</option><option value="short">Shorts (≤3 min)</option><option value="all">All</option></select>
      <select id="vSort" style="width:auto"><option value="score">SEO score (kam pehle)</option><option value="views">Most views</option><option value="new">Newest</option><option value="vpd">Views/day</option></select>
    </div>
    <div class="row between" style="margin-top:10px">
      <span class="small muted" id="vCount"></span>
      <div class="row"><button class="btn btn-sm btn-ghost" id="vSelAll">Select all</button><button class="btn btn-sm" id="vBulk" disabled>Bulk edit (0)</button></div>
    </div>
  </div>
  <div id="vList" class="vlist"><div class="empty">Load ho raha hai…</div></div>`;
  BC.$('#vQ').oninput = e => { ui.q = e.target.value.toLowerCase(); draw(); };
  BC.$('#vType').value = ui.type; BC.$('#vType').onchange = e => { ui.type = e.target.value; draw(); };
  BC.$('#vSort').value = ui.sort; BC.$('#vSort').onchange = e => { ui.sort = e.target.value; draw(); };
  BC.$('#vReload').onclick = () => load(true);
  BC.$('#vBackups').onclick = showBackups;
  BC.$('#vSelAll').onclick = () => { const vis = filtered(); const all = vis.every(v=>ui.selected.has(v.id)); vis.forEach(v => all ? ui.selected.delete(v.id) : ui.selected.add(v.id)); draw(); };
  BC.$('#vBulk').onclick = bulkDialog;
}

function filtered(){
  let l = BC.state.videos.slice();
  if(ui.type==='long') l = l.filter(v => v.duration > 180 && !v.live);
  if(ui.type==='short') l = l.filter(v => v.duration <= 180);
  if(ui.q) l = l.filter(v => v.title.toLowerCase().includes(ui.q) || v.tags.join(' ').toLowerCase().includes(ui.q));
  l.forEach(v => v._seo = BC.seoCheck(v).score);
  const s = {score:(a,b)=>a._seo-b._seo || b.views-a.views, views:(a,b)=>b.views-a.views, new:(a,b)=>b.publishedAt.localeCompare(a.publishedAt), vpd:(a,b)=>b.views/BC.daysAgo(b.publishedAt)-a.views/BC.daysAgo(a.publishedAt)}[ui.sort];
  return l.sort(s);
}

function draw(){
  const l = filtered();
  BC.$('#vCount').textContent = `${l.length} videos` + (BC.state.videosAt ? ` · updated ${BC.ago(new Date(BC.state.videosAt).toISOString())}` : '');
  BC.$('#vBulk').textContent = `Bulk edit (${ui.selected.size})`; BC.$('#vBulk').disabled = !ui.selected.size;
  if(!l.length){ BC.$('#vList').innerHTML = '<div class="empty">Koi video nahi mili.</div>'; return; }
  BC.$('#vList').innerHTML = l.map(v => `<div class="vrow" data-id="${BC.esc(v.id)}">
    <input type="checkbox" ${ui.selected.has(v.id)?'checked':''} data-sel>
    <img loading="lazy" src="${BC.esc(v.thumb)}" alt="">
    <div class="meta"><div class="t">${BC.esc(v.title)}</div><div class="s">${BC.fmt(v.views)} views · ${BC.ago(v.publishedAt)} · ${BC.durTxt(v.duration)}${v.privacy!=='public'?' · '+BC.esc(v.privacy):''}</div></div>
    <span class="score ${BC.scoreClass(v._seo)}">${v._seo}</span></div>`).join('');
  BC.$$('#vList .vrow').forEach(r => {
    r.onclick = e => { if(e.target.matches('[data-sel]')) return; BC.openEditor(r.dataset.id); };
    r.querySelector('[data-sel]').onchange = e => { e.target.checked ? ui.selected.add(r.dataset.id) : ui.selected.delete(r.dataset.id); BC.$('#vBulk').textContent = `Bulk edit (${ui.selected.size})`; BC.$('#vBulk').disabled = !ui.selected.size; };
  });
}

async function load(force){
  if(!root().querySelector('#vList')) shell();
  if(!BC.isSignedIn() && !BC.store.get('videos')){ BC.$('#vList').innerHTML = '<div class="empty">Pehle upar "Sign in" karein.</div>'; return; }
  try{
    if(force || !BC.state.videos.length){
      BC.$('#vList').innerHTML = '<div class="empty">YouTube se videos aa rahi hain…</div>';
      await BC.loadVideos(force, n => { const el = BC.$('#vList .empty'); if(el) el.textContent = `${n} videos mil gayi…`; });
    }
    draw();
  }catch(e){ BC.$('#vList').innerHTML = `<div class="empty red">${BC.esc(e.message)}</div>`; }
}

/* ---------- single video editor ---------- */
BC.openEditor = async id => {
  let v = BC.state.videos.find(x => x.id === id);
  if(!v){ try{ const r = await BC.fetchVideosByIds([id]); if(r[0]) v = BC.videoFromApi(r[0]); }catch(e){ BC.toast(e.message,'err'); return; } }
  if(!v) return BC.toast('Video nahi mili','err');
  const b = BC.modal(`
    <div class="row" style="gap:12px;align-items:flex-start">
      <img src="${BC.esc(v.thumbHi||v.thumb)}" id="edThumbImg" style="width:220px;max-width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:8px">
      <div class="grow" style="min-width:220px"><div class="small muted mono">${BC.esc(v.id)} · ${BC.fmtFull(v.views)} views · ${BC.fmtFull(v.likes)} likes · ${BC.fmtFull(v.comments)} comments · ${BC.ago(v.publishedAt)}</div>
      <div class="row" style="margin-top:8px"><a class="btn btn-sm btn-ghost" target="_blank" rel="noopener" href="https://youtu.be/${BC.esc(v.id)}">Watch</a><a class="btn btn-sm btn-ghost" target="_blank" rel="noopener" href="https://studio.youtube.com/video/${BC.esc(v.id)}/edit">Studio</a>
      <label class="btn btn-sm btn-ghost" style="margin:0;color:var(--white)">Thumbnail upload<input type="file" accept="image/png,image/jpeg" id="edThumbFile" hidden></label>
      <button class="btn btn-sm btn-ghost" id="edMakeThumb">Thumbnail Maker mein banao</button></div></div>
    </div>
    <label>Title <span class="counter" id="cT"></span></label><input type="text" id="edTitle" maxlength="100">
    <label>Description <span class="counter" id="cD"></span></label><textarea id="edDesc" style="min-height:220px"></textarea>
    <label>Tags (comma se alag) <span class="counter" id="cG"></span></label><textarea id="edTags" style="min-height:70px"></textarea>
    <div class="row" style="margin-top:6px"><button class="btn btn-sm btn-ghost" id="edSuggest">YouTube suggestions se tags</button><button class="btn btn-sm btn-ghost" id="edFooter">BitCops footer add</button></div>
    <div class="grid g2" style="margin-top:12px">
      <div class="card" style="margin:0"><div class="row between"><h3 style="margin:0">SEO score</h3><span class="score" id="edScore"></span></div><ul class="checks" id="edChecks"></ul></div>
      <div class="card" style="margin:0"><h3>AI se behtar banwayein (free)</h3><p class="small muted">Prompt copy karke Claude chat mein paste karein. Jo JSON jawab aaye, neeche paste karke "Apply" dabayein.</p>
        <button class="btn btn-sm btn-ghost" id="edPrompt">Claude prompt copy</button>
        <textarea id="edJson" placeholder='{"title":"…","description":"…","tags":["…"]}' style="min-height:70px;margin-top:8px"></textarea>
        <button class="btn btn-sm btn-ghost" id="edApply" style="margin-top:6px">Apply JSON</button><div id="edKw" class="chips" style="margin-top:8px"></div></div>
    </div>
    <details class="card" style="margin:12px 0 0" id="edChapBox"><summary><b>⏱️ Chapters</b> <span class="small muted">(transcript se, YouTube rules check ke saath)</span></summary>
      <div class="row" style="margin-top:8px"><button class="btn btn-sm btn-ghost" id="edTr">Captions se transcript lao (250 units)</button><button class="btn btn-sm btn-ghost" id="edChPrompt">Claude prompt copy (chapters)</button></div>
      <label>Transcript (yahan paste bhi kar sakte hain)</label><textarea id="edTrText" style="min-height:90px" placeholder="00:00 text…"></textarea>
      <label>Chapters (har line: 00:00 Title)</label><textarea id="edChText" style="min-height:110px" placeholder="00:00 Intro&#10;01:20 Bug bounty kya hai&#10;05:10 Platforms"></textarea>
      <ul class="checks" id="edChErr"></ul>
      <button class="btn btn-sm" id="edChApply">Description mein lagao</button>
    </details>
    <details class="card" style="margin:12px 0 0" id="edAnaBox"><summary><b>📈 Analytics</b> <span class="small muted">(retention, search terms, traffic)</span></summary>
      <div id="edAna" class="small" style="margin-top:8px">Kholne par load hoga…</div>
    </details>
    <details class="card" style="margin:12px 0 0"><summary><b>🗓️ Publish & Playlist</b></summary>
      <div class="grid g2" style="margin-top:8px">
        <div><label>Visibility</label><select id="edPriv"><option value="public">Public</option><option value="unlisted">Unlisted</option><option value="private">Private</option></select>
          <label>Schedule (sirf private video ke liye, optional)</label><input type="text" id="edSched" placeholder="2026-12-30 18:00" class="mono">
          <button class="btn btn-sm btn-ghost" id="edPrivSave" style="margin-top:8px">Visibility save (50 units)</button></div>
        <div><label>Playlist mein add karo</label><select id="edPl"><option value="">— playlist chunein —</option></select>
          <button class="btn btn-sm btn-ghost" id="edPlAdd" style="margin-top:8px">Add (50 units)</button></div>
      </div>
    </details>
    <div class="row" style="justify-content:flex-end;margin-top:14px"><span class="small muted grow">Save = 50 units. Purana version khud backup ho jata hai.</span><button class="btn btn-ghost" id="edCancel">Close</button><button class="btn" id="edSave">Save to YouTube</button></div>`);
  const T = b.querySelector('#edTitle'), D = b.querySelector('#edDesc'), G = b.querySelector('#edTags');
  T.value = v.title; D.value = v.description; G.value = (v.tags||[]).join(', ');
  const tags = () => G.value.split(',').map(s=>s.trim()).filter(Boolean);
  const refresh = () => {
    b.querySelector('#cT').textContent = T.value.length+'/100';
    b.querySelector('#cD').textContent = D.value.length+'/5000';
    const tc = tags().join(',').length; b.querySelector('#cG').innerHTML = `<span class="${tc>500?'red':''}">${tc}/500</span>`;
    const r = BC.seoCheck(Object.assign({}, v, {title:T.value, description:D.value, tags:tags()}));
    const sc = b.querySelector('#edScore'); sc.textContent = r.score; sc.className = 'score '+BC.scoreClass(r.score);
    b.querySelector('#edChecks').innerHTML = r.checks.map(c => `<li class="${c.s}">${BC.esc(c.t)}</li>`).join('');
    if(BC.kwDemand(r.keyword) === undefined){ clearTimeout(demandTimer); demandTimer = setTimeout(() => BC.checkDemand(r.keyword).then(x => { if(x !== undefined && b.isConnected) refresh(); }), 700); }
  };
  let demandTimer = null;
  [T,D,G].forEach(x => x.oninput = refresh); refresh();
  b.querySelector('#edCancel').onclick = BC.closeModal;
  b.querySelector('#edFooter').onclick = () => { if(!/bitcops\.net/i.test(D.value)) D.value = D.value.trimEnd() + '\n\n' + BC.store.get('footer', BC.DEFAULT_FOOTER); refresh(); };
  b.querySelector('#edMakeThumb').onclick = () => { BC.closeModal(); BC.thumbFromVideo(v); };
  let kwCache = [];
  b.querySelector('#edSuggest').onclick = async () => {
    const kw = BC.mainKeyword({title:T.value, tags:tags()});
    try{
      const s = await BC.suggest(kw); kwCache = s;
      const have = new Set(tags().map(x=>x.toLowerCase()));
      b.querySelector('#edKw').innerHTML = s.length ? s.map(x => `<span class="chip${have.has(x.toLowerCase())?' green':''}" data-k="${BC.esc(x)}">+ ${BC.esc(x)}</span>`).join('') : '<span class="small muted">Koi suggestion nahi mili</span>';
      b.querySelectorAll('#edKw .chip').forEach(c => c.onclick = () => { const k = c.dataset.k; if(!tags().map(x=>x.toLowerCase()).includes(k.toLowerCase())){ G.value = (G.value.trim() ? G.value.trim().replace(/,\s*$/,'')+', ' : '') + k; refresh(); c.classList.add('green'); } });
    }catch(e){ BC.toast('Suggestions nahi aayin: '+e.message,'err'); }
  };
  b.querySelector('#edPrompt').onclick = () => BC.copy(BC.aiPrompt('seo', {title:T.value, description:D.value, tags:tags(), views:v.views, keywords:kwCache}));
  b.querySelector('#edApply').onclick = () => {
    try{
      const raw = b.querySelector('#edJson').value; const m = raw.match(/\{[\s\S]*\}/);
      const j = JSON.parse(m ? m[0] : raw);
      if(j.title) T.value = String(j.title).slice(0,100);
      if(j.description) D.value = String(j.description);
      if(j.tags) G.value = (Array.isArray(j.tags) ? j.tags : String(j.tags).split(',')).map(s=>String(s).trim()).filter(Boolean).join(', ');
      refresh(); BC.toast('Apply ho gaya. Check karke Save karein.');
    }catch(e){ BC.toast('JSON theek nahi: '+e.message,'err'); }
  };
  b.querySelector('#edThumbFile').onchange = async e => {
    const f = e.target.files[0]; if(!f) return;
    if(f.size > 2*1024*1024) return BC.toast('Thumbnail 2MB se chhota hona chahiye','err');
    if(!await BC.ask('Is video par naya thumbnail lagayein? (50 units)')){ e.target.value = ''; return; }
    try{ await BC.setThumbnail(v.id, f); BC.toast('Thumbnail lag gaya ✔'); const img = b.querySelector('#edThumbImg'); if(img) img.src = URL.createObjectURL(f); }catch(err){ BC.toast(err.message,'err'); }
    e.target.value = '';
  };
  /* chapters */
  const TR = b.querySelector('#edTrText'), CH = b.querySelector('#edChText');
  const existing = (v.description.match(/(?:^|\n)((?:(?:\d{1,2}:)?\d{1,2}:\d{2}[^\n]*\n?){3,})/) || [])[1];
  if(existing) CH.value = existing.trim();
  const chCheck = () => { const r = BC.parseChapters(CH.value, v.duration); b.querySelector('#edChErr').innerHTML = CH.value.trim() ? (r.errs.length ? r.errs.map(e=>`<li class="bad">${BC.esc(e)}</li>`).join('') : `<li class="ok">${r.rows.length} chapters, YouTube rules theek</li>`) : ''; return r; };
  CH.oninput = chCheck; chCheck();
  b.querySelector('#edTr').onclick = async e => { const btn = e.target; btn.disabled = true; btn.textContent = 'Load ho raha hai…';
    try{ const t = await BC.getTranscript(v.id); TR.value = t.text; BC.toast(`Transcript mil gaya (${t.lang}${t.kind==='asr'?', auto':''})`); if(t.kind==='asr') BC.toast('Auto-captions hain: Urdu video mein ghalat ho sakti hain. Check kar lein.'); }
    catch(err){ BC.toast(err.message,'err'); } btn.disabled = false; btn.textContent = 'Captions se transcript lao (250 units)'; };
  b.querySelector('#edChPrompt').onclick = () => { if(!TR.value.trim()) return BC.toast('Pehle transcript lao ya paste karo','err'); BC.copy(BC.aiPrompt('chapters', {title:T.value, duration:v.duration, transcript:TR.value})); };
  b.querySelector('#edChApply').onclick = () => { const r = chCheck(); if(r.errs.length) return BC.toast('Pehle chapters ki ghaltiyan theek karein','err'); D.value = BC.applyChapters(D.value, r.rows); refresh(); BC.toast('Chapters description mein lag gaye. Ab Save karein.'); };
  /* analytics (free) */
  b.querySelector('#edAnaBox').addEventListener('toggle', async e => {
    if(!e.target.open || e.target.dataset.loaded) return; e.target.dataset.loaded = 1;
    const box = b.querySelector('#edAna');
    const base = {startDate: v.publishedAt.slice(0,10), endDate: BC.isoDate(new Date(Date.now()-864e5)), filters:'video=='+v.id};
    let html = '';
    try{
      const ret = await BC.ytAnalytics(Object.assign({}, base, {metrics:'audienceWatchRatio', dimensions:'elapsedVideoTimeRatio'}));
      const rows = ret.rows||[];
      html += `<h3>Audience retention</h3>${rows.length ? '<canvas class="chart" id="edRet"></canvas><div class="muted">Kahan log video chhod rahe hain: jahan line tezi se girti hai, wahan intro/editing behtar karein.</div>' : '<div class="muted">Retention data nahi (video bohat nayi ya kam views).</div>'}`;
      const st = await BC.ytAnalytics(Object.assign({}, base, {metrics:'views', dimensions:'insightTrafficSourceDetail', filters:'video=='+v.id+';insightTrafficSourceType==YT_SEARCH', sort:'-views', maxResults:25})).catch(()=>({rows:[]}));
      html += `<h3 style="margin-top:10px">YouTube search terms jinse log aaye</h3>${(st.rows||[]).length ? '<div class="chips">'+st.rows.map(r=>`<span class="chip" data-term="${BC.esc(r[0])}">${BC.esc(r[0])}<b>${r[1]}</b></span>`).join('')+'</div><div class="muted">Chip par tap = tags mein add.</div>' : '<div class="muted">Abhi search se views nahi.</div>'}`;
      const ts = await BC.ytAnalytics(Object.assign({}, base, {metrics:'views', dimensions:'insightTrafficSourceType', sort:'-views'})).catch(()=>({rows:[]}));
      const tot = (ts.rows||[]).reduce((a,r)=>a+r[1],0)||1;
      html += `<h3 style="margin-top:10px">Traffic sources</h3>${(ts.rows||[]).map(r=>`<div class="bar"><span style="width:45%">${BC.esc(BC.trafficName(r[0]))}</span><div class="b" style="width:${Math.max(2,r[1]/tot*50)}%"></div><span>${Math.round(r[1]/tot*100)}%</span></div>`).join('') || '<div class="muted">Data nahi</div>'}`;
      box.innerHTML = html;
      if(rows.length) BC.lineChart(box.querySelector('#edRet'), rows.map(r=>String(Math.round(r[0]*100))+'%'), [{data:rows.map(r=>r[1]*100), color:'#00FF88', fill:'rgba(0,255,136,.08)'}]);
      box.querySelectorAll('[data-term]').forEach(c => c.onclick = () => { const k = c.dataset.term; if(!tags().map(x=>x.toLowerCase()).includes(k.toLowerCase())){ G.value = (G.value.trim() ? G.value.trim().replace(/,\s*$/,'')+', ' : '') + k; refresh(); c.classList.add('green'); } });
    }catch(err){ box.innerHTML = `<span class="red">${BC.esc(err.message)}</span>`; }
  });
  /* publish + playlist */
  b.querySelector('#edPriv').value = v.privacy || 'public';
  b.querySelector('#edPrivSave').onclick = async () => {
    const p = b.querySelector('#edPriv').value, s = b.querySelector('#edSched').value.trim();
    let when = null; if(s){ when = new Date(s.replace(' ','T')); if(isNaN(when) || when < Date.now()+60e3) return BC.toast('Schedule ka waqt future mein hona chahiye (YYYY-MM-DD HH:MM)','err'); }
    if(!await BC.ask(when ? `Video private ho kar ${when.toLocaleString()} par publish hogi. Theek?` : `Visibility "${p}" kar dein?`)) return;
    try{ await BC.saveStatus(v.id, p, when); BC.toast('Save ho gaya ✔'); }catch(err){ BC.toast(err.message,'err'); }
  };
  BC.myPlaylists().then(pl => { const sel = b.querySelector('#edPl'); if(sel) sel.innerHTML = '<option value="">— playlist chunein —</option>' + pl.map(p=>`<option value="${BC.esc(p.id)}">${BC.esc(p.title)} (${p.count})</option>`).join(''); }).catch(()=>{});
  b.querySelector('#edPlAdd').onclick = async () => { const id = b.querySelector('#edPl').value; if(!id) return BC.toast('Playlist chunein','err'); try{ await BC.addToPlaylist(id, v.id); BC.toast('Playlist mein add ho gayi ✔'); BC.state.playlists = null; }catch(err){ BC.toast(err.message,'err'); } };

  b.querySelector('#edSave').onclick = async () => {
    const btn = b.querySelector('#edSave'); btn.disabled = true; btn.textContent = 'Saving…';
    try{ await BC.saveMetadata(v.id, {title:T.value.trim(), description:D.value, tags:tags()}); BC.toast('YouTube par update ho gaya ✔'); BC.closeModal(); if(root().querySelector('#vList')) draw(); }
    catch(e){ BC.toast(e.message,'err'); btn.disabled = false; btn.textContent = 'Save to YouTube'; }
  };
};

BC.DEFAULT_FOOTER = `🎓 BitCops: Ethical Hacking, Kali Linux & Cybersecurity Education
Online & Local Batches available | 📲 WhatsApp: 0318-7066354
🌐 Website: https://bitcops.net
🔔 Subscribe: https://youtube.com/@bitcops

⚠️ Disclaimer: This video is for educational purposes only. Only test systems you own or have written permission to test.`;

/* ---------- bulk ---------- */
function bulkDialog(){
  const ids = Array.from(ui.selected); if(!ids.length) return;
  const b = BC.modal(`<h2>Bulk edit: ${ids.length} videos</h2>
  <label>Kya karna hai?</label>
  <select id="bkOp">
    <option value="append">Description ke aakhir mein text add karo</option>
    <option value="replace">Description mein find & replace</option>
    <option value="addtags">Tags add karo</option>
    <option value="rmtag">Tag hatao</option>
    <option value="titlesuffix">Title ke aakhir mein text add karo</option>
    <option value="package">Poora SEO package (title template + description shuru + tags + footer)</option>
  </select>
  <div id="bkP" class="hidden">
    <label>Title template ({ep} = purane title ka episode number, maslan 02.3)</label><input type="text" id="bkPT" placeholder="Linux for Beginners in Urdu | Linux Fundamentals Ep {ep}">
    <label>Description ke shuru mein (purani description neeche rahegi)</label><textarea id="bkPD" style="min-height:120px"></textarea>
    <label>Naye tags (purane tags ki jagah, comma se alag)</label><textarea id="bkPG" style="min-height:70px"></textarea>
    <label style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="bkPF" checked style="width:auto"> BitCops footer add karo (agar nahi hai)</label>
  </div>
  <div id="bkA"><label id="bkAL">Text</label><textarea id="bkText" style="min-height:90px"></textarea></div>
  <div id="bkB" class="hidden"><label>Replace with</label><textarea id="bkWith" style="min-height:60px"></textarea></div>
  <p class="small muted" id="bkInfo"></p>
  <div class="row between"><button class="btn btn-ghost" id="bkPreview">Preview</button><button class="btn" id="bkRun">Run on YouTube</button></div>
  <div class="progress" style="margin-top:10px"><div id="bkBar"></div></div><div id="bkLog" class="small mono" style="margin-top:8px;max-height:200px;overflow:auto"></div>`);
  const op = b.querySelector('#bkOp');
  const sync = () => {
    const o = op.value; b.querySelector('#bkB').classList.toggle('hidden', o!=='replace');
    b.querySelector('#bkA').classList.toggle('hidden', o==='package'); b.querySelector('#bkP').classList.toggle('hidden', o!=='package');
    b.querySelector('#bkAL').textContent = ({append:'Add karne wala text', replace:'Find (exact text)', addtags:'Tags (comma se alag)', rmtag:'Tag (exact)', titlesuffix:'Title ke aakhir mein (maslan " | Urdu/Hindi")', package:''})[o];
    b.querySelector('#bkInfo').textContent = `Har video = 50 units. ${ids.length} videos = ${ids.length*50} units (rozana free limit 10,000). Original khud backup hoga.`;
  };
  op.onchange = sync; sync();
  const plan = () => {
    const o = op.value, txt = b.querySelector('#bkText').value, w = b.querySelector('#bkWith').value;
    return ids.map(id => BC.state.videos.find(v=>v.id===id)).filter(Boolean).map(v => {
      let t = v.title, d = v.description, g = v.tags.slice();
      if(o==='append' && txt.trim() && !d.includes(txt.trim())) d = d.trimEnd() + '\n\n' + txt.trim();
      if(o==='replace' && txt) d = d.split(txt).join(w);
      if(o==='addtags'){ const add = txt.split(',').map(s=>s.trim()).filter(Boolean); add.forEach(a => { if(!g.map(x=>x.toLowerCase()).includes(a.toLowerCase())) g.push(a); }); while(g.join(',').length > 500) g.pop(); }
      if(o==='rmtag') g = g.filter(x => x.toLowerCase() !== txt.trim().toLowerCase());
      if(o==='titlesuffix' && txt && !t.endsWith(txt)) t = (t + txt).slice(0,100);
      if(o==='package'){
        const tpl = b.querySelector('#bkPT').value.trim(), top = b.querySelector('#bkPD').value.trim(), ng = b.querySelector('#bkPG').value.split(',').map(x=>x.trim()).filter(Boolean);
        const ep = (v.title.match(/\d+\.\d+|\b\d+\b/) || [''])[0];
        if(tpl) t = tpl.replace(/\{ep\}/g, ep).slice(0,100);
        if(top && !d.startsWith(top.slice(0,40))) d = top + '\n\n━━━━━━━━━━\n' + d;
        if(ng.length){ g = []; ng.forEach(a => { if(g.join(',').length + a.length + 1 <= 500) g.push(a); }); }
        if(b.querySelector('#bkPF').checked && !/0318-7066354/.test(d)) d = d.trimEnd() + '\n\n' + BC.store.get('footer', BC.DEFAULT_FOOTER);
        d = d.slice(0, 5000);
      }
      const changed = t!==v.title || d!==v.description || g.join('|')!==v.tags.join('|');
      return {v, t, d, g, changed};
    });
  };
  b.querySelector('#bkPreview').onclick = () => { const p = plan(); b.querySelector('#bkLog').innerHTML = p.map(x => { const sc = BC.seoCheck(Object.assign({}, x.v, {title:x.t, description:x.d, tags:x.g})).score; return `${x.changed?'<span class="green">✔</span>':'<span class="muted">–</span>'} <span class="score ${BC.scoreClass(sc)}">${sc}</span> ${BC.esc(x.t.slice(0,80))}`; }).join('<br>'); };
  b.querySelector('#bkRun').onclick = async () => {
    const p = plan().filter(x=>x.changed);
    if(!p.length) return BC.toast('Kuch change nahi ho raha','err');
    if(BC.quota().used + p.length*50 > BC.DAILY_QUOTA) return BC.toast('Aaj ke free quota mein itni videos nahi aatin. Kam select karein.','err');
    const run = b.querySelector('#bkRun'); run.disabled = true;
    const log = b.querySelector('#bkLog'); log.innerHTML = '';
    let ok = 0;
    for(let i=0;i<p.length;i++){
      const x = p[i];
      if(op.value === 'package'){ const sc = BC.seoCheck(Object.assign({}, x.v, {title:x.t, description:x.d, tags:x.g})).score; if(sc < 80){ log.innerHTML += `<span class="amber">⏭ score ${sc} (80 se kam), save nahi kiya</span> ${BC.esc(x.v.title.slice(0,50))}<br>`; b.querySelector('#bkBar').style.width = ((i+1)/p.length*100)+'%'; continue; } }
      try{ await BC.saveMetadata(x.v.id, {title:x.t, description:x.d, tags:x.g}); ok++; log.innerHTML += `<span class="green">✔</span> ${BC.esc(x.v.title.slice(0,60))}<br>`; }
      catch(e){ log.innerHTML += `<span class="red">✖ ${BC.esc(e.message)}</span> ${BC.esc(x.v.title.slice(0,50))}<br>`; if(e.reason==='quotaExceeded') break; }
      b.querySelector('#bkBar').style.width = ((i+1)/p.length*100)+'%';
      await BC.sleep(300);
    }
    BC.toast(`${ok}/${p.length} videos update ho gayi`); run.disabled = false; draw();
  };
}

/* ---------- backups / restore ---------- */
function showBackups(){
  const bk = BC.store.get('backups', {}); const ids = Object.keys(bk);
  const b = BC.modal(`<h2>Original backups</h2><p class="small muted">Jab bhi Studio se koi video badli jati hai, us ka purana title/description/tags yahan mehfooz hota hai.</p>
  <div class="row"><button class="btn btn-sm btn-ghost" id="bkExport">Download all (JSON)</button></div>
  <div class="vlist" style="margin-top:10px">${ids.length ? ids.map(id => `<div class="vrow" style="cursor:default"><div class="meta"><div class="t">${BC.esc(bk[id].title)}</div><div class="s mono">${BC.esc(id)} · ${new Date(bk[id].at).toLocaleString()}</div></div><button class="btn btn-sm btn-ghost" data-restore="${BC.esc(id)}">Restore</button></div>`).join('') : '<div class="empty">Abhi koi backup nahi.</div>'}</div>`);
  b.querySelector('#bkExport').onclick = () => BC.download('bitcops-backups.json', JSON.stringify(bk, null, 2));
  b.querySelectorAll('[data-restore]').forEach(btn => btn.onclick = async () => {
    const id = btn.dataset.restore; const o = bk[id];
    if(!await BC.confirm(`<h3>Restore?</h3><p>"${BC.esc(o.title)}" wala purana title, description aur tags wapas lagenge (50 units).</p>`)) return;
    try{ await BC.saveMetadata(id, {title:o.title, description:o.description, tags:o.tags}); BC.toast('Restore ho gaya ✔'); }catch(e){ BC.toast(e.message,'err'); }
  });
}

BC.on('tab', t => { if(t==='videos') load(false); });
BC.on('signedin', () => { if(BC.store.get('tab')==='videos') load(false); });
})();
