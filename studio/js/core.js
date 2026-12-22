/* BitCops Studio - core: storage, auth, YouTube API, UI helpers */
(function(){
const BC = window.BC = {};
const SCOPES = 'https://www.googleapis.com/auth/youtube.force-ssl https://www.googleapis.com/auth/yt-analytics.readonly';
const DAILY_QUOTA = 10000;

/* ---------- storage ---------- */
BC.store = {
  get(k, d){ try{ const v = localStorage.getItem('bc_'+k); return v==null ? d : JSON.parse(v); }catch(e){ return d; } },
  set(k, v){ try{ localStorage.setItem('bc_'+k, JSON.stringify(v)); return true; }catch(e){ console.warn('store', e); return false; } },
  del(k){ try{ localStorage.removeItem('bc_'+k); }catch(e){} },
  keys(){ try{ return Object.keys(localStorage).filter(k=>k.startsWith('bc_')).map(k=>k.slice(3)); }catch(e){ return []; } }
};

BC.state = { token:null, tokenExp:0, channel:null, videos:[], listeners:{} };
BC.on = (ev, fn) => (BC.state.listeners[ev] = BC.state.listeners[ev] || []).push(fn);
BC.emit = (ev, data) => (BC.state.listeners[ev] || []).forEach(fn => { try{ fn(data); }catch(e){ console.error(e); } });

/* ---------- helpers ---------- */
BC.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
BC.$ = (sel, root=document) => root.querySelector(sel);
BC.$$ = (sel, root=document) => Array.from(root.querySelectorAll(sel));
BC.fmt = n => { n = Number(n)||0; if(n>=1e6) return (n/1e6).toFixed(n>=1e7?0:1)+'M'; if(n>=1e3) return (n/1e3).toFixed(n>=1e4?0:1)+'K'; return String(Math.round(n)); };
BC.fmtFull = n => (Number(n)||0).toLocaleString('en-US');
BC.sleep = ms => new Promise(r => setTimeout(r, ms));
BC.daysAgo = iso => Math.max(1, (Date.now() - new Date(iso).getTime()) / 864e5);
BC.ago = iso => { const d = BC.daysAgo(iso); if(d<1.5) return 'today'; if(d<30) return Math.round(d)+'d ago'; if(d<365) return Math.round(d/30)+'mo ago'; return (d/365).toFixed(1)+'y ago'; };
BC.isoDur = s => { const m = /P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(s||''); if(!m) return 0; return (+m[1]||0)*86400+(+m[2]||0)*3600+(+m[3]||0)*60+(+m[4]||0); };
BC.durTxt = sec => { const h=Math.floor(sec/3600), m=Math.floor(sec%3600/60), s=sec%60; return (h? h+':'+String(m).padStart(2,'0') : m)+':'+String(s).padStart(2,'0'); };
BC.median = arr => { const a = arr.filter(x=>isFinite(x)).slice().sort((x,y)=>x-y); if(!a.length) return 0; const i=Math.floor(a.length/2); return a.length%2 ? a[i] : (a[i-1]+a[i])/2; };
BC.isoDate = d => d.toISOString().slice(0,10);
BC.download = (name, text, type='application/json') => { const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([text],{type})); a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href), 2000); };
BC.copy = async text => { try{ await navigator.clipboard.writeText(text); BC.toast('Copy ho gaya ✔'); }catch(e){ const t=document.createElement('textarea'); t.value=text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); BC.toast('Copy ho gaya ✔'); } };

