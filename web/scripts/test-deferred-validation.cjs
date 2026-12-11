const fs=require('fs'),vm=require('vm'),ts=require('typescript'),assert=require('assert/strict'),cache={};
function moduleAt(path){if(cache[path])return cache[path];const ctx={exports:{},require:n=>n==='./sale-validation'?moduleAt('src/lib/server/sale-validation.ts'):n==='@/lib/money'?moduleAt('src/lib/money.ts'):n==='./tax'?moduleAt('src/lib/tax.ts'):(()=>{throw Error(n)})()};vm.createContext(ctx);vm.runInContext(ts.transpile(fs.readFileSync(path,'utf8'),{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}),ctx);return cache[path]=ctx.exports}
const {deferredDraft}=moduleAt('src/lib/server/deferred-sale.ts'),p={id:'00000000-0000-4000-8000-000000000001',sku:'TEST',name_th:'Incomplete',kind:'goods',price:0,is_active:false,track_serial:true,serial_policy_confirmed:false,brand_id:null,category_id:null},raw={channel:'offline',items:[{product_id:p.id,qty:2,unit_price:107,serials:[]}],grand_total:214,discount_total:0};
const result=deferredDraft(raw,[p],'b','actor');assert.equal(result.draft.grand_total,214);assert(result.issues.some(i=>i.code==='sn_missing'));assert(result.issues.some(i=>i.code==='price_override'));assert.equal(result.draft.items[0].sku,'TEST');assert.equal(result.draft.items[0].serials.length,0);
assert.throws(()=>deferredDraft({...raw,grand_total:1},[p],'b','a'),/ยอดรวม/);
assert.throws(()=>deferredDraft({...raw,items:[{...raw.items[0],unit_price:0}]},[p],'b','a'),/ราคาขายจริง/);
assert.throws(()=>deferredDraft({...raw,coupon_code:'SAVE'},[p],'b','a'),/คูปอง/);
assert.throws(()=>deferredDraft({...raw,items:[{...raw.items[0],serials:['s','S']}]},[p],'b','a'),/SN ซ้ำ/);
assert.throws(()=>deferredDraft({...raw,items:[{...raw.items[0],qty:1.2}]},[p],'b','a'),/จำนวนเต็ม/);
assert.throws(()=>deferredDraft({...raw,items:[{...raw.items[0],product_id:'missing'}]},[p],'b','a'),/แคตตาล็อก/);
assert.throws(()=>deferredDraft({...raw,items:[{...raw.items[0],unit_price:1},raw.items[0]],grand_total:216},[p],'b','a'),/ราคาเดียวกัน/);
console.log('PASS: deferred factual pricing, incomplete master/SN, totals, missing price, promotion guard, duplicate SN, quantities and canonical product validation');
// ── 0161 สินค้าที่ยังไม่มี SKU ในระบบ (product_id = null + pending_sku) ──
{
 const pend={product_id:null,qty:2,unit_price:1500,serials:[],pending_sku:{name:'  Robot X50  ',brand_id:null,barcode:'885001',serials:['sn-a','SN-B'],note:'ล็อตใหม่',photo_path:'x/y/0.jpg',photo_data:'data:image/jpeg;base64,AAAA'}};
 const mixed={channel:'offline',items:[raw.items[0],pend],grand_total:214+3000,discount_total:0};
 assert.throws(()=>deferredDraft(mixed,[p],'b','a'),/ไม่มีสิทธิ์/);
 const r=deferredDraft(mixed,[p],'b','a',{allowPending:true});
 const l=r.draft.items[1];
 assert.equal(l.product_id,null);assert.equal(l.name,'Robot X50');assert.equal(l.sku,'PENDING');assert.equal(JSON.stringify(l.serials),'[]');
 assert.equal(JSON.stringify(l.pending_sku.serials),'["SN-A","SN-B"]');assert.equal(l.pending_sku.photo_data,undefined);assert.equal(l.pending_sku.line,1);
 assert(r.issues.some(i=>i.code==='sku_pending'&&i.line===1&&i.product_id===null));assert.equal(r.draft.grand_total,3214);
 assert.throws(()=>deferredDraft({...mixed,items:[{...pend,unit_price:0}],grand_total:0},[p],'b','a',{allowPending:true}),/ราคาขายจริง/);
 assert.throws(()=>deferredDraft({...mixed,items:[{...pend,pending_sku:{...pend.pending_sku,name:'x'}}],grand_total:3000},[p],'b','a',{allowPending:true}),/อย่างน้อย 2/);
 assert.throws(()=>deferredDraft({...mixed,items:[{...pend,qty:1}],grand_total:1500},[p],'b','a',{allowPending:true}),/SN มากกว่า/);
 assert.throws(()=>deferredDraft({...mixed,items:[{...pend,pending_sku:{...pend.pending_sku,serials:['A','a']}}],grand_total:3000},[p],'b','a',{allowPending:true}),/SN ซ้ำ/);
 assert.throws(()=>deferredDraft({...mixed,items:[{...pend,unit_price:2e6}],grand_total:4e6},[p],'b','a',{allowPending:true}),/ไม่เกิน/);
 // 2 บรรทัดรอผูก ราคาต่างกันได้ (ไม่มีรหัสสินค้าให้ชนกัน)
 const two=deferredDraft({channel:'offline',items:[pend,{...pend,unit_price:1000,pending_sku:{...pend.pending_sku,serials:[]}}],grand_total:5000,discount_total:0},[p],'b','a',{allowPending:true});
 assert.equal(two.draft.items.length,2);
 console.log('PASS: pending-SKU lines (permission gate, normalisation, SN checks, price limits, issues per line, photo_data stripped)');
}
