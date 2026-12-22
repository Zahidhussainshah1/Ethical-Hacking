/* BitCops Studio - SEO scoring (rules based, free) */
(function(){
const STOP = new Set('a an the and or of to in on for with is are how what why kya kaise hai ki ka ke se mein me my your this that it by from at as be you i we urdu hindi part tutorial full video 2024 2025 2026 2027'.split(' '));
const words = s => (s||'').toLowerCase().replace(/[^a-z0-9\u0600-\u06ff\u0900-\u097f ]+/g,' ').split(/\s+/).filter(w => w.length>2 && !STOP.has(w));

BC.mainKeyword = v => {
  // YouTube returns tags alphabetically, so tag order means nothing. The target keyword is the
  // longest tag whose words all appear in the title; fall back to the first meaningful title words.
  const tl = (v.title||'').toLowerCase();
  const fits = (v.tags||[]).map(t => t.toLowerCase().trim()).filter(t => {
    const w = t.split(/\s+/).filter(Boolean); return w.length >= 2 && w.every(x => tl.includes(x));
  }).sort((a,b) => b.split(/\s+/).length - a.split(/\s+/).length || b.length - a.length);
  if(fits.length) return fits[0];
  return words(v.title).slice(0,3).join(' ');
};

BC.seoCheck = v => {
  const checks = []; let score = 0;
  const add = (ok, pts, okTxt, badTxt, warn) => { checks.push({s: ok ? 'ok' : (warn ? 'warn' : 'bad'), t: ok ? okTxt : badTxt}); if(ok) score += pts; };
  const t = v.title || '', d = v.description || '', tags = v.tags || [];
  const kw = BC.mainKeyword(v);
  const kwWords = kw.split(/\s+/).filter(Boolean);
  const tl = t.toLowerCase(), dl = d.toLowerCase();
  const tagChars = tags.join(',').length;

  add(t.length>=35 && t.length<=75, 12, `Title length theek hai (${t.length})`, `Title ${t.length} characters: 35-75 behtar hai`, t.length>=25 && t.length<=90);
  add(kwWords.length && kwWords.every(w => tl.includes(w)), 14, `Main keyword "${kw}" title mein hai`, `Main keyword "${kw}" title mein nahi (pehla tag = main keyword)`);
  add(kwWords.length && tl.indexOf(kwWords[0]) > -1 && tl.indexOf(kwWords[0]) < 30, 6, 'Keyword title ke shuru mein hai', 'Keyword title ke shuru mein rakhein');
  add(d.length >= 250, 12, `Description detailed hai (${d.length} chars)`, `Description chhoti hai (${d.length}): 250+ likhein`, d.length>=120);
  add(kwWords.length && kwWords.every(w => dl.slice(0,200).includes(w)), 10, 'Keyword description ki pehli 2 lines mein hai', 'Keyword description ki pehli 2 lines mein daalein');
  add(tags.length >= 8, 10, `${tags.length} tags`, `Sirf ${tags.length} tags: 8-15 rakhein`, tags.length>=4);
  add(tagChars >= 200 && tagChars <= 500, 6, `Tags ${tagChars}/500 chars`, `Tags ${tagChars}/500 chars: 200-500 use karein`, tagChars>=100);
  add(/#\w+/.test(d), 6, 'Hashtags maujood hain', 'Description mein 2-3 #hashtags daalein');
  add(/\d{1,2}:\d{2}/.test(d), 6, 'Chapters / timestamps hain', 'Chapters (00:00 Intro…) add karein', true);
  add(/youtu\.?be|youtube\.com\/(watch|playlist)/.test(d), 6, 'Doosri videos / playlist ke links hain', 'Related video ya playlist link daalein');
  add(/subscribe|whatsapp|bitcops\.net/i.test(d), 6, 'Call-to-action / contact maujood', 'Subscribe / WhatsApp CTA daalein');
  add(v.hasMaxres !== false, 6, 'HD (1280x720) thumbnail hai', 'Thumbnail HD nahi lagta: 1280x720 custom thumbnail lagayein', true);
  return {score: Math.min(100, score), checks, keyword: kw};
};
})();
