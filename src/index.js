import {lineTotal,validQty} from '../public/pricing.js';
const json=(d,s=200,h={})=>new Response(JSON.stringify(d),{status:s,headers:{'content-type':'application/json','cache-control':'no-store',...h}});
class Bad extends Error{constructor(m,s=400){super(m);this.s=s}}
const enc=new TextEncoder();
const hmac=async(k,m)=>{const key=await crypto.subtle.importKey('raw',enc.encode(k),{name:'HMAC',hash:'SHA-256'},false,['sign']);return[...new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(m)))].map(b=>b.toString(16).padStart(2,'0')).join('')};
const safeEq=(a,b)=>{let d=a.length^b.length;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return!d};
async function isAdmin(req,env){const m=(req.headers.get('cookie')||'').match(/noor=(\d+)\.([a-f0-9]+)/);return!!m&&+m[1]>Date.now()&&safeEq(m[2],await hmac(env.SESSION_SECRET,m[1]+env.ADMIN_PASSWORD))}
const normalizePhone=v=>{let p=String(v||'').replace(/[\s-]/g,'');if(/^01[0125]\d{8}$/.test(p))return '+2'+p;if(/^201[0125]\d{8}$/.test(p))return '+'+p;if(/^\+201[0125]\d{8}$/.test(p))return p;throw new Bad('أدخل رقم موبايل مصري صحيح');};
const passwordHash=async(password,salt)=>{const key=await crypto.subtle.importKey('raw',enc.encode(password),{name:'PBKDF2'},false,['deriveBits']);const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:Uint8Array.from(atob(salt),c=>c.charCodeAt(0)),iterations:100000,hash:'SHA-256'},key,256);return btoa(String.fromCharCode(...new Uint8Array(bits)))};
const makeSalt=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
const customerSession=async(req,env)=>{const m=(req.headers.get('cookie')||'').match(/noorc=(\d+)\.(\d+)\.([a-f0-9]+)/);if(!m||+m[2]<Date.now()||!env.SESSION_SECRET)return null;const payload=m[1]+'.'+m[2];if(!safeEq(m[3],await hmac(env.SESSION_SECRET,'customer:'+payload)))return null;return await env.DB.prepare('SELECT id,name,phone,whatsapp FROM customers WHERE id=?').bind(+m[1]).first()};
const customerCookie=async(id,env)=>{const exp=String(Date.now()+30*864e5),payload=id+'.'+exp;return 'noorc='+payload+'.'+await hmac(env.SESSION_SECRET,'customer:'+payload)+'; HttpOnly; Secure; SameSite=None; Path=/api; Max-Age=2592000'};
const text=(v,n,req=true)=>{v=String(v??'').trim();if(req&&!v)throw new Bad('يرجى استكمال جميع الحقول المطلوبة');if(v.length>n)throw new Bad('أحد الحقول أطول من المسموح');return v};
const int=(v,min=0)=>{v=Number(v);if(!Number.isInteger(v)||v<min||v>1e9)throw new Bad('قيمة رقمية غير صحيحة');return v};
const img=v=>{v=String(v||'');if(v&&!/^\/api\/img\/\d+$/.test(v))throw new Bad('صورة غير صالحة');return v};
const STATUS=['جديد','قيد المراجعة','جارٍ التجهيز','جاهز للتسليم','تم التسليم','ملغي'];
const SETTINGS=['hero','phone','whatsapp','address','about','delivery','banners'];
const settings=async db=>Object.fromEntries((await db.prepare('SELECT key,value FROM settings').all()).results.map(r=>[r.key,r.value]));
const validateBanners=v=>{
 let a;try{a=JSON.parse(String(v||'[]'))}catch{throw new Bad('بيانات العروض غير صحيحة')}
 if(!Array.isArray(a)||a.length>12)throw new Bad('يمكن إضافة 12 عرضًا كحد أقصى');
 return JSON.stringify(a.map(x=>({title:text(x.title||'',100,false),image:img(x.image),link:text(x.link||'',500,false)})).filter(x=>x.image));
};
const all=async(db,q,...a)=>(await db.prepare(q).bind(...a).all()).results;

