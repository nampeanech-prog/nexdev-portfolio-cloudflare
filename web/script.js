const root = document.documentElement;
const themeButton = document.getElementById('theme');
function theme(value) {
  root.dataset.theme = value;
  themeButton.setAttribute('aria-label', 'Switch to ' + (value === 'dark' ? 'light' : 'dark') + ' theme');
  themeButton.title = themeButton.getAttribute('aria-label');
  themeButton.innerHTML = value === 'dark'
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/></svg>'
    : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M20.5 14A8.7 8.7 0 0 1 10 3.5 8.7 8.7 0 1 0 20.5 14Z"/></svg>';
}
let savedTheme;
try { savedTheme=localStorage.getItem('nexdev-theme'); } catch {}
theme(savedTheme === 'light' ? 'light' : 'dark');
themeButton.addEventListener('click', () => {
  const next=root.dataset.theme==='dark'?'light':'dark';
  theme(next); try {localStorage.setItem('nexdev-theme',next);} catch {}
});
const menu=document.getElementById('menu'),nav=document.getElementById('nav');
function closeNav(){nav.classList.remove('open');menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label','Open menu')}
menu.addEventListener('click',()=>{if(nav.classList.contains('open'))closeNav();else{nav.classList.add('open');menu.setAttribute('aria-expanded','true');menu.setAttribute('aria-label','Close menu')}});
nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',closeNav));
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeNav()});
document.querySelectorAll('.filter').forEach(button=>button.addEventListener('click',()=>{
  const category=button.dataset.filter;
  document.querySelectorAll('.filter').forEach(b=>{const selected=b===button;b.classList.toggle('active',selected);b.setAttribute('aria-pressed',String(selected))});
  document.querySelectorAll('.project').forEach(p=>{p.hidden=category!=='all'&&p.dataset.type!==category});
}));
document.getElementById('year').textContent=new Date().getFullYear();
