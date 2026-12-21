
const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const OUT=process.env.MIMIR_TEST_OUT||'/tmp';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox','--enable-unsafe-webgpu','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:760,height:600}});const errors=[],requests=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',q=>requests.push(q.url()));p.on('console',m=>{if(m.type()==='error')console.error(m.text());});
 await p.addInitScript(()=>{window.mimirTestReadback=true;});
 await p.goto(pathToFileURL(process.argv[2]).href+'?smoke&defaults');
 const wait=(f,v)=>p.waitForFunction(f,v,{timeout:85000,polling:120});
 const set=async(id,val)=>p.evaluate(([id,v])=>{const el=document.getElementById(id);if(el.type==='checkbox')el.checked=v;else el.value=v;el.dispatchEvent(new Event(el.type==='number'?'change':'input',{bubbles:true}));},[id,val]);
 const stats=()=>p.evaluate(()=>mimirSmoke.stats());
 const frame=async(count=2)=>{const n=(await stats()).readbackFrames;await wait(([k,n])=>mimirSmoke.stats().readbackFrames>=k+n,[n,count]);};
 await wait(()=>window.mimirSmoke?.stats().readbackFrames>=2||document.querySelector('#gpu-status').textContent.startsWith('WebGPU:'));
 assert.ok((await stats()).readbackFrames>=2,(await p.locator('#gpu-status').textContent())+' '+errors.join('; '));
 await p.evaluate(()=>document.querySelector('#enter-silent')?.click());
 assert.equal((await stats()).look,'kinetic:VOID HALO');
 assert.equal((await stats()).stages.cloudSpanY,38);
 await p.locator('#optics summary').first().click();
 await p.locator('#field-panel summary').first().click();
 await p.locator('#field-0-number').fill('9');await p.locator('#field-0-number').press('Tab');
 await wait(()=>mimirSmoke.field().values[0]===9);assert.equal(await p.locator('#field-0-range').inputValue(),'9');
 await p.locator('#field-preset').selectOption('Radial comb');await p.locator('#field-load').click();
 await wait(()=>mimirSmoke.field().values[3]===16);
 await set('magnetism',2.4);await wait(()=>mimirSmoke.field().magnetism===2.4);
 await set('magnetism',0);await wait(()=>mimirSmoke.field().magnetism===0);
 await set('magnetism',1);
 await p.locator('#field-reset').click();await wait(()=>mimirSmoke.field().values[0]===7);
 await p.locator('#optics summary').first().click();
 await set('quality','Low');
 const sample=()=>p.evaluate(()=>{
  const c=document.querySelector('canvas'),w=c.width,h=c.height, data=c.getContext('2d').getImageData(0,0,w,h).data;
  const get=(x,y,W,H)=>{
    const a=[];
    for(let i=Math.floor(x*w);i<Math.floor((x+W)*w);i+=7)for(let j=Math.floor(y*h);j<Math.floor((y+H)*h);j+=7){const k=(j*w+i)*4;a.push(data[k],data[k+1],data[k+2]);}
    return a;
  };
  return {near:get(.30,.26,.40,.45),sky:get(.03,.05,.10,.14)};
 });
 const mean=(a,b)=>a.reduce((s,x,i)=>s+Math.abs(x-b[i]),0)/a.length;
 const evidence=[];
 for(const [label,phi,rad] of [['steep',.30,48],['oblique',.66,44],['side',1.13,46]]){
   await p.evaluate(([v,r])=>mimirSmoke.pose(v,r,12.5),[phi,rad]);
   await set('ignite',true);await wait(()=>mimirSmoke.stats().stages.shaftHaze>0);await frame(3);
   const on=await sample();
   await p.screenshot({path:OUT+'/'+label+'-on.png'});
   await set('ignite',false);await wait(()=>mimirSmoke.stats().stages.shaftHaze===0);await frame(3);
   const off=await sample();
   await p.screenshot({path:OUT+'/'+label+'-off.png'});
   const interior=mean(on.near,off.near),exterior=mean(on.sky,off.sky);
   assert.ok(interior>.4,label+' aperture did not change: '+interior);
   assert.ok(exterior<2.5,label+' sky changed: '+exterior);
   evidence.push({label,phi,interior,exterior});
 }
 assert.deepEqual(errors,[]);assert.deepEqual((await stats()).warnings,[]);assert.deepEqual(requests.filter(q=>/^https?:/.test(q)),[]);
 console.log(JSON.stringify({evidence,stats:await stats(),field:await p.evaluate(()=>mimirSmoke.field()),well:await p.evaluate(()=>mimirSmoke.well())},null,2));
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
