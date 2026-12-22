/* BitCops Studio - Thumbnail maker (1280x720, BitCops brand) */
(function(){
let W = 1280, H = 720; const BG = '#0D1117';
const setSize = () => { if(cfg.format === 'short'){ W = 1080; H = 1920; } else { W = 1280; H = 720; } };
const root = () => BC.$('#tab-thumbs');
const imgs = {};
const loadImg = src => imgs[src] || (imgs[src] = new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }));
const DEF = {line1:'ETHICAL HACKING', line2:'FOR BEGINNERS', chip:'FREE COURSE', tag:'URDU / HINDI', layout:'right', visual:'terminal', visText:'$ nmap -sV target\n[+] 22/tcp open ssh\n[+] 80/tcp open http', accent:'#00FF88', logo:'none', photo:true, videoId:'', format:'long'};
let cfg = Object.assign({}, DEF, BC.store.get('thumbCfg', {}));
let customImg = null;
setSize();

function shell(){
  const accents = [['#00FF88','Green'],['#FF4D6D','Red'],['#22D3EE','Cyan'],['#FFB020','Amber'],['#A78BFA','Purple']];
  root().innerHTML = `<div class="thumb-wrap">
    <div><canvas id="thumbCanvas" class="${cfg.format==='short'?'short':''}" width="${W}" height="${H}"></canvas>
      <div class="row" style="margin-top:10px"><button class="btn" id="thDl">⬇ Download JPG</button><button class="btn btn-ghost" id="thSet">YouTube video par lagao</button><button class="btn btn-ghost" id="thReset">Reset</button></div>
      <p class="small muted">Tip: headline 2-4 words rakhein. Phone par chhoti nazar aati hai, is liye bada aur bold behtar hai.</p></div>
    <div class="card" style="margin:0">
      <label>Format</label><select id="th_format"><option value="long">Long video (16:9 · 1280×720)</option><option value="short">Short (9:16 · 1080×1920)</option></select>
      <label>Video se auto-fill</label><select id="thVid"><option value="">— video chunein (optional) —</option></select>
      <label>Headline line 1 (white)</label><input type="text" id="th_line1">
      <label>Headline line 2 (color)</label><input type="text" id="th_line2">
      <div class="grid g2"><div><label>Chip (upar)</label><input type="text" id="th_chip"></div><div><label>Bottom tag</label><input type="text" id="th_tag"></div></div>
      <div class="grid g2">
        <div><label>Layout</label><select id="th_layout"><option value="right">Hacker right</option><option value="left">Hacker left</option><option value="none">No hacker (big visual)</option></select></div>
        <div><label>Accent color</label><select id="th_accent">${accents.map(a=>`<option value="${a[0]}">${a[1]}</option>`).join('')}</select></div>
      </div>
      <div class="grid g2">
        <div><label>Visual</label><select id="th_visual">
          <option value="terminal">Terminal</option><option value="phone">Phone + terminal</option><option value="shield">Shield</option><option value="lock">Lock</option>
          <option value="bug">Bug (bug bounty)</option><option value="globe">Globe / network</option><option value="code">&lt;/&gt; Code</option><option value="warning">Warning</option>
          <option value="roadmap">Roadmap steps</option><option value="custom">Meri image</option><option value="none">None</option></select></div>
        <div><label>Logo</label><select id="th_logo"><option value="none">None</option><option value="tux">Linux (Tux)</option><option value="android">Android</option><option value="python">Python</option><option value="metasploit">Metasploit</option></select></div>
      </div>
      <label>Visual ka text (terminal/phone/roadmap: har line alag)</label><textarea id="th_visText" style="min-height:70px"></textarea>
      <label>Apni image (visual ke liye)</label><input type="file" id="thImg" accept="image/*">
    </div></div>`;
  ['line1','line2','chip','tag','layout','visual','visText','accent','logo','format'].forEach(k => {
    const el = BC.$('#th_'+k); el.value = cfg[k]; el.oninput = el.onchange = () => { cfg[k] = el.value; save(); if(k==='format'){ setSize(); shell(); } else draw(); };
  });
  BC.$('#thImg').onchange = e => { const f = e.target.files[0]; if(!f) return; const r = new FileReader(); r.onload = () => { loadImg(r.result).then(i => { customImg = i; cfg.visual = 'custom'; BC.$('#th_visual').value = 'custom'; draw(); }); }; r.readAsDataURL(f); };
  BC.$('#thDl').onclick = async () => { const b = await exportBlob(); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = cfg.format==='short' ? 'bitcops-short-thumbnail.jpg' : 'bitcops-thumbnail.jpg'; a.click(); };
  BC.$('#thSet').onclick = setOnYoutube;
  BC.$('#thReset').onclick = () => { const f = cfg.format; cfg = Object.assign({}, DEF, {format:f}); customImg = null; save(); shell(); };
  fillVideos();
  BC.$('#thVid').onchange = e => { const v = BC.state.videos.find(x=>x.id===e.target.value); if(v) applyVideo(v); };
  draw();
}
function save(){ BC.store.set('thumbCfg', cfg); }
function fillVideos(){
  const sel = BC.$('#thVid'); if(!sel) return;
  const vids = (BC.state.videos.length ? BC.state.videos : (BC.store.get('videos',{}).list||[])).filter(v=> cfg.format==='short' ? v.duration<=180 : v.duration>180).sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt));
  if(!BC.state.videos.length && vids.length) BC.state.videos = BC.store.get('videos',{}).list;
  sel.innerHTML = '<option value="">— video chunein (optional) —</option>' + vids.map(v => `<option value="${BC.esc(v.id)}">${BC.esc(v.title.slice(0,80))}</option>`).join('');
  if(cfg.videoId) sel.value = cfg.videoId;
}
function applyVideo(v){
  cfg.videoId = v.id;
  const main = v.title.split(/[:|(\-–]/)[0].trim().replace(/\?/g,'').toUpperCase();
  const w = main.split(/\s+/);
  cfg.line1 = w.slice(0, Math.ceil(w.length/2)).join(' ');
  cfg.line2 = w.slice(Math.ceil(w.length/2)).join(' ') || 'TUTORIAL';
  const t = v.title.toLowerCase();
  cfg.visual = /bug bounty/.test(t) ? 'bug' : /roadmap/.test(t) ? 'roadmap' : /mobile|android|termux|phone/.test(t) ? 'phone' : /osint|dork|google|recon|footprint/.test(t) ? 'globe' : /password|brute|hydra|crack/.test(t) ? 'lock' : /phish|scam|fake|attack/.test(t) ? 'warning' : /python|code|script|xss|sql/.test(t) ? 'code' : /secur|protect|privacy|vpn/.test(t) ? 'shield' : 'terminal';
  cfg.logo = /metasploit|msf/.test(t) ? 'metasploit' : /linux|kali|ubuntu|bandit|termux/.test(t) ? 'tux' : /android|mobile|termux/.test(t) ? 'android' : /python/.test(t) ? 'python' : 'none';
  cfg.chip = /part\s*\d/i.test(v.title) ? (v.title.match(/part\s*\d+/i)[0].toUpperCase()) : /module\s*\d/i.test(v.title) ? v.title.match(/module\s*\d+/i)[0].toUpperCase() : /beginner/.test(t) ? 'FOR BEGINNERS' : 'PRACTICAL';
  ['line1','line2','chip','visual','logo'].forEach(k => { const el = BC.$('#th_'+k); if(el) el.value = cfg[k]; });
  const sel = BC.$('#thVid'); if(sel) sel.value = v.id;
  save(); draw();
}
BC.thumbFromVideo = v => { BC.goTab('thumbs'); setTimeout(() => applyVideo(v), 50); };

/* ---------- drawing ---------- */
function rr(c, x, y, w, h, r){ c.beginPath(); c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r); c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath(); }
function hexA(hex, a){ const n = parseInt(hex.slice(1),16); return `rgba(${n>>16&255},${n>>8&255},${n&255},${a})`; }
function fitLines(c, text, maxW, maxSize, minSize, maxLines, font){
  text = (text||'').trim(); if(!text) return {lines:[], size:maxSize};
  for(let s = maxSize; s >= minSize; s -= 4){
    c.font = `700 ${s}px ${font}`;
    const words = text.split(/\s+/); const lines = []; let cur = '';
    for(const w of words){ const t = cur ? cur+' '+w : w; if(c.measureText(t).width <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; } }
    if(cur) lines.push(cur);
    if(lines.length <= maxLines && lines.every(l => c.measureText(l).width <= maxW)) return {lines, size:s};
  }
  c.font = `700 ${minSize}px ${font}`; return {lines:[text], size:minSize};
}

