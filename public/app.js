import {lineTotal,validQty,fmtQty,money,kgToGrams} from './pricing.js';
const $=s=>document.querySelector(s),app=$('#app');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const load=k=>{try{return JSON.parse(localStorage[k])||[]}catch{return[]}};
let D,cart=load('cart');
const save=()=>{localStorage.cart=JSON.stringify(cart);$('#count').textContent=cart.length||''};
const P=id=>D.products.find(p=>p.id==id);
const price=p=>p.sale_price||p.price;
const pic=(src,alt)=>src?`<img class="pic" loading="lazy" src="${src}" alt="${esc(alt)}">`:'<div class="pic"></div>';
const tag=p=>`<span class="price">${money(price(p))}</span>${p.sale_price?`<s>${money(p.price)}</s>`:''} / ${esc(p.unit_label)}`;
const cards=l=>l.length?`<div class="grid">${l.map(p=>`<article class="card"><a href="#p/${p.id}">${pic(p.image,p.name)}<div><b>${esc(p.name)}</b><br>${tag(p)}</div></a><button onclick="location.hash='p/${p.id}'" ${p.available?'':'disabled'}>${p.available?'اختر الكمية':'غير متوفر'}</button></article>`).join('')}</div>`:'<p>لا توجد منتجات مطابقة.</p>';
const sec=(t,l)=>l.length?`<h2>${t}</h2>${cards(l)}`:'';
const cats=()=>`<h2>الأقسام</h2><div class="grid">${D.categories.map(c=>`<a class="card" href="#c/${c.id}">${pic(c.image,c.name)}<div><b>${esc(c.name)}</b></div></a>`).join('')}</div>`;
function search(cat=''){
  app.innerHTML=`<h2>المنتجات</h2><div class="row"><input id="q" class="wide" type="search" placeholder="ابحث باسم المنتج"><select id="c"><option value="">كل الأقسام</option>${D.categories.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select><input id="max" type="number" placeholder="أقصى سعر"><select id="s"><option value="new">الأحدث</option><option value="sold">الأكثر مبيعًا</option><option value="low">الأقل سعرًا</option><option value="high">الأعلى سعرًا</option></select></div><div id="res"></div>`;
  $('#c').value=cat;
  const run=()=>{const q=$('#q').value.trim(),c=$('#c').value,m=$('#max').value*100,s=$('#s').value;
    $('#res').innerHTML=cards(D.products.filter(p=>p.name.includes(q)&&(!c||p.category_id==c)&&(!m||price(p)<=m)).sort((a,b)=>s==='sold'?b.sold-a.sold:s==='low'?price(a)-price(b):s==='high'?price(b)-price(a):b.id-a.id))};
  app.oninput=run;run();
}
function stepper(p,q,onset){
  const weighted=p.sale_type==='weight';
  return{
    html:`<div class="quantity-panel">
      <div class="quantity-main">
        <button class="qty-btn" type="button" data-d="-1" aria-label="تقليل الكمية">−</button>
        <label class="qty-field"><span>${weighted?'الكمية بالجرام':'الكمية'}</span><input class="qty-primary" type="number" inputmode="numeric" min="${p.min_qty}" max="${p.max_qty}" step="${p.step}" value="${q}"></label>
        <button class="qty-btn" type="button" data-d="1" aria-label="زيادة الكمية">+</button>
      </div>
      ${weighted?`<label class="kg-field"><span>أو أدخل الوزن بالكيلو</span><div class="kg-input-wrap"><input class="qty-kg" type="number" inputmode="decimal" min="${(p.min_qty/1000).toFixed(3)}" max="${(p.max_qty/1000).toFixed(3)}" step="0.001" value="${(q/1000).toFixed(3)}"><b>كجم</b></div></label><small class="qty-hint">يمكنك كتابة الوزن بالجرام أو بالكيلو، وسيتم تحديث السعر تلقائيًا.</small>`:''}
    </div>`,
    bind(el){
      const i=el.querySelector('.qty-primary'),kg=el.querySelector('.qty-kg');
      i.oninput=()=>{const v=Number(i.value);if(kg&&Number.isFinite(v))kg.value=(v/1000).toFixed(3);onset(v)};
      if(kg)kg.oninput=()=>{const v=kgToGrams(kg.value);if(Number.isFinite(v)){i.value=v;onset(v)}};
      el.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{const current=Number(i.value)||p.min_qty;const v=Math.min(p.max_qty,Math.max(p.min_qty,current+Number(b.dataset.d)*p.step));i.value=v;if(kg)kg.value=(v/1000).toFixed(3);onset(v)});
    }
  };
}
function detail(p){
  if(!p)return app.innerHTML='<p>المنتج غير موجود.</p>';
  let q=p.min_qty;const st=stepper(p,q,v=>{q=v;upd()});
  app.innerHTML=`<div class="box">${pic(p.image,p.name)}<h1>${esc(p.name)}</h1><p>${esc(D.categories.find(c=>c.id==p.category_id)?.name)} | ${p.available?'متوفر':'غير متوفر'}</p><p>${esc(p.description)}</p><p>${tag(p)}</p>${p.sale_type==='weight'?`<div class="chips">${[100,250,500,750,1000,1500,2000].filter(v=>validQty(p,v)).map(v=>`<button class="alt" data-w="${v}">${fmtQty(p,v)}</button>`).join('')}</div>`:''}<div id="st">${st.html}</div><p class="scale" id="tot"></p><button id="add" class="wide">أضف إلى السلة</button></div>${sec('منتجات مشابهة',D.products.filter(x=>x.category_id==p.category_id&&x.id!==p.id).slice(0,4))}`;
  const upd=()=>{const ok=validQty(p,q);$('#tot').textContent=ok?money(lineTotal(p.sale_type,price(p),q)):`من ${fmtQty(p,p.min_qty)} إلى ${fmtQty(p,p.max_qty)}`;$('#add').disabled=!ok||!p.available};
  st.bind($('#st'));upd();
  app.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{q=+b.dataset.w;$('#st .qty-primary').value=q;if($('#st .qty-kg'))$('#st .qty-kg').value=(q/1000).toFixed(3);upd()});
  $('#add').onclick=()=>{cart=cart.filter(i=>i.id!==p.id).concat({id:p.id,qty:q});save();location.hash='cart'};
}
function viewCart(){
  cart=cart.filter(i=>P(i.id)?.available);save();
  if(!cart.length)return app.innerHTML='<h2>السلة فارغة</h2><a class="btn" href="#search">تصفّح المنتجات</a>';
  const valid=()=>cart.every(i=>validQty(P(i.id),i.qty));
  const total=()=>cart.reduce((s,i)=>s+(validQty(P(i.id),i.qty)?lineTotal(P(i.id).sale_type,price(P(i.id)),i.qty):0),0);
  const F={name:'الاسم',phone:'رقم الهاتف',whatsapp:'رقم واتساب',gov:'المحافظة',city:'المدينة أو المنطقة',address:'العنوان بالتفصيل',notes:'ملاحظات إضافية'};
  app.innerHTML=`<h2>السلة</h2>${cart.map((i,n)=>{const p=P(i.id);return`<div class="box" data-n="${n}"><div class="row">${p.image?`<img src="${p.image}" width="60" alt="">`:''}<b>${esc(p.name)}</b></div><p>${tag(p)}</p>${stepper(p,i.qty).html}<p class="price line"></p><button class="alt rm">حذف</button></div>`}).join('')}<p class="scale" id="tot"></p><form class="box"><h3>بيانات التوصيل (الدفع عند الاستلام)</h3>${Object.entries(F).map(([k,l])=>`<label>${l}<input name="${k}" ${k==='notes'?'':'required'}></label>`).join('')}<p id="err" role="alert"></p><button class="wide">تأكيد الطلب</button></form>`;
  const upd=()=>{app.querySelectorAll('[data-n]').forEach(el=>{const i=cart[el.dataset.n],p=P(i.id);el.querySelector('.line').textContent=validQty(p,i.qty)?fmtQty(p,i.qty)+' = '+money(lineTotal(p.sale_type,price(p),i.qty)):'كمية خارج الحدود'});$('#tot').textContent=money(total());$('form button').disabled=!valid()};
  app.querySelectorAll('[data-n]').forEach(el=>{const i=cart[el.dataset.n];stepper(P(i.id),i.qty,v=>{i.qty=v;save();upd()}).bind(el);el.querySelector('.rm').onclick=()=>{cart.splice(el.dataset.n,1);save();viewCart()}});upd();
  $('form').onsubmit=async e=>{e.preventDefault();const btn=$('form button');btn.disabled=true;
    try{const r=await fetch('/api/orders',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...Object.fromEntries(new FormData(e.target)),items:cart})}),o=await r.json();if(!r.ok)throw Error(o.error);
      cart=[];save();localStorage.mine=JSON.stringify([{no:o.no,total:o.total},...load('mine')]);
      const wa=D.settings.whatsapp?.replace(/\D/g,'');
      app.innerHTML=`<div class="box"><h1>تم تأكيد طلبك ✓</h1><p>رقم الطلب: <b>${o.no}</b></p>${o.items.map(i=>`<p>${esc(i.name)} — ${fmtQty(i,i.qty)} — ${money(i.total)}</p>`).join('')}<p class="scale">${money(o.total)}</p>${wa?`<a class="btn" href="https://wa.me/${wa}?text=${encodeURIComponent('طلب رقم '+o.no)}">تواصل عبر واتساب</a>`:''}</div>`;
    }catch(x){$('#err').textContent=x.message;btn.disabled=false}};
}
function route(){
  app.oninput=null;const [r,id]=location.hash.slice(1).split('/');scrollTo(0,0);
  if(r==='p')detail(P(id));else if(r==='c')search(id);else if(r==='search')search();else if(r==='cats')app.innerHTML=cats();else if(r==='cart')viewCart();
  else if(r==='mine')app.innerHTML='<h2>طلباتي من هذا الجهاز</h2>'+(load('mine').map(o=>`<div class="box">${esc(o.no)} — ${money(o.total)}</div>`).join('')||'<p>لا توجد طلبات بعد.</p>');
  else{
    const h=D.settings.hero,l=D.products,s=D.settings;
    app.innerHTML=`
      <section class="welcome-strip"><span>أهلاً بك في نور</span><b>جودة تختارها… وسعر يناسبك</b><span>المجمدات • العطارة • المواد الغذائية</span></section>
      <a class="search-entry" href="#search"><span>⌕</span><input class="wide" placeholder="ابحث عن منتجك المفضل" readonly><b>بحث</b></a>
      <div class="hero-wrap"><div class="hero-copy"><span class="eyebrow">NOOR FOOD SUPPLIES</span><h1>كل احتياجاتك الغذائية<br>في مكان واحد</h1><p>منتجات متنوعة من المجمدات والعطارة والمواد الغذائية، مع أسعار واضحة وطلب سهل.</p><div class="hero-actions"><a class="btn" href="#search">تسوق المنتجات</a><a class="hero-link" href="#cats">اكتشف الأقسام ←</a></div></div><div class="hero">${h?`<img src="${h}" alt="نور للمجمدات والعطارة والمواد الغذائية">`:'<div class="hero-placeholder"><span>نور</span><small>NOOR FOOD SUPPLIES</small></div>'}</div></div>
      <div class="trust-row"><div><b>✓</b><span>اختيارات متنوعة</span></div><div><b>⚖</b><span>وزن وسعر واضح</span></div><div><b>⌂</b><span>طلب وتوصيل</span></div><div><b>₤</b><span>الدفع عند الاستلام</span></div></div>
      ${sec('عروض مميزة',l.filter(p=>p.sale_price))}
      <section class="category-section" id="home-categories"><div class="section-kicker">تسوق حسب احتياجك</div>${cats()}</section>
      ${sec('الأكثر طلباً',l.filter(p=>p.sold).sort((a,b)=>b.sold-a.sold).slice(0,8))}
      ${sec('وصل حديثاً',l.slice(0,8))}
      ${sec('اختيارات نور المميزة',l.filter(p=>p.featured))}
      <section class="why-section"><div class="section-kicker">تجربة شراء أسهل</div><h2>لماذا تختار نور؟</h2><div class="why-grid"><article><b>01</b><h3>تنوع يلبي احتياجك</h3><p>مجمدات وعطارة ومواد غذائية في مكان واحد.</p></article><article><b>02</b><h3>سعر واضح</h3><p>تعرف سعر المنتج والكمية قبل تأكيد الطلب.</p></article><article><b>03</b><h3>طلب بسيط</h3><p>أضف المنتجات للسلة وسجل بيانات التوصيل بسهولة.</p></article><article><b>04</b><h3>الدفع عند الاستلام</h3><p>اطلب الآن وادفع عند استلام طلبك.</p></article></div></section>
      <section class="about-panel"><div><span class="section-kicker">من نحن</span><h2>نور… اختيارك اليومي للمنتجات الغذائية</h2><p>${esc(s.about||'نوفر لك مجموعة متنوعة من المجمدات والعطارة والمواد الغذائية لتجد احتياجاتك بسهولة.')}</p><p>${esc(s.delivery||'اطلب بسهولة وتابع طلبك من خلال الموقع.')}</p><a class="btn" href="#search">ابدأ التسوق</a></div><div class="about-mark">NOOR<br><small>FOOD SUPPLIES</small></div></section>`;
  }
}
fetch('/api/store').then(r=>r.ok?r.json():Promise.reject()).then(d=>{D=d;const s=d.settings;$('#tel').textContent=s.phone||'';$('#tel').href='tel:'+(s.phone||'');$('#foot').innerHTML=`<h3 style="color:var(--au)">خدمة العملاء</h3><p>${esc(s.about)}</p><p>${esc(s.phone)}<br>${esc(s.address)}<br>${esc(s.delivery)}</p>`;save();onhashchange=route;route()}).catch(()=>app.textContent='تعذّر تحميل المتجر، أعد المحاولة.');
