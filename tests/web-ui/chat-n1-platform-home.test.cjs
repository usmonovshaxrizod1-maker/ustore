const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const root = path.join(__dirname,'..','..');
const read = (f) => fs.readFileSync(path.join(root,f),'utf8');
const load = (f) => import(`${pathToFileURL(path.join(root,f)).href}?n1=${Date.now()}-${Math.random()}`);

class Node {
  constructor(tag){ this.tagName=String(tag).toUpperCase();this.children=[];this.attributes={};this.dataset={};this.listeners={};this.className='';this.textContent='';this.value='';this.disabled=false;this.type='';this.style={};this.href='';this.id=''; }
  append(...items){ this.children.push(...items); }
  replaceChildren(...items){ this.children=[...items]; }
  setAttribute(k,v){ this.attributes[k]=String(v); }
  addEventListener(k,fn){ this.listeners[k]=fn; }
}
class Doc { createElement(tag){ return new Node(tag); } createTextNode(text){ const n=new Node('#text'); n.textContent=String(text); return n; } getElementById(){ return null; } }
const flat=(n)=>[n,...(n.children||[]).filter(x=>x&&typeof x==='object').flatMap(flat)];
const texts=(n)=>flat(n).map(x=>x.textContent).filter(Boolean);
const buttons=(n)=>flat(n).filter(x=>x.tagName==='BUTTON');
const buttonLabel=(b)=>texts(b).join(' ');
const markup=(n)=>flat(n).map(x=>x.innerHTML||'').join(' ');
const plain=(v)=>String(v).replace(/\u00a0/g,' ');
const planCards=(n)=>flat(n).filter(x=>/^plan( pop)?$/.test(x.className));
const priceText=(card)=>plain(flat(card).find(x=>x.className==='price').children[0].textContent);

const tariffs=[
  {id:'t-start',name:'Start',price:99000,productLimit:100,isPopular:false,features:["Telegram e-do'kon",'Katalog va mahsulotlar']},
  {id:'t-business',name:'Business',price:199000,productLimit:500,isPopular:true,features:['Buyurtmalarni boshqarish','Ombor nazorati']},
];

test('N1 controller reads only platform_public_catalog and keeps server tariff values',async()=>{
  const {createPlatformHomeController}=await load('web/features/platform-home/platform-home.js');
  const calls=[];
  const controller=createPlatformHomeController({platformPort:{invoke:async(action,payload)=>{calls.push([action,payload]);return {ok:true,data:{tariffs}};}}});
  const result=await controller.load();
  assert.equal(result.ok,true);
  assert.deepEqual(calls,[['platform_public_catalog',{}]]);
  const state=controller.getState();
  assert.equal(state.status,'ready');
  assert.equal(state.tariffs[1].price,199000);
  assert.equal(state.tariffs[1].productLimit,500);
  assert.equal(state.tariffs[1].isPopular,true);
});

