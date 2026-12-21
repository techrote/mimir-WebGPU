const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const at=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const m=vm.runInNewContext(at('engine/xenofield.js')+'\n'+at('engine/pretty-plasma-looks.js')+'\nMimirPrettyPlasma');
assert.equal(m.entries.length,20);
assert.equal(m.entries.filter(x=>x.id.startsWith('plasma:')).length,10);
assert.equal(m.entries.filter(x=>x.id.startsWith('kinetic:')).length,10);
assert.equal(new Set(m.entries.map(x=>x.id)).size,20);
for(const slot of m.entries){
  const plan=m.compile(slot.id),s=plan.s;
  assert.ok(s.depthFar>s.depthNear);
  assert.ok(s.volumeSize<=22);
  assert.equal(s.procCloudEnabled,true);
  assert.ok(Number.isFinite(s.volumeDensity));
  assert.equal(m.compile(slot.id,{power:0}).s.volumeEnabled,false);
  assert.equal(m.compile(slot.id,{power:0}).s.feedbackEnabled,false);
  assert.equal(m.compile(slot.id,{mask:'ion-traces'}).s.colourMask,'ion-traces');
}
assert.equal(m.compile('plasma:Ion storm').s.feedbackMask,'ion-traces');
assert.equal(m.compile('plasma:Plasma aurora').s.maskSourceA,'rf-flux');
assert.equal(m.compile('plasma:Temporal crystal').s.feedbackBlend,'max');
assert.equal(m.compile('kinetic:ABSURD AA').raw.ssaaArea,'8');
assert.equal(m.compile('plasma:Neon nebula').host.lut,'falsecolor');
assert.equal(m.compile('kinetic:VOID HALO').s.volumeSpace,'surface-shell');
assert.equal(m.compile('plasma:Plasma aurora',{fx:{distortionEnabled:false}}).s.distortionEnabled,false);
console.log('20 Pretty Plasma picks and per-look routing, independent overrides, and ignition gates passed.');