async function order(b,db,customer){
  if(!customer)throw new Bad('سجّل الدخول أولًا لإتمام الطلب',401);
  const address=b.address_id?await db.prepare('SELECT * FROM customer_addresses WHERE id=? AND customer_id=?').bind(int(b.address_id,1),customer.id).first():await db.prepare('SELECT * FROM customer_addresses WHERE customer_id=? ORDER BY is_default DESC,id LIMIT 1').bind(customer.id).first();
  const c=[text(customer.name,80),text(customer.phone,20),text(customer.whatsapp||customer.phone,20),text(address?.governorate||b.gov,40),text(address?.city||b.city,60),text(address?.address||b.address,300),text(b.notes,500,false)];
  if(![c[1],c[2]].every(p=>/^\+?\d{10,15}$/.test(p)))throw new Bad('رقم الهاتف أو واتساب غير صحيح');
  if(!Array.isArray(b.items)||!b.items.length||b.items.length>50)throw new Bad('السلة غير صالحة');
  const seen=new Set(),lines=[];
  for(const i of b.items){
    const p=await db.prepare('SELECT * FROM products WHERE id=? AND available=1').bind(int(i.id,1)).first();
    if(!p)throw new Bad('منتج في السلة غير متاح، حدّث السلة');
    const lineKey=p.id+'|'+String(i.variant_label||'');
    if(seen.has(lineKey))throw new Bad('منتج مكرر في السلة، حدّث السلة');
    seen.add(lineKey);
    if(!validQty(p,i.qty))throw new Bad('الكمية خارج الحدود: '+p.name);
    let price=p.sale_price||p.price;
    let variantLabel='';
    if(p.variants_json){
      let variants=[];try{variants=JSON.parse(p.variants_json)||[]}catch{}
      const chosen=variants.find(v=>v.label===String(i.variant_label||''));
      if(!chosen)throw new Bad('اختر نوع العبوة للمنتج: '+p.name);
      price=chosen.price;variantLabel=chosen.label;
    }
    lines.push([p.id,p.name,p.sale_type,variantLabel||p.unit_label,i.qty,price,lineTotal(p.sale_type,price,i.qty),variantLabel]);
  }
  const total=lines.reduce((s,l)=>s+l[6],0);
  const no='NR-'+Date.now().toString(36).toUpperCase()+'-'+crypto.randomUUID().slice(0,4).toUpperCase();
  await db.batch([
    db.prepare('INSERT INTO orders(no,name,phone,whatsapp,gov,city,address,notes,total,customer_id) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(no,...c,total,customer.id),
    ...lines.map(l=>db.prepare('INSERT INTO order_items(order_no,product_id,name,sale_type,unit_label,qty,price,total,variant_label) VALUES(?,?,?,?,?,?,?,?,?)').bind(no,...l))
  ]);
  return{no,total,items:lines.map(l=>({name:l[1],sale_type:l[2],unit_label:l[3],qty:l[4],total:l[6],variant_label:l[7]}))};
}

function product(b){
  const type=b.sale_type==='weight'?'weight':'unit';
  const r={name:text(b.name,120),description:text(b.description,1000,false),category_id:int(b.category_id,1),image:img(b.image),sale_type:type,unit_label:type==='weight'?'كجم':text(b.unit_label,20),price:int(b.price,1),sale_price:int(b.sale_price||0),min_qty:int(b.min_qty,1),max_qty:int(b.max_qty,1),step:int(b.step,1),available:b.available?1:0,featured:b.featured?1:0,variants_json:''};
  if(Array.isArray(b.variants)&&b.variants.length){
    const variants=b.variants.map(v=>({label:text(v.label,30),price:int(v.price,1)}));
    if(variants.length>8)throw new Bad('الحد الأقصى 8 اختيارات');
    if(new Set(variants.map(v=>v.label)).size!==variants.length)throw new Bad('أسماء الاختيارات يجب أن تكون مختلفة');
    r.variants_json=JSON.stringify(variants);
  }
  if(r.min_qty>r.max_qty)throw new Bad('أقل كمية أكبر من أقصى كمية');
  if(r.variants_json){r.price=JSON.parse(r.variants_json).reduce((min,v)=>Math.min(min,v.price),Infinity);r.sale_price=0;}
  else if(r.sale_price>=r.price)throw new Bad('سعر العرض يجب أن يكون أقل من السعر');
  return r;
}

async function api(req,env,url){
  const db=env.DB,path=url.pathname.slice(5),m=req.method;
  const [a,b,c]=path.split('/');
  if(m!=='GET'){
    const o=req.headers.get('origin');if(o&&o!==url.origin&&o!=='https://localhost')throw new Bad('مرفوض',403);
    if(+req.headers.get('content-length')>2e6)throw new Bad('الحجم أكبر من المسموح',413);
  }
  const body=m==='POST'||m==='PUT'?await req.json().catch(()=>{throw new Bad('بيانات غير صالحة')}):{};
  if(a==='store'&&m==='GET'){const products=await all(db,"SELECT p.*,COALESCE((SELECT SUM(CASE WHEN i.sale_type='weight' THEN i.qty/1000.0 ELSE i.qty END) FROM order_items i JOIN orders o ON o.no=i.order_no WHERE i.product_id=p.id AND o.status!='ملغي'),0) sold FROM products p ORDER BY p.id DESC");products.forEach(p=>{try{p.variants=p.variants_json?JSON.parse(p.variants_json):[]}catch{p.variants=[]}});const cfg=await settings(db);try{cfg.banners=JSON.parse(cfg.banners||'[]');if(!Array.isArray(cfg.banners))cfg.banners=[]}catch{cfg.banners=[]}return json({settings:cfg,categories:await all(db,'SELECT * FROM categories ORDER BY sort,id'),products})}
  if(a==='img'&&m==='GET'){
    const r=await db.prepare('SELECT mime,data FROM images WHERE id=?').bind(+b).first();
    if(!r)throw new Bad('غير موجود',404);
    return new Response(Uint8Array.from(atob(r.data),x=>x.charCodeAt(0)),{headers:{'content-type':r.mime,'cache-control':'public,max-age=31536000,immutable','x-content-type-options':'nosniff'}});
  }
  if(a==='customer'){
 if(b==='register'&&m==='POST'){const name=text(body.name,80),phone=normalizePhone(body.phone),whatsapp=normalizePhone(body.whatsapp||body.phone),password=String(body.password||'');if(password.length<8||password.length>128)throw new Bad('كلمة المرور يجب ألا تقل عن 8 أحرف');if(!env.SESSION_SECRET)throw new Bad('إعداد SESSION_SECRET غير موجود',503);if(await db.prepare('SELECT id FROM customers WHERE phone=?').bind(phone).first())throw new Bad('رقم الهاتف مسجل بالفعل، سجّل الدخول');const salt=makeSalt(),hash=await passwordHash(password,salt);const r=await db.prepare('INSERT INTO customers(name,phone,whatsapp,password_salt,password_hash) VALUES(?,?,?,?,?)').bind(name,phone,whatsapp,salt,hash).run();const id=r.meta?.last_row_id || (await db.prepare('SELECT id FROM customers WHERE phone=?').bind(phone).first())?.id;
    if(!id)throw new Error('تعذر تحديد رقم حساب العميل بعد الحفظ');if(body.address&&String(body.address).trim())await db.prepare('INSERT INTO customer_addresses(customer_id,label,governorate,city,address,is_default) VALUES(?,?,?,?,?,1)').bind(id,text(body.label||'المنزل',40),text(body.gov,40),text(body.city,60),text(body.address,300)).run();const customer=await db.prepare('SELECT id,name,phone,whatsapp FROM customers WHERE id=?').bind(id).first();return json({customer},201,{'set-cookie':await customerCookie(id,env)})}
 if(b==='login'&&m==='POST'){const phone=normalizePhone(body.phone),password=String(body.password||''),row=await db.prepare('SELECT * FROM customers WHERE phone=?').bind(phone).first();if(!row||!safeEq(await passwordHash(password,row.password_salt),row.password_hash))throw new Bad('رقم الموبايل أو كلمة المرور غير صحيحة',401);await db.prepare('UPDATE customers SET last_login=CURRENT_TIMESTAMP WHERE id=?').bind(row.id).run();return json({customer:{id:row.id,name:row.name,phone:row.phone,whatsapp:row.whatsapp}},200,{'set-cookie':await customerCookie(row.id,env)})}
 if(b==='logout'&&m==='POST')return json({ok:1},200,{'set-cookie':'noorc=; HttpOnly; Secure; SameSite=None; Path=/api; Max-Age=0'});
 const customer=await customerSession(req,env);if(!customer)throw new Bad('سجّل الدخول أولًا',401);
 if(b==='me'&&m==='GET')return json({customer,addresses:await all(db,'SELECT * FROM customer_addresses WHERE customer_id=? ORDER BY is_default DESC,id DESC',customer.id),orders:await all(db,'SELECT no,total,status,created FROM orders WHERE customer_id=? ORDER BY created DESC LIMIT 50',customer.id)});
 if(b==='profile'&&m==='PUT'){const name=text(body.name,80),phone=normalizePhone(body.phone),whatsapp=normalizePhone(body.whatsapp||body.phone);if(await db.prepare('SELECT id FROM customers WHERE phone=? AND id!=?').bind(phone,customer.id).first())throw new Bad('رقم الهاتف مستخدم في حساب آخر');await db.prepare('UPDATE customers SET name=?,phone=?,whatsapp=? WHERE id=?').bind(name,phone,whatsapp,customer.id).run();return json({ok:1})}
 if(b==='addresses'&&m==='POST'){const count=await db.prepare('SELECT COUNT(*) n FROM customer_addresses WHERE customer_id=?').bind(customer.id).first();if(count.n>=10)throw new Bad('يمكن حفظ 10 عناوين كحد أقصى');const label=text(body.label||'عنوان جديد',40),gov=text(body.gov,40),city=text(body.city,60),address=text(body.address,300),def=body.is_default||!count.n;if(def)await db.prepare('UPDATE customer_addresses SET is_default=0 WHERE customer_id=?').bind(customer.id).run();const r=await db.prepare('INSERT INTO customer_addresses(customer_id,label,governorate,city,address,is_default) VALUES(?,?,?,?,?,?)').bind(customer.id,label,gov,city,address,def?1:0).run();return json({id:r.meta.last_row_id},201)}
 if(b==='addresses'&&m==='PUT'){const id=int(c,1),label=text(body.label||'عنوان',40),gov=text(body.governorate||body.gov,40),city=text(body.city,60),address=text(body.address,300);if(body.is_default)await db.prepare('UPDATE customer_addresses SET is_default=0 WHERE customer_id=?').bind(customer.id).run();await db.prepare('UPDATE customer_addresses SET label=?,governorate=?,city=?,address=?,is_default=? WHERE id=? AND customer_id=?').bind(label,gov,city,address,body.is_default?1:0,id,customer.id).run();return json({ok:1})}
 if(b==='addresses'&&m==='DELETE'){await db.prepare('DELETE FROM customer_addresses WHERE id=? AND customer_id=?').bind(int(c,1),customer.id).run();return json({ok:1})}
 throw new Bad('غير موجود',404);
}
if(a==='orders'&&m==='POST')return json(await order(body,db,await customerSession(req,env)),201);
  if(a!=='admin')throw new Bad('غير موجود',404);
  if(!env.ADMIN_PASSWORD||env.ADMIN_PASSWORD.length<10||!env.SESSION_SECRET)throw new Bad('اضبط الأسرار أولًا (كلمة المرور 10 أحرف على الأقل)',503);
  if(b==='login'&&m==='POST'){
    const ip=req.headers.get('cf-connecting-ip')||'local',now=Date.now();
    const t=await db.prepare('SELECT COUNT(*) n FROM attempts WHERE ip=? AND at>?').bind(ip,now-9e5).first();
    if(t.n>=5)throw new Bad('محاولات كثيرة، انتظر 15 دقيقة',429);
    if(!safeEq(await hmac(env.SESSION_SECRET,String(body.password||'')),await hmac(env.SESSION_SECRET,env.ADMIN_PASSWORD))){await db.prepare('INSERT INTO attempts VALUES(?,?)').bind(ip,now).run();throw new Bad('كلمة المرور غير صحيحة',401)}
    const exp=String(now+288e5);
    return json({ok:1},200,{'set-cookie':`noor=${exp}.${await hmac(env.SESSION_SECRET,exp+env.ADMIN_PASSWORD)}; HttpOnly; Secure; SameSite=Strict; Path=/api; Max-Age=28800`});
  }
  if(!await isAdmin(req,env))throw new Bad('سجّل الدخول',401);
  if(b==='logout')return json({ok:1},200,{'set-cookie':'noor=; Path=/api; Max-Age=0'});
  if(b==='data'){
    const orders=await all(db,'SELECT * FROM orders ORDER BY created DESC LIMIT 300');
    const items=await all(db,'SELECT * FROM order_items WHERE order_no IN (SELECT no FROM orders ORDER BY created DESC LIMIT 300)');
    orders.forEach(o=>o.items=items.filter(i=>i.order_no===o.no));
    const stats=await db.prepare("SELECT COUNT(*) orders,COALESCE(SUM(CASE WHEN status='تم التسليم' THEN total END),0) sales,COALESCE(SUM(status='جديد'),0) fresh FROM orders").first();
    const customers=await all(db,"SELECT c.id,c.name,c.phone,COUNT(o.no) n,COALESCE(SUM(CASE WHEN o.status!='ملغي' THEN o.total ELSE 0 END),0) total FROM customers c LEFT JOIN orders o ON o.customer_id=c.id GROUP BY c.id ORDER BY c.id ASC LIMIT 300");
    return json({orders,stats,customers,statuses:STATUS});
  }
  if(b==='upload'&&m==='POST'){
    const x=/^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(body.data||'');
    if(!x||x[2].length>1.4e6)throw new Bad('صورة غير صالحة أو كبيرة');
    const r=await db.prepare('INSERT INTO images(mime,data) VALUES(?,?)').bind(x[1],x[2]).run();
    return json({url:'/api/img/'+r.meta.last_row_id});
  }
  if(b==='settings'&&m==='PUT'){
    await db.batch(SETTINGS.filter(k=>k in body).map(k=>db.prepare('INSERT OR REPLACE INTO settings VALUES(?,?)').bind(k,k==='hero'?img(body[k]):k==='banners'?validateBanners(body[k]):text(body[k],500,false))));
    return json({ok:1});
  }
  if(b==='orders'&&m==='PUT'){
    if(!STATUS.includes(body.status))throw new Bad('حالة غير صحيحة');
    await db.prepare('UPDATE orders SET status=? WHERE no=?').bind(body.status,c).run();return json({ok:1});
  }
  if(b==='orders'&&m==='DELETE'){
    const order=await db.prepare('SELECT no FROM orders WHERE no=?').bind(c).first();
    if(!order)throw new Bad('الطلب غير موجود',404);
    await db.batch([
      db.prepare('DELETE FROM order_items WHERE order_no=?').bind(c),
      db.prepare('DELETE FROM orders WHERE no=?').bind(c)
    ]);
    return json({ok:1});
  }
  if(b==='products'||b==='categories'){
    if(m==='DELETE'){
      if(b==='categories'&&await db.prepare('SELECT 1 x FROM products WHERE category_id=?').bind(+c).first())throw new Bad('انقل منتجات القسم أو احذفها أولًا');
      await db.prepare(`DELETE FROM ${b} WHERE id=?`).bind(+c).run();return json({ok:1});
    }
    if(m==='POST'||m==='PUT'){
      const r=b==='products'?product(body):{name:text(body.name,60),image:img(body.image),sort:int(body.sort||0)};
      const k=Object.keys(r),v=Object.values(r);
      await db.prepare(m==='POST'?`INSERT INTO ${b}(${k}) VALUES(${k.map(()=>'?')})`:`UPDATE ${b} SET ${k.map(x=>x+'=?')} WHERE id=?`).bind(...v,...(m==='PUT'?[+c]:[])).run();
      return json({ok:1});
    }
  }
  throw new Bad('غير موجود',404);
}
export default{async fetch(req,env){
  const url=new URL(req.url),isApi=url.pathname.startsWith('/api/'),origin=req.headers.get('Origin');
  const allowed=!!origin&&(origin===url.origin||origin==='https://localhost');
  const cors={'Access-Control-Allow-Origin':origin||'','Access-Control-Allow-Methods':'GET, POST, PUT, DELETE, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Credentials':'true','Vary':'Origin'};
  if(isApi&&req.method==='OPTIONS'){
    if(!allowed)return json({error:'مرفوض'},403);
    return new Response(null,{status:204,headers:cors});
  }
  if(!isApi){if(url.pathname==='/admin')url.pathname='/admin.html';return env.ASSETS.fetch(new Request(url,req));}
  let response;
  try{response=await api(req,env,url)}catch(e){if(!(e instanceof Bad))console.error(e);response=json({error:e instanceof Bad?e.message:'حدث خطأ، حاول مرة أخرى'},e.s||500)}
  if(allowed){const headers=new Headers(response.headers);for(const [k,v] of Object.entries(cors))headers.set(k,v);return new Response(response.body,{status:response.status,statusText:response.statusText,headers})}
  return response;
}};
