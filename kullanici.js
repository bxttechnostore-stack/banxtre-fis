/* Kişiye özel hesaplar.
   Giriş: kullanıcı adı + şifre. Kullanıcı adı arka planda <ad>@banxtre.fis e-postasına çevrilir.
   Rol: Firestore'daki kullanicilar/{uid} belgesinden okunur ({ad, kullanici, rol, aktif}).
   Eski ortak hesaplar (sahip, eleman, folyo, satis, yazici) belgeleri yoksa eski adıyla çalışır;
   Firestore kuralları aynı eşlemeyi UID ile yapar, buradaki yalnızca ekranda gösterim içindir.
   Yönetici bir hesabın erişimini kapatınca açık sayfalar kendiliğinden çıkış yapar. */
(function(){
  const ALAN='banxtre.fis', ESKI=['sahip','eleman','folyo','satis','yazici'];
  const ad=s=>String(s||'').trim().toLocaleLowerCase('tr').replace(/ı/g,'i').normalize('NFD')
    .replace(/[̀-ͯ]/g,'').replace(/\s+/g,'.').replace(/[^a-z0-9._-]/g,'');
  const K=window.Kullanici={
    ALAN, ESKI, ad, sonHata:'',
    gecerli:a=>/^[a-z0-9][a-z0-9._-]{2,29}$/.test(a),
    posta:a=>ad(a)+'@'+ALAN,
    /* -> {rol, ad, kullanici} | {rol:null, kapali:true} | {rol:null} */
    async bul(db,u){
      const [yerel,alan]=String(u.email||'').split('@');
      try{
        const d=await db.collection('kullanicilar').doc(u.uid).get();
        if(d.exists){const v=d.data();return v.aktif===true?{rol:v.rol,ad:v.ad||yerel,kullanici:yerel}:{rol:null,kapali:true};}
      }catch(e){console.warn('kullanici okunamadı',e);}
      if(alan===ALAN&&ESKI.includes(yerel))return {rol:yerel,ad:yerel,kullanici:yerel};
      return {rol:null};
    },
    /* onAuthStateChanged yerine: cb(rol, bilgi) — çıkışta cb(null, null). Yetkisiz hesabı çıkarır. */
    oturum(auth,db,cb){
      let izle=null;
      auth.onAuthStateChanged(async u=>{
        if(izle){izle();izle=null;}
        if(!u){cb(null,null);return;}
        const k=await K.bul(db,u);
        if(auth.currentUser!==u)return;
        if(!k.rol){K.sonHata=k.kapali?'Bu hesabın erişimi kapatıldı.':'Bu hesabın yetkisi yok.';await auth.signOut();return;}
        K.sonHata='';
        izle=db.collection('kullanicilar').doc(u.uid).onSnapshot(d=>{
          if(d.exists&&d.data().aktif!==true){K.sonHata='Bu hesabın erişimi kapatıldı.';auth.signOut();}
        },()=>{});
        cb(k.rol,k);
      });
    }
  };
})();