/* ---------- UI ---------- */
BC.toast = (msg, type) => {
  const el = document.createElement('div'); el.className = 'toast' + (type==='err' ? ' err' : ''); el.textContent = msg;
  BC.$('#toasts').appendChild(el); setTimeout(()=>el.remove(), type==='err' ? 7000 : 3500);
};
BC.modal = html => { BC.$('#modalBody').innerHTML = html; BC.$('#modal').classList.remove('hidden'); BC.$('#modal').scrollTop = 0; return BC.$('#modalBody'); };
BC.closeModal = () => { BC.$('#modal').classList.add('hidden'); BC.$('#modalBody').innerHTML=''; };
BC.confirm = (html, okText='Haan, karo') => new Promise(res => {
  const b = BC.modal(`<div>${html}</div><div class="row" style="margin-top:14px;justify-content:flex-end"><button class="btn btn-ghost" data-x>Cancel</button><button class="btn" data-ok>${BC.esc(okText)}</button></div>`);
  b.querySelector('[data-x]').onclick = () => { BC.closeModal(); res(false); };
  b.querySelector('[data-ok]').onclick = () => { BC.closeModal(); res(true); };
});
/* in-page yes/no box on top of any modal (no native dialogs: they freeze browser automation) */
BC.ask = (msg, okText='Haan') => new Promise(res => {
  const o = document.createElement('div'); o.className = 'askbox';
  o.innerHTML = `<div class="askcard"><p>${BC.esc(msg)}</p><div class="row" style="justify-content:flex-end"><button class="btn btn-ghost" data-n>Nahi</button><button class="btn" data-y>${BC.esc(okText)}</button></div></div>`;
  document.body.appendChild(o);
  o.querySelector('[data-n]').onclick = () => { o.remove(); res(false); };
  o.querySelector('[data-y]').onclick = () => { o.remove(); res(true); };
});
BC.scoreClass = s => s>=75 ? 'hi' : s>=50 ? 'mid' : 'lo';

/* ---------- quota (resets midnight Pacific) ---------- */
BC.ptDay = () => new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles'}).format(new Date());
BC.quota = () => { const q = BC.store.get('quota', {day:'', used:0, search:0}); if(q.day !== BC.ptDay()) return {day:BC.ptDay(), used:0, search:0}; return q; };
BC.addQuota = (units, isSearch) => { const q = BC.quota(); q.used += units; if(isSearch) q.search += 1; BC.store.set('quota', q); BC.renderQuota(); };
BC.renderQuota = () => { const q = BC.quota(); const p = BC.$('#quotaPill'); if(!p) return; p.textContent = BC.fmtFull(q.used)+' / 10,000'; p.style.color = q.used > 8000 ? 'var(--red)' : q.used > 5000 ? 'var(--amber)' : ''; };
BC.DAILY_QUOTA = DAILY_QUOTA;

/* ---------- auth (Google Identity Services token flow, nothing stored on any server) ---------- */
BC.isSignedIn = () => !!BC.state.token && Date.now() < BC.state.tokenExp;
(function restore(){ try{ const t = JSON.parse(sessionStorage.getItem('bc_tok')||'null'); if(t && t.e > Date.now()){ BC.state.token=t.t; BC.state.tokenExp=t.e; } }catch(e){} })();

BC.waitGIS = async () => { for(let i=0;i<50;i++){ if(window.google && google.accounts && google.accounts.oauth2) return true; await BC.sleep(100); } return false; };

let pendingSignIn = null;
BC.signIn = (interactive=true) => {
  if(pendingSignIn) return pendingSignIn;
  pendingSignIn = (async () => {
    const cid = (BC.store.get('clientId','')||'').trim();
    if(!cid){ BC.goTab('setup'); throw new Error('Pehle Setup tab mein apna Google OAuth Client ID daalein.'); }
    if(!await BC.waitGIS()) throw new Error('Google sign-in script load nahi hui. Internet check karein.');
    return new Promise((resolve, reject) => {
      const tc = google.accounts.oauth2.initTokenClient({
        client_id: cid, scope: SCOPES,
        callback: r => {
          if(r.error){ reject(new Error('Sign-in error: '+r.error)); return; }
          BC.state.token = r.access_token; BC.state.tokenExp = Date.now() + (Number(r.expires_in||3600)-60)*1000;
          try{ sessionStorage.setItem('bc_tok', JSON.stringify({t:BC.state.token, e:BC.state.tokenExp})); }catch(e){}
          BC.renderAuth(); BC.emit('signedin'); resolve(true);
        },
        error_callback: e => reject(new Error(e && e.type==='popup_closed' ? 'Sign-in window band ho gayi.' : 'Sign-in nahi hua ('+(e&&e.type||'popup blocked')+'). Popup allow karein.'))
      });
      // always show Google's account + channel chooser so the right channel (e.g. a Brand Account) can be picked
      tc.requestAccessToken({prompt: 'select_account consent'});
    });
  })().finally(()=>{ pendingSignIn = null; });
  return pendingSignIn;
};
BC.signOut = () => {
  BC.state.channel = null; BC.state.videos = []; BC.store.del('channel'); BC.store.del('videos'); BC.store.del('snaps');
  if(BC.state.token && window.google && google.accounts && google.accounts.oauth2){ try{ google.accounts.oauth2.revoke(BC.state.token, ()=>{}); }catch(e){} }
  BC.state.token=null; BC.state.tokenExp=0; sessionStorage.removeItem('bc_tok'); BC.renderAuth(); BC.toast('Sign out ho gaya');
};
BC.renderAuth = () => { const b = BC.$('#authBtn'); if(!b) return; if(BC.isSignedIn()){ b.textContent='Sign out'; b.classList.add('btn-ghost'); } else { b.textContent='Sign in'; b.classList.remove('btn-ghost'); } };