async function draw(){
  const cv = BC.$('#thumbCanvas'); if(!cv) return;
  try{ await Promise.all([document.fonts.load('700 100px "Space Grotesk"'), document.fonts.load('700 30px "JetBrains Mono"'), document.fonts.load('600 20px Inter')]); }catch(e){}
  if(cv.width !== W || cv.height !== H){ cv.width = W; cv.height = H; }
  if(cfg.format === 'short') return drawShort(cv);
  const c = cv.getContext('2d'); const A = cfg.accent;
  c.clearRect(0,0,W,H); c.fillStyle = BG; c.fillRect(0,0,W,H);
  // grid + glow
  c.strokeStyle = hexA(A, .06); c.lineWidth = 1;
  for(let x=0;x<W;x+=40){ c.beginPath(); c.moveTo(x+.5,0); c.lineTo(x+.5,H); c.stroke(); }
  for(let y=0;y<H;y+=40){ c.beginPath(); c.moveTo(0,y+.5); c.lineTo(W,y+.5); c.stroke(); }
  const left = cfg.layout === 'left', none = cfg.layout === 'none';
  const tx = left ? 600 : 60, tw = none ? 640 : 600;
  let g = c.createRadialGradient(tx+tw/2, 330, 10, tx+tw/2, 330, 520); g.addColorStop(0, hexA(A,.16)); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0,0,W,H);

  // hacker photo
  if(!none){
    try{
      const p = await loadImg('assets/hacker.jpg'); const ps = 760, px = left ? -80 : W - ps + 80, py = -20;
      c.save(); if(left){ c.translate(W,0); c.scale(-1,1); c.drawImage(p, W-px-ps, py, ps, ps); } else c.drawImage(p, px, py, ps, ps); c.restore();
      const fx = left ? px+ps-360 : px;
      g = c.createLinearGradient(fx, 0, fx+360, 0);
      g.addColorStop(left?1:0, BG); g.addColorStop(left?0:1, 'rgba(13,17,23,0)'); c.fillStyle = g; c.fillRect(fx, 0, 360, H);
      g = c.createLinearGradient(0, 0, 0, 90); g.addColorStop(0, BG); g.addColorStop(1, 'rgba(13,17,23,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 90);
      g = c.createLinearGradient(0, H-200, 0, H); g.addColorStop(0, 'rgba(13,17,23,0)'); g.addColorStop(1, BG); c.fillStyle = g; c.fillRect(0, H-200, W, 200);
    }catch(e){}
  }

  // brand
  c.font = '700 30px "JetBrains Mono"'; c.textBaseline = 'alphabetic';
  c.fillStyle = A; c.fillText('$', tx, 74); c.fillStyle = '#F0F6FC'; c.fillText('BIT COPS', tx + c.measureText('$ ').width, 74);
  // chip
  let y = 112;
  if(cfg.chip.trim()){
    c.font = '700 26px "JetBrains Mono"'; const cw = c.measureText(cfg.chip.toUpperCase()).width + 36;
    rr(c, tx, y, cw, 50, 12); c.fillStyle = hexA(A,.12); c.fill(); c.strokeStyle = A; c.lineWidth = 2.5; c.stroke();
    c.fillStyle = A; c.fillText(cfg.chip.toUpperCase(), tx+18, y+34); y += 74;
  } else y += 20;
  // headline
  const h1 = fitLines(c, cfg.line1.toUpperCase(), tw, 112, 52, 2, '"Space Grotesk"');
  c.font = `700 ${h1.size}px "Space Grotesk"`; c.fillStyle = '#F0F6FC'; c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 12;
  let textRight = tx;
  h1.lines.forEach(l => { y += h1.size*.95; c.fillText(l, tx, y); textRight = Math.max(textRight, tx + c.measureText(l).width); });
  const h2 = fitLines(c, cfg.line2.toUpperCase(), tw, 112, 52, 2, '"Space Grotesk"');
  c.font = `700 ${h2.size}px "Space Grotesk"`; c.fillStyle = A; c.shadowColor = hexA(A,.55); c.shadowBlur = 28;
  h2.lines.forEach(l => { y += h2.size*1.0; c.fillText(l, tx, y); textRight = Math.max(textRight, tx + c.measureText(l).width); });
  c.shadowBlur = 0;
  // bottom tag
  if(cfg.tag.trim()){ c.font = '700 28px "JetBrains Mono"'; c.fillStyle = A; c.fillRect(tx, 640, 8, 38); c.fillStyle = '#F0F6FC'; c.fillText(cfg.tag.toUpperCase(), tx+22, 670); }

  // visual box
  const box = none ? {x:760, y:150, w:460, h:420} : left ? {x:60, y:400, w:440, h:260} : {x:650, y:420, w:420, h:250};
  if(!none && !left){
    // keep the visual clear of the headline
    const minX = textRight + 30;
    if(box.x < minX && box.y < y){ box.x = Math.min(minX, W - 220); box.w = Math.min(box.w, W - 20 - box.x); box.h = Math.round(box.w * 0.6); box.y = H - box.h - 40; }
  }
  await drawVisual(c, cfg.visual, box, A);
  // logo
  if(cfg.logo !== 'none'){
    try{ const lg = await loadImg('assets/'+cfg.logo+'.svg'); const big = cfg.logo==='metasploit' ? 1.45 : 1; const s = Math.round((none ? 150 : 130)*big); const lx = none ? 1280-s-40 : left ? 470 : 690, ly = none ? 40 : (big>1 ? 36 : 60);
      c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 16; const r = lg.width/lg.height || 1; c.drawImage(lg, lx, ly, s*Math.min(1,r), s/Math.max(1,r)); c.restore(); }catch(e){}
  }
}


