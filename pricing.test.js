import test from 'node:test';import assert from 'node:assert';
import {lineTotal,validQty,kgToGrams} from '../public/pricing.js';
test('حساب الوزن بسعر الكيلو 200',()=>{for(const[g,e]of[[100,2000],[250,5000],[500,10000],[750,15000],[1500,30000]])assert.equal(lineTotal('weight',20000,g),e)});
test('القطعة',()=>assert.equal(lineTotal('unit',4500,3),13500));
test('حدود الكمية',()=>{const p={min_qty:100,max_qty:2000};assert(validQty(p,137));for(const q of[99,2001,150.5,'200'])assert(!validQty(p,q))});

test('تحويل الكيلو إلى جرام بدقة',()=>{assert.equal(kgToGrams(0.1),100);assert.equal(kgToGrams(0.25),250);assert.equal(kgToGrams(1.5),1500);assert.equal(kgToGrams(2),2000)});
