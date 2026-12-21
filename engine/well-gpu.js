'use strict';
// Built from the optical routing logic of Pretty Plasma's Plasma aurora,
// Temporal crystal and Ion storm: effects read scene signals, not global tints.
const MIMIR_LOOKS=Object.freeze({
  Quiet:{volumeEnabled:false,depthEnabled:false,temporalEnabled:false,feedbackEnabled:false,procCloudEnabled:false,positiveAmount:.19},
  Lucid:{volumeEnabled:true,depthEnabled:true,temporalEnabled:true,feedbackEnabled:false,procCloudEnabled:false,positiveAmount:.44,
    optical:{volumeColor:'63BDB0',volumeLightColor:'D5FFF1',volumeBlend:'screen',volumeAmount:.62,
      volumeEmission:.78,volumeScale:4.6,positiveMask:'surface-energy',depthMask:'scene-depth'}},
  Reverie:{volumeEnabled:true,depthEnabled:true,temporalEnabled:true,feedbackEnabled:true,procCloudEnabled:true,positiveAmount:.48,
    optical:{volumeColor:'9098E5',volumeLightColor:'E9DCFF',volumeAmount:.72,volumeBlend:'alpha',volumeEmission:.86,
      feedbackMask:'volume-emission',feedbackAmount:.36,feedbackPersistence:.9,feedbackDecay:.94,feedbackWarp:.006,feedbackHue:12,
      feedbackRotation:3,feedbackZoom:1.008,feedbackBlend:'max',distortionEnabled:true,distortionMask:'volume-gradient',
      distortionStrength:2.4,distortionChromatic:.22,procCloudOpacity:.71}},
  Rift:{volumeEnabled:true,depthEnabled:true,temporalEnabled:true,feedbackEnabled:true,procCloudEnabled:false,positiveAmount:.67,
    optical:{volumeColor:'FF9B56',volumeLightColor:'E9BA7D',volumeAmount:.59,volumeBlend:'add',volumeEmission:1.16,
      volumeSourceB:'cellular',volumeGeneratorBlend:'difference',volumeSourceMix:.78,volumeThreshold:.45,
      distortionEnabled:true,distortionMask:'volume-gradient',distortionStrength:3.8,distortionChromatic:.32,
      positiveMask:'volume-emission',feedbackMask:'surface-energy',feedbackAmount:.21,feedbackDecay:.85}}
});
const MIMIR_QUALITY=Object.freeze({
  Low:{renderScale:.70,maxRenderMP:.6,ssaaArea:'1',volumeRenderScale:'4',volumeSteps:'8'},
  Balanced:{renderScale:1,maxRenderMP:1.8,ssaaArea:'1',volumeRenderScale:'2',volumeSteps:'12'},
  Fine:{renderScale:1,maxRenderMP:3.5,ssaaArea:'2',volumeRenderScale:'2',volumeSteps:'16'}
});

