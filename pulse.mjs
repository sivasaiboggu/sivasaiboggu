import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';

const day = 86400000, offset = 19800000;
const period = now => {
  const start = Math.floor((now + offset)/day)*day - offset;
  const iso = t => new Date(t).toISOString().slice(0,19)+'Z';
  return {date:iso(start+offset).slice(0,10),range:iso(start)+'..'+iso(start+day-1000)};
};
function render(n,date) {
  const label = n===1 ? '1 commit' : n+' commits';
  const response = n===0 ? 'Quiet so far.' : n===1 ? 'First one in!' : n<5 ? 'Nice start!' : n<15 ? 'On a roll!' : n<30 ? 'Good pace!' : n<50 ? 'Not bad!' : 'What a day!';
  const stamp = new Date(date+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1040 166" width="1040" height="166" data-count="${n}" data-date="${date}" role="img" aria-labelledby="title">
<title id="title">Today, ${stamp} IST · ${label} on public default branches. ${response}</title>
<style>
text{font-family:Arial,Helvetica,sans-serif}
#bot{animation:bob 3s infinite ease-in-out}
#eyes{transform-origin:94px 78px;animation:blink 4s infinite}
#spark{animation:pulse 1.6s alternate infinite}
@keyframes bob{50%{transform:translateY(-6px)}}
@keyframes blink{0%,42%,48%,100%{transform:scaleY(1)}45%{transform:scaleY(.1)}}
@keyframes pulse{to{opacity:.25}}
@media(prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
<rect width="1040" height="166" rx="22" fill="#0d1834"/>
<ellipse cx="94" cy="136" rx="34" ry="5" fill="#06112a"/>
<g id="bot">
 <path d="M94 54V34M51 78v10m86-10v10" stroke="#7eaaff" stroke-linecap="round" stroke-width="10"/>
 <circle cx="94" cy="31" r="7" fill="#85f4d6" id="spark"/>
 <rect x="54" y="46" width="80" height="68" rx="24" fill="#e8f6ff"/>
 <rect x="63" y="57" width="62" height="43" rx="16" fill="#2355ed"/>
 <path id="eyes" d="M82 73v10m24-10v10" stroke="#fff" stroke-linecap="round" stroke-width="7"/>
 <path d="M78 114h32l5 7H73Z" fill="#81a4ff"/>
</g>
<path d="M185 69l-16 12 16 12" fill="#1e3156"/><rect x="184" y="23" width="823" height="120" rx="20" fill="#1e3156"/>
<text x="214" y="64" font-size="21" fill="#afc3ef" letter-spacing=".8">PUBLIC COMMITS  ·  ${stamp.toUpperCase()}  ·  IST</text>
<text x="212" y="113" font-size="38" letter-spacing="-1" font-weight="bold" fill="#fff">${label} today. <tspan fill="#88f3cf">${response}</tspan></text>
<g stroke="#89b6ff" stroke-width="5" stroke-linecap="round" fill="none"><path d="M912 53v56m0-19q44 0 44-28"/><circle fill="#1e3156" cx="912" cy="55" r="8"/><circle fill="#1e3156" cx="912" cy="109" r="8"/><circle fill="#1e3156" cx="956" cy="55" r="8"/></g>
</svg>`;
}
async function api(path,options={},missing=false){
  const res = await fetch('https://api.github.com/'+path,{...options,headers:{Authorization:'Bearer '+process.env.GH_TOKEN,Accept:'application/vnd.github+json','User-Agent':'sivasaiboggu-pulse','Content-Type':'application/json'}});
  if (missing && res.status===404) return null;
  if(!res.ok) throw Error(path.split('?')[0]+' returned '+res.status+' '+(await res.json()).message);
  return res.json();
}
async function update(){
 const {date,range}=period(Date.now());
 const q='author:sivasaiboggu is:public author-date:'+range;
 const r=await api('search/commits?per_page=1&q='+encodeURIComponent(q));
 if (!Number.isSafeInteger(r.total_count)||r.incomplete_results||r.total_count<0) throw Error('GitHub search incomplete');
 console.log(date+' IST — '+r.total_count+' public commits');
 const branch='pulse-data', root='repos/sivasaiboggu/sivasaiboggu/';
 const file=root+'contents/today.svg';
 const ref=await api(root+'git/ref/heads/'+branch,{},true);
 if(!ref)await api(root+'git/refs',{method:'POST',body:JSON.stringify({ref:'refs/heads/'+branch,sha:process.env.GITHUB_SHA})});
 const last=await api(file+'?ref='+branch,{},true);
 const svg=render(r.total_count,date);
 if(last && Buffer.from(last.content,'base64').toString()===svg)return;
 if(period(Date.now()).date!==date)throw Error('Midnight rollover, retry on the next run');
 await api(file,{method:'PUT',body:JSON.stringify({branch,sha:last?.sha,message:'Refresh public commit count for '+date+' IST',content:Buffer.from(svg).toString('base64')})});
}
if(process.argv.includes('--test')){
 assert.equal(period(Date.parse('2026-12-24T18:29:59Z')).date,'2026-12-24');
 assert.equal(period(Date.parse('2026-12-24T18:30:00Z')).range,'2026-12-24T18:30:00Z..2026-12-25T18:29:59Z');
 assert.match(render(1,'2026-12-25'),/1 commit today/);
 assert.match(render(31,'2026-12-25'),/Not bad!/);
 assert.match(render(0,'2026-12-25'),/Quiet so far/);
 writeFileSync('example.svg',render(31,'2026-12-25'));
 console.log('Commit bot tests passed');
}else await update();

