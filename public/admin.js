import {money,fmtQty} from './pricing.js';
const $=s=>document.querySelector(s),app=$('#app');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
let S,A,tab='الإحصائيات';
async function call(u,method='GET',body){const r=await fetch('/api/'+u,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)}),d=await r.json();if(!r.ok){if(r.status===401&&u!=='admin/login')login();throw Error(d.error)}return d}
const run=async f=>{try{await f()}catch(e){alert(e.message)}};
function login(){$('#tabs').innerHTML='';app.innerHTML='<form class="box"><label>كلمة المرور<input type="password" required></label><button>دخول</button></form>';$('form').onsubmit=e=>{e.preventDefault();run(async()=>{await call('admin/login','POST',{password:$('input').value});await refresh()})}}
async function refresh(){A=await call('admin/data');S=await call('store');draw()}
// ضغط الصورة داخل المتصفح دون قص
async function upload(file){const b=await createImageBitmap(file);let max=1600,q=.86,d;do{const k=Math.min(1,max/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=b.width*k;c.height=b.height*k;c.getContext('2d').drawImage(b,0,0,c.width,c.height);d=c.toDataURL('image/webp',q);if(!d.startsWith('data:image/webp'))d=c.toDataURL('image/jpeg',q);max*=.85;q-=.03}while(d.length>9e5);return(await call('admin/upload','POST',{data:d})).url}
const cash=['price','sale_price'];
function form(kind,x={}){
  const p=kind==='products',set=kind==='settings';
  const f=set?{hero:'صورة الواجهة',phone:'الهاتف',whatsapp:'واتساب (بكود الدولة 20…)',address:'العنوان',about:'نبذة المتجر',delivery:'معلومات التوصيل'}:p?{name:'الاسم',description:'الوصف',category_id:'القسم',sale_type:'طريقة البيع',unit_label:'الوحدة (قطعة/عبوة/كرتونة)',variants:'اختيارات وأسعار مختلفة (كل سطر: كيس|50 أو علبة|80)',price:'السعر بالجنيه (للكيلو في الوزن)',sale_price:'سعر العرض (0 بدون)',min_qty:'أقل كمية (جرام أو عدد)',max_qty:'أقصى كمية',step:'خطوة الزيادة',image:'الصورة',available:'متوفر',featured:'مميز'}:{name:'اسم القسم',sort:'الترتيب',image:'الصورة'};
  const field=k=>{const v=x[k]??'';
    if(k==='variants')return`<small class="variant-help">اكتب الاختيارات بأي طريقة واضحة: كيس 50 علبة 80 أو كيس|50 علبة|80 أو كل اختيار في سطر. اتركها فارغة إذا كان للمنتج سعر واحد.</small><textarea name="variants" rows="4" dir="ltr" style="text-align:right;direction:ltr;unicode-bidi:plaintext" placeholder="مثال فقط — امسح واكتب اختيارات منتجك هنا">${(x.variants||[]).map(v=>esc(v.label+'|'+(v.price/100))).join('\n')}</textarea><small>الأسعار بالجنيه المصري. اكتب اسم العبوة والسعر، ويمكن استخدام الأرقام العربية أيضًا.</small>`;
    if(k==='image'||k==='hero')return`<input type="file" accept="image/*" data-img="${k}"><input type="hidden" name="${k}" value="${esc(v)}">`;
    if(k==='category_id')return`<select name="${k}">${S.categories.map(c=>`<option value="${c.id}" ${c.id==v?'selected':''}>${esc(c.name)}</option>`).join('')}</select>`;
    if(k==='sale_type')return`<select name="${k}"><option value="unit">بالقطعة/العبوة/الكرتونة</option><option value="weight" ${v==='weight'?'selected':''}>بالوزن (جرام/كيلو)</option></select>`;
    if(k==='available'||k==='featured')return`<input type="checkbox" name="${k}" ${(x.id?v:k==='available')?'checked':''} style="width:auto">`;
    return`<input name="${k}" value="${esc(cash.includes(k)&&v!==''?v/100:v)}" ${[...cash,'sort','min_qty','max_qty','step'].includes(k)?'type="number" step="any"':''}>`};
  app.innerHTML=`<form class="box">${Object.entries(f).map(([k,l])=>`<label>${l}${field(k)}</label>`).join('')}<button type="submit" id="save-button">حفظ</button><p id="save-status" role="status" style="font-weight:700;margin-top:12px"></p></form>`;
  app.querySelectorAll('[data-img]').forEach(i=>i.onchange=()=>run(async()=>{const b=$('form button');b.disabled=true;try{$(`[name=${i.dataset.img}]`).value=await upload(i.files[0])}finally{b.disabled=false}}));
  $('form').onsubmit=async e=>{
    e.preventDefault();
    const btn=$('#save-button'),status=$('#save-status');
    const say=(msg,color='#174b38')=>{if(status){status.textContent=msg;status.style.color=color}};
    btn.disabled=true;btn.textContent='جارٍ الحفظ...';say('جارٍ حفظ البيانات...');
    try{
      const d=Object.fromEntries(new FormData(e.target));
      if('variants' in d){
        const raw=String(d.variants||'').trim();
        const digitMap={'٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9','۰':'0','۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6','۷':'7','۸':'8','۹':'9'};
        const normalized=raw.replace(/[٠-٩۰-۹]/g,ch=>digitMap[ch]).replace(/٫/g,'.');
        const parsed=[];
        const add=(label,price)=>{label=String(label||'').trim().replace(/^[-:=|،,;]+|[-:=|،,;]+$/g,'').trim();price=Number(String(price).replace(',','.'));if(label&&Number.isFinite(price)&&price>0&&!parsed.some(v=>v.label===label))parsed.push({label:label.slice(0,30),price:Math.round(price*100)});};
        let m;
        const separated=/([^|:=\n،,;]+?)\s*[|:=]\s*(\d+(?:[.,]\d+)?)/g;
        while((m=separated.exec(normalized))!==null)add(m[1],m[2]);
        if(!parsed.length){const natural=/([^0-9|:=\n،,;]+?)\s*(\d+(?:[.,]\d+)?)\s*(?:جنيه|ج)?(?=\s|$|[,،;])/g;while((m=natural.exec(normalized))!==null)add(m[1],m[2]);}
        if(!parsed.length&&raw){const reverse=/(\d+(?:[.,]\d+)?)\s*(?:جنيه|ج)?\s+([^0-9|:=\n،,;]+)/g;while((m=reverse.exec(normalized))!==null)add(m[2],m[1]);}
        if(parsed.length>8)throw Error('يمكن إضافة 8 اختيارات كحد أقصى');
        if(raw&&!parsed.length)throw Error('راجع اختيارات التعبئة واكتب اسم كل عبوة وسعرها، مثال: كيس|50 أو علبة|80');
        if(new Set(parsed.map(v=>v.label)).size!==parsed.length)throw Error('أسماء الاختيارات مكررة؛ غيّر اسم الاختيار المكرر');
        d.variants=parsed;
        if(parsed.length){if(!d.price||Number(d.price)<=0)d.price=Math.min(...parsed.map(v=>v.price))/100;d.sale_price=0}
      }
      for(const k of cash)if(k in d)d[k]=Math.round(Number(d[k]||0)*100);
      await call('admin/'+kind+(x.id?'/'+x.id:''),set||x.id?'PUT':'POST',d);
      await refresh();
      say('تم الحفظ بنجاح ✓');
      alert('تم الحفظ بنجاح');
    }catch(err){
      const msg=err?.message||'تعذر الحفظ، حاول مرة أخرى';
      say('فشل الحفظ: '+msg,'#b42318');
      alert('فشل الحفظ: '+msg);
    }finally{
      if($('#save-button')){btn.disabled=false;btn.textContent='حفظ'}
    }
  };
}

function bannersView(){
 let items=Array.isArray(S.settings.banners)?S.settings.banners.map(x=>({...x})):[],editing=-1;
 const persist=()=>run(async()=>{await call('admin/settings','PUT',{banners:JSON.stringify(items)});await refresh();tab='عروض الواجهة';views[tab]();alert('تم تحديث عروض الواجهة بنجاح')});
 const editor=(item,index)=>{
  $('#banner-editor').innerHTML=`<form class="box" id="banner-form"><h3>${index<0?'إضافة عرض جديد':'تعديل العرض'}</h3><label>عنوان العرض (اختياري)<input name="title" maxlength="100" value="${esc(item.title)}" placeholder="مثال: عروض الأسبوع"></label><label>صورة العرض <input type="file" name="banner-file" accept="image/*"><input type="hidden" name="image" value="${esc(item.image)}"></label>${item.image?`<img src="${esc(item.image)}" style="width:100%;max-height:180px;object-fit:contain;border-radius:12px;margin:8px 0">`:''}<label>رابط عند الضغط (اختياري)<input name="link" value="${esc(item.link)}" placeholder="#search أو رابط صفحة"></label><div class="row" style="gap:8px"><button type="submit">حفظ العرض</button><button type="button" class="alt" id="cancel-banner">إلغاء</button></div><p id="banner-status" role="status"></p></form>`;
  const f=$('#banner-form'),file=f.querySelector('[name="banner-file"]'),hidden=f.querySelector('[name="image"]'),status=$('#banner-status'),save=f.querySelector('[type="submit"]');
  file.onchange=()=>run(async()=>{if(!file.files?.[0])return;save.disabled=true;status.textContent='جارٍ رفع الصورة...';try{hidden.value=await upload(file.files[0]);status.textContent='تم رفع الصورة'}catch(e){status.textContent='فشل رفع الصورة: '+e.message}finally{save.disabled=false}});
  $('#cancel-banner').onclick=()=>{$('#banner-editor').innerHTML=''};
  f.onsubmit=e=>{e.preventDefault();if(!hidden.value){status.textContent='ارفع صورة العرض أولًا';return}const next={title:f.elements.title.value.trim(),image:hidden.value,link:f.elements.link.value.trim()};if(index<0){if(items.length>=12){status.textContent='وصلت للحد الأقصى: 12 عرضًا';return}items.push(next)}else items[index]=next;persist()};
 };
 const render=()=>{
  app.innerHTML=`<div class="row" style="justify-content:space-between;align-items:center;gap:10px"><div><h2>عروض الواجهة</h2><small>أضف صور العروض التي تظهر في الشريط المتحرك أعلى المتجر.</small></div><button id="add-banner">إضافة عرض</button></div><div id="banner-list">${items.map((b,i)=>`<div class="box offer-admin-card"><img src="${esc(b.image)}" alt=""><div><b>${esc(b.title||'عرض بدون عنوان')}</b><p class="muted">${esc(b.link||'بدون رابط')}</p><button type="button" data-edit-banner="${i}" class="alt">تعديل</button> <button type="button" data-delete-banner="${i}" class="alt">حذف</button></div></div>`).join('')||'<div class="box">لا توجد عروض مضافة حتى الآن.</div>'}</div><p class="muted">يمكنك إضافة حتى 12 صورة. اسحب الصور بالجنب في المتجر لعرض باقي العروض.</p><div id="banner-editor"></div>`;
  $('#add-banner').onclick=()=>editor({title:'',image:'',link:''},-1);
  app.querySelectorAll('[data-edit-banner]').forEach(b=>b.onclick=()=>editor(items[+b.dataset.editBanner],+b.dataset.editBanner));
  app.querySelectorAll('[data-delete-banner]').forEach(b=>b.onclick=()=>{const i=+b.dataset.deleteBanner;if(confirm('حذف هذا العرض من واجهة المتجر؟')){items.splice(i,1);persist()}});
 };
 render();
}
function list(kind){
  const l=S[kind];let query='';
  const render=()=>{const filtered=l.map((x,i)=>({x,i})).filter(({x})=>!query||[x.name,x.description].some(v=>String(v||'').toLocaleLowerCase('ar').includes(query.toLocaleLowerCase('ar'))));
    app.innerHTML=`<div class="row" style="gap:10px;align-items:center;flex-wrap:wrap"><button id="new">إضافة</button><input id="product-search" type="search" placeholder="ابحث عن منتج بالاسم..." aria-label="بحث عن منتج" value="${esc(query)}" style="flex:1;min-width:180px"></div><p class="muted" id="search-count">${query?'نتائج البحث: '+filtered.length+' من '+l.length:''}</p><div id="product-results">${filtered.map(({x,i})=>`<div class="box row"><b>${esc(x.name)}</b><button class="alt" data-e="${i}">تعديل</button><button class="alt" data-x="${x.id}">حذف</button></div>`).join('')||'<div class="box">لا توجد نتائج مطابقة للبحث.</div>'}</div>`;
    $('#product-search').oninput=e=>{const pos=e.target.selectionStart;query=e.target.value;render();const input=$('#product-search');input.focus();input.setSelectionRange(pos,pos)};
    $('#new').onclick=()=>form(kind);app.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>form(kind,l[b.dataset.e]));
    app.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>confirm('تأكيد الحذف؟')&&run(async()=>{await call(`admin/${kind}/${b.dataset.x}`,'DELETE');await refresh()}));
  };
  render();
}
const views={
  'الإحصائيات':()=>app.innerHTML=`<div class="grid">${[['الطلبات',A.stats.orders],['طلبات جديدة',A.stats.fresh],['مبيعات مسلّمة',money(A.stats.sales)]].map(([a,b])=>`<div class="box">${a}<p class="scale">${b}</p></div>`).join('')}</div>`,
  'الطلبات':()=>{app.innerHTML=A.orders.map(o=>`<div class="box"><b>${esc(o.no)}</b> | ${esc(o.created)} UTC<p>${esc(o.name)} — ${esc(o.phone)} — واتساب ${esc(o.whatsapp)}<br>${esc(o.gov)}، ${esc(o.city)}، ${esc(o.address)}<br>${esc(o.notes)}</p>${o.items.map(i=>`<div>${esc(i.name)}: ${fmtQty(i,i.qty)} × ${money(i.price)} = ${money(i.total)}</div>`).join('')}<p class="price">${money(o.total)}</p><div class="row" style="gap:10px;align-items:center;flex-wrap:wrap"><select data-o="${esc(o.no)}">${A.statuses.map(s=>`<option ${s===o.status?'selected':''}>${s}</option>`).join('')}</select><button type="button" class="alt" data-del-order="${esc(o.no)}" style="background:#fee2e2;color:#991b1b">حذف الطلب</button></div></div>`).join('')||'<p>لا توجد طلبات بعد.</p>';app.querySelectorAll('[data-o]').forEach(s=>s.onchange=()=>run(async()=>{await call('admin/orders/'+encodeURIComponent(s.dataset.o),'PUT',{status:s.value});await refresh()}));app.querySelectorAll('[data-del-order]').forEach(b=>b.onclick=()=>{const no=b.dataset.delOrder;if(confirm('تأكيد حذف الطلب رقم '+no+' نهائيًا؟ سيتم حذف تفاصيله أيضًا ولا يمكن التراجع.'))run(async()=>{await call('admin/orders/'+encodeURIComponent(no),'DELETE');await refresh();alert('تم حذف الطلب بنجاح')})})},
  'المنتجات والعروض':()=>list('products'),'الأقسام':()=>list('categories'),
  'العملاء':()=>app.innerHTML=A.customers.map(c=>`<div class="box row" style="align-items:center;gap:12px"><span aria-label="رقم العميل" title="رقم العميل" style="display:inline-flex;align-items:center;justify-content:center;min-width:38px;height:38px;border-radius:10px;background:#e9e2cc;color:#174b38;font-weight:800">${String(c.id).padStart(2,'0')}</span><div style="min-width:0;flex:1"><b>${esc(c.name)}</b><div>${esc(c.phone)} — ${c.n} طلب — ${money(c.total)}</div></div></div>`).join('')||'<p>لا يوجد عملاء بعد.</p>',
  'الإعدادات':()=>form('settings',{...S.settings}),'عروض الواجهة':()=>bannersView()
};
function draw(){
  const icons={'الإحصائيات':'▦','الطلبات':'▤','المنتجات والعروض':'▣','الأقسام':'▦','العملاء':'♙','الإعدادات':'⚙','عروض الواجهة':'🖼'};
  $('#tabs').innerHTML=Object.keys(views).map(t=>`<button type="button" class="admin-tab ${t===tab?'active':''}" aria-label="${t}"><span>${icons[t]}</span><small>${t}</small></button>`).join('');
  document.querySelectorAll('#tabs button').forEach(b=>b.onclick=()=>{tab=b.getAttribute('aria-label');draw();views[tab]()});
  views[tab]();
}
refresh().catch(e=>{login();if(e.message!=='سجّل الدخول')alert(e.message)});