// Sky in its own 3D view rays. It has no read path to power, particles or
// Xeno history; open-space pixels therefore survive both Ignite settings.
const MIMIR_DEFAULT_FIELD=Object.freeze([7,.91,11,11.2,.32,.67,1,1,1,1,.38,1,1,0,0,0]);
const MIMIR_ATMOSPHERE_VIEW = `
struct OpticalView {
  vp:mat4x4f, eye:vec4f, right:vec4f, up:vec4f, forward:vec4f, output:vec4f,
  artistic:vec4f, motion:vec4f, ambient:vec4f, keyColor:vec4f, lightDirection:vec4f,
  veil:vec4f, weather:vec4f, boundary:vec4f, fieldA:vec4f, fieldB:vec4f, fieldC:vec4f, fieldD:vec4f
};
fn viewRay(uv:vec2f,o:OpticalView)->vec3f{
 let ndc=vec2f(2.*uv.x-1.,1.-2.*uv.y);
 return normalize(o.forward.xyz+ndc.x*o.right.xyz*o.right.w*o.up.w+ndc.y*o.up.xyz*o.up.w);
}
`;
const MIMIR_ATMOSPHERE = MIMIR_ATMOSPHERE_VIEW + `
@group(0) @binding(0) var<uniform> o:OpticalView;
struct SkyV { @builtin(position) clip:vec4f, @location(0) uv:vec2f };
@vertex fn skyVertex(@builtin(vertex_index) i:u32)->SkyV {
 let p=vec2f(f32((i<<1u)&2u),f32(i&2u));
 return SkyV(vec4f(p*2.-1.,0.,1.),vec2f(p.x,1.-p.y));
}
fn h(p:vec3f)->f32 { return fract(sin(dot(p,vec3f(127.1,311.7,74.7)))*43758.5453); }
fn n(p:vec3f)->f32 {
 let i=floor(p);let q=fract(p);let u=q*q*(3.-2.*q);
 let a=mix(h(i),h(i+vec3f(1.,0.,0.)),u.x);
 let b=mix(h(i+vec3f(0.,1.,0.)),h(i+vec3f(1.,1.,0.)),u.x);
 let c=mix(h(i+vec3f(0.,0.,1.)),h(i+vec3f(1.,0.,1.)),u.x);
 let d=mix(h(i+vec3f(0.,1.,1.)),h(i+vec3f(1.,1.,1.)),u.x);
 return mix(mix(a,b,u.y),mix(c,d,u.y),u.z);
}
@fragment fn skyFragment(v:SkyV)->@location(0) vec4f{
 let r=viewRay(v.uv,o);
 let t=o.eye.w*o.weather.x;
 let scale=o.veil.w;
 let q=r*scale+vec3f(t*.21,-t*.12,t*.16);
 let a=n(q*.59+3.1);
 let b=n(q*1.48+vec3f(a*2.1,9.0,-a));
 let f=.61*a+.28*b+.11*n(q*3.2-a*1.3);
 let haze=pow(1.-abs(r.y),2.2);
 let axis=normalize(o.lightDirection.xyz);
 let light=max(0.,dot(r,axis));
 let fabric=abs(sin(dot(r,vec3f(4.5,3.3,-2.8))+2.3*f+t));
 let bands=smoothstep(.28,.76,f*.74+fabric*.26);
 let diffuse=o.ambient.rgb*(.69+.55*haze+.20*a)+o.veil.rgb*(.065+.12*haze+.12*pow(light,4.));
 let edgeFold=smoothstep(.30,.72,.54*a+.28*b+.18*n(q*2.3+vec3f(8.,0.,3.)));
 let cloud=bands*edgeFold*(.17+1.02*f)*o.weather.y*(.42+.66*o.weather.z);
 let detail=o.veil.rgb*cloud+o.keyColor.rgb*pow(max(0.,cloud*.95),2.7)*.43;
 let nebula=diffuse+detail+o.keyColor.rgb*.041*pow(light,8.);
 return vec4f(nebula,0.);
}
`;
// Recover unprocessed sky outside the physical shaft. Transparent water and
// the open bottom are not occluders, so HDR coverage is deliberately not the
// aperture. SceneAux only terminates the medium at actual opaque world depth.
const MIMIR_BOUNDED_SHOW = MIMIR_ATMOSPHERE_VIEW + MIMIR_SKY_FIELD + MIMIR_RIBBON_FIELD + `
@group(0) @binding(3) var baseScene:texture_2d<f32>;
@group(0) @binding(4) var<uniform> o:OpticalView;
@group(0) @binding(5) var opaqueDepth:texture_2d<f32>;
fn shaftSpan(ray:vec3f, radius:f32, lower:f32, upper:f32)->vec2f{
 let eye=o.eye.xyz;
 let lateral=dot(ray.xz,ray.xz);
 let c=dot(eye.xz,eye.xz)-radius*radius;
 var begin=0.;
 var end=1e4;
 // An exactly vertical ray inside the opening keeps the full capped height.
 if(lateral>1e-7){
   let b=dot(eye.xz,ray.xz);
   let d=b*b-lateral*c;
   if(d<=0.){return vec2f(0.);}
   let ext=sqrt(d);
   begin=max(0.,(-b-ext)/lateral);
   end=(-b+ext)/lateral;
 }else if(c>=0.){return vec2f(0.);}
 if(abs(ray.y)>1e-5){
   let capA=(lower-eye.y)/ray.y;
   let capB=(upper-eye.y)/ray.y;
   begin=max(begin,min(capA,capB));
   end=min(end,max(capA,capB));
 }else if(eye.y<lower || eye.y>upper){return vec2f(0.);}
 return vec2f(begin,max(begin,end));
}
fn shaftOpaqueDepth(uv:vec2f)->f32{
 let dims=vec2i(textureDimensions(opaqueDepth));
 return textureLoad(opaqueDepth,clamp(vec2i(uv*vec2f(dims)),vec2i(0),dims-1),0).r;
}
fn chamberCoverage(span:vec2f,sceneDepth:f32)->f32 {
 // Clip the visible segment, not the camera's height above the water.
 // The camera-facing wall is cut away, so a ray may enter through that
 // side even while the refractive water plane is visible above it.
 let visibleLength=min(span.y,sceneDepth)-span.x;
 return smoothstep(.035,.90,visibleLength);
}
fn shaftVeil(ray:vec3f,span:vec2f,sceneDepth:f32,coverage:f32,color:vec3f)->vec3f{
 if(coverage<=.001 || o.boundary.w<=.001){return color;}
 let begin=span.x+.07;
 let end=min(span.y-.38,sceneDepth-.035);
 if(end<=begin){return color;}
 var ambientDepth=0.;
 var strandDepth=vec2f(0.);
 let t=o.eye.w*o.weather.x;
 let ds=(end-begin)*.125;
 let slab=max(.1,o.boundary.y-o.boundary.z);
 for(var i=0u;i<8u;i++){
   let p=o.eye.xyz+ray*(begin+(f32(i)+.5)*ds);
   let depthFraction=clamp((o.boundary.y-p.y)/slab,0.,1.);
   // The authored wall narrows to 82% at the bottom; softly stop before it.
   let wallRadius=o.boundary.x*mix(1.,.82,depthFraction);
   let rimFade=1.-smoothstep(wallRadius-.96,wallRadius-.19,length(p.xz));
   let fold=sin(p.y*.61+p.x*.18-t+sin(p.z*.28+p.y*.08+t*.39)*1.15);
   let crossFold=sin(p.z*.37-p.y*.36+p.x*.32+t*.54);
   let wisps=smoothstep(-.56,.83,.67*fold+.33*crossFold);
   let column=smoothstep(.005,.18,depthFraction)*(1.-smoothstep(.90,1.,depthFraction));
   let contribution=rimFade*(.42+.58*column)*ds;
   ambientDepth+=(.11+.40*wisps)*contribution;
   strandDepth+=ribbonPlasma(p,o.eye.w,o.artistic.z,o.artistic.w,o.fieldA,o.fieldB,o.fieldC)*contribution;
 }
 let amount=o.boundary.w;
 let optical=1.-exp(-ambientDepth*amount);
 let thin=1.-exp(-strandDepth.x*amount*3.2);
 let broad=1.-exp(-strandDepth.y*amount*1.65);
 let deepColor=mix(o.veil.rgb,o.keyColor.rgb,.23);
 let scatter=deepColor*(.39+optical*.68)+o.ambient.rgb*.23;
 let linked=o.keyColor.rgb*thin*.64+mix(o.veil.rgb,o.keyColor.rgb,.16)*broad*.45;
 return mix(color,color*(1.-.30*optical)+scatter*optical+linked,coverage);
}

` + MIMIR_SHOW.replace(
 'let c=max(vec3f(0),textureSampleLevel(source,lin,p.uv,0).rgb);',
 'let base=textureSampleLevel(baseScene,lin,p.uv,0.); let ray=viewRay(p.uv,o); let span=shaftSpan(ray,o.boundary.x-.14,o.boundary.z,o.boundary.y); let d=shaftOpaqueDepth(p.uv); let cover=chamberCoverage(span,d); let lit=mix(base.rgb,textureSampleLevel(source,lin,p.uv,0.).rgb,cover); let c=max(vec3f(0),shaftVeil(ray,span,d,cover,lit));'
);

