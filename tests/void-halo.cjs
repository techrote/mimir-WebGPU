
const OUT=process.env.MIMIR_TEST_OUT||'/tmp/mimir-new';
const assert=require('node:assert/strict'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const bin=process.env.CHROME_BIN;
 const b=await chromium.launch({executablePath:bin,headless:true,args:['--no-sandbox','--enable-unsafe-webgpu','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:790,height:620}});const errors=[],requests=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.push(r.url()));p.on('console',m=>{if(m.type()==='error')console.error(m.text());});
 await p.addInitScript(()=>{window.mimirTestReadback=true;});
 await p.goto(pathToFileURL(process.argv[2]).href+'?smoke&defaults');
 const wait=(f,v)=>p.waitForFunction(f,v,{timeout:85000,polling:120});
 const set=async(id,val)=>p.evaluate(([id,v])=>{const el=document.getElementById(id);if(el.type==='checkbox')el.checked=v;else el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));},[id,val]);
 await wait(()=>mimirSmoke.stats().readbackFrames>=2||document.querySelector('#gpu-status').textContent.startsWith('WebGPU:'));
 const stats=()=>p.evaluate(()=>mimirSmoke.stats());
 let st=await stats();assert.ok(st.readbackFrames>=2,await p.locator('#gpu-status').textContent());
 assert.equal(st.look,'kinetic:VOID HALO');assert.equal(st.quality,'Balanced');assert.equal(st.stages.ignition,1.1);
 assert.equal(st.wallAmplitude,.7);assert.equal(st.waterAmplitude,1);assert.equal(st.stages.exterior,true);
 const defaults=await p.evaluate(()=>Object.fromEntries(['water-speed','wall-speed','mist','bloom','auto-orbit','wall-sky','spectral'].map(id=>{let x=document.getElementById(id);return [id,x.type==='checkbox'?x.checked:+x.value];})));
 assert.deepEqual(defaults,{'water-speed':2.4,'wall-speed':.95,mist:.56,bloom:1,'auto-orbit':false,'wall-sky':true,spectral:true});
 const well=await p.evaluate(()=>mimirSmoke.well());
 assert.equal(well.radius,11.5);assert.equal(well.depth,39.5);assert.equal(well.ribbons,12800);assert.ok(st.stages.cloudSpanY>=37&&st.stages.shaftHaze>0);assert.equal(st.lightCount,29);assert.equal(well.collar.triangles,13824);
 assert.ok(well.drift.some(x=>x>0)&&well.drift.some(x=>x===0));
 await p.evaluate(()=>document.querySelector('#enter-silent')?.click());
 const frames=async()=>{const n=(await stats()).readbackFrames;await wait(k=>mimirSmoke.stats().readbackFrames>=k+3,n);};
 const pixels=()=>p.evaluate(()=>{
  const c=document.querySelector('canvas'),ctx=c.getContext('2d'),img=ctx.getImageData(0,0,c.width,c.height).data;
  const crop=(x,y,w,h)=>{
   let rgb=[0,0,0],n=0;
   for(let j=Math.floor(y*c.height);j<(y+h)*c.height;j+=2)for(let i=Math.floor(x*c.width);i<(x+w)*c.width;i+=2){const k=4*(j*c.width+i);rgb=rgb.map((v,s)=>v+img[k+s]);n++;}
   return rgb.map(v=>v/n);
  };
  return {exterior:crop(.02,.04,.17,.16),center:crop(.33,.38,.34,.34)};
 });
 await frames();const on=await pixels();await p.screenshot({path:OUT+'/void-on.png'});
 await set('ignite',false);await wait(()=>mimirSmoke.stats().stages.ignition===0&&!mimirSmoke.stats().stages.volume&&!mimirSmoke.stats().stages.cloud&&mimirSmoke.stats().stages.shaftHaze===0);
 await frames();const off=await pixels();await p.screenshot({path:OUT+'/void-off.png'});
 const diff=(x,y)=>x.reduce((s,v,i)=>s+Math.abs(v-y[i]),0);
 assert.ok(off.exterior.some(x=>x>10));
 assert.ok(diff(on.exterior,off.exterior)<24,JSON.stringify([on,off]));
 assert.ok(diff(on.center,off.center)>2,JSON.stringify([on,off]));
 const paused=await stats();await set('look','plasma:Ion storm');
 await wait(()=>mimirSmoke.stats().look==='plasma:Ion storm'&&mimirSmoke.stats().stages.ignition===0);
 await frames();const ionOff=await pixels();
 assert.notEqual((await stats()).stages.environment,paused.stages.environment);
 assert.ok(diff(ionOff.exterior,off.exterior)>6, JSON.stringify([ionOff,off]));
 await set('ignite',true);await wait(()=>mimirSmoke.stats().stages.ignition>0&&mimirSmoke.stats().stages.volume);
 await set('look','kinetic:VOID HALO');
 await frames();
 const dst=await p.evaluate(()=>{const c=document.querySelector('canvas');c.dispatchEvent(new WheelEvent('wheel',{deltaY:-6000}));c.dispatchEvent(new WheelEvent('wheel',{deltaY:-6000}));c.dispatchEvent(new WheelEvent('wheel',{deltaY:-6000}));c.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',shiftKey:true}));return mimirSmoke.target();});
 assert.ok(dst.radius<10&&Math.abs(dst.orbitPan)>1,dst);
 await p.evaluate(()=>document.getElementById('reset-view').click());
 const far=await p.evaluate(()=>{const c=document.querySelector('canvas');for(let i=0;i<40;i++)c.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown'}));for(let i=0;i<4;i++)c.dispatchEvent(new WheelEvent('wheel',{deltaY:6000}));return mimirSmoke.target();});
 assert.ok(far.phi>2.9&&far.radius>110,far);
 await p.evaluate(()=>document.getElementById('reset-view').click());
 await set('quality','Low');
 const seam=await p.evaluate(()=>mimirSmoke.seam());assert.ok(seam.coincident<.00002);
 assert.deepEqual(errors,[]);assert.deepEqual((await stats()).warnings,[]);assert.deepEqual(requests.filter(r=>/^https?:/.test(r)),[]);
 console.log(JSON.stringify({defaults,st,on,off,ionOff,dst,far,seam},null,2));
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
