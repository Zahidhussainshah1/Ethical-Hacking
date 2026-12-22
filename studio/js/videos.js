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
  };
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
    if(!window.confirm('Is video par naya thumbnail lagayein? (50 units)')){ e.target.value = ''; return; }
    try{ await BC.setThumbnail(v.id, f); BC.toast('Thumbnail lag gaya ✔'); const img = b.querySelector('#edThumbImg'); if(img) img.src = URL.createObjectURL(f); }catch(err){ BC.toast(err.message,'err'); }
    e.target.value = '';
  };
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
  </select>
  <div id="bkA"><label id="bkAL">Text</label><textarea id="bkText" style="min-height:90px"></textarea></div>
  <div id="bkB" class="hidden"><label>Replace with</label><textarea id="bkWith" style="min-height:60px"></textarea></div>
  <p class="small muted" id="bkInfo"></p>
  <div class="row between"><button class="btn btn-ghost" id="bkPreview">Preview</button><button class="btn" id="bkRun">Run on YouTube</button></div>
  <div class="progress" style="margin-top:10px"><div id="bkBar"></div></div><div id="bkLog" class="small mono" style="margin-top:8px;max-height:200px;overflow:auto"></div>`);
  const op = b.querySelector('#bkOp');
  const sync = () => {
    const o = op.value; b.querySelector('#bkB').classList.toggle('hidden', o!=='replace');
    b.querySelector('#bkAL').textContent = {append:'Add karne wala text', replace:'Find (exact text)', addtags:'Tags (comma se alag)', rmtag:'Tag (exact)', titlesuffix:'Title ke aakhir mein (maslan " | Urdu/Hindi")'}[o];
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
      const changed = t!==v.title || d!==v.description || g.join('|')!==v.tags.join('|');
      return {v, t, d, g, changed};
    });
  };
  b.querySelector('#bkPreview').onclick = () => { const p = plan(); b.querySelector('#bkLog').innerHTML = p.map(x => `${x.changed?'<span class="green">✔ change</span>':'<span class="muted">– same</span>'} ${BC.esc(x.v.title.slice(0,60))}`).join('<br>'); };
  b.querySelector('#bkRun').onclick = async () => {
    const p = plan().filter(x=>x.changed);
    if(!p.length) return BC.toast('Kuch change nahi ho raha','err');
    if(BC.quota().used + p.length*50 > BC.DAILY_QUOTA) return BC.toast('Aaj ke free quota mein itni videos nahi aatin. Kam select karein.','err');
    const run = b.querySelector('#bkRun'); run.disabled = true;
    const log = b.querySelector('#bkLog'); log.innerHTML = '';
    let ok = 0;
    for(let i=0;i<p.length;i++){
      const x = p[i];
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