/* ---------- API ---------- */
async function call(url, opt, units, isSearch){
  if(!BC.isSignedIn()) await BC.signIn();
  opt.headers = Object.assign({}, opt.headers, {Authorization:'Bearer '+BC.state.token});
  let r;
  try{ r = await fetch(url, opt); }
  catch(e){ throw new Error('Network error: '+e.message); }
  BC.addQuota(units, isSearch);
  if(r.status === 401){ BC.state.token=null; sessionStorage.removeItem('bc_tok'); BC.renderAuth(); throw new Error('Login expire ho gaya. Dobara "Sign in" dabayein.'); }
  const j = await r.json().catch(()=>({}));
  if(!r.ok){
    const reason = j.error && j.error.errors && j.error.errors[0] && j.error.errors[0].reason;
    let msg = (j.error && j.error.message) || ('HTTP '+r.status);
    if(reason === 'quotaExceeded') msg = 'Aaj ka free API quota khatam. Pakistan time ~1pm (midnight Pacific) ke baad reset hoga.';
    const err = new Error(msg); err.reason = reason; err.status = r.status; throw err;
  }
  return j;
}
BC.yt = (path, {method='GET', params={}, body, units=1, isSearch=false}={}) => {
  const url = new URL('https://www.googleapis.com/youtube/v3/'+path);
  Object.entries(params).forEach(([k,v]) => { if(v!=null && v!=='') url.searchParams.set(k, v); });
  const opt = {method};
  if(body !== undefined){ opt.body = JSON.stringify(body); opt.headers = {'Content-Type':'application/json'}; }
  return call(url, opt, units, isSearch);
};
BC.ytAnalytics = params => {
  const url = new URL('https://youtubeanalytics.googleapis.com/v2/reports');
  Object.entries(Object.assign({ids:'channel==MINE'}, params)).forEach(([k,v]) => { if(v!=null) url.searchParams.set(k, v); });
  return call(url, {method:'GET'}, 0);
};
BC.setThumbnail = (videoId, blob) => {
  const url = new URL('https://www.googleapis.com/upload/youtube/v3/thumbnails/set');
  url.searchParams.set('videoId', videoId); url.searchParams.set('uploadType','media');
  return call(url, {method:'POST', body:blob, headers:{'Content-Type': blob.type || 'image/jpeg'}}, 50);
};

