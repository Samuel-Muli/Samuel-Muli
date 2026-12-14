// Only Node built-ins are needed. Render a public snapshot or fetch it with the workflow token.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, join } from 'node:path';
const DAY = 86400000;
const dateOf = time => new Date(time).toISOString().slice(0, 10);
const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const xml = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const colors = ['#61F1D5','#78B6FF','#C2A4FF','#FFBF7C','#F583AA','#9DD8ED'];
const [teal, blue, violet, gold] = colors;
const dim = '#A2BBD4', white = '#F0F7FF';
const ink = 'Arial, Helvetica, sans-serif', mono = 'Consolas, Liberation Mono, monospace';

const query = `query Profile($login: String!, $after: String, $includeCalendar: Boolean!) {
  user(login:$login) {
    contributionsCollection @include(if:$includeCalendar) {
      contributionCalendar { weeks { contributionDays { date contributionCount } } }
    }
    repositories(first:50, privacy:PUBLIC, ownerAffiliations:[OWNER], after:$after) {
      totalCount
      pageInfo { hasNextPage endCursor }
      nodes { isFork languages(first:50, orderBy:{field:SIZE,direction:DESC}) {
        edges { size node { name } }
      } }
    }
  }
}`;

export async function collect(login, token, request = fetch) {
  if (!token || !login) throw Error('Provide GH_TOKEN and GITHUB_REPOSITORY_OWNER.');
  let after = null, calendar, repos;
  const tally = new Map();
  do {
    const res = await request('https://api.github.com/graphql', {
      method:'POST',
      headers:{'User-Agent':'samuel-profile-refresh', Authorization:'Bearer '+token, 'Content-Type':'application/json'},
      body:JSON.stringify({query, variables:{login, after, includeCalendar:after === null}}),
      signal:AbortSignal.timeout(30000)
    });
    if (!res.ok) throw Error('GitHub returned HTTP '+res.status);
    const response = await res.json();
    if (response.errors?.length || !response.data?.user) {
      throw Error('GitHub could not return full profile data. '+(response.errors?.[0]?.message || ''));
    }
    const user = response.data.user;
    if (after === null) {
      repos = user.repositories.totalCount;
      calendar = user.contributionsCollection.contributionCalendar.weeks.flatMap(w=>w.contributionDays);
    }
    for (const repo of user.repositories.nodes) {
      if (repo.isFork) continue;
      for (const edge of repo.languages.edges) {
        const key = edge.node.name;
        tally.set(key, (tally.get(key) || 0) + edge.size);
      }
    }
    const page = user.repositories.pageInfo;
    if (page.hasNextPage && (!page.endCursor || after === page.endCursor)) throw Error('Missing page cursor.');
    after = page.hasNextPage ? page.endCursor : null;
  } while (after);
  const asOf = dateOf(Date.now());
  const start = dateOf(Date.parse(asOf)-364*DAY);
  const days = calendar.filter(d=>d.date>=start && d.date<=asOf);
  if (new Set(days.map(d=>d.date)).size < 364 || !tally.size || !repos) {
    throw Error('Incomplete response. Keeping the last snapshot.');
  }
  return {asOf, repos, dates:days.filter(d=>d.contributionCount>0).map(d=>d.date),
    total:days.reduce((n,d)=>n+d.contributionCount,0),languages:Object.fromEntries(tally)};
}

export function summarise(s) {
  if (!Number.isInteger(s.repos) || !Number.isInteger(s.total) || s.total < 0 || dateOf(Date.parse(s.asOf))!==s.asOf)
    throw Error('Invalid summary data.');
  const end = Date.parse(s.asOf);
  const dates = [...new Set(s.dates)].filter(x=>Date.parse(x)>end-365*DAY && x<=s.asOf).sort();
  if (dates.length>s.total) throw Error('Invalid contribution data.');
  const d = new Date(end);
  const bars = Array.from({length:12}, (_,i)=>{
    const key = dateOf(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()-11+i,1)).slice(0,7);
    return {month:months[+key.slice(5)-1],value:dates.filter(x=>x.startsWith(key)).length};
  });
  let streak = 0, best = 0, last = 0;
  for (const day of dates) {
    const t = Date.parse(day);
    streak = t-last===DAY ? streak+1 : 1;
    last=t;
    best=Math.max(streak,best);
  }
  if (end-last>DAY) streak=0;
  const pairs = Object.entries(s.languages).filter(([,v])=>v>0 && Number.isFinite(v)).sort((a,b)=>b[1]-a[1]);
  const sum = pairs.reduce((v,e)=>v+e[1],0);
  if (!sum) throw Error('No language data.');
  const denominator = Math.abs(sum - 100) < 0.05 ? 100 : sum;
  const legend = pairs.length>6 ? [...pairs.slice(0,5),['Other',pairs.slice(5).reduce((n,e)=>n+e[1],0)]] : pairs;
  return {bars,streak,best,active:dates.length,shares:legend.map(([label,v])=>[label,v/denominator])};
}

