'use strict';
// Source: techrote/prettyPlasmaWEBGPU d4f1baf6ba774304ae642b09166fcd4c453b8621,
// src/scene.js and src/presets.js. Keep the source bank separate from scale/host conversion.
const MimirPrettyPlasma=(()=>{
const fullStack = Object.freeze({
  freqY:.16,freqX:.27,radius:.18,diagonal:.11,warp:.8,fieldContrast:1.8,radiance:1,speed:.16,generatorFPS:12,
  volumeEnabled:true, volumeSpace:'world-box', volumeSize:188, volumeOffsetY:0,
  volumeSource:'perlin', volumeSourceB:'ridge', volumeScale:3.4, volumeDensity:.13,
  volumeColor:'936CFF', volumeLightColor:'A8DEFF', volumeEmission:1.25, volumeLighting:'cached-march',
  volumeThreshold:.57, volumeSoftness:.09, volumeDropout:0, volumeDither:.18,
  volumeEnvironment:.18, volumeCellEdges:.12, volumeRenderScale:'3', volumeSteps:'16',
  volumeDensityFPS:10, volumeLightFPS:6, volumeMicrodetail:.22, volumeBlend:'screen',
  depthEnabled:true, depthOperator:'edge-glow', depthAmount:.17, depthNear:130, depthFar:480,
  temporalEnabled:true, temporalSamples:'4', temporalWeight:.78, temporalResponse:.2,
  distortionEnabled:true, distortionSource:'volume-gradient', distortionStrength:5, distortionChromatic:.55,
  feedbackEnabled:true, feedbackAmount:.12, feedbackPersistence:.63, feedbackDecay:.92, feedbackWarp:.006,
  positiveEnabled:true, positiveRadius:13, darkEnabled:true, darkMask:'silhouette', darkAmount:.15,
  colourEnabled:true, colourMask:'silicon-wafer', colourAmount:.065, colourSpeed:.013,
  depthMask:'chamber-wall', distortionMask:'plasma-bulk', feedbackMask:'ion-traces',
  procCloudEnabled:true, procCloudRenderScale:3, procCloudOpacity:.09,
  maskEnabled:true, maskSourceA:'rf-flux', maskSourceB:'gas-streams', maskSourceMix:.4, maskSoftness:.5,
  textureBudgetMB:320, maxRenderMP:3, downsampleFilter:'catmull-rom'
});
// Optical settings of the 3D preview before effects were routed by component.
// Both chamber looks use the same geometry, transport and XenoField pipelines.
const classicGlowName = 'Classic glow';
const chamberLooks = Object.freeze({
  'Chamber spectrum': fullStack,
  [classicGlowName]: {
    ...fullStack, hueShift:0, positiveThreshold:.8,
    depthMask:'constant', distortionMask:'constant', feedbackMask:'constant',
    colourMask:'volume-emission', colourAmount:.16,
    maskSourceA:'surface-energy', maskSourceB:'volume-density'
  }
});
const lookPresets = Object.freeze({
  'Plasma aurora': { ...fullStack, volumeColor:'00FFB3', volumeLightColor:'7DF9FF', volumeEmission:2.2, volumeDensity:.22, volumeScale:5.5, volumeSource:'ridge', volumeSourceB:'billow', volumeBlend:'screen', volumeAmount:.9, volumeThreshold:.35, volumeSoftness:.15, positiveAmount:.6, positiveThreshold:1.1, positiveRadius:18, darkAmount:.4, darkThreshold:.3, darkRadius:24, distortionStrength:8, distortionChromatic:.8, colourAmount:.4, colourSpeed:.05, colourMask:'volume-emission', feedbackAmount:.25, feedbackPersistence:.75, feedbackWarp:.012, feedbackHue:30, procCloudOpacity:.15, procCloudScale:4.2, procCloudDetail:3, procCloudDensity:1.2, depthMask:'volume-density', distortionMask:'volume-gradient', feedbackMask:'volume-emission', maskSourceA:'rf-flux', maskSourceB:'volume-density', maskSourceMix:.6, chamberField:[1.2,1,1,2], turbDensity:3.5, turbScale:4.5, turbTempFreq:.8, bloomIntensity:2.2, bloomThreshold:.7, lut:'plasma', lutSat:1.3 },
  'Ion storm': { ...fullStack, volumeColor:'FF6B35', volumeLightColor:'FFD700', volumeEmission:3.5, volumeDensity:.35, volumeScale:6.2, volumeSource:'cellular', volumeSourceB:'spectral', volumeBlend:'add', volumeAmount:1.2, volumeThreshold:.25, volumeSoftness:.08, positiveAmount:.8, positiveThreshold:.9, positiveRadius:22, darkAmount:.2, darkThreshold:.15, darkRadius:12, distortionStrength:12, distortionChromatic:1.5, distortionR:1.3, distortionG:.2, distortionB:-1.2, colourAmount:.6, colourSpeed:.08, colourMask:'ion-traces', feedbackAmount:.35, feedbackPersistence:.82, feedbackWarp:.02, feedbackGain:1.3, procCloudOpacity:.25, procCloudScale:5, procCloudDetail:5, procCloudDensity:1.8, depthMask:'ion-traces', distortionMask:'plasma-bulk', feedbackMask:'ion-traces', maskSourceA:'ion-traces', maskSourceB:'rf-flux', maskSourceMix:.7, chamberField:[1.4,1.2,1,2.2], turbDensity:4, turbScale:5, turbAniso:1.2, bloomIntensity:2.8, bloomThreshold:.6, lut:'thermal', lutSat:1.4 },
  'Deep trench etch': { ...fullStack, volumeColor:'7C3AED', volumeLightColor:'A855F7', volumeEmission:1.8, volumeDensity:.28, volumeScale:4.8, volumeSource:'perlin', volumeSourceB:'voronoi', volumeBlend:'alpha', volumeAmount:.7, volumeThreshold:.4, volumeSoftness:.12, positiveAmount:.4, positiveThreshold:1.3, positiveRadius:14, darkAmount:.7, darkThreshold:.2, darkRadius:28, distortionStrength:3, distortionChromatic:.3, colourAmount:.3, colourSpeed:.02, colourMask:'silicon-wafer', feedbackAmount:.08, feedbackPersistence:.9, feedbackWarp:.003, procCloudOpacity:.06, procCloudScale:2.5, procCloudDetail:1, procCloudDensity:.8, depthMask:'silicon-wafer', distortionMask:'constant', feedbackMask:'constant', maskSourceA:'silicon-wafer', maskSourceB:'chamber-wall', maskSourceMix:.3, chamberField:[.8,.9,1,1.2], turbDensity:1.5, turbScale:3, turbTempFreq:.3, bloomIntensity:1.5, bloomThreshold:.9, lut:'scientific', lutSat:.9 },
  'Neon nebula': { ...fullStack, volumeColor:'FF00FF', volumeLightColor:'00FFFF', volumeEmission:4, volumeDensity:.18, volumeScale:7, volumeSource:'spectral', volumeSourceB:'cellular', volumeBlend:'add', volumeAmount:1.1, volumeThreshold:.2, volumeSoftness:.2, positiveAmount:1.2, positiveThreshold:.7, positiveRadius:28, darkAmount:.1, darkThreshold:.1, darkRadius:8, distortionStrength:15, distortionChromatic:2, distortionR:1.5, distortionG:0, distortionB:-1.5, colourAmount:.8, colourSpeed:.12, colourMask:'volume-emission', feedbackAmount:.45, feedbackPersistence:.7, feedbackWarp:.025, feedbackHue:60, procCloudOpacity:.3, procCloudScale:6, procCloudDetail:8, procCloudDensity:2.2, depthMask:'volume-density', distortionMask:'volume-gradient', feedbackMask:'volume-emission', maskSourceA:'volume-density', maskSourceB:'feedback', maskSourceMix:.5, chamberField:[1.5,1.3,1,2.5], turbDensity:4.5, turbScale:6, turbAniso:1.5, turbTempFreq:1.2, bloomIntensity:3.5, bloomThreshold:.5, lut:'falsecolor', lutSat:1.5, lutHue:30 },
  'Crystal lattice': { ...fullStack, volumeColor:'00D4FF', volumeLightColor:'E0E7FF', volumeEmission:2.5, volumeDensity:.4, volumeScale:3, volumeSource:'voronoi', volumeSourceB:'cellular', volumeGeneratorBlend:'multiply', volumeBlend:'alpha', volumeAmount:.6, volumeThreshold:.5, volumeSoftness:.03, volumeQuantize:16, volumeDropout:.3, positiveAmount:.3, positiveThreshold:1.4, positiveRadius:10, darkAmount:.5, darkThreshold:.3, darkRadius:20, distortionStrength:2, distortionChromatic:.2, colourAmount:.25, colourSpeed:.015, colourMask:'volume-edge', feedbackAmount:.15, feedbackPersistence:.95, feedbackWarp:.002, feedbackDecay:.98, procCloudOpacity:.08, procCloudScale:2, procCloudDetail:2, procCloudDensity:.6, depthMask:'volume-edge', distortionMask:'constant', feedbackMask:'constant', maskSourceA:'volume-edge', maskSourceB:'normal-edge', maskSourceMix:.4, chamberField:[.7,.8,1,1.5], turbDensity:1.2, turbScale:2.5, turbTempFreq:.2, bloomIntensity:1.8, bloomThreshold:1.1, lut:'scientific', lutSat:.8 },
  'Magma core': { ...fullStack, volumeColor:'FF4500', volumeLightColor:'FFD700', volumeEmission:3.8, volumeDensity:.45, volumeScale:4, volumeSource:'ridge', volumeSourceB:'billow', volumeBlend:'add', volumeAmount:1.3, volumeThreshold:.3, volumeSoftness:.08, positiveAmount:.9, positiveThreshold:.8, positiveRadius:26, darkAmount:.3, darkThreshold:.2, darkRadius:14, distortionStrength:6, distortionChromatic:.6, colourAmount:.5, colourSpeed:.06, colourMask:'volume-density', feedbackAmount:.3, feedbackPersistence:.6, feedbackWarp:.015, feedbackHue:-20, procCloudOpacity:.2, procCloudScale:3.5, procCloudDetail:4, procCloudDensity:1.5, depthMask:'volume-density', distortionMask:'volume-gradient', feedbackMask:'volume-emission', maskSourceA:'volume-density', maskSourceB:'volume-light', maskSourceMix:.5, chamberField:[1.3,1.4,1,2], turbDensity:3, turbScale:4, turbAniso:.8, turbTempFreq:.6, bloomIntensity:3, bloomThreshold:.55, lut:'thermal', lutSat:1.2 },
  'Void halo': { ...fullStack, volumeColor:'4B0082', volumeLightColor:'9400D3', volumeEmission:.8, volumeDensity:2, volumeScale:2.5, volumeSource:'ridge', volumeSourceB:'billow', volumeBlend:'absorption', volumeAmount:1.4, volumeThreshold:.35, volumeSoftness:.05, positiveAmount:.1, positiveThreshold:2, positiveRadius:8, darkAmount:1.4, darkThreshold:.1, darkRadius:32, distortionStrength:4, distortionChromatic:.4, colourAmount:.35, colourSpeed:.04, colourMask:'depth-sine', feedbackAmount:.2, feedbackPersistence:.95, feedbackWarp:.008, feedbackHue:120, procCloudOpacity:.12, procCloudScale:3, procCloudDetail:2, procCloudDensity:.7, depthEnabled:true, depthOperator:'edge-glow', depthAmount:.5, depthColor:'8B67FF', depthMask:'silhouette', distortionMask:'constant', feedbackMask:'silhouette', maskSourceA:'silhouette', maskSourceB:'volume-edge', maskSourceMix:.6, chamberField:[.6,.5,1,1.3], turbDensity:1.8, turbScale:3, turbTempFreq:.4, bloomIntensity:1.2, bloomThreshold:1.4, lut:'plasma', lutSat:1.1 },
  'Temporal crystal': { ...fullStack, volumeColor:'D4FCFF', volumeLightColor:'FFFFFF', volumeEmission:1.5, volumeDensity:.8, volumeScale:2, volumeSource:'cellular', volumeSourceB:'hash', volumeBlend:'alpha', volumeAmount:.5, volumeThreshold:.44, volumeSoftness:.03, volumeInterpolation:'nearest', volumeDitherType:'bayer4', volumeQuantize:16, positiveAmount:.25, positiveThreshold:1.2, positiveRadius:12, darkAmount:.4, darkThreshold:.25, darkRadius:16, distortionStrength:3, distortionChromatic:.5, colourAmount:.2, colourSpeed:.07, colourMask:'history-difference', feedbackAmount:.7, feedbackPersistence:.995, feedbackDecay:.985, feedbackGain:1, feedbackZoom:1.018, feedbackRotation:10, feedbackHue:40, feedbackWarp:.02, feedbackBlend:'max', temporalSamples:'4', temporalWeight:.97, temporalClamp:1, procCloudOpacity:.05, procCloudScale:1.5, procCloudDetail:1, procCloudDensity:.4, depthMask:'history-difference', distortionMask:'mask', feedbackMask:'feedback', maskSourceA:'history-difference', maskSourceB:'feedback', maskSourceMix:.5, chamberField:[.9,1,1,1.1], turbDensity:.8, turbScale:2, turbTempFreq:.15, bloomIntensity:1.6, bloomThreshold:1.2, lut:'scientific', lutSat:.7 }
});
const palettes3D = {
  plasma:['081527','164670','347db1','58eadc','af7bf8','ffd4ab'],
  thermal:['060c23','273e8a','893480','e15340','ffb343','fff3ba'],
  scientific:['180f37','414487','2a788e','22a884','7ad151','fde725'],
  falsecolor:['111441','2f40ac','21c9da','ffdf58','ee577f','ece6ff']
};
const hostDefaults={bloomIntensity:1.6,bloomThreshold:.85,turbDensity:2.5,turbScale:5.85,turbTempFreq:.3,turbAniso:1,lut:'plasma',lutSat:1,lutHue:0};
const fxKeys=['volumeEnabled','procCloudEnabled','depthEnabled','distortionEnabled','temporalEnabled','feedbackEnabled','positiveEnabled','darkEnabled','colourEnabled'];
const common=Object.freeze({...chamberLooks,...lookPresets});
const entries=Object.freeze([
 ...Object.keys(common).map(name=>({id:'plasma:'+name,name,group:'Pretty Plasma · native looks'})),
 ...Object.keys(XenoField.KINETIC_DEMOS).map(name=>({id:'kinetic:'+name,name,group:'Pretty Plasma · XenoField demos'}))
]);
const get=id=>entries.find(e=>e.id===id);
// The exterior is authored separately from the ignited chamber. Colours are
// sRGB swatches; radiance (alpha in the ambient uniform) is linear.
const skyStyles=Object.freeze({
  void:    ['080D20','34427D','A788D5',.80,3.8,.060,.80,.65,.33],
  quiet:   ['101824','405462','ADBDCF',.73,2.1,.026,.27,.33],
  aurora:  ['061A2A','146F65','91EFCA',.83,3.8,.085,.70,.50],
  ember:   ['211525','A75043','FFC681',.94,4.7,.110,.82,.65],
  frost:   ['0D2036','397EAA','BDE9FF',.81,5.4,.029,.61,.54],
  nebula:  ['181336','8F4587','F6ACED',.82,2.9,.069,.91,.60],
  dust:    ['211F30','80625F','FFD4A0',.72,6.9,.038,.52,.60],
  trench:  ['100F28','423463','B39CD7',.63,3.1,.032,.48,.32],
  tidal:   ['091B29','426E91','C2FFF0',.84,2.4,.043,.54,.36]
});
const lookEnvironment=Object.freeze({
  Quiet:'quiet',Lucid:'aurora',Reverie:'nebula',Rift:'ember',
  'plasma:Chamber spectrum':'tidal','plasma:Classic glow':'frost',
  'plasma:Plasma aurora':'aurora','plasma:Ion storm':'ember',
  'plasma:Deep trench etch':'trench','plasma:Neon nebula':'nebula',
  'plasma:Crystal lattice':'frost','plasma:Magma core':'ember',
  'plasma:Void halo':'void','plasma:Temporal crystal':'frost',
  'kinetic:VOXEL SPRAY':'frost','kinetic:ION VEIL':'aurora',
  'kinetic:PHASE DUST':'dust','kinetic:CELLULAR STORM':'ember',
  'kinetic:VOID HALO':'void','kinetic:TEMPORAL CRYSTAL':'frost',
  'kinetic:CHROMATIC SHELL':'tidal','kinetic:DENSE NEBULA':'nebula',
  'kinetic:IMPOSSIBLE ATMOSPHERE':'trench','kinetic:ABSURD AA':'quiet'
});
const rgbLinear=hex=>[0,2,4].map(i=>(parseInt(hex.slice(i,i+2),16)/255)**2.2);
const atmospheres=Object.freeze(Object.fromEntries(Object.entries(skyStyles).map(([id,[base,band,accent,light,scale,speed,cloud,contrast]])=>
  [id,Object.freeze({id,base:rgbLinear(base),band:rgbLinear(band),accent:rgbLinear(accent),light,scale,speed,cloud,contrast})])));
const environment=id=>atmospheres[lookEnvironment[id]??'tidal'];
const minmax=(x,min,max)=>Math.max(min,Math.min(max,x));
function compile(id,{power=1,fx=null,mask='preset',glow=1,mist=.55,clouds=true}={}){
 const slot=get(id);if(!slot)return null;
 const demo=slot.id.startsWith('kinetic:');
 const raw=demo?XenoField.KINETIC_DEMOS[slot.name].settings:common[slot.name];
 const s={...XenoField.DEFAULTS,...raw};
 const host={...hostDefaults};
 for(const key of Object.keys(host))if(raw[key]!==undefined)host[key]=raw[key];
 if(raw.bloomThreshold===undefined&&slot.name!=='Chamber spectrum'&&s.positiveEnabled)host.bloomThreshold=s.positiveThreshold;
 // Pretty Plasma normalizes its metre-scale demos to a reactor; this host normalizes to the well.
 // Camera slab placement intentionally remains distinct. A real scene-normal shell does not need a donor mesh.
 s.sceneMode='field';
 const wantedSpace=s.volumeSpace;
 s.volumeSpace=({['planet-shell']:'surface-shell',['mesh-local']:'world-box'})[wantedSpace]??wantedSpace;
 s.volumeSize=22;s.volumeOffsetX=0;s.volumeOffsetY=-10;s.volumeOffsetZ=s.volumeSpace==='camera-slab'?20:0;
 s.volumeRange=s.volumeSpace==='camera-slab'?40:62;
 s.volumeShellOffset=minmax((raw.volumeShellOffset??0)*.13,0,4);
 s.volumeShellThickness=minmax((raw.volumeShellThickness??30)*.13,1.7,8);
 s.depthNear=minmax((raw.depthNear??130)*.105,3,45);s.depthFar=Math.max(s.depthNear+3,minmax((raw.depthFar??480)*.105,8,90));
 s.volumeDepthClip=true;
 s.volumeDepthSoftness=1.1;
 s.temporalEnabled=demo?s.temporalSamples!=='off':s.temporalEnabled;
 s.temporalSamples=s.temporalEnabled?s.temporalSamples:'off';
 s.volumeDensity*=power*minmax(mist*1.55,.04,1.3)*.83;
 s.volumeEmission*=.65+.25*power;
 s.volumeWarp*=host.turbAniso*2;
 s.positiveAmount=Math.min(2.4,host.bloomIntensity*(s.positiveAmount/.3)*.48)*glow;
 s.positiveThreshold=host.bloomThreshold;
 s.chamberField=(raw.chamberField??[1,1,1,1]).map((v,i)=>i===3?v*power:v);
 s.procCloudCenterX=0;s.procCloudCenterY=-9;s.procCloudCenterZ=0;
 s.procCloudSizeX=137;s.procCloudSizeY=88;s.procCloudSizeZ=137;
 s.procCloudDepthClip=false;
 s.procCloudDensity=host.turbDensity*.38*power;
 s.procCloudScale=host.turbScale;
 s.procCloudWindSpeed=host.turbTempFreq*.13;
 s.procCloudCacheRes=32;
 s.procCloudCacheUpdate=5;
 s.procCloudCacheSmooth=.55;
 s.procCloudRenderScale=3;
 s.procCloudRaySteps=20;
 s.procCloudLightSteps=2;
 s.procCloudSunIntensity=1.65;
 s.procCloudOpacity=.20+Math.min(.36,(raw.procCloudOpacity??.09)*.95);
 s.cloudNoise=[1,3,2.1,.55];
 s.procCloudEnabled=clouds;
 if(demo&&!raw.maskEnabled)s.maskEnabled=false;
 if(mask!=='preset')for(const key of ['depthMask','distortionMask','feedbackMask','positiveMask','darkMask','colourMask'])s[key]=mask;
 if(fx)for(const [key,value] of Object.entries(fx))if(fxKeys.includes(key))s[key]=!!value;
 // Optical ignition gates emerging emissions; it is not a chamber, gas or RF simulation.
 // Compilation still exposes the route, independently of exterior styling.
 if(power<=.001){s.volumeEnabled=false;s.feedbackEnabled=false;}
 if(!s.temporalEnabled)s.temporalSamples='off';
 const sky={freqY:s.freqY??.16,freqX:s.freqX??.27,radius:s.radius??.18,diagonal:s.diagonal??.11,
   warp:s.warp??.8,fieldContrast:s.fieldContrast??1.8,radiance:s.radiance??1,speed:s.speed??.16,generatorFPS:s.generatorFPS??12,hueShift:s.hueShift??0};
 return {s,host,sky,slot,raw,environment:environment(id)};
}
return Object.freeze({entries,get,compile,palettes3D,fxKeys,common,environment});
})();