/* raw text (caption download) */
BC.ytText = async (path, params={}, units=1) => {
  if(!BC.isSignedIn()) await BC.signIn();
  const url = new URL('https://www.googleapis.com/youtube/v3/'+path);
  Object.entries(params).forEach(([k,v]) => { if(v!=null) url.searchParams.set(k, v); });
  const r = await fetch(url, {headers:{Authorization:'Bearer '+BC.state.token}});
  BC.addQuota(units);
  if(!r.ok){ let m = 'HTTP '+r.status; try{ const j = await r.json(); m = (j.error&&j.error.message)||m; }catch(e){} throw new Error(m); }
  return r.text();
};
/* captions: list (50 units) + download (200 units) as plain timed lines */
BC.getTranscript = async videoId => {
  const l = await BC.yt('captions', {params:{part:'snippet', videoId}, units:50});
  const items = (l.items||[]);
  if(!items.length) throw new Error('Is video par koi caption track nahi mila.');
  const pick = items.find(c => c.snippet.trackKind !== 'asr' && /^(ur|hi)/.test(c.snippet.language)) || items.find(c => c.snippet.trackKind !== 'asr') || items[0];
  const srt = await BC.ytText('captions/'+pick.id, {tfmt:'srt'}, 200);
  const lines = [];
  srt.split(/\r?\n\r?\n/).forEach(b => {
    const m = b.match(/(\d\d):(\d\d):(\d\d)[,.]\d+\s*-->/); if(!m) return;
    const t = (+m[1])*3600 + (+m[2])*60 + (+m[3]);
    const txt = b.split(/\r?\n/).slice(2).join(' ').replace(/<[^>]+>/g,'').trim();
    if(txt) lines.push({t, txt});
  });
  // merge into ~30 second blocks
  const out = []; let cur = null;
  lines.forEach(x => { if(!cur || x.t - cur.t >= 30){ cur = {t:x.t, txt:x.txt}; out.push(cur); } else cur.txt += ' ' + x.txt; });
  return {lang: pick.snippet.language, kind: pick.snippet.trackKind, text: out.map(x => BC.fmtTime(x.t)+' '+x.txt).join('\n')};
};
BC.fmtTime = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s/3600), m = Math.floor(s%3600/60), x = s%60; return (h ? h+':'+String(m).padStart(2,'0') : String(m).padStart(2,'0'))+':'+String(x).padStart(2,'0'); };
BC.parseTime = str => { const p = str.split(':').map(Number); if(p.some(isNaN)) return NaN; return p.reduce((a,b)=>a*60+b, 0); };
/* chapters: validate YouTube rules */
BC.parseChapters = (text, duration) => {
  const rows = []; const errs = [];
  (text||'').split(/\r?\n/).forEach(l => { const m = l.trim().match(/^((?:\d{1,2}:)?\d{1,2}:\d{2})\s*[-–—|:]?\s*(.+)$/); if(m) rows.push({t:BC.parseTime(m[1]), title:m[2].trim()}); });
  if(rows.length < 3) errs.push('Kam az kam 3 chapters chahiye');
  if(rows.length && rows[0].t !== 0) errs.push('Pehla chapter 00:00 se shuru hona chahiye');
  for(let i=1;i<rows.length;i++){ if(rows[i].t <= rows[i-1].t) errs.push(`Line ${i+1}: waqt pichle se zyada hona chahiye`); else if(rows[i].t - rows[i-1].t < 10) errs.push(`Line ${i}: chapter 10 second se lamba hona chahiye`); }
  if(duration && rows.length && duration - rows[rows.length-1].t < 10) errs.push('Aakhri chapter video khatam hone se 10s pehle shuru ho');
  return {rows, errs};
};
BC.applyChapters = (desc, rows) => {
  const block = '⏱️ Chapters:\n' + rows.map(r => BC.fmtTime(r.t)+' '+r.title).join('\n');
  const re = /⏱️ Chapters:\n(?:(?:\d{1,2}:)?\d{1,2}:\d{2}[^\n]*\n?)+/;
  if(re.test(desc)) return desc.replace(re, block + '\n');
  // put after the "Is video mein" bullets if present, else after first paragraph
  const i = desc.indexOf('\n\n', Math.max(0, desc.indexOf('✅')));
  if(desc.includes('✅') && i > 0) return desc.slice(0, i) + '\n\n' + block + desc.slice(i);
  const j = desc.indexOf('\n\n'); return j > 0 ? desc.slice(0, j) + '\n\n' + block + desc.slice(j) : desc + '\n\n' + block;
};
/* status / schedule (50 units) */
BC.saveStatus = async (id, privacyStatus, publishAt) => {
  const status = {privacyStatus};
  if(publishAt){ status.privacyStatus = 'private'; status.publishAt = new Date(publishAt).toISOString(); }
  const j = await BC.yt('videos', {method:'PUT', params:{part:'status'}, body:{id, status}, units:50});
  BC.updateCachedVideo({id, privacy:j.status.privacyStatus});
  return j;
};
/* playlists */
BC.myPlaylists = async () => {
  if(BC.state.playlists) return BC.state.playlists;
  let out = [], token = '';
  do{ const j = await BC.yt('playlists', {params:{part:'snippet,contentDetails', mine:'true', maxResults:50, pageToken:token}}); out.push(...(j.items||[])); token = j.nextPageToken||''; } while(token);
  BC.state.playlists = out.map(p => ({id:p.id, title:p.snippet.title, count:p.contentDetails.itemCount}));
  return BC.state.playlists;
};
BC.addToPlaylist = (playlistId, videoId) => BC.yt('playlistItems', {method:'POST', params:{part:'snippet'}, body:{snippet:{playlistId, resourceId:{kind:'youtube#video', videoId}}}, units:50});

