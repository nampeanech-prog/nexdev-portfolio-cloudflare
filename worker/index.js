
const MAX_BODY=200_000,MAX_IMAGE=5*1024*1024;
const CATEGORY={mobile:'Mobile',web:'Web',prototype:'Prototypes',design:'Design',other:'Other'};
const expIcons={support:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 20h8M12 17v3M7 10l3 3 6-6"/></svg>',design:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11M13 13h4m-4 3h4"/></svg>',other:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="4" y="7" width="16" height="13" rx="2"/><path d="M9 7V4h6v3M4 12h16"/></svg>'};
const skillIcons={code:'&lt;/&gt;',mobile:'▯',backend:'▤',design:'✎',support:'⌘',other:'+'};
const esc=(value='')=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const multiline=s=>esc(s).replace(/\n/g,'<br>');
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const bad=(message)=>{const err=new Error(message);err.status=400;throw err};
function str(v,max,required=false){if(typeof v!=='string'||v.length>max)bad('A text field exceeds its allowed length or is invalid.');const s=v.trim();if(required&&!s)bad('Please fill in each required field.');return s}
function list(v,max=20){if(!Array.isArray(v)||v.length>max)bad('Too many entries or invalid list.');return v}
function tags(v){return list(v,24).map(x=>str(x,70,true))}
function enumValue(v,options){if(!options.includes(v))bad('Invalid option.');return v}
const mediaPath=/^\/media\/[a-f0-9-]{36}\.(?:png|jpg|webp|gif)$/;
function hyperlink(v){const s=str(v,1500);if(!s)return '';try{const u=new URL(s);if(!['https:','http:'].includes(u.protocol)||!u.hostname||u.username||u.password)bad('Links must use http or https.');return u.href}catch{bad('Enter a valid http or https URL.')}}
function imageLink(v){const s=str(v,1500);if(!s||mediaPath.test(s))return s;const url=hyperlink(s);if(!url.startsWith('https:'))bad('Images must use HTTPS or an uploaded file.');return url}
function validate(data){
 if(!plain(data)||!plain(data.profile))bad('Invalid portfolio data.');
 const p=data.profile;
 const profile={name:str(p.name,100,true),brand:str(p.brand,50,true),role:str(p.role,100,true),location:str(p.location,100,true),flag:str(p.flag,20),headline:str(p.headline,180,true),intro:str(p.intro,1200,true),aboutTitle:str(p.aboutTitle,180,true),aboutOne:str(p.aboutOne,1800),aboutTwo:str(p.aboutTwo,1800),github:hyperlink(p.github),linkedin:hyperlink(p.linkedin),email:str(p.email,200),photo:imageLink(p.photo),contactText:str(p.contactText,700,true),toolkit:tags(p.toolkit)};
 if(profile.email&&!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(profile.email))bad('Enter a valid email address.');
 const projects=list(data.projects,60).map(x=>{if(!plain(x))bad('Invalid project.');return {title:str(x.title,120,true),category:enumValue(x.category,Object.keys(CATEGORY)),label:str(x.label,100,true),description:str(x.description,2000,true),tags:tags(x.tags),link:hyperlink(x.link),linkLabel:str(x.linkLabel,100,true),image:imageLink(x.image),visual:enumValue(x.visual,['study','education','dubbing','generic']),featured:x.featured===true}});
 const experience=list(data.experience,50).map(x=>{if(!plain(x))bad('Invalid experience.');return {title:str(x.title,150,true),company:str(x.company,150),dates:str(x.dates,100),label:str(x.label,120,true),description:str(x.description,2600,true),tags:tags(x.tags),icon:enumValue(x.icon,Object.keys(expIcons))}});
 const education=list(data.education,25).map(x=>{if(!plain(x))bad('Invalid education.');return {title:str(x.title,150,true),school:str(x.school,180,true),dates:str(x.dates,100),description:str(x.description,1000)}});
 const skills=list(data.skills,30).map(x=>{if(!plain(x))bad('Invalid skill group.');return {title:str(x.title,120,true),tags:tags(x.tags),icon:enumValue(x.icon,Object.keys(skillIcons))}});
 return {profile,projects,experience,education,skills};
}
const defaultContent=validate(DEFAULT);
// Only Cloudflare's verified Access execution context can authenticate an admin.
 // No client-supplied headers, cookies, local flags or password are trusted.
