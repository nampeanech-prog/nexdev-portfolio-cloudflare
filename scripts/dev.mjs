// LOCAL DEVELOPMENT ONLY. Never deploy this adapter or expose its port publicly.
// It simulates the portfolio owner's identity for convenient testing on localhost.
import http from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import {join} from 'node:path';
import worker from '../dist/server/index.js';

const localDir='.local-data';
const mediaDir=join(localDir,'media');
await mkdir(mediaDir,{recursive:true});
const db=new DatabaseSync(join(localDir,'portfolio.sqlite'));
db.exec(await readFile('drizzle/0000_portfolio.sql','utf8'));
const DB={prepare(sql){return {first:async()=>db.prepare(sql).get(),bind(...args){return{run:async()=>({meta:{changes:db.prepare(sql).run(...args).changes}})}}}}};
const validKey=k=>/^[a-f0-9-]{36}\.(png|jpg|webp|gif)$/.test(k);
const MEDIA={
 async put(k,bytes,opts){if(!validKey(k))throw new Error('Invalid media key');await writeFile(join(mediaDir,k),Buffer.from(bytes));await writeFile(join(mediaDir,k+'.json'),JSON.stringify(opts.httpMetadata));},
 async get(k){if(!validKey(k))return null;try{return{body:await readFile(join(mediaDir,k)),httpMetadata:JSON.parse(await readFile(join(mediaDir,k+'.json'),'utf8'))}}catch(e){if(e.code==='ENOENT')return null;throw e}}
};
const env={DB,MEDIA,PORTFOLIO_OWNER_EMAIL:'local-owner@example.test',CF_ACCESS_AUD:'local-development'};
const portArg=process.argv.indexOf('--port');
const port=Number(process.env.PORT||(portArg>=0?process.argv[portArg+1]:4173));
if(!Number.isInteger(port)||port<1024||port>65535)throw new Error('Invalid local port.');
const server=http.createServer(async(req,res)=>{
 try{
  const host=req.headers.host;
  if(!['localhost:'+port,'127.0.0.1:'+port].includes(host)){res.writeHead(403);res.end('Local development only');return}
  const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>6*1024*1024){res.writeHead(413);res.end();return}chunks.push(chunk)}
  const headers=new Headers();for(const [k,v] of Object.entries(req.headers))if(v!==undefined)headers.set(k,Array.isArray(v)?v.join(', '):v);
  // Simulate Access only inside this separate loopback-only Node adapter.
  const ctx={access:{aud:env.CF_ACCESS_AUD,getIdentity:async()=>({email:env.PORTFOLIO_OWNER_EMAIL})}};
  const method=req.method;const response=await worker.fetch(new Request('http://'+host+req.url,{method,headers,...(['GET','HEAD'].includes(method)?{}:{body:Buffer.concat(chunks)})}),env,ctx);
  res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
 }catch(e){console.error(e.message);res.writeHead(500);res.end('Development preview error')}
});
server.listen(port,'127.0.0.1',()=>console.log('NexDev Studio local: http://localhost:'+port+' or http://127.0.0.1:'+port+'\nAdmin: http://127.0.0.1:'+port+'/admin\nLocal data: '+localDir+' (not connected to the hosted portfolio)'));
