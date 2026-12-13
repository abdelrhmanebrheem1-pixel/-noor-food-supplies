export const lineTotal=(type,price,qty)=>type==='weight'?Math.round(price*qty/1000):price*qty;
export const kgToGrams=value=>Number.isFinite(Number(value))?Math.round(Number(value)*1000):NaN;
export const validQty=(p,q)=>Number.isInteger(q)&&q>=p.min_qty&&q<=p.max_qty;
export const fmtQty=(p,q)=>p.sale_type==='weight'?(q>=1000?q/1000+' كجم':q+' جم'):q+' '+p.unit_label;
export const money=v=>(v/100).toLocaleString('ar-EG',{maximumFractionDigits:2})+' ج.م';
