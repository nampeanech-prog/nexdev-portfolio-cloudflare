import {readFile,writeFile} from 'node:fs/promises';
const read=(n)=>readFile('web/'+n,'utf8');
const names={PAGE:'portfolio.html',CSS:'style.css',CLIENT:'script.js',FAVICON:'favicon.svg',ADMIN_PAGE:'admin.html',ADMIN_CSS:'admin.css',ADMIN_JS:'admin.js'};
let pre='';
for(const [key,name] of Object.entries(names)) pre+='const '+key+' = '+JSON.stringify(await read(name))+';\n';
pre+='const DEFAULT = '+JSON.stringify(JSON.parse(await read('defaults.json')))+';\n';
pre+='const VISUALS = '+JSON.stringify(JSON.parse(await read('visuals.json')))+';\n';
await writeFile('dist/server/index.js',pre+await readFile('worker/index.js','utf8'));