/* ---------- Shorts layout (1080x1920, 9:16) ----------
   Safe zones: top 120px and bottom ~420px are covered by YouTube UI, right ~150px has buttons
   in the lower half. Key text stays in the upper-middle, centred. */
async function drawShort(cv){
  const c = cv.getContext('2d'); const A = cfg.accent;
  c.clearRect(0,0,W,H); c.fillStyle = BG; c.fillRect(0,0,W,H);
  c.strokeStyle = hexA(A, .06); c.lineWidth = 1;
  for(let x=0;x<W;x+=48){ c.beginPath(); c.moveTo(x+.5,0); c.lineTo(x+.5,H); c.stroke(); }
  for(let y=0;y<H;y+=48){ c.beginPath(); c.moveTo(0,y+.5); c.lineTo(W,y+.5); c.stroke(); }
  let g;
  const withPhoto = cfg.layout !== 'none';
  // hacker photo in the lower half (face on the right), faded into the background
  if(withPhoto){
    try{
      const p = await loadImg('assets/hacker.jpg'); const ps = 1240, px = W - ps + 300, py = 880;
      c.drawImage(p, px, py, ps, ps);
      g = c.createLinearGradient(0, py, 0, py+460); g.addColorStop(0, BG); g.addColorStop(1, 'rgba(13,17,23,0)'); c.fillStyle = g; c.fillRect(0, py-2, W, 462);
      g = c.createLinearGradient(px, 0, px+380, 0); g.addColorStop(0, BG); g.addColorStop(1, 'rgba(13,17,23,0)'); c.fillStyle = g; c.fillRect(px-2, py, 382, ps);
      g = c.createLinearGradient(0, H-560, 0, H); g.addColorStop(0, 'rgba(13,17,23,0)'); g.addColorStop(1, BG); c.fillStyle = g; c.fillRect(0, H-560, W, 560);
    }catch(e){}
  }
  g = c.createRadialGradient(W/2, 560, 20, W/2, 560, 640); g.addColorStop(0, hexA(A,.16)); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0,0,W,H);
  c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  // brand
  c.font = '700 46px "JetBrains Mono"'; const bw = c.measureText('$ BIT COPS').width; const bx = W/2 - bw/2;
  c.textAlign = 'left'; c.fillStyle = A; c.fillText('$', bx, 200); c.fillStyle = '#F0F6FC'; c.fillText('BIT COPS', bx + c.measureText('$ ').width, 200); c.textAlign = 'center';
  // chip
  let y = 250;
  if(cfg.chip.trim()){
    c.font = '700 42px "JetBrains Mono"'; const ct = cfg.chip.toUpperCase(); const cw = c.measureText(ct).width + 56;
    rr(c, W/2-cw/2, y, cw, 78, 18); c.fillStyle = hexA(A,.14); c.fill(); c.strokeStyle = A; c.lineWidth = 4; c.stroke();
    c.fillStyle = A; c.fillText(ct, W/2, y+54); y += 110;
  } else y += 30;
  // headline (big, centred)
  const tw = 940;
  const h1 = fitLines(c, cfg.line1.toUpperCase(), tw, 168, 80, 2, '"Space Grotesk"');
  c.font = `700 ${h1.size}px "Space Grotesk"`; c.fillStyle = '#F0F6FC'; c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 18;
  h1.lines.forEach(l => { y += h1.size*.98; c.fillText(l, W/2, y); });
  const h2 = fitLines(c, cfg.line2.toUpperCase(), tw, 168, 80, 2, '"Space Grotesk"');
  c.font = `700 ${h2.size}px "Space Grotesk"`; c.fillStyle = A; c.shadowColor = hexA(A,.6); c.shadowBlur = 40;
  h2.lines.forEach(l => { y += h2.size*1.02; c.fillText(l, W/2, y); });
  c.shadowBlur = 0;
  // logo (above the visual, centred)
  let vy = Math.max(y + 60, 860);
  if(cfg.logo !== 'none'){
    try{ const lg = await loadImg('assets/'+cfg.logo+'.svg'); const s = cfg.logo==='metasploit' ? 230 : 190; const r = lg.width/lg.height || 1;
      c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 20; const lw = s*Math.min(1,r), lh = s/Math.max(1,r); c.drawImage(lg, W/2-lw/2, vy, lw, lh); c.restore(); vy += lh + 40; }catch(e){}
  }
  // visual on the left so the hacker's face (right) stays visible
  const ph = cfg.visual === 'phone';
  const box = withPhoto ? (ph ? {x: 40, y: Math.min(vy, 1500-640), w: 520, h: 640} : {x: 50, y: Math.min(vy, 1480-380), w: 600, h: 380})
                        : (ph ? {x: 240, y: Math.min(vy, 1500-640), w: 600, h: 640} : {x: 110, y: Math.min(vy, 1480-440), w: 860, h: 440});
  c.textAlign = 'left';
  await drawVisual(c, cfg.visual, box, A);
  // bottom tag (above the bottom UI), on its own pill so it reads over the photo
  if(cfg.tag.trim()){
    c.font = '700 44px "JetBrains Mono"'; const tt = cfg.tag.toUpperCase(); const ttw = c.measureText(tt).width;
    const pw = ttw + 76, px0 = W/2 - pw/2, py0 = 1540;
    rr(c, px0, py0, pw, 84, 20); c.fillStyle = 'rgba(13,17,23,.92)'; c.fill(); c.strokeStyle = hexA(A,.7); c.lineWidth = 3; c.stroke();
    c.fillStyle = A; c.fillRect(px0+26, py0+20, 10, 44); c.textAlign = 'left'; c.fillStyle = '#F0F6FC'; c.fillText(tt, px0+50, py0+58);
  }
  c.textAlign = 'left'; c.textBaseline = 'alphabetic';
}

