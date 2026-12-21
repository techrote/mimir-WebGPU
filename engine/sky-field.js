'use strict';
const MIMIR_WELL_RADIUS=11.5, MIMIR_WELL_DEPTH=39.5;
// CPU projection of the same periodic wall field visible in the GPU shader.
const MIMIR_FIELD_DEFAULT=Object.freeze([7,.91,11,11.2,.32,.67,1,1,1,1,0,1]);
function sampleMimirWall(a,y,t,bandMode=0,settings=MIMIR_FIELD_DEFAULT){
  const [turns,vertical,diag,rings,speed,warp,av,bv,cv,dv,offset,contrast]=settings;
  const cs=Math.cos(a),sn=Math.sin(a),phase=t*speed+offset;
  const az=Math.cos(turns*a+phase*.68+Math.sin(3*a-y*.23)*warp);
  const rise=Math.sin(y*vertical-phase*1.2+(cs*.7-sn*.3)*1.22);
  const cross=Math.sin(diag*a+y*.66+phase*.55+.42*Math.sin(y*.37+phase));
  const angle=phase*.41+1.09;
  const chord=(cs-Math.cos(angle))**2+(sn-Math.sin(angle))**2;
  const radial=Math.cos(Math.sqrt(chord+(y*.16+1.17)**2+.037)*rings-phase*.93);
  const divisor=Math.max(4,av+bv+cv+dv);
  return Math.min(1,Math.max(0,.5+contrast*(.5*(av*az+bv*rise+cv*cross+dv*radial)/divisor+.038*bandMode*Math.sin(4*a-y*.43+phase*.28))));
}
function smoothMimir(a,b,x){
  const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u);
}
function sampleMimirWallMotion(a,y,t,speed,amplitude,band,settings=MIMIR_FIELD_DEFAULT){
  const dy=.045,da=dy/MIMIR_WELL_RADIUS,phase=t*speed;
  const wall=(angle,h)=>{
    const env=(1-smoothMimir(-3.4,.55,h))*smoothMimir(1-MIMIR_WELL_DEPTH,9-MIMIR_WELL_DEPTH,h);
    return amplitude*env*(.55*Math.sin(5*angle+h*.65-phase*1.1)+.30*Math.sin(9*angle-h*.38+phase*.63)+.15*Math.cos(13*angle+h*1.09-phase*.48));
  };
  const f=(x,h)=>sampleMimirWall(x,h,t,band,settings)+.24*wall(x,h);
  // Rotated gradient in arc-length/height coordinates, as in the Xenocean coolant flow.
  const around=(f(a+da,y)-f(a-da,y))/(2*dy);
  const upward=(f(a,y+dy)-f(a,y-dy))/(2*dy);
  return {a:-upward,y:around,r:wall(a,y)+(sampleMimirWall(a,y,t,band,settings)-.5)*1.45};
}

// PlasmaTerm uses four plane/radial phase terms. Here the angular coordinate
// lives on a cylinder: periodic harmonics and chord distance avoid a UV cut.
const MIMIR_SKY_FIELD=`
fn scrySkyTuned(ring:vec2f,y:f32,t:f32,bandMode:f32,fA:vec4f,fB:vec4f,fC:vec4f)->f32{
 let a=atan2(ring.y,ring.x);
 let phase=t*fB.x+fC.z;
 let az=cos(fA.x*a+phase*.68+sin(3.*a-y*.23)*fB.y);
 let rise=sin(y*fA.y-phase*1.2+dot(ring,vec2f(.7,-.3))*1.22);
 let crossBand=sin(fA.z*a+y*.66+phase*.55+.42*sin(y*.37+phase));
 let pole=vec2f(cos(phase*.41+1.09),sin(phase*.41+1.09));
 let chord=length(ring-pole);
 let radial=cos(sqrt(chord*chord+(y*.16+1.17)*(y*.16+1.17)+.037)*fA.w-phase*.93);
 let beat=sin(4.*a-y*.43+phase*.28);
 let gains=vec4f(fB.zw,fC.xy);
 let divisor=max(4.,dot(gains,vec4f(1.)));
 return clamp(.5+fC.w*(.5*dot(gains,vec4f(az,rise,crossBand,radial))/divisor+.038*bandMode*beat),0.,1.);
}
fn scrySky(ring:vec2f,y:f32,t:f32,bandMode:f32)->f32{
 return scrySkyTuned(ring,y,t,bandMode,vec4f(7.,.91,11.,11.2),vec4f(.32,.67,1.,1.),vec4f(1.,1.,0.,1.));
}
`;