/* ---------- channel + video cache ---------- */
BC.loadChannel = async (force) => {
  if(BC.state.channel && !force) return BC.state.channel;
  const j = await BC.yt('channels', {params:{part:'snippet,statistics,contentDetails,brandingSettings', mine:'true'}});
  if(!j.items || !j.items.length) throw new Error('Is Google account par koi YouTube channel nahi mila. Sign in karte waqt BitCops channel chunein.');
  BC.state.channel = j.items[0]; BC.store.set('channel', BC.state.channel); BC.emit('channel', BC.state.channel);
  return BC.state.channel;
};

BC.videoFromApi = v => ({
  id: v.id,
  title: v.snippet.title,
  description: v.snippet.description || '',
  tags: v.snippet.tags || [],
  categoryId: v.snippet.categoryId,
  defaultLanguage: v.snippet.defaultLanguage,
  defaultAudioLanguage: v.snippet.defaultAudioLanguage,
  publishedAt: v.snippet.publishedAt,
  thumb: (v.snippet.thumbnails.medium || v.snippet.thumbnails.default || {}).url,
  thumbHi: (v.snippet.thumbnails.maxres || v.snippet.thumbnails.high || v.snippet.thumbnails.medium || {}).url,
  hasMaxres: !!v.snippet.thumbnails.maxres,
  duration: BC.isoDur(v.contentDetails && v.contentDetails.duration),
  views: +((v.statistics||{}).viewCount||0),
  likes: +((v.statistics||{}).likeCount||0),
  comments: +((v.statistics||{}).commentCount||0),
  privacy: (v.status||{}).privacyStatus,
  live: (v.snippet.liveBroadcastContent && v.snippet.liveBroadcastContent!=='none') || !!v.liveStreamingDetails
});

BC.fetchVideosByIds = async (ids, parts='snippet,statistics,contentDetails,status') => {
  const out = [];
  for(let i=0;i<ids.length;i+=50){
    const j = await BC.yt('videos', {params:{part:parts, id:ids.slice(i,i+50).join(','), maxResults:50}});
    out.push(...(j.items||[]));
  }
  return out;
};

