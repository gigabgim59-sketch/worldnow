// 브리핑 날짜 d에 실을 '어제 속보': 앞 브리핑 날 06:30 ~ d 06:30(한국 시간)에 감지된 것. 브리핑이 쉰 날이 있으면 최대 3일까지 거슬러 모은다.
// 화면(public/index.html의 alertsOf)도 같은 규칙을 쓴다.
import fs from 'node:fs';
const root=new URL('../',import.meta.url);
const at=d=>+new Date(d+'T06:30:00+09:00');
export function alertsOf(d,dates,log){const to=at(d),prev=dates.filter(x=>x<d).sort().at(-1),from=Math.max(to-3*86400000,Math.min(prev?at(prev):0,to-86400000));
  return log.filter(x=>{const t=+new Date(x.firstAt);return t>=from&&t<to;}).sort((a,b)=>a.level<b.level?-1:a.level>b.level?1:a.firstAt<b.firstAt?-1:1);}
export function readAlerts(d){const r=p=>JSON.parse(fs.readFileSync(new URL(p,root),'utf8'));try{return alertsOf(d,r('public/briefing/index.json').dates,r('public/data/breaking-log.json').items);}catch{return [];}}
// 브리핑 작성용: node scripts/breaking-window.mjs 2027-01-03
if(process.argv[1]?.endsWith('breaking-window.mjs'))console.log(JSON.stringify(readAlerts(process.argv[2]).map(({key,level,headline,firstAt,outlets,count,links})=>({key,level,headline,firstAt,outlets,count,links:links.map(l=>l.title+' ('+l.name+')')})),null,1));
