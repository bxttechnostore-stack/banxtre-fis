/* Çalışan sayfalarındaki mesaj kutusu (Fiş, Satış, Folyo).
   Sağ altta "Mesajlar" düğmesi çıkar. İçinde yöneticinin duyuruları ve (eleman/folyo için) yöneticiyle birebir yazışma olur.
   Veri: mesajlar/{oda}/m/{id} = {by, x, at}. Oda: 'genel' (duyuru) veya rol adı ('eleman','folyo').
   Satış çalışanı birebir yazışmayı kendi sayfasının Mesaj sekmesinden yapar; burada sadece duyuruları görür.
   Okundu bilgisi bu cihazda tutulur. Sayfanın kendi kodundan sonra yüklenmeli (firebase orada başlatılıyor). */
(function(){
  if(!window.firebase||!firebase.apps.length)return;
  const auth=firebase.auth(),db=firebase.firestore();
  const ODALAR={eleman:['genel','eleman'],folyo:['genel','folyo'],satis:['genel']};
  const ODA_AD={genel:'Duyurular',eleman:'Yönetici',folyo:'Yönetici'};
  const css=`
.bxm-dugme{position:fixed;right:16px;bottom:16px;z-index:8;background:#111316;color:#fff;border:2px solid #fff;padding:10px 16px;font:700 15px/1 "Helvetica Neue",Arial,sans-serif;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.25);min-height:44px}
.bxm-dugme b{display:inline-block;margin-left:8px;background:#d62b1f;padding:3px 7px;border-radius:10px;font-size:13px}
.bxm-kutu{position:fixed;right:16px;bottom:72px;z-index:9;width:min(380px,calc(100vw - 32px));height:min(520px,calc(100vh - 100px));background:#fff;color:#111316;border:2px solid #111316;display:flex;flex-direction:column;font:500 15px/1.35 "Helvetica Neue",Arial,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.3)}
.bxm-ust{display:flex;border-bottom:2px solid #111316}
.bxm-ust button{flex:1;background:#fff;border:0;padding:10px 6px;font:700 14px "Helvetica Neue",Arial,sans-serif;cursor:pointer;color:#111316}
.bxm-ust button[aria-pressed=true]{background:#111316;color:#fff}
.bxm-ust button b{color:#d62b1f;margin-left:4px}
.bxm-ust button[aria-pressed=true] b{color:#ffb4ad}
.bxm-ust .bxm-kapat{flex:0 0 44px;font-size:20px}
.bxm-liste{flex:1;overflow-y:auto;padding:10px;display:flex;flex-direction:column;gap:8px;background:#f2f3f5}
.bxm-m{max-width:85%;padding:8px 10px;background:#fff;border:1px solid #c9cdd3;white-space:pre-wrap;word-wrap:break-word;align-self:flex-start}
.bxm-m.ben{align-self:flex-end;background:#dfe7fb;border-color:#9fb3ea}
.bxm-m small{display:block;color:#5a606a;font-size:12px;margin-bottom:2px}
.bxm-bos{color:#5a606a;text-align:center;margin:auto}
.bxm-yaz{display:flex;gap:6px;padding:8px;border-top:1px solid #c9cdd3}
.bxm-yaz textarea{flex:1;min-height:44px;max-height:120px;resize:vertical;padding:8px;border:1px solid #c9cdd3;font:inherit;color:inherit}
.bxm-yaz button{background:#111316;color:#fff;border:0;padding:0 14px;font-weight:700;cursor:pointer}
.bxm-not{padding:8px 10px;font-size:13px;color:#5a606a;border-top:1px solid #c9cdd3}
@media print{.bxm-dugme,.bxm-kutu{display:none!important}}`;
  const st=document.createElement('style');st.textContent=css;document.head.append(st);

  let rol=null,odalar=[],acik=false,aktif='genel',veri={},abonelikler=[],dugme=null,kutu=null;
  const sakla={get:k=>{try{return localStorage.getItem(k)||''}catch(e){return ''}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
  const okunduAnahtar=o=>'bxm_okundu_'+rol+'_'+o;
  const zamanMs=m=>m.at&&m.at.toMillis?m.at.toMillis():Date.now();
  const saat=ms=>{const d=new Date(ms);return d.toLocaleDateString('tr-TR',{day:'2-digit',month:'2-digit'})+' '+d.toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'})};
  const okunmamis=o=>{const son=Number(sakla.get(okunduAnahtar(o)))||0;return (veri[o]||[]).filter(m=>m.by!==rol&&zamanMs(m)>son).length};
  const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};

  function temizle(){abonelikler.forEach(f=>f());abonelikler=[];veri={};dugme&&dugme.remove();kutu&&kutu.remove();dugme=kutu=null;acik=false}

  function kur(){
    dugme=el('button','bxm-dugme');dugme.type='button';dugme.onclick=()=>{acik=!acik;ciz()};document.body.append(dugme);
    for(const o of odalar){
      abonelikler.push(db.collection('mesajlar').doc(o).collection('m').orderBy('at','desc').limit(100).onSnapshot(s=>{
        veri[o]=s.docs.map(d=>({id:d.id,...d.data({serverTimestamps:'estimate'})})).reverse();
        if(acik&&aktif===o)okundu(o);
        ciz();
      },e=>console.warn('Mesajlar okunamadı',e)));
    }
    ciz();
  }
  function okundu(o){const l=veri[o]||[];if(l.length)sakla.set(okunduAnahtar(o),String(Math.max(Date.now(),zamanMs(l[l.length-1]))))}

  function ciz(){
    if(!dugme)return;
    const top=odalar.reduce((a,o)=>a+okunmamis(o),0);
    dugme.textContent='Mesajlar';if(top){const b=el('b',null,String(top));dugme.append(b)}
    dugme.setAttribute('aria-expanded',String(acik));
    if(!acik){kutu&&kutu.remove();kutu=null;return}
    okundu(aktif);
    const yazi=kutu&&kutu.querySelector('textarea');const taslak=yazi?yazi.value:'';const odak=yazi&&document.activeElement===yazi;
    kutu&&kutu.remove();
    kutu=el('div','bxm-kutu');kutu.setAttribute('role','dialog');kutu.setAttribute('aria-label','Mesajlar');
    const ust=el('div','bxm-ust');
    for(const o of odalar){const b=el('button',null,ODA_AD[o]);b.type='button';b.setAttribute('aria-pressed',String(o===aktif));const n=o===aktif?0:okunmamis(o);if(n)b.append(el('b',null,String(n)));b.onclick=()=>{aktif=o;ciz()};ust.append(b)}
    const k=el('button','bxm-kapat','×');k.type='button';k.setAttribute('aria-label','Kapat');k.onclick=()=>{acik=false;ciz()};ust.append(k);
    const liste=el('div','bxm-liste');const l=veri[aktif]||[];
    if(!l.length)liste.append(el('div','bxm-bos',aktif==='genel'?'Henüz duyuru yok.':'Henüz mesaj yok. Yöneticiye buradan yazabilirsin.'));
    for(const m of l){const d=el('div','bxm-m'+(m.by===rol?' ben':''));d.append(el('small',null,(m.by==='sahip'?'Yönetici':'Sen')+' · '+saat(zamanMs(m))));d.append(document.createTextNode(m.x||''));liste.append(d)}
    kutu.append(ust,liste);
    if(aktif==='genel'){kutu.append(el('div','bxm-not','Duyuruları yönetici yazar.'))}
    else{
      const f=el('form','bxm-yaz');const t=el('textarea');t.maxLength=2000;t.placeholder='Yöneticiye yaz…';t.value=taslak;t.setAttribute('aria-label','Mesaj');
      const g=el('button',null,'Gönder');g.type='submit';f.append(t,g);
      t.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();f.requestSubmit()}};
      // Kutu hemen boşalır (yeni gelen mesajla kutu yeniden çizilse de yazı tekrar görünmez); gönderilemezse yazı geri konur.
      f.onsubmit=async e=>{e.preventDefault();const x=t.value.trim();if(!x)return;const oda=aktif;t.value='';
        try{await db.collection('mesajlar').doc(oda).collection('m').add({by:rol,x,at:firebase.firestore.FieldValue.serverTimestamp()})}
        catch(err){console.error(err);const y=kutu&&kutu.querySelector('textarea');if(y&&!y.value)y.value=x;alertYerine('Mesaj gönderilemedi. İnternet bağlantısını kontrol edip tekrar dene.')}};
      kutu.append(f);if(odak)setTimeout(()=>t.focus(),0);
    }
    document.body.append(kutu);liste.scrollTop=liste.scrollHeight;
  }
  function alertYerine(t){const n=kutu&&kutu.querySelector('.bxm-not')||el('div','bxm-not');n.textContent=t;n.style.color='#b3201b';kutu&&kutu.insertBefore(n,kutu.lastChild)}

  auth.onAuthStateChanged(async u=>{
    temizle();
    const k=u&&window.Kullanici?await Kullanici.bul(db,u):null;
    if(auth.currentUser!==u)return;
    rol=k&&k.rol||null;
    odalar=ODALAR[rol]||[];
    aktif=odalar[0]||'genel';
    if(odalar.length)kur();
  });
})();
