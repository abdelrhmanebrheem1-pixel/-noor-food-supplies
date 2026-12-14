import {lineTotal,validQty} from '../public/pricing.js';
const json=(d,s=200,h={})=>new Response(JSON.stringify(d),{status:s,headers:{'content-type':'application/json','cache-control':'no-store',...h}});
class Bad extends Error{constructor(m,s=400){super(m);this.s=s}}
const enc=new TextEncoder();
const hmac=async(k,m)=>{const key=await crypto.subtle.importKey('raw',enc.encode(k),{name:'HMAC',hash:'SHA-256'},false,['sign']);return[...new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(m)))].map(b=>b.toString(16).padStart(2,'0')).join('')};
const safeEq=(a,b)=>{let d=a.length^b.length;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return!d};
async function isAdmin(req,env){const m=(req.headers.get('cookie')||'').match(/noor=(\d+)\.([a-f0-9]+)/);return!!m&&+m[1]>Date.now()&&safeEq(m[2],await hmac(env.SESSION_SECRET,m[1]+env.ADMIN_PASSWORD))}
const text=(v,n,req=true)=>{v=String(v??'').trim();if(req&&!v)throw new Bad('يرجى استكمال جميع الحقول المطلوبة');if(v.length>n)throw new Bad('أحد الحقول أطول من المسموح');return v};
const int=(v,min=0)=>{v=Number(v);if(!Number.isInteger(v)||v<min||v>1e9)throw new Bad('قيمة رقمية غير صحيحة');return v};
const img=v=>{v=String(v||'');if(v&&!/^\/api\/img\/\d+$/.test(v))throw new Bad('صورة غير صالحة');return v};
const STATUS=['جديد','قيد المراجعة','جارٍ التجهيز','جاهز للتسليم','تم التسليم','ملغي'];
const SETTINGS=['hero','phone','whatsapp','address','about','delivery'];
const settings=async db=>Object.fromEntries((await db.prepare('SELECT key,value FROM settings').all()).results.map(r=>[r.key,r.value]));
const all=async(db,q,...a)=>(await db.prepare(q).bind(...a).all()).results;

async function order(b,db){
  const c=[text(b.name,80),text(b.phone,20),text(b.whatsapp,20),text(b.gov,40),text(b.city,60),text(b.address,300),text(b.notes,500,false)];
  if(![c[1],c[2]].every(p=>/^\+?\d{10,15}$/.test(p)))throw new Bad('رقم الهاتف أو واتساب غير صحيح');
  if(!Array.isArray(b.items)||!b.items.length||b.items.length>50)throw new Bad('السلة غير صالحة');
  const seen=new Set(),lines=[];
  for(const i of b.items){
    const p=await db.prepare('SELECT * FROM products WHERE id=? AND available=1').bind(int(i.id,1)).first();
    if(!p||seen.has(p.id))throw new Bad('منتج في السلة غير متاح، حدّث السلة');
    seen.add(p.id);
    if(!validQty(p,i.qty))throw new Bad('الكمية خارج الحدود: '+p.name);
    const price=p.sale_price||p.price;
    lines.push([p.id,p.name,p.sale_type,p.unit_label,i.qty,price,lineTotal(p.sale_type,price,i.qty)]);
  }
  const total=lines.reduce((s,l)=>s+l[6],0);
  const no='NR-'+Date.now().toString(36).toUpperCase()+'-'+crypto.randomUUID().slice(0,4).toUpperCase();
  await db.batch([
    db.prepare('INSERT INTO orders(no,name,phone,whatsapp,gov,city,address,notes,total) VALUES(?,?,?,?,?,?,?,?,?)').bind(no,...c,total),
    ...lines.map(l=>db.prepare('INSERT INTO order_items(order_no,product_id,name,sale_type,unit_label,qty,price,total) VALUES(?,?,?,?,?,?,?,?)').bind(no,...l))
  ]);
  return{no,total,items:lines.map(l=>({name:l[1],sale_type:l[2],unit_label:l[3],qty:l[4],total:l[6]}))};
}

function product(b){
  const type=b.sale_type==='weight'?'weight':'unit';
  const r={name:text(b.name,120),description:text(b.description,1000,false),category_id:int(b.category_id,1),image:img(b.image),sale_type:type,unit_label:type==='weight'?'كجم':text(b.unit_label,20),price:int(b.price,1),sale_price:int(b.sale_price||0),min_qty:int(b.min_qty,1),max_qty:int(b.max_qty,1),step:int(b.step,1),available:b.available?1:0,featured:b.featured?1:0};
  if(r.min_qty>r.max_qty)throw new Bad('أقل كمية أكبر من أقصى كمية');
  if(r.sale_price>=r.price)throw new Bad('سعر العرض يجب أن يكون أقل من السعر');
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
  if(a==='store'&&m==='GET')return json({settings:await settings(db),categories:await all(db,'SELECT * FROM categories ORDER BY sort,id'),products:await all(db,"SELECT p.*,COALESCE((SELECT SUM(CASE WHEN i.sale_type='weight' THEN i.qty/1000.0 ELSE i.qty END) FROM order_items i JOIN orders o ON o.no=i.order_no WHERE i.product_id=p.id AND o.status!='ملغي'),0) sold FROM products p ORDER BY p.id DESC")});
  if(a==='img'&&m==='GET'){
    const r=await db.prepare('SELECT mime,data FROM images WHERE id=?').bind(+b).first();
    if(!r)throw new Bad('غير موجود',404);
    return new Response(Uint8Array.from(atob(r.data),x=>x.charCodeAt(0)),{headers:{'content-type':r.mime,'cache-control':'public,max-age=31536000,immutable','x-content-type-options':'nosniff'}});
  }
  if(a==='orders'&&m==='POST')return json(await order(body,db),201);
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
    const customers=await all(db,"SELECT phone,MAX(name) name,COUNT(*) n,SUM(CASE WHEN status!='ملغي' THEN total ELSE 0 END) total FROM orders GROUP BY phone ORDER BY n DESC LIMIT 300");
    return json({orders,stats,customers,statuses:STATUS});
  }
  if(b==='upload'&&m==='POST'){
    const x=/^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(body.data||'');
    if(!x||x[2].length>1.4e6)throw new Bad('صورة غير صالحة أو كبيرة');
    const r=await db.prepare('INSERT INTO images(mime,data) VALUES(?,?)').bind(x[1],x[2]).run();
    return json({url:'/api/img/'+r.meta.last_row_id});
  }
  if(b==='settings'&&m==='PUT'){
    await db.batch(SETTINGS.filter(k=>k in body).map(k=>db.prepare('INSERT OR REPLACE INTO settings VALUES(?,?)').bind(k,k==='hero'?img(body[k]):text(body[k],500,false))));
    return json({ok:1});
  }
  if(b==='orders'&&m==='PUT'){
    if(!STATUS.includes(body.status))throw new Bad('حالة غير صحيحة');
    await db.prepare('UPDATE orders SET status=? WHERE no=?').bind(body.status,c).run();return json({ok:1});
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
  const cors={'Access-Control-Allow-Origin':origin||'','Access-Control-Allow-Methods':'GET, POST, PUT, DELETE, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin'};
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