const MIMIR_RIBBON_FIELD=`
fn ribbonSpine(u:f32,id:f32,t:f32,mode:f32,power:f32,fA:vec4f,fB:vec4f,fC:vec4f)->vec3f{
 let phase=t*(.16+.31*fB.x)+id*1.618;
 let y=mix(2.5-id*.38,-37.+id*4.2,u);
 let base=id*1.83+2.42*u+.74*sin(5.8*u+phase);
 let ring=vec2f(cos(base),sin(base));
 let field=scrySkyTuned(ring,y,t,mode,fA,fB,fC)-.5;
 let a=base+field*mix(.36,1.14,clamp(power*.55,0.,1.));
 let radi=8.5-5.0*u+1.9*sin(u*7.3+id*.6+phase*.43)+field*2.0;
 return vec3f(cos(a)*radi,y+field*.87,sin(a)*radi);
}
// Two true spatial channels: narrow forked discharge and wider soft coils.
// The coordinates are not projected screen masks; rotation cannot erase them.
fn ribbonPlasma(p:vec3f,t:f32,mode:f32,power:f32,fA:vec4f,fB:vec4f,fC:vec4f)->vec2f{
 var thin=0.;var thick=0.;
 for(var i=0;i<5;i++){
   let k=f32(i);let top=2.5-k*.38;let floor=-37.+k*4.2;
   let u=clamp((top-p.y)/(top-floor),0.,1.);
   let q=ribbonSpine(u,k,t,mode,power,fA,fB,fC);
   let d=p.xz-q.xz;
   let across=normalize(q.xz+vec2f(.003,.001));
   let side=vec2f(-across.y,across.x);
   let split=(.17+.25*sin(u*9.7+k+t*.63))*across+.32*sin(4.9*u-k+t*.17)*side;
   let fade=smoothstep(-.8,1.3,p.y-floor)*(1.-smoothstep(-1.6,.75,p.y-top));
   let pulse=.65+.35*sin(u*15.7-t*.96+k*1.4);
   let width=.17+.095*(.5+.5*cos(21.*u-t*.48+k));
   let w2=width*width;
   thin+=fade*pulse*(exp(-dot(d,d)/w2)+.72*exp(-dot(d-split,d-split)/(w2*.50)));
   let b=.52+1.15*pow(.5+.5*sin(u*11.9+k-t*.39),2.);
   let off=side*.36*sin(u*8.2+k+t*.38);
   thick+=fade*exp(-dot(d-off,d-off)/(b*b))*(.38+.62*pulse);
 }
 return clamp(vec2f(thin,thick),vec2f(0.),vec2f(1.));
}
`;

async function measureMimirSkySeam(device){
  const samples=48;
  const code=MIMIR_SKY_FIELD+`
@group(0) @binding(0) var<storage,read_write> out:array<vec4f>;
@compute @workgroup_size(48)
fn sample(@builtin(global_invocation_id) id:vec3u){
  let i=f32(id.x);
  let h=-26.+(i%8.)*3.45;
  let t=(floor(i/8.))*2.1;
  let mode=(floor(i/16.))*.5;
  let p=3.14159265;
  let e=.0005;
  let left=scrySky(vec2f(cos(p-e),sin(p-e)),h,t,mode);
  let right=scrySky(vec2f(cos(-p+e),sin(-p+e)),h,t,mode);
  let seamL=scrySky(vec2f(-1.,.0),h,t,mode);
  let seamR=scrySky(vec2f(-1.,-.0),h,t,mode);
  let trendL=(seamL-left)/e;
  let trendR=(right-seamR)/e;
  out[id.x]=vec4f(abs(seamL-seamR),abs(right-left),abs(trendR-trendL),scrySky(vec2f(.61,.7924),h,t,mode));
}`;
  const module=device.createShaderModule({label:'Mímir sky seam witness',code});
  const p=await device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'sample'}});
  const gpu=device.createBuffer({size:samples*16,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});
  const host=device.createBuffer({size:samples*16,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
  try{
    const bind=device.createBindGroup({layout:p.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:gpu}}]});
    const enc=device.createCommandEncoder(),pass=enc.beginComputePass();pass.setPipeline(p);pass.setBindGroup(0,bind);pass.dispatchWorkgroups(1);pass.end();
    enc.copyBufferToBuffer(gpu,0,host,0,samples*16);device.queue.submit([enc.finish()]);
    await host.mapAsync(GPUMapMode.READ);
    const a=new Float32Array(host.getMappedRange());let coincident=0,neighbor=0,slope=0,lo=1,hi=0;
    for(let i=0;i<samples;i++){coincident=Math.max(coincident,a[i*4]);neighbor=Math.max(neighbor,a[i*4+1]);slope=Math.max(slope,a[i*4+2]);lo=Math.min(lo,a[i*4+3]);hi=Math.max(hi,a[i*4+3]);}
    return {samples,coincident,neighbor,slope,variation:hi-lo};
  }finally{host.destroy();gpu.destroy();}
}
