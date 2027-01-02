import {lineTotal,validQty,fmtQty,money,kgToGrams} from './pricing.js';
const $=s=>document.querySelector(s),app=$('#app');
const API_BASE='https://noor-food-supplies.mafiareal6.workers.dev';
const apiURL=p=>API_BASE+p;
const assetURL=p=>p&&p.startsWith('/api/')?API_BASE+p:p;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const load=k=>{try{return JSON.parse(localStorage[k])||[]}catch{return[]}};
let D,cart=load('cart'),customer=null;
const save=()=>{localStorage.cart=JSON.stringify(cart);$('#count').textContent=cart.length||'';if(window.__noorRefreshCart)window.__noorRefreshCart()};
const P=id=>D.products.find(p=>p.id==id);
const price=p=>p.variants?.length?Math.min(...p.variants.map(v=>v.price)):(p.sale_price||p.price);
const itemPrice=(p,label)=>p.variants?.length?(p.variants.find(v=>v.label===label)?.price??p.variants[0].price):price(p);
const pic=(src,alt)=>src?`<img class="pic" loading="lazy" src="${assetURL(src)}" alt="${esc(alt)}">`:'<div class="pic"></div>';
const tag=p=>p.variants?.length?`<span class="price">يبدأ من ${money(price(p))}</span>`:`<span class="price">${money(price(p))}</span>${p.sale_price?`<s>${money(p.price)}</s>`:''} / ${esc(p.unit_label)}`;
const cards=l=>l.length?`<div class="grid">${l.map(p=>`<article class="card"><a href="#p/${p.id}">${pic(p.image,p.name)}<div><b>${esc(p.name)}</b><br>${tag(p)}</div></a><button onclick="location.hash='p/${p.id}'" ${p.available?'':'disabled'}>${p.available?'اختر الكمية':'غير متوفر'}</button></article>`).join('')}</div>`:'<p>لا توجد منتجات مطابقة.</p>';
const sec=(t,l)=>l.length?`<h2>${t}</h2>${cards(l)}`:'';
const catEmoji=n=>/لحم|دجاج|فراخ|مجمد/.test(n)?'🥩':/عطار|توابل|بهار/.test(n)?'🫙':/خضار/.test(n)?'🥬':/فاكه/.test(n)?'🍎':/زيت/.test(n)?'🫒':/أرز|حبوب|بقول/.test(n)?'🌾':/عرض/.test(n)?'🏷️':'🛒';
const cats=()=>`<section class="category-strip"><div class="category-heading"><b>تسوق حسب القسم</b><a href="#cats">عرض الكل</a></div><div class="category-scroll">${D.categories.map(c=>`<a class="category-item" href="#c/${c.id}"><span class="category-icon">${c.image?`<img src="${assetURL(c.image)}" alt="${esc(c.name)}">`:catEmoji(c.name)}</span><b>${esc(c.name)}</b></a>`).join('')}</div></section>`;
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
  let q=p.min_qty,variant=p.variants?.[0]?.label||'';const st=stepper(p,q,v=>{q=v;upd()});
  app.innerHTML=`<div class="box">${pic(p.image,p.name)}<h1>${esc(p.name)}</h1><p>${esc(D.categories.find(c=>c.id==p.category_id)?.name)} | ${p.available?'متوفر':'غير متوفر'}</p><p>${esc(p.description)}</p><p>${p.variants?.length?`<b>اختر النوع:</b><div class="chips variant-choices">${p.variants.map((v,i)=>`<button type="button" class="alt ${i===0?'selected':''}" data-v="${i}">${esc(v.label)} — ${money(v.price)}</button>`).join('')}</div>`:tag(p)}</p>${p.sale_type==='weight'?`<div class="chips">${[100,250,500,750,1000,1500,2000].filter(v=>validQty(p,v)).map(v=>`<button class="alt" data-w="${v}">${fmtQty(p,v)}</button>`).join('')}</div>`:''}<div id="st">${st.html}</div><p class="scale" id="tot"></p><button id="add" class="wide">أضف إلى السلة</button></div>${sec('منتجات مشابهة',D.products.filter(x=>x.category_id==p.category_id&&x.id!==p.id).slice(0,4))}`;
  const upd=()=>{const ok=validQty(p,q);$('#tot').textContent=ok?money(lineTotal(p.sale_type,itemPrice(p,variant),q)):`من ${fmtQty(p,p.min_qty)} إلى ${fmtQty(p,p.max_qty)}`;$('#add').disabled=!ok||!p.available};
  st.bind($('#st'));upd();
  app.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{variant=p.variants[Number(b.dataset.v)].label;app.querySelectorAll('[data-v]').forEach(x=>x.classList.toggle('selected',x===b));upd()});
  app.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{q=+b.dataset.w;$('#st .qty-primary').value=q;if($('#st .qty-kg'))$('#st .qty-kg').value=(q/1000).toFixed(3);upd()});
  $('#add').onclick=()=>{cart=cart.filter(i=>!(i.id===p.id&&(i.variant_label||'')===variant)).concat({id:p.id,qty:q,variant_label:variant});save();location.hash='cart'};
}
function viewCart(){
  if(!customer){app.innerHTML='<h2>السلة</h2><p>سجّل الدخول أو أنشئ حسابًا لإتمام الطلب.</p><a class="btn" href="/account.html">الدخول / إنشاء حساب</a>';return;}
  cart=cart.filter(i=>P(i.id)?.available);save();
  if(!cart.length)return app.innerHTML='<h2>السلة فارغة</h2><a class="btn" href="#search">تصفّح المنتجات</a>';
  const valid=()=>cart.every(i=>validQty(P(i.id),i.qty));
  const total=()=>cart.reduce((s,i)=>s+(validQty(P(i.id),i.qty)?lineTotal(P(i.id).sale_type,itemPrice(P(i.id),i.variant_label),i.qty):0),0);
  const F={notes:'ملاحظات إضافية'};
  app.innerHTML=`<h2>السلة</h2>${cart.map((i,n)=>{const p=P(i.id);return`<div class="box" data-n="${n}"><div class="row">${p.image?`<img src="${assetURL(p.image)}" width="60" alt="">`:''}<b>${esc(p.name)}</b></div>${i.variant_label?`<p>النوع: <b>${esc(i.variant_label)}</b></p>`:''}<p><span class="price">${money(itemPrice(p,i.variant_label))}</span> / ${esc(i.variant_label||p.unit_label)}</p>${stepper(p,i.qty).html}<p class="price line"></p><button class="alt rm">حذف</button></div>`}).join('')}<p class="scale" id="tot"></p><form class="box"><h3>عنوان التوصيل</h3><p>${esc(customer.name)} — ${esc(customer.phone)}</p><p>سيتم استخدام عنوانك الافتراضي المحفوظ. <a href="/account.html">تعديل العنوان</a></p>${Object.entries(F).map(([k,l])=>`<label>${l}<input name="${k}" ${k==='notes'?'':'required'}></label>`).join('')}<p id="err" role="alert"></p><button class="wide">تأكيد الطلب</button></form>`;
  fetch(apiURL('/api/customer/me'),{credentials:'include'}).then(r=>r.json()).then(d=>{if(!d.addresses||!d.addresses.length){$('#err').textContent='أضف عنوان توصيل من حسابي قبل تأكيد الطلب.';$('form button').disabled=true}}).catch(()=>{customer=null;location.href='/account.html'});
  const upd=()=>{app.querySelectorAll('[data-n]').forEach(el=>{const i=cart[el.dataset.n],p=P(i.id);el.querySelector('.line').textContent=validQty(p,i.qty)?fmtQty(p,i.qty)+' = '+money(lineTotal(p.sale_type,itemPrice(p,i.variant_label),i.qty)):'كمية خارج الحدود'});$('#tot').textContent=money(total());$('form button').disabled=!valid()};
  app.querySelectorAll('[data-n]').forEach(el=>{const i=cart[el.dataset.n];stepper(P(i.id),i.qty,v=>{i.qty=v;save();upd()}).bind(el);el.querySelector('.rm').onclick=()=>{cart.splice(el.dataset.n,1);save();viewCart()}});upd();
  $('form').onsubmit=async e=>{e.preventDefault();const btn=$('form button');btn.disabled=true;
    try{const r=await fetch(apiURL('/api/orders'),{method:'POST',credentials:'include',headers:{'content-type':'application/json'},body:JSON.stringify({...Object.fromEntries(new FormData(e.target)),items:cart})}),o=await r.json();if(!r.ok)throw Error(o.error);
      cart=[];save();localStorage.mine=JSON.stringify([{no:o.no,total:o.total},...load('mine')]);
      const wa=D.settings.whatsapp?.replace(/\\D/g,'');
      const detail=await fetch(apiURL('/api/customer/me'),{credentials:'include'}).then(r=>r.ok?r.json():null).catch(()=>null);
      const address=detail?.addresses?.find(x=>x.is_default)||detail?.addresses?.[0];
      const message=[
        'طلب جديد من متجر نور للمجمدات',
        'رقم الطلب: '+o.no,
        'العميل: '+(customer?.name||''),
        'الهاتف: '+(customer?.phone||''),
        address?'العنوان: '+[address.governorate,address.city,address.address].filter(Boolean).join(' - '):'',
        'تفاصيل الطلب:',
        ...o.items.map(i=>'• '+i.name+' — '+fmtQty(i,i.qty)+' — '+money(i.total)),
        'الإجمالي: '+money(o.total)
      ].filter(Boolean).join('\\n');
      const waUrl=wa?'https://wa.me/'+wa+'?text='+encodeURIComponent(message):'';
      app.innerHTML=`<div class="box"><h1>تم تأكيد طلبك ✓</h1><p>رقم الطلب: <b>${o.no}</b></p><p class="scale">${money(o.total)}</p>${waUrl?'<p>جاري فتح واتساب لإرسال تفاصيل طلبك إلى المتجر…</p><a class="btn" id="send-order-whatsapp" href="'+waUrl+'">فتح واتساب وإرسال الطلب</a>':''}</div>`;
      if(waUrl)location.href=waUrl;
    }catch(x){$('#err').textContent=x.message;btn.disabled=false}};
}
function route(){
  app.oninput=null;const [r,id]=location.hash.slice(1).split('/');scrollTo(0,0);window.clearInterval(window.__noorSliderTimer);const f=$('#home-cart-float');if(f)f.hidden=true;
  if(r==='p')detail(P(id));else if(r==='c')search(id);else if(r==='search')search();else if(r==='cats')app.innerHTML=cats();else if(r==='cart')viewCart();
  else if(r==='mine')app.innerHTML='<h2>طلباتي من هذا الجهاز</h2>'+(load('mine').map(o=>`<div class="box">${esc(o.no)} — ${money(o.total)}</div>`).join('')||'<p>لا توجد طلبات بعد.</p>');
  else{
    const h=D.settings.hero,l=D.products,s=D.settings,banners=Array.isArray(s.banners)?s.banners:[];
    app.innerHTML=`
      <a class="search-entry" href="#search"><span>⌕</span><input class="wide" placeholder="ابحث عن لحوم، عطارة، مواد غذائية..." readonly><b>بحث</b></a>
      ${banners.length?`<section class="offer-slider-wrap"><div class="offer-slider" aria-label="عروض المتجر">${banners.map((b,i)=>`<a class="offer-slide" href="#offers" aria-label="انتقل إلى قسم العروض"><img src="${assetURL(b.image)}" alt="${esc(b.title||'عرض من نور')}" loading="${i?'lazy':'eager'}">${b.title?`<span>${esc(b.title)}</span>`:''}</a>`).join('')}</div></section>`:`<div class="home-banner">${h?'<img src="'+assetURL(h)+'" alt="نور للمجمدات والعطارة والمواد الغذائية">':'<div class="banner-fallback"><b>نور للمجمدات والعطارة</b><span>كل احتياجاتك في مكان واحد</span></div>'}</div>`}
      ${cats()}
      <section id="offers">${sec('عروض خاصة',l.filter(p=>p.sale_price))}</section>
      ${sec('منتجات مميزة',l.filter(p=>p.featured))}
      <div class="products-heading"><h2>منتجاتنا</h2><a href="#search">عرض الكل</a></div>
      ${cards(l)}
      <section class="about-panel"><div><span class="section-kicker">من نحن</span><h2>نور… اختيارك اليومي للمنتجات الغذائية</h2><p>${esc(s.about||'نوفر لك مجموعة متنوعة من المجمدات والعطارة والمواد الغذائية لتجد احتياجاتك بسهولة.')}</p><p>${esc(s.delivery||'اطلب بسهولة وتابع طلبك من خلال الموقع.')}</p><a class="btn" href="#search">ابدأ التسوق</a></div><div class="about-mark">NOOR<br><small>FOOD SUPPLIES</small></div></section>`;

  }
  enhanceHome();
}
function enhanceHome(){
  const home=!location.hash||location.hash==='#';
  if(!home)return;
  app.querySelectorAll('.grid').forEach(g=>{g.classList.add('home-product-row');g.querySelectorAll('.card').forEach(card=>card.classList.add('home-product-card'))});
  const slider=$('.offer-slider');
  if(slider&&slider.children.length>1){let i=0;window.clearInterval(window.__noorSliderTimer);window.__noorSliderTimer=window.setInterval(()=>{i=(i+1)%slider.children.length;const el=slider.children[i];slider.scrollTo({left:el.offsetLeft-slider.offsetLeft,behavior:'smooth'});},2600)}
  let floater=$('#home-cart-float');if(!floater){floater=document.createElement('a');floater.id='home-cart-float';floater.href='#cart';document.body.appendChild(floater)}
  const refresh=()=>{floater.innerHTML='🛒 '+cart.length+' منتجات <b>إجمالي الطلب '+money(cartTotal())+'</b><strong>عرض السلة ←</strong>';floater.hidden=cart.length===0};refresh();window.__noorRefreshCart=refresh;
}
function cartTotal(){return cart.reduce((sum,i)=>{const p=P(i.id);return sum+(p?lineTotal(p.sale_type,itemPrice(p,i.variant_label),i.qty):0)},0)}
fetch(apiURL('/api/store'),{credentials:'include'}).then(r=>r.ok?r.json():Promise.reject()).then(async d=>{D=d;try{const cr=await fetch(apiURL('/api/customer/me'),{credentials:'include'});if(cr.ok)customer=(await cr.json()).customer}catch{}const s=d.settings;$('#tel').textContent=s.phone||'';$('#tel').href='tel:'+(s.phone||'');$('#foot').innerHTML=`<p>${esc(s.about)}</p><h3 style="color:var(--au);margin:18px 0 6px">خدمة العملاء</h3><p style="margin-top:0"><a href="tel:01000392503" aria-label="اتصل بخدمة العملاء على 01000392503" dir="ltr" style="display:inline-block;font-weight:700;font-size:1.15em">01000392503</a></p><p>${esc(s.address)}<br>${esc(s.delivery)}</p><p><a href="/privacy.html" target="_blank" rel="noopener">سياسة الخصوصية</a></p>`;save();onhashchange=route;route()}).catch(()=>app.textContent='تعذّر تحميل المتجر، أعد المحاولة.');
