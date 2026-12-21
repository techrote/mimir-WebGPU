const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const output=process.env.MIMIR_TEST_OUT||'/tmp';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox','--enable-unsafe-webgpu','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
 try{
 const page=await browser.newPage({viewport:process.env.MIMIR_QUICK?{width:486,height:390}:{width:768,height:576}});
 const errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',q=>requests.push(q.url()));
 await page.addInitScript(()=>{window.mimirTestReadback=true;});
 await page.goto(pathToFileURL(process.argv[2]).href+'?smoke&defaults');
 const wait=(f,v)=>page.waitForFunction(f,v,{timeout:110000,polling:140});
 const ready=()=>window.mimirSmoke?.stats().readbackFrames>=2||document.querySelector('#gpu-status').textContent.startsWith('WebGPU:');
 await wait(ready);
 assert.ok(await page.evaluate(()=>mimirSmoke.stats().readbackFrames>=2),await page.locator('#gpu-status').textContent());
 await page.evaluate(()=>{document.querySelector('#enter-silent')?.click();const q=document.querySelector('#quality');q.value='Low';q.dispatchEvent(new Event('input',{bubbles:true}));});
 const frame=async()=>{const n=await page.evaluate(()=>mimirSmoke.stats().readbackFrames);await wait(k=>mimirSmoke.stats().readbackFrames>=k+2,n);};
 const sample=()=>page.evaluate(()=>{
   const c=document.querySelector('canvas'),w=c.width,h=c.height,d=c.getContext('2d').getImageData(0,0,w,h).data;
   const region=(x,y,wf,hf)=>{const out=[];for(let j=Math.floor(y*h);j<Math.floor((y+hf)*h);j+=3)for(let i=Math.floor(x*w);i<Math.floor((x+wf)*w);i+=3){const k=(j*w+i)*4;out.push(d[k],d[k+1],d[k+2]);}return out;};
   return {opening:region(.31,.19,.38,.21),below:region(.34,.40,.32,.38),sky:region(.025,.05,.11,.20)};
 });
 const mean=(a,b)=>a.reduce((s,x,i)=>s+Math.abs(x-b[i]),0)/a.length;
 const cases=[['water-side',1.32,31,-5.8],['water-grazing',1.52,30,1.2],['water-lip',1.14,31,0],['water-overhead',.71,44,-8],['rim-close',1.43,14,.76]].filter(([name])=>!process.env.MIMIR_ONLY||name===process.env.MIMIR_ONLY);
 const results=[];
 for(const [name,phi,rad,gaze] of cases){
   await page.evaluate(([phi,rad,gaze])=>{mimirSmoke.pose(phi,rad,12.5,gaze);mimirSmoke.medium(true);},[phi,rad,gaze]);
   await frame();
   const on=await sample();
   await page.screenshot({path:output+'/'+name+'-on.png'});
   if(name==='rim-close')continue;
   await page.evaluate(()=>mimirSmoke.medium(false));await frame();
   const off=await sample();await page.screenshot({path:output+'/'+name+'-off.png'});
   results.push({name,eyeY:gaze+rad*Math.cos(phi),...Object.fromEntries(Object.keys(on).map(k=>[k,mean(on[k],off[k])]))});
 }
 console.log(JSON.stringify({results,stats:await page.evaluate(()=>mimirSmoke.stats()),errors},null,2));
 if(!process.env.MIMIR_BASELINE){
   for(const row of results){assert.ok(row.below>2.0,row.name+' has no independent shaft plasma');assert.ok(row.sky<2.0,row.name+' exterior changed');}
 }
 assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(q=>/^https?:/.test(q)),[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
