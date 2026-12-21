'use strict';
// Shared world positions make the HDR draw, picking and SceneAux agree.
const MIMIR_MESH = MIMIR_SKY_FIELD + MIMIR_RIBBON_FIELD + `
struct View{vp:mat4x4f,eye:vec4f,right:vec4f,up:vec4f,forward:vec4f, output:vec4f, artistic:vec4f, motion:vec4f, ambient:vec4f, keyColor:vec4f, lightDirection:vec4f, veil:vec4f,weather:vec4f,boundary:vec4f,fieldA:vec4f,fieldB:vec4f,fieldC:vec4f,fieldD:vec4f};
struct Obj{world:mat4x4f,colorKind:vec4f,emission:vec4f};
struct FFTCell{a:vec4f,b:vec4f};
@group(0) @binding(0) var<uniform> v:View;
@group(0) @binding(1) var<storage,read> objects:array<Obj>;
@group(0) @binding(2) var route:texture_2d<f32>;
@group(0) @binding(3) var lin:sampler;
@group(0) @binding(4) var<storage,read> fft:array<FFTCell>;
@group(0) @binding(5) var submerged:texture_2d<f32>;
fn fftAt(p:vec2f)->vec4f{
 let cell=fract(p*.052+.5)*128.;
 let lo=vec2u(floor(cell));
 let hi=(lo+vec2u(1))%128u;
 let f=fract(cell);
 return mix(mix(fft[lo.y*128u+lo.x].a,fft[lo.y*128u+hi.x].a,f.x),
            mix(fft[hi.y*128u+lo.x].a,fft[hi.y*128u+hi.x].a,f.x),f.y);
}
fn waterHeight(p:vec2f,time:f32)->f32{
 let t=time*v.motion.w;
 let r=length(p);
 let shore=1.-smoothstep(${MIMIR_WELL_RADIUS-1.05},${MIMIR_WELL_RADIUS-.16},r);
 let wave=.115*sin(dot(p,vec2f(1.08,.58))-t*1.03)
     +.065*sin(dot(p,vec2f(-.55,1.92))+t*1.42)
     +.049*cos(r*3.68-t*1.61);
 let spectral=clamp(fftAt(p).y,-1.,1.)*.095*v.artistic.y;
 return (wave+spectral)*shore*v.motion.x;
}
fn waterNormal(p:vec2f,t:f32)->vec3f{
 let delta=.11;
 return normalize(vec3f(waterHeight(p-vec2f(delta,0.),t)-waterHeight(p+vec2f(delta,0.),t),2.*delta,
   waterHeight(p-vec2f(0.,delta),t)-waterHeight(p+vec2f(0.,delta),t)));
}
fn wallOffset(ring:vec2f,y:f32)->f32{
  let a=atan2(ring.y,ring.x);let t=v.eye.w*v.motion.z;
  let envelope=(1.-smoothstep(-3.4,.55,y))*smoothstep(1.-${MIMIR_WELL_DEPTH},9.-${MIMIR_WELL_DEPTH},y);
  return v.motion.y*envelope*(.55*sin(5.*a+y*.65-t*1.10)+.30*sin(9.*a-y*.38+t*.63)+.15*cos(13.*a+y*1.09-t*.48));
}
struct P{@builtin(position) clip:vec4f,@location(0) world:vec3f,@location(1) n:vec3f,@location(2) @interpolate(flat) id:u32,@location(3) ribbon:vec3f};
// A few continuous folded ribbons instead of a population of billboards.
// Their spines sample the same field that illuminates the wall. Folds and
// pulse fronts propagate along the cloth rather than writing dotted trails.
@vertex fn vertex(@location(0) p:vec3f,@location(1) n:vec3f,@location(2) id:u32)->P{
 let m=objects[id].world;
 var w=m*vec4f(p,1);
 var worldN=normalize((m*vec4f(n,0)).xyz);
 let kind=objects[id].colorKind.w;
 if(kind==8.){
   let u=p.x;let id=p.z;let t=v.eye.w;
   let center=ribbonSpine(u,id,t,v.artistic.z,v.artistic.w,v.fieldA,v.fieldB,v.fieldC);
   let next=ribbonSpine(min(.9995,u+.0018),id,t,v.artistic.z,v.artistic.w,v.fieldA,v.fieldB,v.fieldC)-ribbonSpine(max(0.,u-.0018),id,t,v.artistic.z,v.artistic.w,v.fieldA,v.fieldB,v.fieldC);
   let along=normalize(next+vec3f(.0001,-.00015,.00023));
   let radial=normalize(vec3f(center.x,0.,center.z));
   let side=normalize(cross(along,radial));
   let turn=u*6.7+id*.78+t*.48+.95*sin(u*9.6-id*.48+t*.23);
   let across=normalize(side*cos(turn)+radial*sin(turn));
   let envelope=smoothstep(0.,.15,u)*(1.-smoothstep(.78,1.,u));
   let wSpan=(.36+.64*envelope)*(.74+.44*sin(3.4+u*12.-t*.32+id));
   let fold=.16*sin(9.8*p.y+u*22.-t+id)*(1.-abs(p.y));
   w=vec4f(center+across*p.y*wSpan+radial*fold,1.);
   worldN=normalize(cross(along,across));
 }
 if(kind==4.){w.y+=waterHeight(w.xz,v.eye.w);worldN=waterNormal(w.xz,v.eye.w);}
 if(kind==1.){
   let rr=normalize(w.xz);let ep=.017;let e=vec2f(cos(ep),sin(ep));
   let plus=vec2f(rr.x*e.x-rr.y*e.y,rr.x*e.y+rr.y*e.x);
   let minus=vec2f(rr.x*e.x+rr.y*e.y,-rr.x*e.y+rr.y*e.x);
   let angular=(wallOffset(plus,w.y)-wallOffset(minus,w.y))/(2.*ep*length(w.xz));
   let vertical=(wallOffset(rr,w.y+ep)-wallOffset(rr,w.y-ep))/(2.*ep);
   let q=w.xz+rr*wallOffset(rr,w.y);
   w=vec4f(q.x,w.y,q.y,1.);
   worldN=normalize(worldN-vec3f(-rr.y*angular,vertical,rr.x*angular));
 }
 return P(v.vp*w,w.xyz,worldN,id,p);
}
fn mineral(p:vec2f)->f32{
 let f=fract(p);let i=floor(p);let u=f*f*(3.-2.*f);
 let h=fract(sin(vec4f(dot(i,vec2f(127.1,311.7)))+vec4f(0.,127.1,311.7,438.8))*43758.5453);
 return mix(mix(h.x,h.y,u.x),mix(h.z,h.w,u.x),u.y);
}
fn ripple(p:vec2f,t:f32)->vec2f{
 let tile=vec2u(floor(fract(p*.052+.5)*128.));
 let flow=clamp(fft[tile.y*128u+tile.x].b.xy,vec2f(-2),vec2f(2));
 return vec2f(sin(dot(p,vec2f(2.7,.8))+t*1.5)+.44*sin(p.y*5.1-t*1.8),
 cos(dot(p,vec2f(.7,3.2))-t*1.1)+.37*cos(p.x*4.5+t*2.2))*.072+flow*.022;
}
fn ff(p:vec2f)->f32 {
 return mineral(p)*.57 + mineral(p*2.02+19.)*.28 + mineral(p*4.13-12.)*.15;
}
fn band(x:f32,c:f32,w:f32)->f32{
 let edge=max(w*.6,.012);
 return 1.-smoothstep(w,w+edge,abs(x-c));
}
fn wetCaustic(p:vec2f,t:f32)->f32 {
 let q=p+vec2f(ff(p*.22),ff(p*.22+23.))*1.9;
 let a=sin(q.x*2.7+q.y*1.36+t*.39)+.55*sin(q.y*2.8-t*.53);
 let b=sin(q.x*1.14-q.y*2.5-t*.32)+.49*cos(q.x*2.4+t*.63);
 return pow(max(0.,1.-abs(a*b)),10.);
}
fn metal(n:vec3f,ray:vec3f,l:vec3f,grain:f32)->vec3f {
 let rough=mix(17.,56.,grain);
 let h=normalize(ray+l);
 let spec=pow(max(0.,dot(n,h)),rough);
 let fres=pow(1.-max(0.,dot(ray,n)),3.);
 let oxide=smoothstep(.27,.61,grain);
 return mix(vec3f(.105,.035,.009),vec3f(.033,.093,.072),oxide)*(.34+.66*max(0.,dot(n,l)))
       +vec3f(.55,.26,.059)*spec*.87+vec3f(.19,.09,.027)*fres*.52;
}

// A low-frequency 3D field keeps the smoky material continuous across the
// lip, vertical faces and their joins; nothing is tiled along a viewing axis.
fn collarHash(p:vec3f)->f32{
 let q=fract(p*vec3f(.1031,.11369,.13787));
 let v=q+dot(q,q.yzx+19.19);
 return fract((v.x+v.y)*v.z);
}
fn collarCloud(p:vec3f)->f32{
 let c=floor(p);let f=fract(p);let u=f*f*(3.-2.*f);
 let a=mix(collarHash(c),collarHash(c+vec3f(1,0,0)),u.x);
 let b=mix(collarHash(c+vec3f(0,1,0)),collarHash(c+vec3f(1,1,0)),u.x);
 let d=mix(collarHash(c+vec3f(0,0,1)),collarHash(c+vec3f(1,0,1)),u.x);
 let e=mix(collarHash(c+vec3f(0,1,1)),collarHash(c+vec3f(1,1,1)),u.x);
 return mix(mix(a,b,u.y),mix(d,e,u.y),u.z);
}
fn collarFault(p:vec3f,cloud:f32)->vec3f{
 let q=p*.98+vec3f(8.2,3.5,-2.4);
 let cell=floor(q);
 let origin=vec3f(collarHash(cell+2.),collarHash(cell+7.),collarHash(cell+15.))*.34+.33;
 let v0=fract(q)-origin;
 let kind=collarHash(cell+21.);
 let axis=normalize(vec3f(collarHash(cell+9.)-.51,.22+collarHash(cell+30.)*.62,collarHash(cell+17.)-.48));
 let plane=dot(axis,v0)+(cloud-.5)*.14+.024*sin(dot(v0,vec3f(11.1,13.4,-14.3)));
 let knot=length(v0-axis*dot(v0,axis));
 let packet=1.-smoothstep(.18,.39,knot);
 let margin=smoothstep(.02,.20,.5-max(max(abs(fract(q).x-.5),abs(fract(q).y-.5)),abs(fract(q).z-.5)));
 let fault=(1.-smoothstep(.017,.051,abs(plane)))*packet*margin*smoothstep(.68,.86,kind);
 let chipped=(1.-smoothstep(.05,.145,abs(plane+.031)))*packet*margin*smoothstep(.78,.94,kind);
 let trace=(1.-smoothstep(.014,.037,abs(plane-.06)))*(1.-smoothstep(.059,.15,knot))*margin*smoothstep(.91,.99,kind);
 return vec3f(fault,chipped,trace);
}
fn fieldGrade(rgb:vec3f,t:f32)->vec3f{
 let a=t*v.fieldD.y*.01745329252;let pole=normalize(vec3f(1.));
 return max(vec3f(0.),rgb*cos(a)+cross(pole,rgb)*sin(a)+pole*dot(pole,rgb)*(1.-cos(a)));
}
struct Out{@location(0) hdr:vec4f,@location(1) mask:vec4f};
@fragment fn shade(p:P)->Out{
 let o=objects[p.id];let k=o.colorKind.w;let t=v.eye.w;
 let radial=length(p.world.xz);
 let angle=atan2(p.world.z,p.world.x);
 var n=normalize(p.n);let ray=normalize(v.eye.xyz-p.world);
 let d=length(v.eye.xyz-p.world);let dep=clamp((1.-p.world.y)/${MIMIR_WELL_DEPTH},0.,1.);
 let cool=mix(vec3f(.049,.27,.35),v.keyColor.xyz,.30);let key=normalize(v.lightDirection.xyz+vec3f(-.0002,.0005,.0002));
 var c=vec3f(0);var alpha=1.;
 if(k==8.){
   let u=p.ribbon.x;let y=p.ribbon.y;let id=p.ribbon.z;
   let cloth=ff(vec2f(u*20.+t*.34,y*3.8+id*13.));
   let silhouette=(1.-smoothstep(.70+.16*cloth,1.,abs(y)));
   let neck=smoothstep(.005,.17,u)*(1.-smoothstep(.69,1.,u));
   let shimmer=.56+.44*cos(18.*u-t*1.42+id*1.2+cloth*.78);
   let curve=.35*sin(u*20.-t*.6+id);
   let crease=exp(-abs(y-curve)*13.);
   let plait=exp(-abs(y-curve+.18)*21.);
   let palette=mix(vec3f(.14,.61,.61),vec3f(.50,.37,.76),fract(id*.37+.14));
   let pigment=fieldGrade(mix(palette,v.keyColor.xyz,.27),t);
   let live=clamp(v.artistic.w,0.,2.);
   let edge=(.3+.7*abs(dot(n,ray)));
   let strength=(.23+live*.47)*neck*silhouette*edge;
   let color=pigment*(.52+.55*shimmer+.7*crease)+vec3f(.36,.61,.6)*plait*.47;
   return Out(vec4f(color,clamp(strength*(.18+.32*cloth+.38*crease),0.,.8)),vec4f(0.,live*.24*strength,0.,live*.27*strength));
 }
 if(k==1.){
   n=-n;
   let ring=normalize(p.world.xz);
   let solid=smoothstep(2.-${MIMIR_WELL_DEPTH},12.-${MIMIR_WELL_DEPTH},p.world.y);
   let q=vec2f(ring.x*9.3+ring.y*.51,p.world.y*.88+ring.y*2.28);
   let brushed=ff(q*2.1);
   let surf=ff(q*.48+vec2f(14.,7.));
   let glancing=pow(1.-max(0.,dot(ray,n)),4.);
   let spec=pow(max(0.,dot(n,normalize(ray+key))),25.);
   // Physically continuous, low-gloss enamel. No courses, mortar or stone blocks.
   c=(vec3f(.004,.011,.019)+vec3f(.007,.014,.017)*surf)*solid;
   c+=(vec3f(.036,.062,.074)*spec*.62+vec3f(.018,.059,.066)*glancing*.45)*solid;
   if(v.artistic.x>.5){
     let sky=scrySkyTuned(ring,p.world.y,t,v.artistic.z,v.fieldA,v.fieldB,v.fieldC);
     let veil=smoothstep(.31,.67,sky)*(1.-smoothstep(.73,.91,sky));
     let edge=pow(max(0.,1.-abs(sky-.68)*5.5),6.);
     let dust=pow(ff(vec2f(ring.x*22.3+p.world.y*1.66,ring.y*22.3)),10.);
     let tint=mix(vec3f(.041,.217,.209),vec3f(.30,.125,.102),clamp(v.artistic.z*.6+(sky-.47)*.22,0.,1.));
     let light=mix(tint,vec3f(.08,.31,.49),smoothstep(.58,.94,sky)*(.77-.28*v.artistic.z));
     let fade=smoothstep(.025,.16,dep)*solid;
     c+=fade*(light*(veil*.16+edge*.14)+vec3f(.23,.34,.31)*dust*.18)*(.91+.09*brushed);
     // Actual wall-current emission, independent of the exterior sky.
     let strength=clamp(v.artistic.w,0.,2.)*clamp(v.fieldD.x,.05,4.);
     let filament=pow(clamp(1.-abs(sky-.64)*10.,0.,1.),3.);
     let slip=pow(clamp(1.-abs(scrySkyTuned(ring,p.world.y-.11,t-.34,v.artistic.z,v.fieldA,v.fieldB,v.fieldC)-.69)*11.,0.,1.),4.);
     c+=fade*strength*(fieldGrade(light,t)*filament*.44+v.keyColor.xyz*slip*.13)*(1.-.22*brushed);
   }
 }else if(k==7.){
   if(dot(n,ray)<0.){n=-n;}
   let stone=p.world;
   let clouds=collarCloud(stone*1.05+vec3f(10.3,-6.1,4.8));
   let pale=collarCloud(stone*2.45+vec3f(5.0,8.3,-12.0));
   let swirl=smoothstep(.34,.79,clouds*.70+pale*.30);
   let roughness=collarCloud(stone*3.6+vec3f(-12.,3.,6.));
   let damage=collarFault(stone,clouds);
   let warm=smoothstep(.18,.85,collarCloud(stone*.55+vec3f(1.,3.,-5.)));
   // Keep the actual broad crystal facets, low-gloss broken edges and smoky
   // inclusions. Light comes from face orientation, not painted white lines.
   let angleSide=dot(n,normalize(vec3f(.37,.8,-.34)));
   let plane=smoothstep(-.49,.61,angleSide);
   let face=.32+.68*max(0.,dot(n,key));
   let glancing=pow(1.-max(0.,dot(n,ray)),3.3);
   let spec=pow(max(0.,dot(n,normalize(ray+key))),mix(12.,22.,roughness));
   let stoneBase=mix(vec3f(.012,.018,.031),vec3f(.037,.063,.070),plane);
   let inclusions=mix(vec3f(.040,.062,.083),vec3f(.081,.063,.072),warm)*swirl*.51;
   let chipped=vec3f(.056,.061,.069)*damage.y*(.28+.48*face);
   let crevice=mix(1.,.48,damage.x);
   let matteFill=mix(vec3f(.040,.062,.076),v.keyColor.xyz*.16,.21);
   c=(stoneBase+inclusions)*(.63+.70*face)*crevice+chipped;
   c+=matteFill*(glancing*.23+spec*.28)+vec3f(.087,.084,.095)*damage.z*.075;
   let ring=vec2f(cos(angle),sin(angle));
   let pulse=scrySkyTuned(ring,0.,t,v.artistic.z,v.fieldA,v.fieldB,v.fieldC);
   let wetLip=.20+.80*smoothstep(.02,.48,p.world.y-.49);
   c+=mix(vec3f(.020,.083,.065),v.keyColor.xyz,.17)*wetLip*pulse*(.095+.085*swirl);
 }else if(k==4.){
   let sides=ripple(p.world.xz,t*v.motion.w)*v.motion.x;
   n=normalize(normalize(p.n)+vec3f(sides.x,0.,sides.y)*.25);
   let f=pow(1.-clamp(dot(ray,n),0.,1.),3.5);
   let refl=reflect(-ray,n);
   let glint=pow(max(0.,dot(refl,normalize(vec3f(-.24,.77,.51)))),29.);
   let rip=wetCaustic(p.world.xz*1.35,t);
   let echo=pow(.5+.5*cos(radial*7.5-t*1.42+sides.x*3.8),22.)*exp(-radial*.61);
   let uv=p.clip.xy/v.output.xy;
   let travel=vec2f(dot(n,v.right.xyz),dot(n,vec3f(v.up.x,0.,v.up.z)));
   let refraction=clamp(uv+travel*.032*(1.-f),vec2f(.001),vec2f(.999));
   let below=textureSampleLevel(submerged,lin,refraction,0.).rgb;
   let height=waterHeight(p.world.xz,t);
   let crest=smoothstep(.072,.177,height)*smoothstep(.06,.20,length(sides))*(1.-smoothstep(${MIMIR_WELL_RADIUS-1.3},${MIMIR_WELL_RADIUS-.17},radial));
   c=mix(below*vec3f(.73,.87,.91),vec3f(.023,.142,.16),.24+f*.43)+vec3f(.78,.49,.16)*glint*.84;
   c+=cool*(rip*.066+crest*.23)+vec3f(.028,.15,.14)*echo*.19;
   alpha=.79;
 }else{
   let nv=max(0.,dot(n,ray));
   let facet=.13+.87*max(0.,dot(n,key));
   let spec=pow(max(0.,dot(reflect(-key,n),ray)),23.);
   let polish=pow(1.-nv,1.7);
   let routed=textureSampleLevel(route,lin,p.clip.xy/v.output.xy,0.).b;
   let color=o.colorKind.rgb;
   c=color*facet*(.66+mineral(p.world.xy*18.)*.16)+o.emission.rgb*(.65+polish*.64)+vec3f(.37,.56,.71)*spec*.88;
   c*=1.+.23*routed;
   if(k==6.){c+=color*(.28+.45*polish);}
 }
 let ambientFacing=.35+.65*max(0.,n.y);
 c+=v.ambient.xyz*v.ambient.w*ambientFacing*select(.12,.05,k==1.);
 c+=v.keyColor.xyz*v.keyColor.w*pow(max(0.,dot(n,key)),4.)*select(.085,.025,k==1.);
 c=mix(c,v.ambient.xyz*.07,clamp(d*.006-.08,0.,.30));
 let solidID=select(select(0.,.26,k==1.),1.,k==7.);
 let field=select(0.,(.26+.63*wetCaustic(p.world.xz*.88,t))*v.artistic.w,k==4.);
 let crystal=select(0.,.65*v.artistic.w,k==5.||k==6.);
 return Out(vec4f(c,alpha),vec4f(solidID,crystal,0.,field));
}
struct Aux{@location(0) distance:f32,@location(1) normalEnergy:vec4f};
@fragment fn auxiliary(p:P)->Aux{
 let o=objects[p.id];let k=o.colorKind.w;
 let wallCoverage=smoothstep(2.-${MIMIR_WELL_DEPTH},12.-${MIMIR_WELL_DEPTH},p.world.y);
 let energy=select(select(.27,.85,k==5.||k==6.),wallCoverage-1.,k==1.);
 return Aux(length(p.world-v.eye.xyz),vec4f(normalize(p.n)*select(1.,-1.,k==1.),energy));
}`;
const MIMIR_LIGHT = `
struct View{vp:mat4x4f,eye:vec4f,right:vec4f,up:vec4f,forward:vec4f, output:vec4f, artistic:vec4f, motion:vec4f};
@group(0) @binding(0) var<uniform> v:View;
struct V{@builtin(position) clip:vec4f,@location(0) uv:vec2f,@location(1) c:vec4f,@location(2) @interpolate(flat) mask:vec4f};
@vertex fn point(@builtin(vertex_index) i:u32,@location(0) center:vec4f,@location(1) c:vec4f,@location(2) mask:vec4f)->V{
 let q=array<vec2f,6>(vec2f(-1,-1),vec2f(1,-1),vec2f(-1,1),vec2f(-1,1),vec2f(1,-1),vec2f(1,1))[i];
 let p=center.xyz + (v.right.xyz*q.x+v.up.xyz*q.y)*center.w;
 return V(v.vp*vec4f(p,1),q,c,mask);
}
struct ParticleOut{@location(0) hdr:vec4f,@location(1) semantic:vec4f};
@fragment fn glow(p:V)->ParticleOut{
 let r=dot(p.uv,p.uv);let strength=max(0.,.77*exp(-r*11.)+.23*exp(-r*4.)-.006)*p.c.a;
 return ParticleOut(vec4f(p.c.rgb*strength,0.),p.mask*clamp(strength*2.75,0.,1.));
}`;
const MIMIR_SHOW = `
@group(0) @binding(0) var source:texture_2d<f32>;
@group(0) @binding(1) var lin:sampler;
@group(0) @binding(2) var<uniform> grading:vec4f;
struct P{@builtin(position) clip:vec4f,@location(0) uv:vec2f};
@vertex fn full(@builtin(vertex_index) i:u32)->P{
 let p=vec2f(f32((i<<1u)&2u),f32(i&2u));return P(vec4f(p*2.-1.,0.,1.),vec2f(p.x,1.-p.y));
}
@fragment fn display(p:P)->@location(0) vec4f{
 let c=max(vec3f(0),textureSampleLevel(source,lin,p.uv,0).rgb);
 let axis=normalize(vec3f(1.));let turn=grading.x;
 let rot=c*cos(turn)+cross(axis,c)*sin(turn)+axis*dot(axis,c)*(1.-cos(turn));
 let rgb=max(vec3f(0.),mix(vec3f(dot(c,vec3f(.2126,.7152,.0722))),rot,grading.y));
 let x=rgb*mix(1.37,1.21,grading.w);let a=clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),vec3f(0),vec3f(1));
 let vignette=1.-dot(p.uv-.5,p.uv-.5)*.26*grading.w;
 return vec4f(pow(a,vec3f(1./2.2))*vignette,1);
}`;
