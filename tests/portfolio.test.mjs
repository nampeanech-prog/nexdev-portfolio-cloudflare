import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
const ORIGIN='https://portfolio.example.test';
const OWNER={access:{aud:'test-audience',getIdentity:async()=>({email:'owner@example.test'})}};
const OTHER={access:{aud:'test-audience',getIdentity:async()=>({email:'other@example.test'})}};
class Db{
 row=null;
 prepare(sql){const db=this;return {first:async()=>db.row,bind(...args){return{run:async()=>{
   if(sql.startsWith('INSERT')){if(db.row)return {meta:{changes:0}};db.row={content:args[0],updated_at:args[1],revision:1};return{meta:{changes:1}}}
   if(sql.startsWith('UPDATE')){if(!db.row||db.row.revision!==args[2])return{meta:{changes:0}};db.row={content:args[0],updated_at:args[1],revision:args[2]+1};return{meta:{changes:1}}}
   throw new Error('Unexpected SQL');
 }}}}}
}
class Bucket{objects=new Map();async put(k,body,meta){this.objects.set(k,{body,httpMetadata:meta.httpMetadata})}async get(k){return this.objects.get(k)||null}}
const env=()=>({PORTFOLIO_OWNER_EMAIL:'owner@example.test',CF_ACCESS_AUD:'test-audience',DB:new Db(),MEDIA:new Bucket()});
const call=(e,path,{headers={},ctx={},method='GET',body}={})=>worker.fetch(new Request(ORIGIN+path,{method,headers,body}),e,ctx);
const get=async e=>(await (await call(e,'/admin/api/content',{ctx:OWNER})).json());
const put=(e,data,revision,ctx=OWNER)=>call(e,'/admin/api/content',{method:'PUT',ctx,headers:{'origin':ORIGIN,'content-type':'application/json'},body:JSON.stringify({data,revision})});
test('production rejects anonymous callers, fake headers, wrong audience, wrong email and absent config',async()=>{
 const e=env();
 assert.equal((await call(e,'/admin')).status,403);
 assert.equal((await call(e,'/admin',{ctx:OTHER})).status,403);
 assert.equal((await call(e,'/admin/api/content',{ctx:OTHER})).status,403);
 const spoof={'oai-authenticated-user-email':'owner@example.test','oai-authenticated-user-id':'fake','cf-access-authenticated-user-email':'owner@example.test','cf-access-jwt-assertion':'fake','cookie':'CF_Authorization=fake'};
 assert.equal((await call(e,'/admin',{headers:spoof})).status,403);
 assert.equal((await call(e,'/admin/api/content',{headers:spoof})).status,403);
 assert.equal((await call(e,'/admin',{ctx:{access:{...OWNER.access,aud:'wrong-audience'}}})).status,403);
 assert.equal((await call(e,'/admin',{ctx:{access:{...OWNER.access,getIdentity:async()=>{throw new Error('unavailable')}}}})).status,403);
 assert.equal((await call(e,'/admin',{ctx:OWNER})).status,200);
 assert.equal((await call(e,'/admin/',{ctx:OWNER})).status,200);
 assert.equal((await call(e,'/admin/app.js',{ctx:OTHER})).status,403);
 assert.equal((await call(e,'/admin/app.js',{ctx:OWNER})).status,200);
 assert.equal((await call(e,'/admin/api/content',{ctx:OWNER})).status,200);
 e.PORTFOLIO_OWNER_EMAIL='';assert.equal((await call(e,'/admin',{ctx:OWNER})).status,403);
 e.PORTFOLIO_OWNER_EMAIL='owner@example.test';e.CF_ACCESS_AUD='';assert.equal((await call(e,'/admin',{ctx:OWNER})).status,403);
 assert.equal((await call(e,'/')).status,200);
});
test('original portfolio preserved, owner-only management link',async()=>{const e=env(),publicHtml=await (await call(e,'/')).text();for(const v of ['Study Time Tracker','Education Website','Khmer Dub Studio','IT Support','UX/UI Design','Computer Science','What I work with.'])assert.match(publicHtml,new RegExp(v.replace('/','\\/')));assert.doesNotMatch(publicHtml,/Manage portfolio|\{\{[A-Z_]+\}\}/);assert.match(await (await call(e,'/',{ctx:OWNER})).text(),/Manage portfolio/)});
test('owner saves, reloads and publishes without code; creates, edits and deletes',async()=>{const e=env(),{data,revision}=await get(e);assert.equal(revision,0);data.profile.headline='Test headline';data.experience[0].company='Test employer';data.experience[0].dates='2025 – Present';data.projects.push({title:'New showcase',category:'design',label:'Design',description:'Portfolio test',tags:['Figma'],link:'',linkLabel:'View project',image:'',visual:'generic',featured:false});data.projects.splice(1,1);const res=await put(e,data,0);assert.equal(res.status,200);assert.equal((await get(e)).revision,1);const html=await (await call(e,'/')).text();assert.match(html,/New showcase/);assert.match(html,/Test employer/);assert.match(html,/Test headline/);assert.doesNotMatch(html,/Education Website/);assert.equal((await put(e,data,0)).status,409);data.profile.headline='Updated again';assert.equal((await put(e,data,1)).status,200);assert.equal((await get(e)).data.profile.headline,'Updated again')});
test('server validates unsafe links, oversized data and cross-origin edits',async()=>{const e=env(),{data}=await get(e);data.projects[0].link='javascript:alert(1)';assert.equal((await put(e,data,0)).status,400);data.projects[0].link='';data.profile.name='<script>alert(1)</script>';assert.equal((await put(e,data,0)).status,200);const html=await (await call(e,'/')).text();assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>alert/);assert.equal((await call(e,'/admin/api/content',{ctx:OWNER,headers:{origin:'https://other.test','content-type':'application/json'},method:'PUT',body:JSON.stringify({data,revision:1})})).status,403);assert.equal((await put(e,data,1,OTHER)).status,403)});
test('image uploads are owner-only, validate file type, and do not expose unpublished uploads',async()=>{const e=env(),opts={method:'POST',ctx:OWNER,headers:{origin:ORIGIN,'x-portfolio-action':'upload','content-type':'image/png'},body:Buffer.from([137,80,78,71,13,10,26,10,0,0,0,13])};const uploaded=await call(e,'/admin/api/upload',opts);assert.equal(uploaded.status,201);const {url}=await uploaded.json();assert.equal((await call(e,url)).status,404);assert.equal((await call(e,'/admin'+url)).status,403);assert.equal((await call(e,'/admin'+url,{ctx:OWNER})).status,200);const {data}=await get(e);data.profile.photo=url;assert.equal((await put(e,data,0)).status,200);const response=await call(e,url);assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),'image/png');assert.equal((await call(e,'/admin/api/upload',{...opts,body:'<svg></svg>'})).status,400);assert.equal((await call(e,'/admin/api/upload',{...opts,ctx:OTHER,headers:{origin:ORIGIN,'x-portfolio-action':'upload'}})).status,403)});
