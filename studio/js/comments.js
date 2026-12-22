/* BitCops Studio - Comments: read, filter unanswered, reply */
(function(){
const root = () => BC.$('#tab-comments');
const st = { list:[], token:'', filter:'unanswered', q:'' };

function shell(){
  root().innerHTML = `<div class="card"><div class="row between"><h2 style="margin:0">Comments</h2><button class="btn btn-sm btn-ghost" id="cmLoad">↻ Load</button></div>
    <p class="small muted">Har 50 comments = 1 unit. Reply = 50 units. Jawab dene se engagement aur ranking dono behtar hote hain.</p>
    <div class="row"><select id="cmFilter" style="width:auto"><option value="unanswered">Jawab baqi</option><option value="questions">Sirf sawal (?)</option><option value="all">Sab</option></select><input type="search" id="cmQ" class="grow" placeholder="Search…"></div></div>
  <div id="cmList" class="vlist"></div><div class="row" style="justify-content:center;margin:10px 0"><button class="btn btn-ghost btn-sm hidden" id="cmMore">Aur load karo</button></div>`;
  BC.$('#cmLoad').onclick = () => load(true);
  BC.$('#cmMore').onclick = () => load(false);
  BC.$('#cmFilter').value = st.filter; BC.$('#cmFilter').onchange = e => { st.filter = e.target.value; draw(); };
  BC.$('#cmQ').oninput = e => { st.q = e.target.value.toLowerCase(); draw(); };
}
async function load(reset){
  if(!BC.isSignedIn()){ BC.$('#cmList').innerHTML = '<div class="empty">Pehle Sign in karein.</div>'; return; }
  if(reset){ st.list = []; st.token = ''; }
  BC.$('#cmList').insertAdjacentHTML('beforeend', '<div class="empty" id="cmLoading">Comments aa rahe hain…</div>');
  try{
    const ch = await BC.loadChannel();
    const j = await BC.yt('commentThreads', {params:{part:'snippet,replies', allThreadsRelatedToChannelId:ch.id, maxResults:50, order:'time', textFormat:'plainText', pageToken:st.token}});
    st.token = j.nextPageToken || '';
    (j.items||[]).forEach(t => {
      const top = t.snippet.topLevelComment.snippet;
      const replies = (t.replies && t.replies.comments) || [];
      const ownReplied = replies.some(r => r.snippet.authorChannelId && r.snippet.authorChannelId.value === ch.id);
      st.list.push({id:t.id, videoId:t.snippet.videoId, author:top.authorDisplayName, avatar:top.authorProfileImageUrl, text:top.textOriginal || top.textDisplay, likes:top.likeCount, at:top.publishedAt, replies:t.snippet.totalReplyCount, answered: ownReplied || top.authorChannelId && top.authorChannelId.value === ch.id});
    });
  }catch(e){ BC.toast(e.message,'err'); }
  draw();
}
function draw(){
  const vids = Object.fromEntries((BC.state.videos||[]).map(v=>[v.id,v.title]));
  let l = st.list;
  if(st.filter === 'unanswered') l = l.filter(c => !c.answered);
  if(st.filter === 'questions') l = l.filter(c => !c.answered && /\?|kaise|kya|how|what|why|kahan|plz|please/i.test(c.text));
  if(st.q) l = l.filter(c => (c.text+' '+c.author).toLowerCase().includes(st.q));
  BC.$('#cmMore').classList.toggle('hidden', !st.token);
  if(!st.list.length){ BC.$('#cmList').innerHTML = '<div class="empty">"Load" dabayein.</div>'; return; }
  BC.$('#cmList').innerHTML = `<div class="small muted">${l.length} / ${st.list.length} comments</div>` + (l.map(c => `<div class="card" style="margin:0" data-id="${BC.esc(c.id)}">
    <div class="row"><img src="${BC.esc(c.avatar)}" alt="" style="width:32px;height:32px;border-radius:50%"><div class="grow"><b>${BC.esc(c.author)}</b> <span class="small muted">· ${BC.ago(c.at)} · 👍 ${c.likes} · ${c.replies} replies</span><div class="small muted">${BC.esc(vids[c.videoId] || c.videoId)}</div></div>${c.answered?'<span class="score hi">✔ replied</span>':''}</div>
    <p style="margin:8px 0;white-space:pre-wrap">${BC.esc(c.text)}</p>
    <textarea data-r style="min-height:60px" placeholder="Jawab likhein…"></textarea>
    <div class="row" style="margin-top:6px"><button class="btn btn-sm" data-send>Reply (50 units)</button><button class="btn btn-sm btn-ghost" data-ai>Claude se jawab (prompt copy)</button><a class="btn btn-sm btn-ghost" target="_blank" rel="noopener" href="https://www.youtube.com/watch?v=${BC.esc(c.videoId)}&lc=${BC.esc(c.id)}">YouTube par</a></div></div>`).join('') || '<div class="empty">Is filter mein kuch nahi. 🎉</div>');
  BC.$$('#cmList [data-id]').forEach(card => {
    const c = st.list.find(x => x.id === card.dataset.id);
    card.querySelector('[data-ai]').onclick = () => BC.copy(BC.aiPrompt('reply', {video: vids[c.videoId] || '', author:c.author, text:c.text}));
    card.querySelector('[data-send]').onclick = async e => {
      const txt = card.querySelector('[data-r]').value.trim(); if(!txt) return BC.toast('Jawab khaali hai','err');
      e.target.disabled = true;
      try{ await BC.yt('comments', {method:'POST', params:{part:'snippet'}, body:{snippet:{parentId:c.id, textOriginal:txt}}, units:50}); c.answered = true; c.replies++; BC.toast('Reply ho gaya ✔'); draw(); }
      catch(err){ BC.toast(err.message,'err'); e.target.disabled = false; }
    };
  });
}
BC.on('tab', t => { if(t==='comments'){ if(!BC.$('#cmList')) shell(); if(!st.list.length) load(true); else draw(); } });
})();