async function isOwner(ctx,env){
 const expected=String(env.PORTFOLIO_OWNER_EMAIL||'').trim().toLowerCase();
 const audience=String(env.CF_ACCESS_AUD||'').trim();
 if(!expected||!audience||!ctx?.access)return false;
 const aud=ctx.access.aud;
 if(!(Array.isArray(aud)?aud.includes(audience):aud===audience))return false;
 try{
  const identity=await ctx.access.getIdentity();
  return typeof identity?.email==='string'&&identity.email.trim().toLowerCase()===expected;
 }catch{return false}
}
const securityHeaders={'x-content-type-options':'nosniff','referrer-policy':'strict-origin-when-cross-origin','content-security-policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' https:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'; form-action 'self'"};
function resp(body,status=200,type='text/html; charset=utf-8',extra={}){return new Response(body,{status,headers:{...securityHeaders,'content-type':type,'cache-control':'no-store',...extra}})}
const json=(obj,status=200)=>resp(JSON.stringify(obj),status,'application/json; charset=utf-8');
const tagsMarkup=(a,klass='tags')=>a.length?'<div class="'+klass+'">'+a.map(t=>'<span>'+esc(t)+'</span>').join('')+'</div>':'';
const external=(url,label,klass='')=>url?'<a '+(klass?'class="'+klass+'" ':'')+'href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>':'';
const genericVisual=title=>'<div class="project-visual generic"><div class="generic-title">'+esc(title)+'</div></div>';
function imageVisual(x){return '<div class="project-visual uploaded"><img src="'+esc(x.image)+'" alt="'+esc(x.title)+' preview" loading="lazy"></div>'}
function projectCard(x){const visual=x.image?imageVisual(x):(own(VISUALS,x.visual)?VISUALS[x.visual]:genericVisual(x.title));return '<article class="project'+(x.featured?' featured':'')+'" data-type="'+esc(x.category)+'">'+visual+'<div class="project-body"><p class="project-type">'+esc(x.label.toUpperCase())+'</p><h3>'+esc(x.title)+'</h3><p>'+multiline(x.description)+'</p>'+tagsMarkup(x.tags)+(x.link?external(x.link,x.linkLabel,'text-link'):'<span class="prototype-note">Source not linked</span>')+'</div></article>'}
function expCard(x){return '<article class="experience-card"><div class="experience-icon'+(x.icon==='design'?' design-icon':'')+'">'+expIcons[x.icon]+'</div><p class="experience-category">'+esc(x.label.toUpperCase())+'</p><h3>'+esc(x.title)+'</h3>'+((x.company||x.dates)?'<p class="experience-meta">'+esc([x.company,x.dates].filter(Boolean).join(' · '))+'</p>':'')+'<p>'+multiline(x.description)+'</p>'+tagsMarkup(x.tags)+'</article>'}
function render(data,admin){
 const p=data.profile, namePieces=p.name.split(/\s+/),name=namePieces.length>1?esc(namePieces.slice(0,-1).join(' '))+'<br class="desktop-br"> '+esc(namePieces.at(-1))+'.':esc(p.name)+'.';
 const initials=namePieces.map(x=>x[0]).slice(0,2).join('').toUpperCase();
 const social=[external(p.github,'GitHub'),external(p.linkedin,'LinkedIn')].filter(Boolean).join('<span>·</span>');
 const contact=[external(p.linkedin,'Connect on LinkedIn','btn primary'),external(p.github,'Find me on GitHub',p.linkedin?'btn secondary':'btn primary'),p.email?'<a class="btn '+(p.github||p.linkedin?'secondary':'primary')+'" href="mailto:'+esc(p.email)+'">Email me</a>':''].filter(Boolean).join('');
 const categories=[...new Set(data.projects.map(x=>x.category))];
 const filterMarkup=data.projects.length?'<div class="filters" role="group" aria-label="Filter projects"><button class="filter active" data-filter="all" aria-pressed="true">All work</button>'+categories.map(c=>'<button class="filter" data-filter="'+esc(c)+'" aria-pressed="false">'+esc(CATEGORY[c])+'</button>').join('')+'</div>':'';
 const fields={
 TITLE:esc(p.brand+' — '+p.name+' | Portfolio'), META:esc(p.intro), HEADER_LINK:external(p.github,'GitHub','header-cta'),
 KICKER:esc('BASED IN '+p.location.toUpperCase()+' · '+p.role.toUpperCase()), NAME:name, HEADLINE:esc(p.headline), INTRO:multiline(p.intro), SOCIAL:social, BRAND:esc(p.brand), CODE_ROLE:esc(p.role), BRAND_LOGO:esc(p.brand.toLowerCase()), BRAND_INITIAL:esc(p.brand[0].toUpperCase()),
 TOOLKIT:p.toolkit.map(t=>'<b>'+esc(t)+'</b>').join(''),PROJECT_FILTERS:filterMarkup,PROJECTS:data.projects.length?data.projects.map(projectCard).join(''):'<div class="empty-state">New projects coming soon.</div>', ALL_PROJECTS:external(p.github,'See all repositories','all-projects'),
 IDENTITY_VISUAL:p.photo?'<img class="identity-photo" src="'+esc(p.photo)+'" alt="'+esc(p.name)+'">':'<div class="identity-monogram">'+esc(initials)+'<span>.</span></div>', FULL_NAME:esc(p.name),ROLE:esc(p.role),LOCATION:esc(p.location),FLAG:esc(p.flag),ABOUT_TITLE:multiline(p.aboutTitle),ABOUT_ONE:multiline(p.aboutOne),ABOUT_TWO:multiline(p.aboutTwo),
 EDUCATION:data.education.map(x=>'<div class="education-line"><div class="edu-icon">⌘</div><div><b>'+esc(x.title)+'</b><span>'+esc([x.school,x.dates].filter(Boolean).join(' · '))+'</span>'+(x.description?'<span class="education-desc">'+multiline(x.description)+'</span>':'')+'</div></div>').join(''),
 EXPERIENCE:data.experience.length?data.experience.map(expCard).join(''):'<div class="empty-state">Experience details coming soon.</div>', MORE_EXPERIENCE:external(p.linkedin,'More about my experience on LinkedIn','all-projects'),SKILLS:data.skills.length?data.skills.map(x=>'<div class="stack-group"><span class="stack-icon">'+skillIcons[x.icon]+'</span><h3>'+esc(x.title)+'</h3>'+tagsMarkup(x.tags,'skill-list')+'</div>').join(''):'<div class="empty-state">Skills coming soon.</div>',CONTACT_TEXT:multiline(p.contactText),CONTACT_LINKS:contact, ADMIN_LINK:admin?'<a class="admin-link" href="/admin">Manage portfolio</a>':''
 };
 return PAGE.replace(/\{\{([A-Z_]+)\}\}/g,(_,k)=>fields[k]??'');
}
async function content(env){if(!env.DB)throw new Error('Database not configured');const row=await env.DB.prepare('SELECT content, revision, updated_at FROM portfolio_content WHERE id = 1').first();return row?{data:validate(JSON.parse(row.content)),revision:row.revision,updatedAt:row.updated_at}:{data:structuredClone(defaultContent),revision:0,updatedAt:null}}
function sameOrigin(req){const requestOrigin=req.headers.get('origin');return requestOrigin===new URL(req.url).origin}
async function save(req,env){
 if(!sameOrigin(req)||!req.headers.get('content-type')?.startsWith('application/json'))return json({error:'Request origin or content type is invalid.'},403);
 if(Number(req.headers.get('content-length')||0)>MAX_BODY)return json({error:'Portfolio content is too large.'},413);
 const raw=await req.text();if(new TextEncoder().encode(raw).length>MAX_BODY)return json({error:'Portfolio content is too large.'},413);
 let input;try{input=JSON.parse(raw)}catch{return json({error:'Invalid JSON.'},400)}
 if(!plain(input)||!Number.isInteger(input.revision)||input.revision<0)return json({error:'Invalid revision.'},400);
 const data=validate(input.data),updatedAt=new Date().toISOString(),encoded=JSON.stringify(data);
 // Ensure the first save and subsequent optimistic updates cannot overwrite another session's changes.
 const result=input.revision===0?await env.DB.prepare('INSERT OR IGNORE INTO portfolio_content (id,content,revision,updated_at) VALUES (1,?,1,?)').bind(encoded,updatedAt).run():await env.DB.prepare('UPDATE portfolio_content SET content=?,revision=revision+1,updated_at=? WHERE id=1 AND revision=?').bind(encoded,updatedAt,input.revision).run();
 if(result.meta?.changes!==1)return json({error:'Another session saved newer content. Export your changes, then reload the dashboard.'},409);
 return json({data,revision:input.revision+1,updatedAt});
}
function detectImage(bytes){const b=new Uint8Array(bytes);if(b.length>=10&&b[0]===0x89&&b[1]===0x50&&b[2]===0x4e&&b[3]===0x47&&b[4]===13&&b[5]===10&&b[6]===26&&b[7]===10)return ['png','image/png'];if(b.length>=10&&b[0]===255&&b[1]===216&&b[2]===255)return ['jpg','image/jpeg'];const t=String.fromCharCode(...b.slice(0,12));if(t.startsWith('GIF87a')||t.startsWith('GIF89a'))return ['gif','image/gif'];if(t.startsWith('RIFF')&&t.slice(8,12)==='WEBP')return ['webp','image/webp'];return null}
async function upload(req,env){
 if(!sameOrigin(req)||req.headers.get('x-portfolio-action')!=='upload')return json({error:'Invalid upload request.'},403);
 if(Number(req.headers.get('content-length')||0)>MAX_IMAGE)return json({error:'Image must be 5 MB or smaller.'},413);
 const bytes=await req.arrayBuffer();if(!bytes.byteLength||bytes.byteLength>MAX_IMAGE)return json({error:'Image must be 5 MB or smaller.'},413);
 const detected=detectImage(bytes);if(!detected)return json({error:'Choose a PNG, JPG, WebP, or GIF image.'},400);
 const [ext,mime]=detected;const key=crypto.randomUUID()+'.'+ext;
 if(!env.MEDIA)throw new Error('Media storage unavailable');await env.MEDIA.put(key,bytes,{httpMetadata:{contentType:mime}});
 return json({url:'/media/'+key},201);
}
async function media(req,env,p,owner){
 if(!mediaPath.test(p)||!env.MEDIA)return resp('Not found',404,'text/plain');
 if(!owner){const {data}=await content(env);if(data.profile.photo!==p&&!data.projects.some(x=>x.image===p))return resp('Not found',404,'text/plain')}
 const obj=await env.MEDIA.get(p.slice(7));if(!obj)return resp('Not found',404,'text/plain');const type=obj.httpMetadata?.contentType||'application/octet-stream';if(!['image/png','image/jpeg','image/webp','image/gif'].includes(type))return resp('Not found',404,'text/plain');return resp(obj.body,200,type);
}
function authPage(){return resp('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Portfolio admin</title><link rel="stylesheet" href="/admin.css"></head><body><main class="auth-panel"><h1>Owner access required</h1><p>Sign in through Cloudflare Access with the authorized owner email. If you are the owner and see this page, verify the Access application, audience and owner email configuration.</p><a class="secondary" href="/">View portfolio</a></main></body></html>',403)}
export default {
 async fetch(req,env,ctx){
  try{
   const p=new URL(req.url).pathname,owner=await isOwner(ctx,env),method=req.method;
   const staticRoutes={'/style.css':[CSS,'text/css; charset=utf-8'],'/script.js':[CLIENT,'application/javascript; charset=utf-8'],'/favicon.svg':[FAVICON,'image/svg+xml'],'/admin.css':[ADMIN_CSS,'text/css; charset=utf-8']};
   if(method==='GET'&&own(staticRoutes,p)){const [body,type]=staticRoutes[p];return resp(body,200,type)}
   if(method==='GET'&&p==='/'){const {data}=await content(env);return resp(render(data,owner))}
   if(method==='GET'&&(p==='/admin'||p==='/admin/'))return owner?resp(ADMIN_PAGE):authPage();
   if(method==='GET'&&p==='/admin/app.js')return owner?resp(ADMIN_JS,200,'application/javascript; charset=utf-8'):resp('Forbidden',403,'text/plain');
   if(p.startsWith('/media/')&&method==='GET')return await media(req,env,p,false);
   if(p.startsWith('/admin/media/')&&method==='GET')return owner?await media(req,env,p.slice(6),true):resp('Forbidden',403,'text/plain');
   if(p.startsWith('/admin/api/')){
    if(!owner)return json({error:'Owner authentication required.'},403);
    if(p==='/admin/api/content'&&method==='GET')return json(await content(env));
    if(p==='/admin/api/content'&&method==='PUT')return await save(req,env);
    if(p==='/admin/api/upload'&&method==='POST')return await upload(req,env);
    return json({error:'Not found'},404);
   }
   return resp('Not found',404,'text/plain');
  }catch(e){if(e.status===400)return json({error:e.message},400);console.error('Portfolio request failed',e.message);return json({error:'The portfolio service is temporarily unavailable.'},503)}
 }
};
