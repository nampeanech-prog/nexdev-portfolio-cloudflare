import {rm,mkdir} from 'node:fs/promises';
await rm('dist',{recursive:true,force:true});
await mkdir('dist/server',{recursive:true});
await import('./compile.mjs');
console.log('Built Cloudflare Worker with bundled front end.');