BC.loadVideos = async (force, onProgress) => {
  if(!force){ const c = BC.store.get('videos', null); if(c && c.list && c.list.length){ BC.state.videos = c.list; BC.state.videosAt = c.at; return c.list; } }
  const ch = await BC.loadChannel();
  const uploads = ch.contentDetails.relatedPlaylists.uploads;
  let ids = [], token = '';
  do{
    const j = await BC.yt('playlistItems', {params:{part:'contentDetails', playlistId:uploads, maxResults:50, pageToken:token}});
    ids.push(...(j.items||[]).map(x=>x.contentDetails.videoId));
    token = j.nextPageToken || '';
    onProgress && onProgress(ids.length);
  } while(token && ids.length < 2000);
  const raw = await BC.fetchVideosByIds(ids);
  const list = raw.map(BC.videoFromApi);
  // view snapshot for "gaining views since last check"
  const snaps = BC.store.get('snaps', []);
  snaps.push({at:Date.now(), v:Object.fromEntries(list.map(x=>[x.id,x.views]))});
  while(snaps.length > 30) snaps.shift();
  BC.store.set('snaps', snaps);
  BC.state.videos = list; BC.state.videosAt = Date.now();
  if(!BC.store.set('videos', {at:Date.now(), list})){ BC.store.set('videos', {at:Date.now(), list:list.map(x=>Object.assign({}, x, {description:x.description.slice(0,1500)}))}); }
  BC.emit('videos', list);
  return list;
};
BC.updateCachedVideo = v => {
  const i = BC.state.videos.findIndex(x=>x.id===v.id);
  if(i>=0) BC.state.videos[i] = Object.assign({}, BC.state.videos[i], v);
  BC.store.set('videos', {at:BC.state.videosAt||Date.now(), list:BC.state.videos});
};

/* ---------- write: metadata with automatic backup ---------- */
BC.backupOriginal = v => {
  const b = BC.store.get('backups', {});
  if(!b[v.id]){ b[v.id] = {at:Date.now(), title:v.title, description:v.description, tags:v.tags}; BC.store.set('backups', b); }
};
BC.saveMetadata = async (id, {title, description, tags}) => {
  // always re-read the live snippet so nothing else gets overwritten
  const cur = (await BC.fetchVideosByIds([id], 'snippet'))[0];
  if(!cur) throw new Error('Video nahi mili: '+id);
  const s = cur.snippet;
  BC.backupOriginal({id, title:s.title, description:s.description||'', tags:s.tags||[]});
  const snippet = {
    title: (title ?? s.title).slice(0,100),
    description: (description ?? s.description ?? '').slice(0,5000),
    tags: tags ?? s.tags ?? [],
    categoryId: s.categoryId
  };
  if(s.defaultLanguage) snippet.defaultLanguage = s.defaultLanguage;
  if(s.defaultAudioLanguage) snippet.defaultAudioLanguage = s.defaultAudioLanguage;
  if(!snippet.title.trim()) throw new Error('Title khaali nahi ho sakta');
  if(/[<>]/.test(snippet.title) || /[<>]/.test(snippet.description)) throw new Error('YouTube title/description mein < aur > allowed nahi.');
  if(snippet.tags.join(',').length > 500) throw new Error('Tags 500 characters se zyada hain');
  const j = await BC.yt('videos', {method:'PUT', params:{part:'snippet'}, body:{id, snippet}, units:50});
  BC.updateCachedVideo({id, title:j.snippet.title, description:j.snippet.description||'', tags:j.snippet.tags||[]});
  return j;
};

/* ---------- JSONP (YouTube search suggestions, free & unlimited) ---------- */
let jsonpN = 0;
BC.jsonp = (url, timeout=8000) => new Promise((resolve, reject) => {
  const cb = '__bcjp' + (++jsonpN) + '_' + Date.now();
  const s = document.createElement('script');
  const t = setTimeout(() => { cleanup(); reject(new Error('timeout')); }, timeout);
  function cleanup(){ clearTimeout(t); delete window[cb]; s.remove(); }
  window[cb] = data => { cleanup(); resolve(data); };
  s.src = url + (url.includes('?') ? '&' : '?') + 'callback=' + cb;
  s.onerror = () => { cleanup(); reject(new Error('load error')); };
  document.head.appendChild(s);
});
BC.suggest = async (q, hl='en', gl='PK') => {
  const d = await BC.jsonp('https://suggestqueries.google.com/complete/search?client=youtube&ds=yt&hl='+encodeURIComponent(hl)+'&gl='+encodeURIComponent(gl)+'&q='+encodeURIComponent(q));
  return (d && d[1] || []).map(x => Array.isArray(x) ? x[0] : x).filter(Boolean);
};

