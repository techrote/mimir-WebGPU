const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const off=process.env.OFFSCREEN==='1';
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,args:process.env.SOFTWARE_WEBGPU?['--no-sandbox','--enable-unsafe-webgpu','--use-gl=angle','--use-angle=swiftshader',...(off?[]:['--enable-features=Vulkan,VulkanFromANGLE','--enable-vulkan','--disable-vulkan-surface']),'--ignore-gpu-blocklist','--enable-unsafe-swiftshader']:[]});
 try{
 const p=await b.newPage({viewport:{width:370,height:280}});const errors=[],requests=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.push(r.url()));p.on('console',m=>{if(m.type()==='error')console.error(m.text());});
 if(off)await p.addInitScript(()=>{window.mimirTestReadback=true;});
 await p.goto(pathToFileURL(process.argv[2]||'Mimir-WebGPU.html').href+'?smoke&bank');
 const wait=(f,v={})=>p.waitForFunction(f,v,{timeout:52000,polling:150});
 const stats=()=>p.evaluate(()=>mimirSmoke.stats());
 const set=async(id,value)=>p.evaluate(([id,value])=>{const el=document.getElementById(id);if(el.type==='checkbox')el.checked=value;else el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));},[id,value]);
 await wait(()=>mimirSmoke.stats().frames>3||document.querySelector('#gpu-status').textContent.startsWith('WebGPU:'));
 let base=await stats();assert.ok(base.frames>3,await p.locator('#gpu-status').textContent());
 await p.evaluate(()=>document.querySelector('#enter-silent').click());
 const all=await p.evaluate(()=>mimirSmoke.lookNames());assert.equal(all.length,20);
 let prior=base;
 for(const {id} of all){
   await set('look',id);
   await wait(([id,n])=>mimirSmoke.stats().look===id&&mimirSmoke.stats().frames>=n+2,[id,prior.frames]);
   const a=await stats();assert.deepEqual(a.warnings,[]);assert.ok(a.skyFrames>prior.skyFrames);
   const passes=Object.keys(a.passCounts).filter(k=>a.passCounts[k]>0);
   assert.ok(passes.length>0);
   console.log(id,'ok','frame',a.frames,'cloud',a.stages.cloud,'volume',a.stages.volume,passes.join(','));
   prior=a;
 }
 const staticA=await p.evaluate(()=>[mimirSmoke.orbit(),mimirSmoke.projectedJitter()]);
 await wait(n=>mimirSmoke.stats().frames>=n+4,prior.frames);
 const staticB=await p.evaluate(()=>[mimirSmoke.orbit(),mimirSmoke.projectedJitter()]);
 assert.deepEqual(staticA,staticB);assert.deepEqual(staticA[1],[0,0]);
 await set('look','plasma:Plasma aurora');await wait(()=>mimirSmoke.stats().look==='plasma:Plasma aurora');
 await set('ignite',false);await wait(()=>mimirSmoke.stats().stages.volume===false);
 await set('ignite',true);await wait(()=>mimirSmoke.stats().stages.volume===true);
 await set('water-amplitude',0);await set('wall-amplitude',.6);
 await wait(()=>mimirSmoke.stats().wallAmplitude===.6&&mimirSmoke.stats().waterAmplitude===0);
 await set('water-amplitude',1.6);await set('wall-amplitude',0);
 await wait(()=>mimirSmoke.stats().wallAmplitude===0&&mimirSmoke.stats().waterAmplitude===1.6);
 await set('water-amplitude',1);await set('wall-amplitude',.15);
 await set('water-speed',0);
 const still=await stats();
 await wait(n=>mimirSmoke.stats().frames>=n+4,still.frames);
 assert.equal((await stats()).fftDispatches,still.fftDispatches);
 await set('water-speed',1);
 const seam=await p.evaluate(()=>mimirSmoke.seam());assert.ok(seam.coincident<.00002);
 assert.deepEqual((await stats()).warnings,[]);assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(r=>/^https?:/.test(r)),[]);
 console.log('PASS: 20 GPU-rendered presets, steady camera, ignition toggle, independent wave amplitudes, no network',JSON.stringify(seam));
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
