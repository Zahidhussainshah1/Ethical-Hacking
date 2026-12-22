/* BitCops Studio - Setup & settings */
(function(){
const root = () => BC.$('#tab-setup');
function render(){
  const origin = location.origin;
  const q = BC.quota();
  root().innerHTML = `
  <div class="card"><h2>1. Google login connect karein (ek dafa)</h2>
    <label>Google OAuth Client ID</label>
    <div class="row"><input type="text" id="stCid" class="grow mono" placeholder="xxxxxxxx.apps.googleusercontent.com"><button class="btn" id="stSave">Save</button></div>
    <div class="row" style="margin-top:10px"><button class="btn btn-ghost" id="stSign">${BC.isSignedIn() ? '✔ Signed in (dobara)' : 'Sign in with Google'}</button><span class="small muted">Client ID secret nahi hota. Ye sirf is browser mein save hota hai.</span></div>
  </div>
  <div class="card"><h2>Setup guide (free, ~10 minute)</h2>
  <ol class="steps">
    <li><a href="https://console.cloud.google.com/projectcreate" target="_blank" rel="noopener">console.cloud.google.com/projectcreate</a> kholein (wohi Gmail jo BitCops channel ka hai). Project name: <code>BitCops Studio</code> → <b>Create</b>. Koi card ya payment nahi chahiye.</li>
    <li><a href="https://console.cloud.google.com/apis/library/youtube.googleapis.com" target="_blank" rel="noopener">YouTube Data API v3</a> kholein → <b>Enable</b>.</li>
    <li><a href="https://console.cloud.google.com/apis/library/youtubeanalytics.googleapis.com" target="_blank" rel="noopener">YouTube Analytics API</a> kholein → <b>Enable</b>.</li>
    <li><a href="https://console.cloud.google.com/auth/overview" target="_blank" rel="noopener">Google Auth Platform</a> (OAuth consent screen) → <b>Get started</b>: App name <code>BitCops Studio</code>, apni email, Audience: <b>External</b> → Create.</li>
    <li><a href="https://console.cloud.google.com/auth/audience" target="_blank" rel="noopener">Audience</a> → <b>Test users</b> → <b>Add users</b> → apni Gmail add karein. (App "Testing" mode mein hi rehne dein.)</li>
    <li><a href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noopener">Clients</a> → <b>Create client</b> → Type: <b>Web application</b> → Name: <code>BitCops Studio</code>.<br>
        <b>Authorized JavaScript origins</b> mein ye daalein: <code id="stOrigin">${BC.esc(origin)}</code> <button class="btn btn-sm btn-ghost" id="stCopyO">Copy</button><br>Redirect URI ki zaroorat nahi. → <b>Create</b>.</li>
    <li>Jo <b>Client ID</b> mile (…apps.googleusercontent.com) wo upar box mein paste karke <b>Save</b>, phir <b>Sign in</b>.</li>
    <li>Google screen par <b>BitCops</b> channel chunein. "Google hasn't verified this app" aaye to <b>Advanced → Go to BitCops Studio</b> (ye aapki apni app hai). Saare permission boxes tick karein.</li>
  </ol>
  <p class="small muted">Client secret, API key ya password kabhi kisi ko na dein. Is app ko unki zaroorat nahi.</p></div>

  <div class="card"><h2>Free limits</h2>
    <div class="grid g4">
      <div class="stat"><div class="l">Aaj used</div><div class="v">${BC.fmtFull(q.used)}</div></div>
      <div class="stat"><div class="l">Rozana free</div><div class="v">10,000</div></div>
      <div class="stat"><div class="l">Searches aaj</div><div class="v">${q.search}/100</div></div>
      <div class="stat"><div class="l">Reset (PK time)</div><div class="v">~1 PM</div></div>
    </div>
    <p class="small muted">Title/desc/tags update = 50 · Thumbnail = 50 · Videos list = 1 per 50 videos · Keyword suggestions = free · Analytics = free.<br>Yani rozana ~100 video updates bilkul muft. (Counter is browser ka andaza hai; asal number Google Cloud console mein.)</p></div>

  <div class="card"><h2>Description footer</h2><p class="small muted">"BitCops footer add" button yahi text lagata hai.</p><textarea id="stFooter" style="min-height:150px"></textarea><button class="btn btn-sm" id="stFooterSave" style="margin-top:6px">Save footer</button></div>

  <div class="card"><h2>Data</h2>
    <p class="small muted">Sab kuch sirf isi browser mein save hai (competitors, backups, settings). Doosre phone/laptop par le jane ke liye export/import karein.</p>
    <div class="row"><button class="btn btn-ghost" id="stExp">Export</button><label class="btn btn-ghost" style="margin:0;color:var(--white)">Import<input type="file" id="stImp" accept="application/json" hidden></label><button class="btn btn-ghost" id="stOut">Sign out</button><button class="btn btn-red" id="stClear">Clear all data</button></div></div>
  <p class="small muted" style="text-align:center">BitCops Studio · free & open source · YouTube API Services use karta hai (<a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">YouTube Terms</a>, <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Google Privacy Policy</a>). Aap kabhi bhi access <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener">yahan se hata</a> sakte hain.</p>`;
  BC.$('#stCid').value = BC.store.get('clientId','');
  BC.$('#stSave').onclick = () => { const v = BC.$('#stCid').value.trim(); if(v && !/\.apps\.googleusercontent\.com$/.test(v)) return BC.toast('Ye Client ID nahi lagta (…apps.googleusercontent.com hona chahiye)','err'); BC.store.set('clientId', v); BC.toast('Save ho gaya ✔'); };
  BC.$('#stSign').onclick = () => { const v = BC.$('#stCid').value.trim(); if(v) BC.store.set('clientId', v); BC.signIn().then(() => { BC.toast('Signed in ✔'); BC.goTab('dashboard'); }).catch(e => BC.toast(e.message,'err')); };
  BC.$('#stCopyO').onclick = () => BC.copy(origin);
  BC.$('#stFooter').value = BC.store.get('footer', BC.DEFAULT_FOOTER);
  BC.$('#stFooterSave').onclick = () => { BC.store.set('footer', BC.$('#stFooter').value); BC.toast('Footer save ✔'); };
  BC.$('#stExp').onclick = () => { const o = {}; BC.store.keys().filter(k => k!=='videos').forEach(k => o[k] = BC.store.get(k)); BC.download('bitcops-studio-data.json', JSON.stringify(o, null, 1)); };
  BC.$('#stImp').onchange = e => { const f = e.target.files[0]; if(!f) return; const r = new FileReader(); r.onload = () => { try{ const o = JSON.parse(r.result); Object.entries(o).forEach(([k,v]) => BC.store.set(k, v)); BC.toast('Import ho gaya ✔'); render(); }catch(err){ BC.toast('File theek nahi','err'); } }; r.readAsText(f); };
  BC.$('#stOut').onclick = () => { BC.signOut(); render(); };
  BC.$('#stClear').onclick = async () => { if(await BC.confirm('<h3>Sab data delete?</h3><p>Competitors, backups aur settings is browser se mit jayenge. YouTube par kuch nahi badlega.</p>','Delete')){ BC.store.keys().forEach(k => BC.store.del(k)); BC.signOut(); render(); } };
}
BC.on('tab', t => { if(t==='setup') render(); });
BC.on('signedin', () => { if(BC.$('#tab-setup').classList.contains('active')) render(); });
})();
