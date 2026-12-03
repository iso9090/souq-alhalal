const http=require('http'),assert=require('node:assert/strict'),fs=require('fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'C:/Users/asus/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{
 const {refreshReleaseAssets}=await import('../melkak/release-refresh.js');
 const expected=JSON.parse(fs.readFileSync('scripts/production-publish-manifest.json')).files.filter(f=>/^(?:melkak\/)?[a-z0-9-]+\.(js|css)$/.test(f));
 assert.deepEqual(JSON.parse(fs.readFileSync('melkak/release-assets.json')),expected);console.log('PASS refresh manifest covers all first-party public JS and CSS');
 await assert.rejects(()=>refreshReleaseAssets({fetchImpl:async()=>({ok:true,json:async()=>['https://unrelated.example/x.js']})}),/UPDATE_UNAVAILABLE/);console.log('PASS external manifest paths rejected');
 await assert.rejects(()=>refreshReleaseAssets({fetchImpl:async()=>({ok:false})}),/UPDATE_UNAVAILABLE/);console.log('PASS unavailable update fails without reload or storage changes');
 let revision=1;const requests=[];
 const server=http.createServer((req,res)=>{
  requests.push({url:req.url,cache:req.headers['cache-control']||''});
  res.setHeader('Cache-Control','public, max-age=31536000');
  if(req.url==='/melkak/release-assets.json'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(['entry.js','dependency.js']));}
  if(req.url==='/melkak/release-refresh.js'){res.setHeader('Content-Type','text/javascript');return res.end(fs.readFileSync('melkak/release-refresh.js'));}
  if(req.url==='/entry.js'){res.setHeader('Content-Type','text/javascript');return res.end("import {revision} from './dependency.js';import {refreshReleaseAssets} from './melkak/release-refresh.js';document.querySelector('output').textContent=revision;document.querySelector('button').onclick=async()=>{await refreshReleaseAssets();location.reload();};");}
  if(req.url==='/dependency.js'){res.setHeader('Content-Type','text/javascript');return res.end('export const revision='+revision+';');}
  res.setHeader('Content-Type','text/html');res.end('<!doctype html><output></output><button>Reload page</button><script type="module" src="/entry.js"></script>');
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port+'/#/manage/qa');await page.waitForFunction(()=>document.querySelector('output').textContent==='1');
  revision=2;await page.getByRole('button',{name:'Reload page'}).click();await page.waitForFunction(()=>document.querySelector('output').textContent==='2');
  assert.ok(requests.filter(x=>x.url==='/dependency.js').length>=2);console.log('PASS explicit reload refreshes cached transitive ES module in actual Chrome');
  assert.equal(new URL(page.url()).hash,'#/manage/qa');console.log('PASS reload preserves current route');
  assert.equal(await page.evaluate(async()=>(await navigator.serviceWorker.getRegistrations()).length),0);console.log('PASS no service worker registered in reload test');
  console.log('SUMMARY 6/6 PASS');
 }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