function svg(w,h,label,content,defs='') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="label">
<title id="label">${xml(label)}</title>
<defs><linearGradient id="bg" x2="1" y2=".8"><stop stop-color="#0B182D"/><stop offset="1" stop-color="#10253C"/></linearGradient>
<linearGradient id="bar" x2="0" y2="1"><stop stop-color="#67f3de"/><stop offset="1" stop-color="#357ADF"/></linearGradient>${defs}</defs>
<rect x="1" y="1" width="${w-2}" height="${h-2}" rx="16" fill="url(#bg)" stroke="#28445D"/>${content}</svg>\n`;
}
const label = (x,y,t,size,c=white,weight=400,align='start',family=ink) =>
  `<text x="${x}" y="${y}" font-family="${family}" font-size="${size}" text-anchor="${align}" font-weight="${weight}" fill="${c}">${xml(t)}</text>`;
const line = (d,c,sw=2) => `<path d="${d}" fill="none" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" stroke="${c}"/>`;
const icon = (x,y,path,c) => `<g transform="translate(${x} ${y})">${line(path,c,2)}</g>`;
const star = 'M12 2 15 8.6 22 9.3 17 14.3 18.4 21.4 12 18 5.6 21.4 7 14.3 2 9.3 9 8.6Z';
const flame = 'M13 2C14 8 4 10 5 16Q6 22 12 22Q21 21 19 13L17 8Q16 12 13 12Q16 6 13 2Z';
const cup = 'M6 3H18V8C18 18 6 18 6 8ZM6 5H2Q2 12 7 12M18 5H22Q22 12 17 12M12 16V21M7 21H17';
const calendar = 'M3 5H21V21H3ZM3 10H21M8 3V7M16 3V7M8 15L11 18 16 13';
const folder = 'M2 5H9L12 8H22V20H2ZM2 11H22';
const oneDay = v=>v+' day'+(v===1?'':'s');
const quotes = [
  ['Automate the boring stuff so I can','focus on the interesting stuff.'],
  ['The best way to predict the future','is to create it.'],
  ['If it can be automated,','I will automate it.'],
  ['Build things that are both','functional and beautiful.'],
  ['Always learning,','always building.']
];

