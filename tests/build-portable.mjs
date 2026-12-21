import {readFile,writeFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
let html=await readFile(new URL('index.html',root),'utf8');
const modules=[...html.matchAll(/<script src="((?:\.\/)(?:vendor|engine)\/[\w.-]+)"><\/script>/g)];
if(modules.length!==7)throw new Error('Unexpected set of standalone dependencies');
for(const [tag,file] of modules){
  const script=await readFile(new URL(file,root),'utf8');
  if (/<\/script/i.test(script))throw new Error('Inline closing script sequence in '+file);
  html=html.replace(tag,()=>'<script>\n'+script+'\n</script>');
}
const face=await readFile(new URL('vendor/well-serif.woff2',root));
html=html.replace('./vendor/well-serif.woff2','data:font/woff2;base64,'+face.toString('base64'));
await writeFile(process.argv[2]||'Mimir-WebGPU.html',html);
