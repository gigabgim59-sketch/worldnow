// 한국 지수·주식 시세(원·포인트). TradingView 위젯이 한국거래소 시세를 주지 않아 직접 받는다.
// 야후 → 네이버 순으로 시도하고, 둘 다 실패하면 직전 값을 그 시각과 함께 유지한다.
// 단독 실행(node scripts/quotes.mjs 저장경로): 장중(평일 08:55~16:15)에만 새로 받아 저장한다. 속보 감시가 10분마다 부른다.
import fs from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
export const LIST=[
  {code:'KS11',name:'코스피',index:true,y:'%5EKS11',n:'index/KOSPI'},{code:'KQ11',name:'코스닥',index:true,y:'%5EKQ11',n:'index/KOSDAQ'},
  {code:'005930',name:'삼성전자',y:'005930.KS',n:'stock/005930'},{code:'000660',name:'SK하이닉스',y:'000660.KS',n:'stock/000660'}
];
const num=x=>typeof x==='number'?x:parseFloat(String(x??'').replace(/,/g,''));
// 장 마감(15:30) 뒤에 붙는 자료 시각은 마감 시각으로 적는다.
const shut=t=>{const k=new Date(+new Date(t)+9*3600000),m=k.getUTCHours()*60+k.getUTCMinutes();return m>930?+new Date(t)-(m-930)*60000:t;};
const make=(s,price,change,pct,at,via)=>{const d=s.index?100:1,q={code:s.code,name:s.name,...(s.index?{index:true}:{}),price:Math.round(price*d)/d,change:Math.round(change*d)/d,pct:+pct.toFixed(2),at:new Date(shut(at)).toISOString(),via};
  if(!(q.price>0)||!Number.isFinite(q.change)||!Number.isFinite(q.pct)||Math.abs(q.pct)>31)throw Error('값 이상 '+JSON.stringify(q));return q;};
export function yahooQuote(j,s){
  const r=j.chart.result[0],m=r.meta,price=num(m.regularMarketPrice),day=t=>new Date(t*1000+9*3600000).toISOString().slice(0,10),last=day(m.regularMarketTime);
  // 직전 거래일 종가 = 마지막 거래일보다 앞선 날짜 중 가장 최근 종가
  const c=r.indicators.quote[0].close,prev=r.timestamp.map((t,i)=>[day(t),c[i]]).filter(([d,v])=>v&&d<last).pop()?.[1];
  return make(s,price,price-prev,(price-prev)/prev*100,m.regularMarketTime*1000,'Yahoo Finance');
}
export function naverQuote(j,s){
  const g=/FALL|LOWER/.test(j.compareToPreviousPrice?.name||'')?-1:1;
  return make(s,num(j.closePrice),g*Math.abs(num(j.compareToPreviousClosePrice)),g*Math.abs(num(j.fluctuationsRatio)),j.localTradedAt,'네이버 증권');
}
const Y=(h,s)=>'https://'+h+'.finance.yahoo.com/v8/finance/chart/'+s.y+'?range=10d&interval=1d';
async function one(s,i){
  // 야후가 요청을 잠깐 막으면(429) 다른 주소로 시간을 두고 다시 시도한다.
  const T=[[0,Y('query1',s),yahooQuote],[2000,Y('query2',s),yahooQuote],[6000,Y('query1',s),yahooQuote]];
  // 네이버 주가는 장 마감 뒤 한국거래소 종가와 다른 값이 될 수 있어(2026-12-28 확인) 종목은 장중에만 쓴다. 지수는 언제나 같다.
  const k=new Date(Date.now()+9*3600000),m=k.getUTCHours()*60+k.getUTCMinutes();
  if(s.index||(open()&&m>=540&&m<930))T.push([0,'https://m.stock.naver.com/api/'+s.n+'/basic',naverQuote]);
  for(const [wait,u,f] of T){
    try{await new Promise(r=>setTimeout(r,wait+i*250));const r=await fetch(u,{headers:{'user-agent':'WorldNewsDesk/1.0'},signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('HTTP '+r.status);return f(await r.json(),s);}catch(e){console.log(s.name+' '+new URL(u).hostname+': '+e.message);}}
  return null;
}
export async function quotes(previous){return (await Promise.all(LIST.map(one))).map((q,i)=>q||previous?.find(o=>o.code===LIST[i].code)).filter(Boolean);}
export function open(now=Date.now()){const k=new Date(now+9*3600000),d=k.getUTCDay(),m=k.getUTCHours()*60+k.getUTCMinutes();return d>0&&d<6&&m>=535&&m<=975;}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  if(!open()&&!process.env.FORCE)console.log('장 시간이 아니라 건너뜁니다.');
  else{const q=await quotes();console.log(JSON.stringify(q));if(q.length)await fs.writeFile(process.argv[2],JSON.stringify({updated:new Date().toISOString(),quotes:q}));}
}
