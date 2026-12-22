/* BitCops Studio - boot */
(function(){
BC.$$('#tabs button').forEach(b => b.onclick = () => BC.goTab(b.dataset.tab));
BC.$('#authBtn').onclick = () => { if(BC.isSignedIn()) BC.signOut(); else BC.signIn().then(()=>BC.toast('Signed in ✔')).catch(e => BC.toast(e.message,'err')); };
BC.$('#modalX').onclick = BC.closeModal;
BC.$('#modal').addEventListener('click', e => { if(e.target.id === 'modal') BC.closeModal(); });
document.addEventListener('keydown', e => { if(e.key === 'Escape') BC.closeModal(); });
window.addEventListener('unhandledrejection', e => { if(e.reason && e.reason.message) BC.toast(e.reason.message, 'err'); });
BC.renderAuth(); BC.renderQuota();
const cached = BC.store.get('videos', null); if(cached && cached.list){ BC.state.videos = cached.list; BC.state.videosAt = cached.at; }
const first = BC.store.get('clientId','') ? BC.store.get('tab','dashboard') : 'setup';
BC.goTab(first);
})();