async function drawVisual(c, kind, b, A){
  if(kind === 'none') return;
  const W2 = '#F0F6FC';
  c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
  const panel = () => { rr(c, b.x, b.y, b.w, b.h, 18); c.fillStyle = 'rgba(22,27,34,.92)'; c.fill(); c.strokeStyle = hexA(A,.8); c.lineWidth = 3; c.stroke(); };
  const lines = (cfg.visText||'').split('\n').filter(Boolean);
  const cx = b.x + b.w/2, cy = b.y + b.h/2, s = Math.min(b.w, b.h);
  if(kind === 'terminal'){
    panel(); ['#FF5F57','#FEBC2E','#28C840'].forEach((col,i) => { c.fillStyle = col; c.beginPath(); c.arc(b.x+26+i*24, b.y+24, 7, 0, 7); c.fill(); });
    c.font = `700 ${Math.round(b.h/9.5)}px "JetBrains Mono"`;
    lines.slice(0,5).forEach((l,i) => { c.fillStyle = i===0 ? A : (l.startsWith('[-]')||l.startsWith('[!]') ? '#FF4D6D' : W2); c.fillText(l.slice(0,30), b.x+24, b.y+70+i*b.h/6.2); });
  } else if(kind === 'phone'){
    const pw = s*.5, ph = s*.92, px = cx - pw/2, py = cy - ph/2;
    rr(c, px, py, pw, ph, 26); c.fillStyle = '#0B0F14'; c.fill(); c.strokeStyle = A; c.lineWidth = 5; c.stroke();
    rr(c, cx-30, py+12, 60, 10, 5); c.fillStyle = '#2A323C'; c.fill();
    c.font = `700 ${Math.round(pw/11)}px "JetBrains Mono"`;
    (lines.length ? lines : ['$ pkg install nmap']).slice(0,6).forEach((l,i) => { c.fillStyle = i===0 ? A : W2; c.fillText(l.slice(0,16), px+16, py+60+i*pw/7.5); });
  } else if(kind === 'shield' || kind === 'lock'){
    c.shadowColor = hexA(A,.6); c.shadowBlur = 40; c.strokeStyle = A; c.lineWidth = 10; c.fillStyle = hexA(A,.12);
    if(kind === 'shield'){
      const w = s*.62, h = s*.78, x = cx-w/2, y0 = cy-h/2;
      c.beginPath(); c.moveTo(cx, y0); c.lineTo(x+w, y0+h*.18); c.quadraticCurveTo(x+w, y0+h*.75, cx, y0+h); c.quadraticCurveTo(x, y0+h*.75, x, y0+h*.18); c.closePath(); c.fill(); c.stroke();
      c.shadowBlur = 0; c.beginPath(); c.moveTo(cx-w*.22, cy); c.lineTo(cx-w*.04, cy+h*.16); c.lineTo(cx+w*.25, cy-h*.14); c.stroke();
    } else {
      const w = s*.56, h = s*.44, x = cx-w/2, y0 = cy-h*.15;
      c.beginPath(); c.arc(cx, y0, w*.32, Math.PI, 0); c.stroke();
      rr(c, x, y0, w, h, 20); c.fill(); c.stroke(); c.shadowBlur = 0;
      c.fillStyle = A; c.beginPath(); c.arc(cx, y0+h*.42, h*.12, 0, 7); c.fill(); c.fillRect(cx-5, y0+h*.45, 10, h*.3);
    }
  } else if(kind === 'bug'){
    c.shadowColor = hexA(A,.6); c.shadowBlur = 36; c.strokeStyle = A; c.lineWidth = 9; c.fillStyle = hexA(A,.12);
    const r = s*.24;
    for(let i=-1;i<=1;i++){ c.beginPath(); c.moveTo(cx-r*.8, cy+i*r*.6); c.lineTo(cx-r*1.6, cy+i*r*.9); c.moveTo(cx+r*.8, cy+i*r*.6); c.lineTo(cx+r*1.6, cy+i*r*.9); c.stroke(); }
    c.beginPath(); c.ellipse(cx, cy+r*.2, r*.85, r*1.1, 0, 0, 7); c.fill(); c.stroke();
    c.beginPath(); c.arc(cx, cy-r*1.05, r*.45, 0, 7); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(cx, cy-r*.8); c.lineTo(cx, cy+r*1.25); c.stroke();
    c.beginPath(); c.moveTo(cx-r*.3, cy-r*1.45); c.lineTo(cx-r*.6, cy-r*1.8); c.moveTo(cx+r*.3, cy-r*1.45); c.lineTo(cx+r*.6, cy-r*1.8); c.stroke();
  } else if(kind === 'globe'){
    const r = s*.38; c.shadowColor = hexA(A,.6); c.shadowBlur = 30; c.strokeStyle = A; c.lineWidth = 6;
    c.beginPath(); c.arc(cx, cy, r, 0, 7); c.stroke(); c.shadowBlur = 0; c.lineWidth = 4;
    [0.35, 0.75].forEach(k => { c.beginPath(); c.ellipse(cx, cy, r*k, r, 0, 0, 7); c.stroke(); });
    [-0.5, 0, 0.5].forEach(k => { const yy = cy + r*k, hw = Math.sqrt(1-k*k)*r; c.beginPath(); c.moveTo(cx-hw, yy); c.lineTo(cx+hw, yy); c.stroke(); });
    c.beginPath(); c.arc(cx+r*.95, cy+r*.95, r*.32, 0, 7); c.lineWidth = 10; c.stroke(); c.beginPath(); c.moveTo(cx+r*1.18, cy+r*1.18); c.lineTo(cx+r*1.45, cy+r*1.45); c.stroke();
  } else if(kind === 'code'){
    c.shadowColor = hexA(A,.6); c.shadowBlur = 30; c.fillStyle = A; c.font = `700 ${Math.round(s*.5)}px "JetBrains Mono"`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('</>', cx, cy);
  } else if(kind === 'warning'){
    const w = s*.8, h = s*.7; c.shadowColor = 'rgba(255,77,109,.6)'; c.shadowBlur = 36; c.strokeStyle = '#FF4D6D'; c.fillStyle = 'rgba(255,77,109,.14)'; c.lineWidth = 10;
    c.beginPath(); c.moveTo(cx, cy-h/2); c.lineTo(cx+w/2, cy+h/2); c.lineTo(cx-w/2, cy+h/2); c.closePath(); c.fill(); c.stroke();
    c.shadowBlur = 0; c.fillStyle = '#FF4D6D'; c.font = `700 ${Math.round(h*.5)}px "Space Grotesk"`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('!', cx, cy+h*.1);
  } else if(kind === 'roadmap'){
    panel(); const steps = (lines.length ? lines : ['LINUX','NETWORKING','WEB SECURITY','BUG BOUNTY']).slice(0,5);
    const gap = (b.h-50)/steps.length; c.font = `700 ${Math.round(Math.min(28, gap*.42))}px "JetBrains Mono"`; c.textBaseline = 'middle';
    steps.forEach((st,i) => { const yy = b.y + 25 + gap*(i+.5);
      if(i < steps.length-1){ c.strokeStyle = hexA(A,.6); c.lineWidth = 4; c.beginPath(); c.moveTo(b.x+40, yy); c.lineTo(b.x+40, yy+gap); c.stroke(); }
      c.fillStyle = A; c.beginPath(); c.arc(b.x+40, yy, 13, 0, 7); c.fill(); c.fillStyle = BG; c.font = `700 14px "JetBrains Mono"`; c.textAlign='center'; c.fillText(String(i+1), b.x+40, yy+1); c.textAlign='left';
      c.font = `700 ${Math.round(Math.min(28, gap*.42))}px "JetBrains Mono"`; c.fillStyle = W2; c.fillText(st.toUpperCase().slice(0,20), b.x+70, yy); });
  } else if(kind === 'custom' && customImg){
    panel(); c.save(); rr(c, b.x+6, b.y+6, b.w-12, b.h-12, 14); c.clip();
    const r = Math.max((b.w-12)/customImg.width, (b.h-12)/customImg.height); const iw = customImg.width*r, ih = customImg.height*r;
    c.drawImage(customImg, b.x+6 + (b.w-12-iw)/2, b.y+6 + (b.h-12-ih)/2, iw, ih); c.restore();
  }
  c.restore(); c.textAlign = 'left'; c.textBaseline = 'alphabetic';
}

