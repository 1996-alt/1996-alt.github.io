// Explicit public file list. Regenerate the integrity table with node tests/pack.cjs --write.
'use strict';
const FILES={
  "assets/access-gate.js": "38ee2b3963073459fd2c1103f4d3d1fc470cf4561ae2fa01969809ccba7a1783",
  "assets/access-gate.css": "3c375238303bebef44c3b72d89cd69cd9ebb62125ceb146d8a9e00e6f1bed8a7",
  "assets/app-updater.js": "8af3c0c0ef707d050a9e18888dcd1d670e5edfaf1eb2a5caa5c90d6383e328a1",
  "assets/app-updater.css": "5fade98100207c06a561cda601554baff018d44bb45808288c476b312b5c7f72",
  "app.webmanifest": "2e65ed71be8c1930b0e5c2350ee929588229d80a95f434166a857f711ee30107",
  "manifest.webmanifest": "cb1d29dae7c3106221d1790a7ab7854eeb83d12e541eab6be0018efc0943db92",
  "assets/icons/icon.svg": "e075460cffe270cb2e7cf5ce9058162dda01a9c0f7e136cab0e4437285271eda",
  "assets/icons/icon-192.png": "df98147e6552bf5ed1a6d1f7d007c20298fbc67acc17b791d0e753cfb568ec6c",
  "assets/icons/icon-512.png": "d858eb9414b3d39a8c6c2b7060137ef310504378012d899e6bf24346cf2cbb97",
  "assets/icons/icon-maskable-512.png": "fc916ef0f109c34fad4240d93db521042870977e09e4a097519fb21ef9cef234",
  "assets/icons/apple-touch-icon-180.png": "89e6ece1eff67d60b59f035dd8f283d28193a9dcba3ec193e98e62bae618f1cb",
  "assets/mobile-pwa.css": "8c2d4e0b0c73192608fb4173cb8dcb76a34da2f58612e54dfdb977446330ac56",
  "assets/mobile-pwa.js": "e94486cc306956cd3b5f061a02dbc6d728ca5e8f89ff320c24eaf23112bf361b",
  "assets/amine-refs.js": "a7fa484c83c77849b83c1d14b4614a88a5760bf5e2b1071f970bf5250cb586e4",
  "assets/analysis-desk.js": "4cf9bf4bcfbc95525879d5625c59fb7a0b7ccdd78af1215f5a69429f8cbcadba",
  "assets/analysis-model.js": "27aec48a94048f8222a2c47bdfaddf97d88d257ff7d8906483c7a141afe9e5d1",
  "assets/analysis.css": "16558c593d9b45ad7d14c6b7520cdaf0d4281b92405cb03f945675b5427743b2",
  "assets/app-180.png": "30ec812d18ff2a87e7f46245df6a43e984ca72e7373eab3de908d8ed801ac1bf",
  "assets/app-192.png": "a9b48923c1e7b134e931aa87b91ad87d856b44e2b79c773b256e8eedecb8d3e7",
  "assets/app-512.png": "46ed2eb2b3f87646cc3ce40aa155b6c42f7f62453aa1eca00ec7da142454660a",
  "assets/app.min.js": "e7a99fe989c13ed84afc3f979535e58b0204549d902240e32d73c9350203003d",
  "assets/calc-cockpit-link.js": "dcd008b39fbcfe0cc343135dfa68d766e46b23f9ab971a9820b22914c6819405",
  "assets/calculators-chem.js": "578cdaa91253f9d378b430bb08463ffa6e345df5ff4833423f77ebfbcb719469",
  "assets/calculators-lab.min.js": "270b8a22603ed1a340a0951d018d6ce16f4506dc289d458778e904daf61983b2",
  "assets/calculators-pro.min.js": "8af31b5c2c73ea019486fe221cd7ac29d615ac666250ad82178700ae2a2179b8",
  "assets/calculators-vhb.js": "8c28b62459fdb2e1eb488f00c8cd698341203e458b2c25df8c035e286ee543e2",
  "assets/calculators.min.js": "ed8f6099e1640c88c8b781d47678d899d4c84c1633ac326a4b6868e5cac1c490",
  "assets/chemicals.min.js": "9afc39721699af1638f5c42b91bf2fa8f33fc05cb4ab948f6d192bacc142146e",
  "assets/coating-chemicals.js": "f3fb816ec020e34766ae2f179499a409a328d2c84ef23402a57d45133d1df252",
  "assets/coating-flow.js": "b050206927df083e0c498d073cc07448ceab06c15d28dccd1f14b6f1f4d185aa",
  "assets/coating-native.js": "1f118c7a9fc3b3bc2a788972d067334b0fbcd5d30660a0674dfc503ef09571de",
  "assets/attachment-store.js": "b74315566fcf79b59d5b0af898fa855ba3a9a8fb2010f4ddcb3d1779b28e325f",
  "assets/coating-grades.js": "2a13db57a8d68edff3d5dd9c5753dc1c4027c73fbf96c2aa1df411f8ab35e61c",
  "assets/coating-path.svg": "310560cd167ee821e2f569035df756f5fe338224d205fa6c702995d2adaa0af9",
  "assets/coating-solvents.js": "c0dca0a38f2a057d6195a87ec28a0d91a263d253461d4e9361cb711f56849ce6",
  "assets/coating-specialties.js": "0bad341edb0b2fe2135d8d47e0931f3ecd5208c7e13e1ab5bebe9884f7502b4e",
  "assets/decision-model.js": "bae00e233b4377598e6f3a102a3fa83c4f231e1149b7ff9ad9b6e8383c81b13c",
  "assets/decision-views.js": "ed3228cf8aacc9622f78736b27679e901786c87e2148528897ceb50795869ce9",
  "assets/defects.min.js": "a6584f32e9be16528860424b8e60e7d54ba78073f8cec82f313b7f4ce153d1b2",
  "assets/desk-shell.js": "595229ec16709ddd6882303c8588acc902bc212531a436ab22b23d8dc565864c",
  "assets/drying-capacity.js": "30102a62cbfa27facbffd5cbc2c6a707ea4d027ffb147da35b3f3538926d56aa",
  "assets/engineering-views.js": "d98f2acdeca108c4707bdf86cf3a63f8c5fcfa564df711ec91ebd146330d224d",
  "assets/engineering.js": "c7cab13c12802a676b78ae20ed918ef5509234bd43edeb8f9027f3bc4a8636f9",
  "assets/batch-book.js": "5a38751529ce189f47372e7517c17304c0bf12acf44684e2d63e74c70cb32190",
  "assets/field-session.js": "7aa140e75641eba1c0192f791cee3c35957cd44fb4c367e87610d0fb33078cea",
  "assets/field-studio.js": "4b7131659e71a9983be40c587dc092ae1aa2db5eed3f12872739074233a027d4",
  "assets/field-tools.js": "5313cd07610d93d5cedf012ca83aa7618d27110470d7f6913931560646309655",
  "assets/field-pdf.js": "8361ae88476a7cbd9aa7de308a44c93eb94be3c8223326ecb9a64d2c4924bdd3",
  "assets/field.css": "149f10d3d678146ee600d765440e6484fdee9804880d974f7eb48f54ec0839c6",
  "assets/zxing-0.21.3.min.js": "fda4d2f5ff6dccce8924b6ee29cb712fb2cf07ea1774e3e5739e8563354ad49d",
  "assets/film-refs.js": "c6c40cea45dd5f513d8384078119d2039616682d531d921415d6dff8643e321c",
  "assets/functional-materials.js": "03dc49e1f2badd38affd9abf3a44e0ef8a504b46845eb16746f4021d1ffac2aa",
  "assets/grades-a.js": "bdca9dfbc260f52b808dcd03773dede024eec01a92fbedcfec3ace68b2642c45",
  "assets/grades-b.js": "8d641aa9a1494e881c3f9b185ff86ff3afb4f1899049dc326f4669de79992290",
  "assets/grades-c.js": "ea8139f0fde338650d579beadbeb9557970e7e309e73c648d621dd45023a0599",
  "assets/grades-d.js": "5810f9f365cfa18cdc3ca67a7dbbf807e3a3347a3e239fd7bc47cccfd8ebd7d4",
  "assets/ios-theme.css": "523be21de89364aa26179d3167c94d1ec04043de068cc02d1cc5d2e1a2bec50e",
  "assets/knowledge.min.js": "281460c69c29c8206cfc1105ac8540ee0bbe7942ae8d24110d2e85f385e3b2a4",
  "assets/material-library.js": "dcf5f873f3ccd154234b441bd493f7d4d762cf2dac67de218317dadfd2dbcf21",
  "assets/material-tools.js": "e758d7902754ec0376e8616d304d457008a5fbc815f347ec58a21b933953d5b3",
  "assets/materials.css": "d7c7b6bc4fc55d812d4fc9b48a0072528ce3f6052e7ebc292fa8af7235cdf9a9",
  "assets/mobile-app.js": "1432aba9d7c03abb3d7706fb099c767651986bec4756ce211b1d664c03afc830",
  "assets/mobile.css": "0ee29e612704c28ac67fbe0dd8f800defc19988f5094febb1fa9880f248d873d",
  "assets/offline-enhance.css": "86747eb3871c8859c5f3860eb382f1e79bb06417cfefd4ab5600b1bea524b2c5",
  "assets/offline-enhance.js": "aabdab6d7be54549df670aa3b0718c2763c53f80eb5d856c42ba523dc0128174",
  "assets/order-model.js": "5d234bc577bc19b60a77d9ab34676217c2abaa22ad2bb10271d4397fe4765971",
  "assets/peers-companies.min.js": "50ed60dcc1bf26fa20059bae5b0b4311c1e732b321a24c81df57f6ba89e08aba",
  "assets/peers-more.min.js": "697a94bb4e4d88c070f229dabae4710ce918f339d1bb68385644114ba1d74146",
  "assets/peers.min.js": "248f5ec2ffd7998edc3f8f72ef3ca09f0743eac94a10a61eb49e49dbe6f40710",
  "assets/process-link.css": "cfd2956ed2e91b12f385859413f1ea4cfb9301e03b1f32b1b4d600122c60b49c",
  "assets/process-link.js": "f3ee4c6e60968a360a3d61f2f5dc6a078559768b81e95f45412e9972f75495ec",
  "assets/products.min.js": "04d26748f71c2be59aefd81a3da00fb7690a645424274dd94ce35293b6c4f0ec",
  "assets/project-backup.js": "19e6513d1a9e5079252c92c4ca0c6bfb21c046e88656c637aeacef02717c47df",
  "assets/project-life.js": "aeba87524303b27f72b5116392cab81394d8d0ec40b689b9eae6883b3025be19",
  "assets/project-model.js": "1eb8331e6081f15971cc312327e588a392d4601391efe90be8f8e647fa732dc6",
  "assets/project-store.js": "d400105998d81b1b52964535c894e601f7dfceddf88ff19df3a602f22681a678",
  "assets/storage-panel.js": "3669a3bab1a4e2c932f41e487b16529e6647314b7c389a22bed58ba9759022b9",
  "assets/storage.css": "66af7837b233fa1a7e1eb61256dd5d68e4207fb02d9d57b138434aefbc94c326",
  "assets/project-views.js": "7055a7af923a20be171512f1a5c19e27406c8f2e24d1b07d45c9237a8c75fefe",
  "assets/public-materials.js": "b28907978078a6e81a493c3885568b2b547071e675aa0a92103978ba22751eef",
  "assets/r1/r1-core.js": "408290d36a470cb263127c87653b76283cd5a327ad33895c32fa06cb37e870a0",
  "assets/r1/r1-ui.js": "89ab1588cb1672951c8bddf798bd03c7c21f9d5f7c7e3f0a17ae927a86d110e3",
  "assets/route-model.js": "2941bfbca566adc13ec93b662894c765fe9d6022d9702b114cd520fcf5f6e79e",
  "assets/route-page.js": "1e4032b31b09fc2819fbae7553842e06ab68b26fb5f88097d673ef4285ba9481",
  "assets/search.min.js": "17d1c2c2dd72a989f9c5bf82377b933fb4c7bb1095d57eb5ac1dae1e42d20c82",
  "assets/selection-model.js": "e2cb9cfffb607ae48f4c13e2a6242dad2a295c215c1916f5b8a9aa9ab6102eb2",
  "assets/selection-views.js": "cc23785b02a456eaeb3d9e4e6da913dc7e17ee889c4ab2cf7e85d12b520e636a",
  "assets/slot/slot-core.js": "73d22992f49b704daa7fc1d079a1b266dd103d784f56c9bf4343df4b39b1e163",
  "assets/slot/slot-ui.js": "f478661b5b0d4076f4b6e0be5c7c85aafe7c613ea32be07d27578697dbb7dd5a",
  "assets/slot/slot.css": "9effcdd4c803cbeb837df0c98990af4ad77fc5be90ae7b96ea23fb6d72711c15",
  "assets/solvent-core.js": "2119210b2731d08076394c3bead3c282d794c4ab8c1912151826fee150f07d8d",
  "assets/solvent-extended.js": "b1b1b64ba9d9aeca59eebbaad62e6c707ce94f86f6700df6d162e1d8dabdef17",
  "assets/solvent-identity.js": "b64127947b17303ebdeed061a3cb325cb26d99f28f75d4b2cde6519a034e4915",
  "assets/solvent-physical.js": "15bd169a3643a8ae7e96a1e8f3ff21f9304bf083ce41455db0fde4e59177958c",
  "assets/solvent-props.min.js": "d56290cb67430d944b2cb5b57acba18be7eb8a685c27e4273a46f685363511d3",
  "assets/solvent-thermal.js": "a4bc77644d04c7834c62b25a7de84898ae0f348ad7ea4e09c9c98d4d24f5636e",
  "assets/style.min.css": "9aba256a2736eb9c090e1d454f5db03819c4a31ecbe327424066e6252296d959",
  "assets/twin/twin-core.js": "59d58f2308fa4a236e74b0fe2eff2a04199366e7605d8dfbe20ce5aeba783e69",
  "assets/twin/twin-ui.js": "16566f6709908ff7b0aff58b7b4f59d7561074cbb1fd45102fcee07afd9d53ee",
  "assets/twin/twin3d.css": "2aa4060ae8406f95acaeb23d1065c0da5a6c4e55ff595abca0390b18042837c6",
  "assets/twin/twin3d.js": "58a1f2e202c67730e0b9d8db26cb514cdd81caacac00f15550faccadcfb5dff4",
  "assets/uv-materials.js": "4792a19004149510adf057b465e30bea7711bd789c204affa19cc1ed3f3fa7e8",
  "assets/version.min.js": "d04e2a581dc74493e5bd91e21fcc9b6b2c51fccb2777676b17b06262146ef967",
  "assets/vhb-recipes.js": "8bce36446a1834ce92fd69dad4f7d90851eef5604ad897bbb094b15cc14f822f",
  "assets/workspace.css": "5175c332dece0fe2508672ee526423ec51db6236f1cdbe66862eecdb682e421e",
  "assets/workspace-ui.js": "3c8375627a5329d4c052be4429544efbe4f794d86463afa949866fade662d1a6",
  "assets/vhb.css": "f97a4b86d4f1ef161718644a4f6dcdff1f795ce07aa5930ed42830d8830ec34a",
  "assets/waterborne.js": "a661a561ac60efb8f16921f6b6f9d01b43bb73d3437c95bcdc344e3470c7d272",
  "assets/xlsx-lite.min.js": "77f0acc7c4b52d6b6e4d70c329e8e97046d2c176945ac05ad9d8e12ffd3ebc74",
  "charts/solvent-lel.html": "c2fe3e529509ef4967fbf3b4d2e54a96996e463bbeb1a388a52b986a01268c62",
  "index.html": "bd73ce7463d762ae09772918112f4bb2fa7c9efd1660990e4220b317d9e148bb",
  "integrated.html": "0d4c96ba05d08ebbab3b1ecc2a068a6c4a6da8e361d311f845a8683781ef68ce",
  "twin/coating-line-cockpit.html": "0b01487f9018d7b711983bd1394ee1d95f8df085ae2801a7c8291c5e8efa3e42"
};
const PREFIX='coating-public-v16-';
const CACHE=PREFIX+'810b20c10167739b6270';
const url=path=>new URL(path,self.registration.scope).href;
const allowed=new Map(Object.keys(FILES).map(path=>[url(path),path]));
allowed.set(url('./'),'index.html');
const hex=buf=>Array.from(new Uint8Array(buf),n=>n.toString(16).padStart(2,'0')).join('');
async function fetchVerified(path){
  const r=await fetch(url(path)+'?pack='+FILES[path].slice(0,16),{cache:'no-store',credentials:'omit',redirect:'error'});
  if(!r.ok||r.status!==200)throw Error('Incomplete package');
  const raw=await r.clone().arrayBuffer();
  const bytes=path.endsWith('.png')?raw:new TextEncoder().encode(new TextDecoder('utf-8',{ignoreBOM:true}).decode(raw).replace(/\r\n/g,'\n'));
  if(hex(await crypto.subtle.digest('SHA-256',bytes))!==FILES[path])throw Error('Inconsistent package');
  return r;
}
async function fill(force=false){
  const cache=await caches.open(CACHE);
  const pending=Object.keys(FILES);
  await Promise.all(Array.from({length:6},async()=>{
    while(pending.length){
      const path=pending.shift();
      // 刷新前不删整包。每个替换项都须和这版的摘要相同。
      if(force||!await cache.match(url(path)))await cache.put(url(path),await fetchVerified(path));
    }
  }));
}
// 修复与强制刷新排队，多个页面的相同请求只执行一次。
let job;
function refresh(force){
  if(job)return force&&!job.force?job.promise.then(()=>refresh(true)):job.promise;
  job={force,promise:fill(force).finally(()=>{job=null;})};
  return job.promise;
}
self.addEventListener('install',e=>e.waitUntil(refresh(false)));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith(PREFIX)&&name!==CACHE)await caches.delete(name);
  await self.clients.claim();
})()));
self.addEventListener('message',e=>{
  if(e.data==='skip-waiting'){e.waitUntil(self.skipWaiting());return;}
  if(!e.ports[0]||!['check-pack','repair-pack','refresh-pack'].includes(e.data))return;
  e.waitUntil((async()=>{
    try{
      if(e.data!=='check-pack')await refresh(e.data==='refresh-pack');
      const cache=await caches.open(CACHE);
      const keys=new Set((await cache.keys()).map(k=>k.url));
      e.ports[0].postMessage(Object.keys(FILES).every(path=>keys.has(url(path))));
    }catch{e.ports[0].postMessage(false);}
  })());
});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||e.request.headers.has('Range'))return;
  const target=new URL(e.request.url);
  target.search='';target.hash='';
  // version.json 由客户端 no-store 直连网络，不进入离线包，离线展示已安装版本。
  if(target.href===url('version.json'))return;
  const path=allowed.get(target.href);
  if(!path)return;
  e.respondWith((async()=>{
    // 页面和依赖固定在同一份已校验的缓存，避免切换前混用新版 HTML 与旧版脚本。
    const cache=await caches.open(CACHE);
    const response=await cache.match(url(path));
    if(response)return response;
    try{
      const r=await fetchVerified(path);
      try{await cache.put(url(path),r.clone());}catch{}
      return r;
    }catch{
      return new Response('离线文件缺失，请联网后重新打开，或在「我的」中检查更新。',{status:503,headers:{'Content-Type':'text/plain;charset=utf-8'}});
    }
  })());
});