class WellGPU {
  constructor(canvas) {
    this.canvas=canvas;this.frames=0;this.sampleCount=1;this.camera={orbit:24};
    this.uniforms=new Float32Array(176);this.field=[...MIMIR_DEFAULT_FIELD];this.owned=new Map();this.pending=new Set();
    this.look='kinetic:VOID HALO';this.boundary={radius:MIMIR_WELL_RADIUS,lip:1,bottom:-38.5};this.quality='Balanced';this.density=.56;this.glow=1;this.ripples=true;this.wallSky=true;this.cloudBackdrop=true;this.power=1.10;this.maskTarget="preset";this.fxOverrides={};this.waterAmplitude=1;this.wallAmplitude=.7;this.wallSpeed=.95;this.waterSpeed=2.4;this.skyFrame=0;this.lastSky=-1;
    this.stats={};this.warnings=new Set();this.disposed=false;this.elapsedFFT=1;this.cssWidth=1;this.cssHeight=1;
  }
  get wallBandMode(){return this.look==='Rift'?1:this.look==='Reverie'?.35:0;}
  own(r,tag=null){this.owned.set(r,tag);}
  retire(resources) {
    const invalid=new Set();
    for(const r of resources)if(r&&!this.pending.has(r)){
      const owner=this.owned.get(r);if(owner?.invalidateBindings)invalid.add(owner);
      PlasmaProfile.retire(r);this.pending.add(r);
    }
    for(const o of invalid)o.invalidateBindings();
  }
  releaseOwner(tag){this.retire([...this.owned].filter(([,t])=>t===tag).map(([r])=>r));}
  flush(){for(const r of this.pending){this.owned.delete(r);PlasmaProfile.destroy(r);}this.pending.clear();}
  onError(message){this.warnings.add(String(message));}
  gpuTimestampWrites(label){return PlasmaProfile.writes(this.device,label);}
  buffer(label,size,usage){return PlasmaProfile.allocate(this.device,'buffer',{label,size,usage:usage|GPUBufferUsage.COPY_DST},this);}
  texture(label,format,width,height,usage){return PlasmaProfile.allocate(this.device,'texture',{label,format,size:[width,height],usage},this);}
  async init(objects){
    if(!navigator.gpu)throw Error('WebGPU is unavailable on this browser.');
    const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});
    if(!adapter)throw Error('No WebGPU adapter was granted.');
    const timestamp=adapter.features.has('timestamp-query');
    const d=this.device=await adapter.requestDevice({requiredFeatures:timestamp?['timestamp-query']:[]});
    PlasmaProfile.attach(d,adapter.info);PlasmaProfile.setMode(false,false);
    d.addEventListener('uncapturederror',event=>this.onError(event.error.message));
    d.lost.then(info=>{if(!this.disposed){this.onError(info.message||'WebGPU device lost');this.lost=info.message||info.reason||'unknown';}});
    this.readbackMode=globalThis.mimirTestReadback===true&&new URLSearchParams(location.search).has('smoke');
    this.format=this.readbackMode?'rgba8unorm':navigator.gpu.getPreferredCanvasFormat();
    if(this.readbackMode) {
      this.readbackCanvas=this.canvas.getContext('2d');
    } else {
      this.context=this.canvas.getContext('webgpu');
      if(!this.context)throw Error('Could not configure the WebGPU canvas.');
      this.context.configure({device:d,format:this.format,alphaMode:'opaque'});
    }
    this.ocean=new XenoField.OceanSimulation(d);await this.ocean.init({get aborted(){return false;}});
    const visible=GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT;
    this.meshLayout=d.createBindGroupLayout({entries:[
      {binding:0,visibility:visible,buffer:{}},{binding:1,visibility:visible,buffer:{type:'read-only-storage'}},
      {binding:2,visibility:GPUShaderStage.FRAGMENT,texture:{}},{binding:3,visibility:GPUShaderStage.FRAGMENT,sampler:{}},
      {binding:4,visibility:visible,buffer:{type:'read-only-storage'}},
      {binding:5,visibility:GPUShaderStage.FRAGMENT,texture:{}}
    ]});
    this.lightLayout=d.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.VERTEX,buffer:{}}]});
    this.presentLayout=d.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.FRAGMENT,texture:{}},{binding:1,visibility:GPUShaderStage.FRAGMENT,sampler:{}},{binding:2,visibility:GPUShaderStage.FRAGMENT,buffer:{}},{binding:3,visibility:GPUShaderStage.FRAGMENT,texture:{}},{binding:4,visibility:GPUShaderStage.FRAGMENT,buffer:{}},{binding:5,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:'unfilterable-float'}}]});
    this.sampler=d.createSampler({minFilter:'linear',magFilter:'linear'});
    this.grade=this.buffer('Pretty Plasma filmic output grade',16,GPUBufferUsage.UNIFORM);
    this.skyUniform=this.buffer('Pretty Plasma SkySynth controls',48,GPUBufferUsage.UNIFORM);
    this.cameraBuffer=this.buffer('Mímir camera',this.uniforms.byteLength,GPUBufferUsage.UNIFORM);
    this.world=objects;
    this.objectData=new Float32Array(objects.length*24);
    this.objectBuffer=this.buffer('Mímir mesh transforms',this.objectData.byteLength,GPUBufferUsage.STORAGE);
    this.lights=new Float32Array(1024*12);
    this.lightBuffer=this.buffer('Mímir point sprites',this.lights.byteLength,GPUBufferUsage.VERTEX);
    const copy=GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST;
    this.white=this.texture('Neutral optical mask','rgba8unorm',1,1,copy);
    const atlas=XenoField.detailAtlas(64);
    this.detail=PlasmaProfile.allocate(d,'texture',{label:'Live volume detail atlas',format:'rgba16float',size:[64,64],mipLevelCount:atlas.length,usage:copy},this);
    atlas.forEach(({width,height,data},i)=>d.queue.writeTexture({texture:this.detail,mipLevel:i},data,{bytesPerRow:width*8},[width,height]));
    this.neutralSky=this.texture('Original Well environment','rgba16float',1,1,copy);
    this.synthSky=this.texture('XenoField SkySynth radiance','rgba16float',96,48,copy|GPUTextureUsage.RENDER_ATTACHMENT);
    this.plasmaEnvironment=this.neutralSky;
    this.lutTexture=this.texture('Well identity LUT','rgba8unorm',256,1,copy);
    d.queue.writeTexture({texture:this.white},new Uint8Array([255,255,255,255]),{bytesPerRow:4},[1,1]);
    for(const tex of [this.neutralSky,this.synthSky])d.queue.writeTexture({texture:tex},new Uint16Array([0x3200,0x3500,0x3800,0x3c00]),{bytesPerRow:8},[1,1]);
    const lut=new Uint8Array(1024); for(let i=0;i<256;i++)lut.set([i,i,i,255],i*4);
    d.queue.writeTexture({texture:this.lutTexture},lut,{bytesPerRow:1024},[256,1]);
    this.meshBuffers=Object.fromEntries(['wall','opaque','water','ribbon'].map(kind=>[kind,this.bake(kind)]));
    const module=await this.checked('Mímir world & real scene depth',MIMIR_MESH);
    const light=await this.checked('Mímir particle radiance',MIMIR_LIGHT);
    const show=await this.checked('Mímir aperture-bounded HDR output',MIMIR_BOUNDED_SHOW);
    const atmosphere=await this.checked('Mímir independent exterior atmosphere',MIMIR_ATMOSPHERE);
    this.atmosphere=await d.createRenderPipelineAsync({label:'Mímir exterior atmosphere',layout:'auto',
      vertex:{module:atmosphere,entryPoint:'skyVertex'},fragment:{module:atmosphere,entryPoint:'skyFragment',targets:[{format:'rgba16float'}]}});
    this.atmosphereGroup=d.createBindGroup({layout:this.atmosphere.getBindGroupLayout(0),
      entries:[{binding:0,resource:{buffer:this.cameraBuffer}}]});
    const sky=await this.checked('Original Pretty Plasma SkySynth',XenoField.SKYSYNTH_GPU);
    this.synth=await d.createRenderPipelineAsync({label:'Pretty Plasma SkySynth',layout:'auto',vertex:{module:sky,entryPoint:'synthVertex'},fragment:{module:sky,entryPoint:'synthFragment',targets:[{format:'rgba16float'}]}});
    this.skyGroup=d.createBindGroup({layout:this.synth.getBindGroupLayout(0),entries:[
      {binding:0,resource:{buffer:this.skyUniform}},{binding:1,resource:this.sampler},
      {binding:2,resource:this.lutTexture.createView()},{binding:3,resource:this.white.createView()}]});
    const layout=b=>d.createPipelineLayout({bindGroupLayouts:[b]});
    const depth=(write)=>({format:'depth24plus',depthWriteEnabled:write,depthCompare:'less-equal'});
    const modes=['all','inside'];
    const hdr=[{format:'rgba16float'},{format:'rgba8unorm'}],aux=[{format:'r32float'},{format:'rgba16float'}];
    const maskMax={color:{srcFactor:'one',dstFactor:'one',operation:'max'},alpha:{srcFactor:'one',dstFactor:'one',operation:'max'}};
    const blend={color:{srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha'},alpha:{srcFactor:'one',dstFactor:'one-minus-src-alpha'}};
    const mesh=(targets,entryPoint,mode,write=true)=>d.createRenderPipelineAsync({label:'Well '+entryPoint+' '+mode,layout:layout(this.meshLayout),
      vertex:{module,entryPoint:'vertex',buffers:[{arrayStride:28,attributes:[
        {shaderLocation:0,offset:0,format:'float32x3'},{shaderLocation:1,offset:12,format:'float32x3'},{shaderLocation:2,offset:24,format:'uint32'}]}]},
      fragment:{module,entryPoint,targets},primitive:{cullMode:mode==='inside'?'front':'none'},depthStencil:depth(write)});
    [this.normal,this.inside,this.auxNormal,this.auxInside,this.water,this.points,this.display]=await Promise.all([
      ...modes.map(m=>mesh(hdr,'shade',m)),...modes.map(m=>mesh(aux,'auxiliary',m)),
      mesh([{format:'rgba16float',blend},{format:'rgba8unorm',blend:maskMax}],'shade','all',false),
      d.createRenderPipelineAsync({label:'Additive memory particles',layout:layout(this.lightLayout),vertex:{module:light,entryPoint:'point',buffers:[{arrayStride:48,stepMode:'instance',attributes:[{shaderLocation:0,offset:0,format:'float32x4'},{shaderLocation:1,offset:16,format:'float32x4'},{shaderLocation:2,offset:32,format:'float32x4'}]}]},
        fragment:{module:light,entryPoint:'glow',targets:[{format:'rgba16float',blend:{color:{srcFactor:'one',dstFactor:'one'},alpha:{srcFactor:'zero',dstFactor:'one'}}},{format:'rgba8unorm',blend:maskMax}]},depthStencil:depth(false)}),
      d.createRenderPipelineAsync({label:'Well display',layout:layout(this.presentLayout),vertex:{module:show,entryPoint:'full'},fragment:{module:show,entryPoint:'display',targets:[{format:this.format}]}})
    ]);
    this.pointsGroup=d.createBindGroup({layout:this.lightLayout,entries:[{binding:0,resource:{buffer:this.cameraBuffer}}]});
    this.graph=this.kinetic=new XenoField.KineticCompositorGPU(this);
    await this.graph.init({get aborted(){return false;}});
    if(!this.graph.aux?.ready)throw Error('XenoField could not initialize scene depth.');
    this.rebuildSceneGroup();
  }
  async checked(label,code){
    const m=this.device.createShaderModule({label,code});const info=await m.getCompilationInfo();
    const bad=info.messages.filter(x=>x.type==='error');
    if(bad.length)throw Error(label+': '+bad.map(x=>x.lineNum+': '+x.message).join('; '));
    return m;
  }
  bake(kind){
    const data=[];
    this.world.forEach(({mesh,band},id)=>{
      if(band!==kind)return;
      const g=mesh.geometry,p=g.attributes.position,n=g.attributes.normal,index=g.index;
      for(let i=0;i<(index?.count??p.count);i++){
        const j=index?index.getX(i):i;data.push(p.getX(j),p.getY(j),p.getZ(j),n.getX(j),n.getY(j),n.getZ(j),id);
      }
    });
    const packed=new Float32Array(data),ids=new Uint32Array(packed.buffer);
    for(let i=6;i<data.length;i+=7)ids[i]=data[i];
    const buffer=this.buffer(kind+' geometry',packed.byteLength,GPUBufferUsage.VERTEX);
    this.device.queue.writeBuffer(buffer,0,packed);
    return {buffer,count:data.length/7};
  }
  rebuildSceneGroup(){
    this.sceneGroup=this.device.createBindGroup({layout:this.meshLayout,entries:[
      {binding:0,resource:{buffer:this.cameraBuffer}},{binding:1,resource:{buffer:this.objectBuffer}},
      {binding:2,resource:(this.graph?.preMask||this.white).createView()},{binding:3,resource:this.sampler},
      {binding:4,resource:{buffer:this.ocean.cascades[0].state}},
      {binding:5,resource:(this.submerged||this.plasmaEnvironment).createView()}
    ]});
  }
  settings(){
    this.skyStyle=MimirPrettyPlasma.environment(this.look);
    this.recipe=MimirPrettyPlasma.compile(this.look,{power:this.power,mist:this.density,glow:this.glow,mask:this.maskTarget,fx:this.fxOverrides,clouds:true});
    if(this.recipe){
      const s=this.recipe.s;
      if(!this.ripples){if(s.volumeSource==='spectral')s.volumeSource='perlin';if(s.volumeSourceB==='spectral')s.volumeSourceB='billow';}
      this.boundPlasma(s,s.procCloudEnabled||this.look==='kinetic:VOID HALO');
      return {...s,...MIMIR_QUALITY[this.quality],volumeSteps:s.volumeSteps,volumeRenderScale:s.volumeRenderScale,ssaaArea:this.quality==='Fine'?String(Math.min(4,Math.max(2,Number(s.ssaaArea)||1))):MIMIR_QUALITY[this.quality].ssaaArea,msaa:'1',textureBudgetMB:280};
    }
    const {optical,...look}=MIMIR_LOOKS[this.look];
    const s={...XenoField.DEFAULTS,sceneMode:'field',msaa:'1',textureBudgetMB:240,
      ...look,...MIMIR_QUALITY[this.quality],
      depthOperator:'edge-glow',depthAmount:.066,depthNear:5,depthFar:55,depthColor:'557E91',depthPyramidEnabled:this.look!=='Quiet',
      temporalSamples:this.look==='Quiet'?'off':'4',volumeTemporal:this.look!=='Quiet',volumeSpace:'surface-shell',volumeShellThickness:3.2,volumeShellOffset:.4,volumeOffsetX:0,volumeOffsetY:-9,volumeOffsetZ:0,volumeSize:19,volumeRange:60,
      volumeSource:this.ripples?'spectral':'perlin',volumeSourceB:'billow',volumeSourceMix:.66,volumeScale:4.2,volumeDensity:this.density*.32,
      volumeThreshold:.43,volumeSoftness:.28,volumeLightFPS:8,volumeDensityFPS:12,volumeResolution:'32',volumeColor:'679CA9',
      volumeDepthClip:true,volumeEmission:.58,volumeEnvironment:.22,volumeOffsetJitter:.03,
      maskEnabled:true,maskSourceA:'silicon-wafer',maskSourceMix:0,maskSoftness:1,
      procCloudCenterX:0,procCloudCenterY:-9,procCloudCenterZ:0,procCloudSizeX:137,procCloudSizeY:88,procCloudSizeZ:137,
      procCloudCacheRes:32,procCloudCacheUpdate:4,procCloudCacheSmooth:.45,procCloudRenderScale:3,
      procCloudRaySteps:26,procCloudLightSteps:3,procCloudDensity:.54,procCloudCoverage:.67,procCloudScale:5.15,
      procCloudDetail:.45,procCloudAltitude:.62,procCloudWindSpeed:.16,procCloudSunIntensity:1.71,procCloudDepthClip:false,
      procCloudOpacity:this.look==='Quiet'?.24:.57,
      feedbackAmount:.12,feedbackDecay:.84,feedbackPersistence:.92,feedbackDepthReject:true,
      positiveEnabled:this.glow>0,positiveThreshold:.57,positiveAmount:look.positiveAmount*this.glow,bloomResolution:'2',...optical
    };
    s.volumeDensity*=this.power;
    s.volumeEmission*=this.power;
    for(const [key,value] of Object.entries(this.fxOverrides))if(MimirPrettyPlasma.fxKeys.includes(key))s[key]=!!value;
    this.boundPlasma(s,s.procCloudEnabled);
    return s;
  }
  boundPlasma(s,wisps){
    const {radius,lip,bottom}=this.boundary;
    const vertical=Math.max(1,lip-bottom-1.50);
    const size=Math.max(1,Math.min((radius-.58)*Math.SQRT2,vertical));
    const center=(lip+bottom)*.5+.12;
    // Keep width within the shaft; the cloud Y axis spans its usable depth.
    // The Xeno cube becomes a centre accent, while the analytical volume
    // and the tall cloud both use real opaque scene depth.
    s.volumeOffsetY=center;s.volumeSize=size;
    s.volumeDepthClip=true;s.volumeDepthSoftness=.46;s.distortionDepthGuard=true;
    s.procCloudCenterY=center;s.procCloudSizeX=size;s.procCloudSizeY=vertical;s.procCloudSizeZ=size;
    s.procCloudScale=(s.procCloudScale??3)*1.12;
    s.procCloudOpacity=Math.max(.34,(s.procCloudOpacity??.28)*1.32);
    s.procCloudDensity=(s.procCloudDensity??.42)*1.22;
    s.procCloudDepthClip=true;s.procCloudDepthSoftness=.65;
    s.procCloudEnabled=(this.fxOverrides.procCloudEnabled??wisps)&&this.power>.001;
    this.shaftHaze=(s.procCloudEnabled||s.volumeEnabled)&&this.power>.001?
      Math.max(0,this.density) * this.power * (this.skyStyle.id==='void'?.18:.135):0;
    if(this.power<=.001){
      for(const key of ['volumeEnabled','depthEnabled','distortionEnabled','feedbackEnabled','positiveEnabled','darkEnabled','colourEnabled','temporalEnabled'])s[key]=false;
      s.temporalSamples='off';
    }
  }
  environment(encoder,t,recipe){
    const d=this.device, env=recipe?this.synthSky:this.neutralSky;
    if(this.plasmaEnvironment!==env){this.plasmaEnvironment=env;this.graph.invalidateBindings();}
    const name=recipe?.host.lut??'identity';
    if(name!==this.paletteKey){
      const stops=MimirPrettyPlasma.palettes3D[name];
      const bytes=new Uint8Array(1024);
      for(let i=0;i<256;i++){
        if(!stops){bytes.set([i,i,i,255],i*4);continue;}
        const q=i/255*(stops.length-1),j=Math.min(stops.length-2,Math.floor(q));
        const rgb=[0,2,4].map(o=>Math.round(parseInt(stops[j].slice(o,o+2),16)*(1-(q-j))+parseInt(stops[j+1].slice(o,o+2),16)*(q-j)));
        bytes.set([...rgb,255],i*4);
      }
      d.queue.writeTexture({texture:this.lutTexture},bytes,{bytesPerRow:1024},[256,1]);
      this.paletteKey=name;this.lastSky=-1;
    }
    if(!recipe)return;
    const s=recipe.sky;
    if(t-this.lastSky<1/Math.max(1,s.generatorFPS))return;
    this.lastSky=t;
    d.queue.writeBuffer(this.skyUniform,0,new Float32Array([
      s.freqY,s.freqX,s.radius,s.diagonal,s.warp,s.fieldContrast,s.radiance,
      t*s.speed,(t*s.hueShift/360)%1,1,1,0]));
    const pass=PlasmaProfile.beginPass(encoder,'render',{label:'Pretty Plasma SkySynth illumination',colorAttachments:[{
      view:this.synthSky.createView(),loadOp:'clear',storeOp:'store',clearValue:{r:0,g:0,b:0,a:1}}]});
    pass.setPipeline(this.synth);pass.setBindGroup(0,this.skyGroup);PlasmaProfile.draw(pass,3);pass.end();this.skyFrame++;
  }
  resize(w,h){this.cssWidth=Math.max(1,w);this.cssHeight=Math.max(1,h);}
  targets(s){
    const dp=Math.min(devicePixelRatio||1,1.5);
    const p=XenoField.planRenderSize(s,this.cssWidth,this.cssHeight,dp,this.device.limits);
    if(this.plan?.signature===p.signature)return;
    this.retire([this.hdr,this.chamberLayers,this.occ,this.testTarget,this.submerged]);
    this.plan=p;this.width=p.width;this.height=p.height;
    this.outputWidth=this.canvas.width=p.outputWidth;this.outputHeight=this.canvas.height=p.outputHeight;
    const use=GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC|GPUTextureUsage.COPY_DST;
    this.hdr=this.texture('Well HDR','rgba16float',this.width,this.height,use);
    this.chamberLayers=this.texture('Stone / water / memory semantic routing','rgba8unorm',this.width,this.height,use);
    this.submerged=this.texture('Refraction source from opaque well','rgba16float',this.width,this.height,GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST);
    this.rebuildSceneGroup();
    this.occ=this.texture('Well depth','depth24plus',this.width,this.height,GPUTextureUsage.RENDER_ATTACHMENT);
    if(this.readbackMode)this.testTarget=this.texture('Test-only framebuffer readback',this.format,this.outputWidth,this.outputHeight,GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC);
    this.displayCache=new WeakMap();
  }
  drawMesh(pass,name,pipeline){
    const {buffer,count}=this.meshBuffers[name];
    pass.setPipeline(pipeline);pass.setBindGroup(0,this.sceneGroup);pass.setVertexBuffer(0,buffer);PlasmaProfile.draw(pass,count);
  }
  drawOpaque(pass,aux){this.drawMesh(pass,'wall',aux?this.auxInside:this.inside);this.drawMesh(pass,'opaque',aux?this.auxNormal:this.normal);}
  imageScene(encoder,dt){
    const attachment=(tex,loadOp='clear')=>({view:tex.createView(),loadOp,storeOp:'store',...(loadOp==='clear'?{clearValue:{r:.003,g:.006,b:.016,a:0}}:{})});
    const depth=(load)=>({view:this.occ.createView(),depthLoadOp:load,depthStoreOp:'store',...(load==='clear'?{depthClearValue:1}:{})});
    const exterior=PlasmaProfile.beginPass(encoder,'render',{label:'Independent preset exterior atmosphere',colorAttachments:[attachment(this.hdr)]});
    exterior.setPipeline(this.atmosphere);exterior.setBindGroup(0,this.atmosphereGroup);PlasmaProfile.draw(exterior,3);exterior.end();
    const pass=PlasmaProfile.beginPass(encoder,'render',{label:'Well geometry and wall sky',colorAttachments:[attachment(this.hdr,'load'),{...attachment(this.chamberLayers),clearValue:{r:0,g:0,b:0,a:0}}],depthStencilAttachment:depth('clear')});
    this.drawOpaque(pass,false);pass.end();
    encoder.copyTextureToTexture({texture:this.hdr},{texture:this.submerged},[this.width,this.height]);
    const water=PlasmaProfile.beginPass(encoder,'render',{label:'Displaced spectral threshold and refraction',
      colorAttachments:[attachment(this.hdr,'load'),attachment(this.chamberLayers,'load')],depthStencilAttachment:depth('load')});
    this.drawMesh(water,'water',this.water);water.end();
    const memories=PlasmaProfile.beginPass(encoder,'render',{label:'Memory events, dust, wisps and halos',colorAttachments:[attachment(this.hdr,'load'),attachment(this.chamberLayers,'load')],depthStencilAttachment:depth('load')});
    if(this.meshBuffers.ribbon.count)this.drawMesh(memories,'ribbon',this.water);
    memories.setPipeline(this.points);memories.setBindGroup(0,this.pointsGroup);memories.setVertexBuffer(0,this.lightBuffer);PlasmaProfile.draw(memories,6,this.lightCount);memories.end();
  }
  upload(scene,t,camera,fx){
    const d=this.device,eye=camera.position.toArray(),forward=camera.getWorldDirection(new THREE.Vector3()).toArray();
    this.camera.orbit=camera.position.length();
    const aspect=this.cssWidth/this.cssHeight;
    const b=XenoField.cameraMatrix(eye,forward,aspect,.1,250,camera.fov*Math.PI/180);
    // Pretty Plasma feeds the unjittered world projection into its compositor.
    // Temporal histories and spatial AA remain; optical noise sampling stays in their own passes.
    this.frameJitter=[0,0];
    this.uniforms.set(b.matrix);
    this.uniforms.set([...eye,t,...b.right,aspect,...b.up,b.tan,...forward,3,this.width,this.height,({whole:0,surface:1,archive:2,core:3})[scene.mode]??0,Number(scene.pinned),Number(this.wallSky),Number(this.ripples),this.wallBandMode,this.power,this.waterAmplitude,this.wallAmplitude,this.wallSpeed,this.waterSpeed],16);
    const sky=this.skyStyle,key=sky.id==='ember'?[.45,.84,-.31]:[-.38,.84,.38];
    const {radius,lip,bottom}=this.boundary;
    // The 16-float matrix plus seven vec4s end at float index 44.
    this.uniforms.set([...sky.base,sky.light,...sky.accent,1,...key,1,...sky.band,sky.scale,
      sky.speed,sky.cloud*Number(this.cloudBackdrop),sky.contrast,0,radius,lip,bottom,this.shaftHaze*Number(this.testShaft!==false)],44);
    for(let i=0;i<16;i++)this.uniforms[68+i]=Number.isFinite(this.field?.[i])?this.field[i]:MIMIR_DEFAULT_FIELD[i];
    this.uniforms.set(key,136);d.queue.writeBuffer(this.cameraBuffer,0,this.uniforms);
    this.world.forEach(({mesh,kind},i)=>{
      const off=i*24,c=mesh.material.color,e=mesh.material.emissive;
      this.objectData.set(mesh.matrixWorld.elements,off);
      this.objectData.set([c?.r??0,c?.g??0,c?.b??0,kind,(e?.r??0)*1.7,(e?.g??0)*1.7,(e?.b??0)*1.7,0],off+16);
    });
    d.queue.writeBuffer(this.objectBuffer,0,this.objectData);
    let count=0;
    const point=(x,y,z,r,cr,cg,cb,a,g=0,b=0,field=0)=>{this.lights.set([x,y,z,r,cr,cg,cb,a,0,g,b,field],count++*12);};
    const power=this.power;
    for(let i=0;i<scene.dust.length;i+=3){const j=i/3;point(scene.dust[i]+Math.sin(t*.35+j)*.22,scene.dust[i+1],scene.dust[i+2],.038,.23,.47,1,.49,0,.50*power,.14*power);}
    for(let i=0;i<scene.wisps.length;i+=3)point(scene.wisps[i],scene.wisps[i+1],scene.wisps[i+2],.22,.18,.44,1,.12,0,.87*power,.32*power);
    for(const {mesh,kind} of this.world)if(kind===5||kind===6){
      const p=mesh.position,m=mesh.material.emissive??mesh.material.color;
      point(p.x,p.y,p.z,kind===6?1.48:.55,m.r,m.g,m.b,kind===6?.49:.105,kind===6?.69*power:.21*power,0,.38*power);
    }
    this.lightCount=count;d.queue.writeBuffer(this.lightBuffer,0,this.lights.subarray(0,count*12));
  }
  testCopy(encoder){
    if(!this.readbackMode||this.testCopyBusy||this.frames%3!==0)return null;
    const width=this.outputWidth,height=this.outputHeight,row=Math.ceil(width*4/256)*256;
    const buffer=this.device.createBuffer({size:row*height,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
    this.testCopyBusy=buffer;
    encoder.copyTextureToBuffer({texture:this.testTarget},{buffer,bytesPerRow:row,rowsPerImage:height},[width,height]);
    return {buffer,width,height,row};
  }
  async testPresent(copy){
    if(!copy)return;
    const {buffer,width,height,row}=copy;
    try{
      await buffer.mapAsync(GPUMapMode.READ);
      if(this.disposed||width!==this.outputWidth||height!==this.outputHeight)return;
      const data=new Uint8Array(buffer.getMappedRange()),out=new Uint8ClampedArray(width*height*4);
      for(let y=0;y<height;y++)out.set(data.subarray(y*row,y*row+width*4),y*width*4);
      this.readbackCanvas.putImageData(new ImageData(out,width,height),0,0);
      this.testFrames=(this.testFrames??0)+1;
    }catch(error){if(!this.disposed)this.onError(error);}
    finally{buffer.destroy();this.testCopyBusy=null;}
  }
  draw(scene,t,dt,camera){
    if(this.disposed||this.lost)throw Error('The WebGPU device is no longer available: '+(this.lost||'disposed'));
    this.visualDelta=Math.min(.1,(this.visualDelta??0)+dt);
    if((PlasmaProfile.session()?.pendingFrames??0)>=2)return;
    dt=this.visualDelta;this.visualDelta=0;
    const d=this.device,s=this.settings();this.targets(s);this.upload(scene,t,camera,s);
    try{
      this.graph.prepare(s,dt);
      const encoder=PlasmaProfile.encoder(d,{label:'Mímir → XenoField → HDR presentation'},'frame');
      this.environment(encoder,t,this.recipe);
      const grade=this.recipe?.host;
      d.queue.writeBuffer(this.grade,0,new Float32Array([(grade?.lutHue??0)*Math.PI/180,grade?.lutSat??1,grade?1:.92,grade?1:0]));
      this.elapsedFFT+=dt;
      if(this.ripples&&this.elapsedFFT>=1/24&&(this.waterSpeed>0||this.fftPrimed!==true)){
        const step=Math.min(.05,this.elapsedFFT);
        this.ocean.time+=step*(this.waterSpeed-1);
        this.ocean.encode(encoder,step,s,this.gpuTimestampWrites('Well FFT'));this.elapsedFFT=0;this.fftPrimed=true;
      }
      if(this.waterSpeed===0)this.elapsedFFT=0;
      if(!this.ripples&&this.prevRipples!==false){encoder.clearBuffer(this.ocean.cascades[0].state);this.fftPrimed=false;}
      this.prevRipples=this.ripples;
      this.graph.beforeScene(encoder,s);
      this.imageScene(encoder,dt);
      const result=this.graph.afterScene(encoder,s);
      const depth=this.graph.auxActive?this.graph.aux.depth:this.graph.far;
      let cached=this.displayCache.get(result);
      if(!cached||cached.depth!==depth){
        const group=d.createBindGroup({layout:this.presentLayout,entries:[{binding:0,resource:result.createView()},{binding:1,resource:this.sampler},{binding:2,resource:{buffer:this.grade}},{binding:3,resource:this.hdr.createView()},{binding:4,resource:{buffer:this.cameraBuffer}},{binding:5,resource:depth.createView()}]});
        cached={group,depth};this.displayCache.set(result,cached);
      }
      const out=PlasmaProfile.beginPass(encoder,'render',{label:'Mímir presentation',colorAttachments:[{view:(this.testTarget||this.context.getCurrentTexture()).createView(),loadOp:'clear',storeOp:'store',clearValue:{r:0,g:0,b:0,a:1}}]});
      out.setPipeline(this.display);out.setBindGroup(0,cached.group);PlasmaProfile.draw(out,3);out.end();
      const copy=this.testCopy(encoder);PlasmaProfile.submit(d,encoder);this.testPresent(copy);this.flush();this.frames++;
      this.stats={frames:this.frames,readbackFrames:this.testFrames??0,skyFrames:this.skyFrame,passCounts:{...this.graph.passCounts},lookCount:MimirPrettyPlasma.entries.length,wallAmplitude:this.wallAmplitude,waterAmplitude:this.waterAmplitude,meshCount:this.world.length,lightCount:this.lightCount,fftDispatches:this.ocean.dispatches,warnings:[...this.warnings],
        stages:{exterior:true,environment:this.skyStyle.id,ignition:this.power,shaftHaze:this.shaftHaze,cloudSpanY:s.procCloudSizeY,wallSky:this.wallSky,waves:this.ripples,refraction:true,depth:this.graph.auxActive,volume:this.graph.volumeActive,cloud:this.graph.cloudActive,history:[...this.graph.temporal.tracks.keys()]},scene:[this.width,this.height],output:[this.outputWidth,this.outputHeight],trackedBytes:PlasmaProfile.resources()?.totalBytes,look:this.look,quality:this.quality};
    }catch(err){PlasmaProfile.cancel();throw err;}
  }
  select(look,quality){
    if((!Object.hasOwn(MIMIR_LOOKS,look)&&!MimirPrettyPlasma.get(look))||!Object.hasOwn(MIMIR_QUALITY,quality))return false;
    if(this.look!==look||this.quality!==quality){this.graph?.temporal?.reset(null,'well preset');this.lastSky=-1;}
    if(this.look!==look){this.fxOverrides={};this.maskTarget='preset';}
    this.look=look;this.quality=quality;return true;
  }
  dispose(){
    if(this.disposed)return;this.disposed=true;
    this.graph?.dispose();this.ocean?.dispose();this.retire([...this.owned.keys()]);this.flush();this.context?.unconfigure();
    if(this.device){PlasmaProfile.detach(this.device);this.device.destroy();}
  }
}
