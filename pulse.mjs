import assert from 'node:assert/strict';
import { writeFileSync, readFileSync } from 'node:fs';

const day = 86400000, offset = 19800000;
const period = now => {
  const start = Math.floor((now + offset)/day)*day - offset;
  const iso = t => new Date(t).toISOString().slice(0,19)+'Z';
  return {date:iso(start+offset).slice(0,10),range:iso(start)+'..'+iso(start+day-1000)};
};
const bird=readFileSync(new URL('pip.svg',import.meta.url),'utf8').replace(/^<svg[^>]*>/,'').replace('</svg>','');
function grid(days){
 if (!days.length) return '';
 const levels=['NONE','FIRST_QUARTILE','SECOND_QUARTILE','THIRD_QUARTILE','FOURTH_QUARTILE'];
 const colors=['#223656','#236282','#248fa2','#4ad4bf','#9bffda'];
 const n=days.reduce((a,d)=>a+d.contributionCount,0);
 let cells='',prevMonth=-1,prevX=-110;
 days.forEach(({date,contributionCount:count,contributionLevel:level},i)=>{
  const t=new Date(date+'T00:00:00Z'),week=Math.floor(i/7);
  const x=91+week*25.5,y=238+i%7*25.5;
  if(t.getUTCMonth()!==prevMonth && x-prevX>66 && x<952){
    cells+='<text x="'+x+'" y="220">'+t.toLocaleDateString('en-US',{month:'short',timeZone:'UTC'})+'</text>';
    prevX=x;prevMonth=t.getUTCMonth();
  }
  const l=Math.max(0,levels.indexOf(level));
  cells+='<rect x="'+x+'" y="'+y+'" rx="5" width="21" height="21" fill="'+colors[l]+'"><title>'+date+' · '+count+'</title></rect>';
 });
 const labels=['Mon','Wed','Fri'].map((x,i)=>'<text x="36" y="'+(280+i*51)+'">'+x+'</text>').join('');
 const key=colors.map((c,i)=>'<rect x="'+(810+i*25)+'" y="448" width="20" height="20" rx="4" fill="'+c+'"/>').join('');
 return `<g fill="#b9c9ee" font-size="18" id="calendar" data-start="${days[0].date}" data-counts="${days.map(d=>d.contributionCount).join(',')}" data-levels="${days.map(d=>Math.max(0,levels.indexOf(d.contributionLevel))).join('')}">
${labels}${cells}
<text fill="#e6f0ff" x="36" y="467" font-size="25">${n.toLocaleString('en-US')} contributions · 36 GitHub weeks</text>
<text x="754" y="465">Less</text>${key}<text x="944" y="465">More</text>
<g id="trip"><g transform="scale(.27)"><use href="#pip"/></g></g>
</g>`;
}
async function calendar(){
 const query='{ user(login:"sivasaiboggu"){ contributionsCollection { contributionCalendar { weeks { contributionDays { date contributionCount contributionLevel } } } } } }';
 const result=await api('graphql',{method:'POST',body:JSON.stringify({query})});
 const days=result.data?.user?.contributionsCollection?.contributionCalendar?.weeks.slice(-36).flatMap(w=>w.contributionDays);
 if(!days||days.length<246||days.length>252||days.some(d=>!Number.isSafeInteger(d.contributionCount)||!/^\d{4}-\d{2}-\d{2}$/.test(d.date)))throw Error(result.errors?.[0]?.message||'Incomplete contribution calendar');
 return days;
}
function render(n,date,days=[]) {
  const label = n===1 ? '1 commit' : n+' commits';
  const response = n===0 ? 'Quiet so far.' : n===1 ? 'First one in!' : n<5 ? 'Nice start!' : n<15 ? 'On a roll!' : n<30 ? 'Good pace!' : n<50 ? 'Not bad!' : 'What a day!';
  const stamp = new Date(date+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1040 ${days.length?502:166}" width="1040" height="${days.length?502:166}" data-count="${n}" data-date="${date}" role="img" aria-labelledby="title">
<title id="title">Today, ${stamp} IST · ${label} on public default branches. ${response}</title>
<style>
text{font-family:Arial,Helvetica,sans-serif}
#bot{animation:bob 3s infinite ease-in-out}
#trip{animation:route 17s linear infinite;transform:translate(68px,274px)}
@keyframes route{
0%{transform:translate(68px,276px)}
13%{transform:translate(298px,346px)}
25%{transform:translate(520px,228px)}
38%{transform:translate(752px,367px)}
49%{transform:translate(957px,258px)}
60%{transform:translate(762px,225px)}
73%{transform:translate(537px,350px)}
88%{transform:translate(282px,231px)}
100%{transform:translate(68px,276px)}}
@keyframes bob{50%{transform:translateY(-7px)}}
@media(prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
<rect width="1040" height="100%" rx="22" fill="#0d1834"/>
<ellipse cx="94" cy="136" rx="34" ry="5" fill="#06112a"/>
<defs><g id="pip">${bird}</g></defs>
<g id="bot"><g transform="translate(27 23) scale(.66)"><use href="#pip"/></g></g>
<path d="M185 69l-16 12 16 12" fill="#1e3156"/><rect x="184" y="23" width="823" height="120" rx="20" fill="#1e3156"/>
<text x="214" y="64" font-size="21" fill="#afc3ef" letter-spacing=".8">PIPLO  ·  PUBLIC COMMITS  ·  ${stamp.toUpperCase()}  ·  IST</text>
<text x="212" y="113" font-size="38" letter-spacing="-1" font-weight="bold" fill="#fff">${label} today. <tspan fill="#88f3cf">${response}</tspan></text>
<g stroke="#89b6ff" stroke-width="5" stroke-linecap="round" fill="none"><path d="M912 53v56m0-19q44 0 44-28"/><circle fill="#1e3156" cx="912" cy="55" r="8"/><circle fill="#1e3156" cx="912" cy="109" r="8"/><circle fill="#1e3156" cx="956" cy="55" r="8"/></g>
${grid(days)}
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
 const days=await calendar();
 const svg=render(r.total_count,date,days);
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
 const fixture=Array.from({length:249},(_,i)=>({date:new Date(Date.UTC(2026,0,4+i)).toISOString().slice(0,10),contributionCount:i%6,contributionLevel:'FIRST_QUARTILE'}));
 const sample=render(31,'2026-12-25',fixture);
 assert.match(sample,/id="calendar"/);
 assert.equal(sample.match(/<rect x="[^"]+" y="[^"]+" rx="5"/g).length,249);
 writeFileSync('example.svg',sample);
 console.log('Commit bot tests passed');
}else await update();
