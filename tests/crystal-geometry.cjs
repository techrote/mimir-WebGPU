const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const THREE=require('../vendor/three.min.js');
const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const first=source.indexOf('function crystalCollar(){'),last=source.indexOf('\nrimMesh.geometry.dispose();',first);
assert.ok(first>0&&last>first);
const geo=vm.runInNewContext(source.slice(first,last)+'\ncrystalCollar()', {THREE,MIMIR_WELL_RADIUS:11.5});
const p=geo.attributes.position,edges=new Map(),triangles=new Set();
let least=Infinity,lo=Infinity,hi=-Infinity;
const key=v=>v.toArray().map(x=>Math.round(x*1e5)).join(',');
for(let i=0;i<p.count;i+=3){
  const a=new THREE.Vector3().fromBufferAttribute(p,i),b=new THREE.Vector3().fromBufferAttribute(p,i+1),c=new THREE.Vector3().fromBufferAttribute(p,i+2);
  least=Math.min(least,new THREE.Triangle(a,b,c).getArea());
  for(const v of [a,b,c]){lo=Math.min(lo,v.y);hi=Math.max(hi,v.y);}
  let vv=[key(a),key(b),key(c)];const tri=[...vv].sort().join(';');assert.ok(!triangles.has(tri));triangles.add(tri);
  for(let j=0;j<3;j++){
    const x=vv[j],y=vv[(j+1)%3],edge=[x,y].sort().join(';'),old=edges.get(edge)||[0,0];
    edges.set(edge,[old[0]+1,old[1]+(x<y?1:-1)]);
  }
}
assert.equal(triangles.size,912);
assert.ok(least>0.0007);
assert.ok([...edges.values()].every(([frequency,winding])=>frequency===2&&winding===0),'collar must be closed and consistently wound');
assert.ok(lo>.04&&hi>2.04&&hi<2.65,'no projection above the integrated collar');
console.log(JSON.stringify({triangles:triangles.size,closedEdges:edges.size,minTriangleArea:least,height:[lo,hi]}));