export function render(s) {
  const {bars,streak,best,active,shares}=summarise(s);
  const result = {};
  const date = Number(s.asOf.slice(-2))+' '+months[Number(s.asOf.slice(5,7))-1]+' '+s.asOf.slice(0,4);
  const high = Math.max(1,...bars.map(v=>v.value));
  let rows=label(20,32,'Contribution activity',19,white,700)+label(372,31,date,12,dim,400,'end')+
    label(20,77,s.total.toLocaleString('en-US'),36,teal,700)+
    label(372,61,'contributions',15,white,600,'end')+label(372,80,'past 365 days',13,dim,400,'end')+
    line('M20 96H372','#2D445F',1)+label(20,118,'ACTIVE DAYS BY MONTH',12,dim,400,'start',mono);
  bars.forEach(({month,value},i)=>{
    const x=35+i*29.3, height=Math.max(2,52*value/high);
    rows+=`<rect x="${x-8.5}" y="${199-height}" rx="${Math.min(4,height/2)}" width="17" height="${height}" fill="${value?'url(#bar)':'#48627D'}"/>`+
      label(x,192-height,value,11.8,value?white:dim,500,'middle')+label(x,219,month,11.6,dim,400,'middle');
  });
  result['activity']=svg(392,236,s.total+' contributions during the year to '+date+'. '+bars.map(b=>b.month+' '+b.value).join(', ')+' active days.',rows);

  let languages=label(20,32,'Most used languages',19,white,700)+label(20,59,'Share of code by size',14,dim)+
    `<g clip-path="url(#mask)">`;
  let offset=20;
  shares.forEach(([name,f],i)=>{
    const w=f*352;
    languages+=`<rect x="${offset}" y="75" width="${w}" height="17" fill="${colors[i]}"/>`;
    offset+=w;
  });
  languages+='</g>';
  const pct = f=>f<.0001?'<0.01%':(100*f).toFixed(2)+'%';
  shares.forEach(([name,f],i)=>{
    const x=25+i%2*181, y=125+Math.floor(i/2)*36;
    const word = name.length>12?name.slice(0,11)+'…':name;
    languages+=`<circle cx="${x}" cy="${y-5}" r="5" fill="${colors[i]}"/>`+
      label(x+11,y,word,word.length>9?12.5:14,white,500)+label(x+159,y,pct(f),12.5,colors[i],500,'end',mono);
  });
  result['languages']=svg(392,236,shares.map(([k,v])=>k+' '+pct(v)).join(', '),languages,
    '<clipPath id="mask"><rect x="20" y="75" width="352" height="17" rx="8"/></clipPath>');

  const wins=[[flame,'Current streak',oneDay(streak),gold],[cup,'Best streak',oneDay(best),teal],
    [calendar,'Active days',String(active),blue],[folder,'Public repos',String(s.repos),violet]];
  for (const small of [true,false]) {
    let content='';
    const w=small?392:796, h=small?220:126;
    wins.forEach(([symbol,title,score,c],i)=>{
      const x=(i%(small?2:4)+.5)*(small?196:199), y=small?Math.floor(i/2)*108+27:33;
      content+=`<circle cx="${x}" cy="${y}" r="19" fill="${c}" fill-opacity=".09" stroke="${c}" stroke-opacity=".27"/>`+
        icon(x-12,y-12,symbol,c)+label(x,y+45,score,23,white,700,'middle')+label(x,y+66,title,14,dim,500,'middle');
      if (i%(small?2:4)) content+=line(`M${x-(small?98:99.5)} ${y-5}v65`,'#334760',1);
    });
    result[small?'milestones-small':'milestones']=svg(w,h,wins.map(r=>r[1]+' '+r[2]).join(', '),content);
  }
  result['repos']=`<svg xmlns="http://www.w3.org/2000/svg" width="124" height="20" viewBox="0 0 124 20"><title>${s.repos} public repositories</title><rect width="124" height="20" fill="#182B46"/><rect x="88" width="36" height="20" fill="#6751B6"/>${label(44,14,'Public repos',11,white,400,'middle')}${label(106,14,s.repos,11,white,700,'middle')}</svg>\n`;
  // A non-animated contribution calendar for readers who prefer reduced motion.
  const activeDates=new Set(s.dates);
  const lastDay = Date.parse(s.asOf);
  const begin = lastDay - (364 + new Date(lastDay).getUTCDay()) * DAY;
  let grid = '';
  for (let i=0; begin + i*DAY <= lastDay; i++) {
    const date = dateOf(begin + i*DAY);
    if (begin + i*DAY < lastDay - 364 * DAY) continue;
    const x = 29 + 14*Math.floor(i/7), y = 18 + 14*(i%7);
    grid += `<rect x="${x}" y="${y}" rx="2.4" width="11" height="11" fill="${activeDates.has(date) ? teal : '#253E58'}"/>`;
  }
  result.calendar=svg(796,131,'Active days in the past year through '+date,grid);

  const words=quotes[Math.floor(Date.parse(s.asOf)/DAY)%quotes.length];
  for(const small of [true,false]){
    const w = small?392:796,h=small?108:104;
    let body=icon(20,16,star,gold)+label(54,33,'DEV QUOTE',12,teal,500,'start',mono);
    if(small) body+=label(20,61,words[0],17,white,600)+label(20,85,words[1],17,white,600);
    else body+=label(21,77,words.join(' '),20,white,600);
    result[small?'quote-small':'quote']=svg(w,h,words.join(' '),body);
  }
  return result;
}

async function main(){
  const data = process.argv[2] ? JSON.parse(await readFile(process.argv[2],'utf8')) :
    await collect(process.env.GITHUB_REPOSITORY_OWNER,process.env.GH_TOKEN);
  const assets=render(data);
  const folder=fileURLToPath(new URL('../assets/stats/',import.meta.url));
  await mkdir(folder,{recursive:true});
  for(const [name,svgText] of Object.entries(assets)){
    await writeFile(join(folder,name+'.svg'),svgText);
  }
  console.log('Rendered '+Object.keys(assets).length+' SVGs for '+data.asOf+'.');
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) await main();