BC.goTab = name => {
  BC.$$('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab===name));
  BC.$$('.tab').forEach(t => t.classList.toggle('active', t.id==='tab-'+name));
  BC.store.set('tab', name);
  BC.emit('tab', name);
  window.scrollTo(0,0);
};

/* ---------- AI handoff (free: use your Claude chat) ---------- */
BC.aiPrompt = (kind, data) => {
  const brand = 'Channel: BitCops (Ethical Hacking, Kali Linux & Cybersecurity education in Urdu/Hindi; Online & Local Batches; WhatsApp 0318-7066354; bitcops.net).';
  if(kind === 'seo') return `${brand}\nTask: Is YouTube video ka SEO improve karo. Search intent aur YouTube search suggestions dekh kar:\n- 1 best title (max 100 chars, main keyword shuru mein)\n- Description (pehli 2 lines mein keyword, "Is video mein aap seekhenge" bullets, BitCops footer)\n- 10-15 tags (total < 500 chars)\n- 3 hashtags\nJawab SIRF is JSON format mein do: {"title":"...","description":"...","tags":["..."]}\n\nCurrent title: ${data.title}\nCurrent tags: ${(data.tags||[]).join(', ')}\nViews: ${data.views}\nCurrent description:\n${(data.description||'').slice(0,3000)}\n${data.keywords ? '\nKeyword ideas (YouTube suggestions): '+data.keywords.join(', ') : ''}`;
  if(kind === 'ideas') return `${brand}\nTask: Mere niche ke liye 10 next video ideas do (title + hook + kyun chalegi).\nCompetitor outlier videos (jo normal se zyada chali):\n${data.map(o=>`- "${o.title}" (${BC.fmt(o.views)} views, ${o.score.toFixed(1)}x channel median, ${o.channel})`).join('\n')}`;
  if(kind === 'keyword') return `${brand}\nTask: Keyword "${data.q}" ke liye video plan karo: 5 titles, thumbnail text idea, aur 15 tags.\nYouTube suggestions: ${data.suggestions.slice(0,40).join(', ')}\nTop ranking videos:\n${(data.top||[]).map(v=>`- "${v.title}" (${BC.fmt(v.views)} views, ${v.channel})`).join('\n')}`;
  if(kind === 'chapters') return `${brand}\nTask: Is video ke transcript se YouTube chapters banao.\nRules: pehla chapter 00:00, kam az kam 3 aur zyada se zyada 12 chapters, har chapter 10 second se lamba, waqt transcript ke asal waqt se lo (andaza na lagao), title chhote (2-6 words) aur search-friendly.\nJawab SIRF lines mein do, har line: MM:SS Title\n\nVideo: ${data.title}\nLength: ${BC.fmtTime(data.duration)}\nTranscript:\n${(data.transcript||'').slice(0,12000)}`;
  if(kind === 'reply') return `${brand}\nTask: Is YouTube comment ka chhota, dostana jawab likho, Roman Urdu mein (commenter English mein likhe to English). Sawal ho to seedha jawab do; agar video ya course se mutalliq ho to BitCops course/WhatsApp ka zikr sirf zaroorat ho to. 1-3 lines. Sirf jawab likho.\n\nVideo: ${data.video}\nComment (${data.author}): ${data.text}`;
  return '';
};
BC.trafficName = k => ({YT_SEARCH:'YouTube search', SUBSCRIBER:'Browse / Home', RELATED_VIDEO:'Suggested videos', EXT_URL:'External websites', NO_LINK_OTHER:'Direct / unknown', PLAYLIST:'Playlists', YT_CHANNEL:'Channel page', YT_OTHER_PAGE:'Other YouTube pages', NOTIFICATION:'Notifications', SHORTS:'Shorts feed', END_SCREEN:'End screens', ANNOTATION:'Cards', HASHTAGS:'Hashtags', SOUND_PAGE:'Sound page', LIVE_REDIRECT:'Live redirect', CAMPAIGN_CARD:'Campaign card', VIDEO_REMIXES:'Remixes', YT_PLAYLIST_PAGE:'Playlist page', ADVERTISING:'Ads'}[k] || k);
})();
