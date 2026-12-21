const assert=require('node:assert/strict'), http=require('node:http'), fs=require('node:fs/promises'), path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..');
const server=http.createServer(async(req,res)=>{
  try{
    const pathname=new URL(req.url,'http://localhost').pathname;
    const file=path.join(root,pathname==='/'?'index.html':decodeURIComponent(pathname));
    if(!file.startsWith(root+path.sep))throw Error('outside');
    const buf=await fs.readFile(file);
    res.writeHead(200,{'Content-Type':file.endsWith('.js')?'text/javascript':'text/html; charset=utf-8'});
    res.end(buf);
  }catch{res.writeHead(404).end();}
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port+'/?smoke';
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,
    args:process.env.SOFTWARE_WEBGPU?['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-webgpu','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']:[]});
  try{
    const page=await browser.newPage({viewport:{width:640,height:440}});
    page.setDefaultTimeout(36000);const errors=[];if(process.env.OFFSCREEN_WEBGPU)await page.addInitScript(()=>{window.mimirTestReadback=true;});page.on('pageerror',e=>errors.push(e.message));
    page.on('console',e=>{if(e.type()==='error')console.error('Browser:',e.text());});
    await page.goto(url);
    await page.waitForFunction(()=>window.mimirSmoke?.stats().frames>6 || /unavailable|adapter|WebGPU:/.test(document.getElementById('gpu-status').textContent),{},{timeout:100000});
    const snap=()=>page.evaluate(()=>mimirSmoke.stats());
    if(process.env.OFFSCREEN_WEBGPU)await page.waitForFunction(()=>mimirSmoke.stats().readbackFrames>0,{},{timeout:60000});
    const ready=await snap(); console.log('startup',ready.frames,ready.warnings);
    assert.ok(ready.frames>6,(await page.locator('#gpu-status').textContent())+' '+errors.join('; '));
    assert.equal(ready.meshCount,33);
    assert.equal(ready.lightCount,29);
    assert.ok(ready.fftDispatches>0);
    assert.deepEqual(ready.warnings,[]);
    assert.equal(ready.stages.volume,true);
    assert.equal(ready.stages.refraction,true);
    const seam=await page.evaluate(()=>mimirSmoke.seam());
    assert.equal(seam.samples,48);
    assert.ok(seam.coincident<.00002 && seam.neighbor<.004 && seam.slope<.1 && seam.variation>.3,JSON.stringify(seam));
    if(process.env.OFFSCREEN_WEBGPU)assert.ok(ready.readbackFrames>0);
    await page.getByRole('button',{name:'Enter silently'}).click();
    assert.equal(await page.evaluate(()=>mimirSmoke.audio()),false);
    if(process.env.MIMIR_SHOT) await page.screenshot({path:process.env.MIMIR_SHOT});
    // After clearing the overlay, at least one visible authored memory must remain pickable.
    let picked='';
    for(const [label,x,y] of await page.evaluate(()=>mimirSmoke.project())){
      if(x<40||y<45||x>600||y>405)continue;
      await page.mouse.move(x,y);
      if(await page.locator('#tooltip').isVisible()){picked=await page.locator('#tooltip').textContent();break;}
    }
    console.log('pick',picked); assert.ok(picked,'no visible memory could be picked');
    const orbit=await page.evaluate(()=>mimirSmoke.orbit());
    await page.mouse.move(320,190);await page.mouse.down();await page.mouse.move(391,257,{steps:4});await page.mouse.up();
    await page.waitForFunction(theta=>Math.abs(mimirSmoke.orbit().theta-theta)>.04,orbit.theta);
    await page.mouse.wheel(0,320);
    await page.waitForFunction(radius=>mimirSmoke.orbit().radius>radius+.4,orbit.radius);
    await page.locator('#optics > summary').click();
    await page.locator('#look').selectOption('Reverie');
    await page.waitForFunction(()=>mimirSmoke.stats().look==='Reverie');
    const reverie=await snap(); console.log('reverie',reverie.frames,reverie.warnings);
    assert.equal(reverie.stages.cloud,true);
    assert.ok(reverie.stages.history.includes('feedback'));
    await page.waitForFunction(n=>mimirSmoke.stats().frames>n+4,reverie.frames);
    if(process.env.MIMIR_REVERIE_SHOT)await page.screenshot({path:process.env.MIMIR_REVERIE_SHOT});
    await page.locator('#spectral').uncheck();
    await page.waitForFunction(()=>mimirSmoke.stats().stages.waves===false);
    await page.locator('#wall-sky').uncheck();
    await page.waitForFunction(()=>mimirSmoke.stats().stages.wallSky===false);
    const count=(await snap()).fftDispatches;
    const switchFrame=(await snap()).frames;
    await page.waitForFunction(n=>mimirSmoke.stats().frames>n+5,switchFrame);
    assert.equal((await snap()).fftDispatches,count);
    await page.locator('#look').selectOption('Rift');
    await page.waitForFunction(()=>mimirSmoke.stats().look==='Rift');
    assert.equal((await snap()).stages.cloud,true);
    await page.locator('#ignite').uncheck();
    await page.waitForFunction(()=>mimirSmoke.stats().stages.exterior===true && !mimirSmoke.stats().stages.volume);
    await page.locator('#ignite').check();
    await page.waitForFunction(()=>mimirSmoke.stats().stages.exterior===true && mimirSmoke.stats().stages.volume);
    await page.locator('#optics > summary').click();
    await page.getByRole('button',{name:'Deep core'}).click();
    await page.waitForFunction(()=>mimirSmoke.orbit().depthMode==='core'&&mimirSmoke.orbit().viewTarget<-16);
    await page.locator('#optics > summary').click();
    await page.locator('#look').selectOption('Quiet');
    await page.setViewportSize({width:390,height:720});
    await page.waitForFunction(()=>mimirSmoke.stats().look==='Quiet'&&mimirSmoke.stats().output[1]>mimirSmoke.stats().output[0]);
    assert.deepEqual((await snap()).warnings,[]);
    assert.deepEqual(errors,[]);
    const noGPU=await browser.newPage();
    await noGPU.addInitScript(()=>{Object.defineProperty(navigator,'gpu',{value:undefined});});
    await noGPU.goto(url);
    await noGPU.getByRole('link',{name:'Open original WebGL instead'}).waitFor({timeout:10000});
    assert.equal(await noGPU.getByRole('link',{name:'Open original WebGL instead'}).getAttribute('href'),'./original-webgl.html');
    const audio=await browser.newPage({viewport:{width:420,height:330}});
    if(process.env.OFFSCREEN_WEBGPU)await audio.addInitScript(()=>{window.mimirTestReadback=true;});
    await audio.goto(url);await audio.waitForFunction(()=>mimirSmoke.stats().frames>2,{},{timeout:100000});
    await audio.locator('#audio-enter .prompt').click({position:{x:20,y:6}});
    await audio.waitForFunction(()=>mimirSmoke.audio());
    console.log(JSON.stringify({ready,reverie,portrait:await snap(),picked,seam,errors,explicitFallback:true,audioGesture:true},null,2));
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