test('N1 landing renders product explanation and server tariff data without invented KPI or unimplemented promises',async()=>{
  const {createPlatformHomeController,createPlatformHomeView}=await load('web/features/platform-home/platform-home.js');
  const controller=createPlatformHomeController({platformPort:{invoke:async()=>({ok:true,data:{tariffs}})}});
  await controller.load();
  const picked=[];
  const view=createPlatformHomeView({controller,state:controller.getState(),onChoosePlan:(t)=>picked.push(t.id)},new Doc());
  const all=plain(texts(view.element).join(' | '));
  const html=markup(view.element);
  assert.match(html,/Do‘koningizni/);
  assert.match(html,/Web sayt/);
  assert.match(html,/Telegram Mini App/);
  assert.match(all,/199 000/);
  // The product count is the one thing plans differ by, so the number is its own large element.
  assert.match(all,/500 \| tagacha mahsulot/);
  assert.match(all,/Faqat mahsulot soni farq qiladi/);
  assert.match(all,/Tavsiya etiladi/);
  assert.doesNotMatch(html+all,/\b\d+[kK+]?\s*(?:mijoz|do‘kon ulangan|buyurtma bugun|foydalanuvchi)/);
  // No free trial, Google sign-in or Russian platform UI exists yet, so the page must not promise them.
  assert.doesNotMatch(html+all,/Google|bepul sinov|7 kun|ruscha/i);
  // CSP (style-src without 'unsafe-inline') blocks inline style attributes.
  assert.doesNotMatch(html,/\sstyle="/);
  const choose=buttons(view.element).filter(b=>buttonLabel(b)==='Tanlash');
  assert.equal(choose.length,2); await choose[1].listeners.click();
  assert.deepEqual(picked,['t-business']);
});

test('N1 static call-to-action buttons route through one delegated listener',async()=>{
  const {createPlatformHomeController,createPlatformHomeView}=await load('web/features/platform-home/platform-home.js');
  const controller=createPlatformHomeController({platformPort:{invoke:async()=>({ok:true,data:{tariffs}})}});
  const logins=[];
  const view=createPlatformHomeView({controller,state:controller.getState(),onLogin:(m)=>logins.push(m||null)},new Doc());
  const click=(act)=>view.element.listeners.click({target:{closest:()=>({dataset:{act}})}});
  click('login'); click('new-shop');
  view.element.listeners.click({target:{closest:()=>null}});
  assert.deepEqual(logins,[null,{intent:'new-shop'}]);
  assert.match(markup(view.element),/data-act="login"/);
  assert.match(markup(view.element),/data-act="new-shop"/);
});

test('central landing shows no uploaded images even when the server still returns them',async()=>{
  const {createPlatformHomeController,createPlatformHomeView}=await load('web/features/platform-home/platform-home.js');
  const landingSlides=[{id:'first',imageUrl:'https://example.com/first.webp'}];
  const controller=createPlatformHomeController({platformPort:{invoke:async()=>({ok:true,data:{tariffs,landingSlides}})}});
  await controller.load();
  const view=createPlatformHomeView({controller,state:controller.getState()},new Doc());
  assert.equal(flat(view.element).filter(n=>n.src==='https://example.com/first.webp').length,0);
  assert.doesNotMatch(markup(view.element),/platform-gallery/);
  view.destroy();
});

test('central landing annual tariff uses ten months and keeps original twelve-month price',async()=>{
  const {createPlatformHomeController,createPlatformHomeView}=await load('web/features/platform-home/platform-home.js');
  const controller=createPlatformHomeController({platformPort:{invoke:async()=>({ok:true,data:{tariffs}})}});
  await controller.load();
  const selections=[];
  const view=createPlatformHomeView({controller,state:controller.getState(),onChoosePlan:(tariff,period)=>selections.push([tariff.id,period])},new Doc());
  buttons(view.element).find(n=>texts(n).includes('Yillik')).listeners.click();
  const cards=planCards(view.element);
  assert.equal(priceText(cards[0]),'990 000');
  assert.equal(plain(flat(cards[0]).find(n=>n.tagName==='S').textContent),'1 188 000 so‘m');
  assert.match(texts(cards[0]).join(' '),/2 oy bepul/);
  buttons(cards[0]).find(n=>buttonLabel(n)==='Tanlash').listeners.click();
  assert.deepEqual(selections,[['t-start','annual']]);
  buttons(view.element).find(n=>n.textContent==='Oylik').listeners.click();
  assert.equal(priceText(planCards(view.element)[0]),'99 000');
  view.destroy();
});

test('N1 pricing has honest loading, error and empty states',async()=>{
  const {createPlatformHomeController,createPlatformHomeView}=await load('web/features/platform-home/platform-home.js');
  const doc=new Doc();
  const loadingController=createPlatformHomeController({platformPort:{invoke:async()=>({ok:true,data:{tariffs:[]}})}});
  let view=createPlatformHomeView({controller:loadingController,state:loadingController.getState()},doc);
  assert.ok(texts(view.element).includes('Tariflar yuklanmoqda'));
  const errorController=createPlatformHomeController({platformPort:{invoke:async()=>({ok:false,error:{code:'NETWORK_ERROR',message:'Ulanmadi'}})}});
  await errorController.load(); view=createPlatformHomeView({controller:errorController,state:errorController.getState()},doc);
  assert.ok(texts(view.element).includes('Tariflar yuklanmadi'));
  const emptyController=createPlatformHomeController({platformPort:{invoke:async()=>({ok:true,data:{tariffs:[]}})}});
  await emptyController.load(); view=createPlatformHomeView({controller:emptyController,state:emptyController.getState()},doc);
  assert.ok(texts(view.element).includes('Hozircha faol tarif yo‘q'));
});

test('N1 live adapter permits only public catalog without token and keeps protected platform actions authenticated',async()=>{
  const {createLivePlatformAdapter}=await load('web/services/live/platform.js');
  const calls=[];
  const adapter=createLivePlatformAdapter({endpoint:'https://api.example/platform-api',tokenStore:{get:()=>''},fetchImpl:async(_url,init)=>{calls.push(init);return {ok:true,status:200,json:async()=>({tariffs})};}});
  const pub=await adapter.invoke('platform_public_catalog');
  assert.equal(pub.ok,true); assert.equal(calls.length,1);
  assert.equal(calls[0].headers.authorization,undefined);
  assert.deepEqual(JSON.parse(calls[0].body),{action:'platform_public_catalog',payload:{},clientMode:'public'});
  const protectedResult=await adapter.invoke('platform_boot');
  assert.equal(protectedResult.error.code,'AUTH_REQUIRED'); assert.equal(calls.length,1);
});

test('N1 backend public catalog is before auth and projects only active tariff display fields',()=>{
  const api=read('supabase/functions/platform-api/index.ts');
  const start=api.indexOf('if (String(action || "") === "platform_public_catalog")');
  const auth=api.indexOf('if (!PLATFORM_BOT_TOKEN)',start);
  assert.ok(start>0 && auth>start);
  const segment=api.slice(start,auth);
  assert.match(segment,/from\("tariffs"\)/);
  assert.match(segment,/eq\("is_active", true\)/);
  assert.match(segment,/id,name,price,product_limit,is_popular,features/);
  assert.doesNotMatch(segment,/myShops|platformActor|subscription_requests|telegram_user_id|shop_memberships/);
});

test('N1 routes central platform before shop tenant runtime and uses the configured production hostname',()=>{
  const routes=read('web/navigation/routes.js');
  const app=read('web/app.js');
  const config=read('config.public.js');
  assert.match(routes,/platform-home[^\n]+\/platform/);
  assert.match(routes,/platform-login[^\n]+\/platform\/login/);
  assert.match(app,/USTORE_BASE_HOSTNAME/);
  assert.match(app,/centralOrigin && routeState\.route\?\.id === 'home'[\s\S]{0,100}renderPlatformHome/);
  assert.ok(app.indexOf('isExplicitPlatformRoute(routeState)') < app.indexOf('ensureShopRuntime()'));
  assert.match(config,/USTORE_BASE_HOSTNAME:\s*"ustr\.uz"/);
});

test('N1 landing has responsive desktop/mobile design hooks and no legacy fake hero KPI',()=>{
  const css=read('web/styles/features.css');
  const ui=read('web/features/platform-home/platform-home.js');
  assert.match(css,/\.uw-platform-hero__inner\{display:grid;grid-template-columns/);
  assert.match(css,/@media\(max-width:47\.999rem\)/);
  assert.match(css,/\.uw-platform-plans\{display:grid/);
  assert.doesNotMatch(ui,/plat-landing-phone-kpi|<b>24<\/b>|1000\+|10 000\+/);
});

test('the preview offers ten sample shops with distinct icons and a clean address',async()=>{
  const {SHOP_KINDS,shopSlug}=await load('web/features/platform-home/shop-kinds.js');
  assert.equal(SHOP_KINDS.length,10);
  assert.equal(new Set(SHOP_KINDS.map(k=>k.icon)).size,10);
  for(const kind of SHOP_KINDS){ assert.equal(kind.products.length,3); assert.match(kind.icon,/^<svg /); assert.doesNotMatch(kind.icon,/\sstyle="/); }
  assert.equal(shopSlug('Lola Shop'),'lola-shop');
  assert.equal(shopSlug('Go‘zal  Gullar!'),'gozal-gullar');
  assert.equal(shopSlug('   '),'sizning-nom');
});

test('the typed shop name is carried into sign-up instead of being asked again',()=>{
  const app=read('web/app.js');
  const cabinet=read('platform/platform-app.js');
  assert.match(app,/new URLSearchParams\(name \? \{ new: '1', name \} : \{ new: '1' \}\)/);
  assert.match(cabinet,/params\.get\('name'\)/);
});