async function exportBlob(){
  await draw(); const cv = BC.$('#thumbCanvas');
  for(const q of [0.92, 0.85, 0.75, 0.6]){ const b = await new Promise(r => cv.toBlob(r, 'image/jpeg', q)); if(b && b.size < 1.9*1024*1024) return b; }
  throw new Error('Image bohat bari hai');
}
async function setOnYoutube(){
  const vids = (BC.state.videos.length ? BC.state.videos : (BC.store.get('videos',{}).list||[])).slice().sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt));
  if(!vids.length) return BC.toast('Pehle Videos tab mein videos load karein','err');
  const b = BC.modal(`<h2>Kis video par lagayein?</h2><input type="search" id="tsQ" placeholder="Search…"><div class="vlist" id="tsList" style="margin-top:10px;max-height:60vh;overflow:auto"></div>`);
  const drawL = q => { b.querySelector('#tsList').innerHTML = vids.filter(v => !q || v.title.toLowerCase().includes(q)).slice(0,60).map(v => `<div class="vrow" data-id="${BC.esc(v.id)}"><img src="${BC.esc(v.thumb)}" alt=""><div class="meta"><div class="t">${BC.esc(v.title)}</div><div class="s">${BC.fmt(v.views)} views</div></div></div>`).join('');
    b.querySelectorAll('#tsList .vrow').forEach(r => r.onclick = async () => {
      const v = vids.find(x=>x.id===r.dataset.id);
      if(!await BC.ask(`"${v.title.slice(0,60)}" par ye thumbnail lagayein? (50 units)`)) return;
      try{ const blob = await exportBlob(); await BC.setThumbnail(v.id, blob); BC.closeModal(); BC.toast('Thumbnail YouTube par lag gaya ✔'); }catch(e){ BC.toast(e.message,'err'); }
    }); };
  b.querySelector('#tsQ').oninput = e => drawL(e.target.value.toLowerCase()); drawL('');
  if(cfg.videoId){ const v = vids.find(x=>x.id===cfg.videoId); if(v){ b.querySelector('#tsQ').value = v.title.slice(0,30).toLowerCase(); drawL(v.title.slice(0,30).toLowerCase()); } }
}

BC.on('tab', t => { if(t==='thumbs'){ if(!BC.$('#thumbCanvas')) shell(); else { fillVideos(); draw(); } } });
BC.on('videos', () => fillVideos());
})();
