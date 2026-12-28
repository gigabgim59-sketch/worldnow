// 「경제·시장」의 경제 뉴스, 「AI」 탭 소식, 한국 개별 주식 시세를 모아 public/data/extra.json에 저장한다.
// 브리핑·원자료용 수집(collect.mjs)과 분리되어 있어, 여기서 실패해도 그쪽에는 영향이 없다.
// 매체별로 실패하면 직전 성공본의 그 매체 기사(기간 안의 것)를 그대로 쓴다.
import fs from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { googleBatch, claudeBatch, numbersOk, norm, similar } from './news-lib.mjs';
const root=new URL('../',import.meta.url);
const read=async p=>{try{return JSON.parse(await fs.readFile(new URL(p,root),'utf8'));}catch{return null;}};
const write=async(p,j)=>fs.writeFile(new URL(p,root),JSON.stringify(j,null,1));
const DAY=86400000,UA={'user-agent':'WorldNewsDesk/1.0'};

const EN='(stocks OR markets OR economy OR inflation OR Fed OR "interest rates" OR oil OR earnings OR bonds OR dollar OR trade)';
const KO='(증시 OR 코스피 OR 환율 OR 금리 OR 수출 OR 물가 OR 실적 OR 유가)';
export const ECON=[
  ['bloomberg','Bloomberg','미국','en','bloomberg.com',EN],
  ['wsj','WSJ','미국','en','wsj.com',EN],
  ['cnbc','CNBC','미국','en','cnbc.com',EN],
  ['ft','Financial Times','영국','en','ft.com',EN],
  ['economist','The Economist','영국','en','economist.com','(economy OR finance OR markets OR business OR trade)'],
  ['hankyung','한국경제','한국','ko','hankyung.com',KO],
  ['mk','매일경제','한국','ko','mk.co.kr',KO],
  ['infomax','연합인포맥스','한국','ko','einfomax.co.kr',KO],
  ['nikkei','니혼게이자이','일본','ja','nikkei.com','(株 OR 円相場 OR 日銀 OR 金利 OR 物価 OR 決算 OR 原油)'],
  ['caixin','차이신','중국','en','caixinglobal.com','(China OR economy OR yuan OR bank OR stocks OR trade)']
].map(([id,name,country,lang,domain,q])=>({id,name,country,lang,domain,q,days:3,max:12}));
export const AI=[
  ['openai','OpenAI','official','openai.com','(OpenAI OR ChatGPT OR introducing)','https://openai.com/news/rss.xml'],
  ['anthropic','Anthropic','official','anthropic.com','(Claude OR Anthropic)'],
  ['google','Google','official','blog.google','(Gemini OR AI)','https://blog.google/technology/ai/rss/'],
  ['deepmind','Google DeepMind','official','deepmind.google','(AI OR Gemini)','https://deepmind.google/blog/rss.xml'],
  ['meta','Meta','official','about.fb.com','(AI OR Llama)','https://about.fb.com/news/feed/'],
  ['microsoft','Microsoft','official','blogs.microsoft.com','(AI OR Copilot)','https://blogs.microsoft.com/feed/'],
  ['nvidia','NVIDIA','official','blogs.nvidia.com','(AI)','https://blogs.nvidia.com/feed/'],
  ['techcrunch','TechCrunch','media','techcrunch.com','(AI OR OpenAI OR Anthropic)','https://techcrunch.com/category/artificial-intelligence/feed/'],
  ['verge','The Verge','media','theverge.com','(AI OR OpenAI OR ChatGPT)','https://www.theverge.com/rss/ai-artificial-intelligence/index.xml'],
  ['mittr','MIT Technology Review','media','technologyreview.com','(AI)','https://www.technologyreview.com/topic/artificial-intelligence/feed'],
  ['ars','Ars Technica','media','arstechnica.com','(AI OR OpenAI)','https://arstechnica.com/ai/feed/'],
  ['venturebeat','VentureBeat','media','venturebeat.com','(AI)','https://venturebeat.com/category/ai/feed/']
].map(([id,name,kind,domain,q,rss])=>({id,name,kind,lang:'en',domain,q,rss,days:kind==='official'?14:4,max:kind==='official'?8:12}));

// 경제 기사 판정: 제목에 시장·경제 낱말이 있어야 한다. 정치·사회·생활 기사는 여기서 빠진다.
const ECON_RE={
  en:/\b(stocks?|shares?|equit(y|ies)|markets?|bonds?|treasur(y|ies)|yields?|econom\w*|inflation|deflation|fed|ecb|boj|pboc|central banks?|interest rates?|rate (cuts?|hikes?)|oil|crude|brent|opec|gold|copper|natural gas|commodit\w*|futures|dollar|euro|yen|yuan|currenc\w*|earnings|profits?|revenue|sales|ipo|merger|acquisition|takeover|bank(s|ing)?|lenders?|funds?|investors?|investment|tariffs?|trade|exports?|imports?|gdp|recession|debt|deficit|budget|tax(es)?|unemployment|wages?|housing|property|chipmakers?|semiconductors?|manufactur\w*|bitcoin|crypto\w*|nasdaq|s&p|dow|nikkei|kospi)\b/i,
  ko:/증시|주가|주식|코스피|코스닥|나스닥|다우|상장|공모|환율|달러|엔화|위안|금리|국채|채권|물가|인플레|연준|한은|한국은행|수출|수입|무역|관세|경기|성장률|GDP|유가|원유|금값|구리|원자재|비트코인|가상자산|실적|영업익|영업이익|매출|투자|펀드|ETF|반도체|은행|부동산|집값|고용|세제|배당|인수|합병/,
  ja:/株|円相場|円安|円高|為替|金利|日銀|物価|インフレ|国債|債券|決算|利益|原油|景気|GDP|貿易|輸出|輸入|関税|投資|市場|上場|買収|FRB|ドル|賃金|銀行|半導体/
};
const DROP=/스포츠|프로야구|축구|연예|아이돌|드라마|운세|포토|\[인사|\[부고|이벤트|horoscope|recipe|crossword|podcast|stock price today|stock quote|share price|サッカー|野球|占い|おくやみ|deals? (of the day|on)|best .* (deals|gifts)|% off\b|promo code|coupon|순매[수도]\s?상위|등 순매[수도]|^\[표\]|매경TEST|適時開示|^final trades|^trade tracker|^market open:|market talk$|^[-–—]|liveability index|pornograph|we['’]?re hiring|now hiring|job (?:opening|description)|^(?:senior|staff|lead) (?:ai )?(?:reporter|writer|editor|engineer)|채용 공고/i;

const AI_WORD=/\bA\.?I\b|artificial intelligence|openai|anthropic|chatgpt|claude|gemini|copilot|\bllms?\b|chatbot|\bagents?\b|agentic|machine learning|neural|nvidia/i;
const unx=s=>s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/&#x([0-9a-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16))).replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(+n)).replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&');
const tag=(x,t)=>unx((x.match(new RegExp('<'+t+'(?:\\s[^>]*)?>([\\s\\S]*?)</'+t+'>','i'))||[])[1]||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
// RSS(<item>)와 Atom(<entry>)을 모두 읽는다.
export function parse(xml,s,viaGoogle){
  const out=[],seen=[];
  for(const m of xml.matchAll(/<(item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/g)){const x=m[2];
    let title=unx(tag(x,'title'));
    if(viaGoogle){const so=x.match(/<source\s+url="([^"]+)"[^>]*>([\s\S]*?)<\/source>/);if(!so)continue;
      try{const h=new URL(unx(so[1])).hostname;if(h!==s.domain&&!h.endsWith('.'+s.domain))continue;}catch{continue;}
      const n=unx(so[2]).trim();if(n&&title.endsWith(' - '+n))title=title.slice(0,-n.length-3).trim();}
    const url=(tag(x,'link')||unx((x.match(/<link[^>]*rel="alternate"[^>]*href="([^"]+)"/)||x.match(/<link[^>]*href="([^"]+)"/)||[])[1]||'')).trim();
    const date=new Date(tag(x,'pubDate')||tag(x,'published')||tag(x,'updated')||tag(x,'dc:date'));
    if(!/^https:\/\//.test(url)||!Number.isFinite(+date)||+date<Date.now()-s.days*DAY||+date>Date.now()+3600000)continue;
    if(title.length<(s.lang==='en'?15:10)||/(?:\.\.|…)$/.test(title)||DROP.test(title))continue;
    if(!s.kind&&!ECON_RE[s.lang].test(title))continue;
    // 회사 전체 소식을 싣는 곳은 AI와 관련된 제목만
    if(['meta','microsoft'].includes(s.id)&&!/\bAI\b|copilot|llama|model|agent|superintelligence|data cent/i.test(title))continue;
    // 구글 뉴스로 찾은 기술 매체 기사는 AI와 무관한 것이 섞인다
    if(s.kind==='media'&&viaGoogle&&!AI_WORD.test(title))continue;
    const k=norm(title);if(!k||seen.some(y=>similar(y,k)))continue;seen.push(k);
    out.push({source:s.id,outlet:s.name,...(s.country?{country:s.country}:{}),...(s.kind?{kind:s.kind}:{}),lang:s.lang,title,url,date:date.toISOString()});}
  return out.sort((a,b)=>b.date.localeCompare(a.date)).slice(0,s.max);
}
async function get(url){const r=await fetch(url,{headers:UA,signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('HTTP '+r.status);return r;}
async function feed(s){
  const [hl,gl]=s.lang==='ko'?['ko','KR']:s.lang==='ja'?['ja','JP']:['en-US','US'],ceid=gl+':'+hl.slice(0,2);
  const g='https://news.google.com/rss/search?'+new URLSearchParams({q:'site:'+s.domain+' '+s.q+' when:'+s.days+'d',hl,gl,ceid});
  for(const [u,via] of [...(s.rss?[[s.rss,false]]:[]),[g,true]]){
    try{const items=parse(await(await get(u)).text(),s,via);if(items.length)return {items,via:via?'google':'rss'};console.log(s.id+(via?' google':' rss')+': 해당 기사 없음');}
    catch(e){console.log(s.id+(via?' google':' rss')+': '+e.message);}}
  return null;
}
// AI 소식 분류: 위에 있는 것이 먼저다.
export const AI_CATS=[
  ['규제·사회',/regulat|lawsuit|\bsu(?:es|ed|ing)\b|court|judge|\blaws?\b|\bbills?\b|legislat|congress|senat|white house|trump|\beu\b|copyright|privacy|\bban(?:s|ned)?\b|polic(?:y|ies)|\bsafety\b|ethic|deepfake|scam|hack|cyber|\battack|child|teen|\bjobs?\b|workers|layoff|school|military|pentagon|government|election|mental health/i],
  ['산업·투자·반도체',/fund(?:ing|raise|s)?\b|\braises?\b|valuation|\bipo\b|invest|billion|million|acqui|merger|\bdeal\b|revenue|profit|\bstock|\bshares|\bmarket\b(?! data)|\bchips?\b|\bgpu|semiconductor|tsmc|data cent|startup|partner|bubble|energy|factory|\bceo\b|founder|\boffice in\b|\brace\b/i],
  ['연구·활용',/research|stud(?:y|ies)\b|scien|physic|benchmark|\bpaper\b|discover|\bmath|protein|\bdrug|medic|health|\bhow\b|using ai|learn|guide|\btips\b|\bways to\b|cryptanaly|cot control|alignment|interpretab/i],
  ['새 모델·제품',/launch|releas|introduc|unveil|announc|debut|\bnew\b|rolls? out|rolling out|available|\bupdat|upgrade|(?:gpt|claude|gemini|llama|copilot|grok|sora|opus|sonnet|gemma|veo|lyria|muse)[- ](?:\w+ )?\d|embeddinggemma|voyager|assistant|\bagents?\b|\bapp\b|browser|open.?(?:source|weight)|preview|safeguards|guardrails/i]
];
export const aiCat=a=>(AI_CATS.find(([,r])=>r.test(a.title))||['그 밖의 소식'])[0];

// 한국거래소 시세(원). 두 곳을 차례로 시도하고, 둘 다 실패하면 직전 값을 그 시각과 함께 유지한다.
const STOCKS=[['005930','삼성전자'],['000660','SK하이닉스']];
const num=x=>typeof x==='number'?x:parseFloat(String(x??'').replace(/,/g,''));
const ok=q=>q.price>0&&Number.isFinite(q.change)&&Number.isFinite(q.pct)&&Math.abs(q.pct)<=31?q:(()=>{throw Error('값 이상 '+JSON.stringify(q));})();
export function yahooQuote(j,code,name){
  const r=j.chart.result[0],m=r.meta,price=num(m.regularMarketPrice),day=t=>new Date(t*1000+9*3600000).toISOString().slice(0,10),last=day(m.regularMarketTime);
  // 직전 거래일 종가 = 마지막 거래일보다 앞선 날짜 중 가장 최근 종가
  const c=r.indicators.quote[0].close,prev=r.timestamp.map((t,i)=>[day(t),c[i]]).filter(([d,v])=>v&&d<last).pop()?.[1];
  return ok({code,name,price,change:Math.round(price-prev),pct:+((price-prev)/prev*100).toFixed(2),at:new Date(m.regularMarketTime*1000).toISOString(),via:'Yahoo Finance'});
}
export function naverQuote(j,code,name){
  const s=/FALL|LOWER/.test(j.compareToPreviousPrice?.name||'')?-1:1;
  return ok({code,name,price:num(j.closePrice),change:s*Math.abs(num(j.compareToPreviousClosePrice)),pct:s*Math.abs(num(j.fluctuationsRatio)),at:new Date(j.localTradedAt).toISOString(),via:'네이버 증권'});
}
async function quote([code,name]){
  for(const [u,f] of [['https://query1.finance.yahoo.com/v8/finance/chart/'+code+'.KS?range=10d&interval=1d',yahooQuote],['https://m.stock.naver.com/api/stock/'+code+'/basic',naverQuote]]){
    try{return f(await(await get(u)).json(),code,name);}catch(e){console.log(name+' '+new URL(u).hostname+': '+e.message);}}
  return null;
}

const bad=ko=>!ko||/정정:|아래는|[가-힣][a-z]{2,}/.test(ko)||/[\u4e00-\u9fff]/.test(ko.replace(/[美中日韓英北獨佛]/g,''))||(ko.match(/[가-힣]/g)||[]).length<4||(ko.match(/[\u3040-\u30FF]/g)||[]).length>=3;
async function translateAll(items,previous){
  const cache=await read('.cache/translations-extra.json')||{},key=a=>a.lang+':'+a.title;
  for(const a of [...(previous?.econ||[]),...(previous?.ai||[])])if(a.titleKo&&a.tr&&!cache[key(a)])cache[key(a)]=[a.titleKo,a.tr];
  for(const a of items){if(a.lang==='ko'){a.titleKo=a.title;continue;}const c=cache[key(a)];if(c&&!bad(c[0]))[a.titleKo,a.tr]=c;}
  // Claude 번역: collect.mjs와 같은 월 한도·누적 기록을 함께 쓴다.
  const env=process.env,LIMIT=Math.max(0,Number(env.CLAUDE_MONTHLY_USD||2)),PER=Math.max(0,Number(env.CLAUDE_MAX_TITLES_PER_RUN||60));
  const PIN=Number(env.CLAUDE_PRICE_IN||0.10)/1e6,POUT=Number(env.CLAUDE_PRICE_OUT||0.50)/1e6,month=new Date().toISOString().slice(0,7);
  let spend=await read('data/translation-spend.json');if(spend?.month!==month)spend={month,usd:0,calls:0,titles:0,inputTokens:0,outputTokens:0};
  if(env.ANTHROPIC_API_KEY&&LIMIT&&PER){
    const glossary=await read('scripts/glossary.json')||{};
    const want=items.filter(a=>a.lang!=='ko'&&a.tr!=='claude').sort((x,y)=>(x.titleKo?1:0)-(y.titleKo?1:0)||y.date.localeCompare(x.date)).slice(0,PER);
    for(let i=0;i<want.length;i+=25){const chunk=want.slice(i,i+25),list=chunk.map((a,id)=>({id,title:a.title,outlet:a.outlet,country:a.country||'미국',lang:a.lang}));
      if(spend.usd+(2500+JSON.stringify(list).length)*PIN+(400+list.length*160)*POUT>LIMIT){console.warn('번역 월 한도 도달');break;}
      try{const {out,usage}=await claudeBatch(list,env,glossary);
        spend.usd=+(spend.usd+(usage.input_tokens||0)*PIN+(usage.output_tokens||0)*POUT).toFixed(6);spend.calls++;spend.inputTokens+=usage.input_tokens||0;spend.outputTokens+=usage.output_tokens||0;
        for(const o of out){const a=chunk[o.id],ko=(o.ko||'').trim();if(!a||bad(ko)||!numbersOk(a.title,ko))continue;a.titleKo=ko;a.tr='claude';cache[key(a)]=[ko,'claude'];spend.titles++;}
      }catch(e){console.warn('Claude 번역 중단: '+e.message);break;}}
    await write('data/translation-spend.json',spend);
  }
  const todo=items.filter(a=>!a.titleKo);
  for(const lang of new Set(todo.map(a=>a.lang))){const L=todo.filter(a=>a.lang===lang);
    for(let i=0;i<L.length;i+=20){const c=L.slice(i,i+20),r=await googleBatch(c.map(a=>a.title));if(!r)break;
      c.forEach((a,n)=>{if(!bad(r[n])){a.titleKo=r[n];a.tr='google';cache[key(a)]=[r[n],'google'];}});}}
  const ks=Object.keys(cache);for(const k of ks.slice(0,Math.max(0,ks.length-2000)))delete cache[k];
  await write('.cache/translations-extra.json',cache);
}
async function main(){
  await fs.mkdir(new URL('.cache/',root),{recursive:true});
  const previous=await read('public/data/extra.json');
  const collect=async(list,k)=>{const res=await Promise.all(list.map(feed)),log={};
    const items=list.flatMap((s,i)=>{if(res[i]){log[s.id]=res[i].via+' '+res[i].items.length;return res[i].items;}
      const old=(previous?.[k]||[]).filter(a=>a.source===s.id&&+new Date(a.date)>Date.now()-s.days*DAY&&(s.id!=='mittr'||AI_WORD.test(a.title)));log[s.id]='실패, 이전 '+old.length;return old;});
    return [items.sort((a,b)=>b.date.localeCompare(a.date)),log];};
  const [econ,econLog]=await collect(ECON,'econ'),[ai,aiLog]=await collect(AI,'ai');
  // 같은 글을 두 곳(예: Google·DeepMind)이 함께 올리면 하나만
  {const seen=[];for(let i=0;i<ai.length;i++){const k=norm(ai[i].title);if(seen.some(y=>similar(y,k)))ai.splice(i--,1);else seen.push(k);}}
  for(const a of ai)a.cat=aiCat(a);
  const quotes=(await Promise.all(STOCKS.map(quote))).map((q,i)=>q||previous?.quotes?.find(o=>o.code===STOCKS[i][0])).filter(Boolean);
  const log={econ:econLog,ai:aiLog};
  if(!Object.values({...econLog,...aiLog}).some(v=>!v.startsWith('실패'))){console.warn('::warning::경제·AI 수집이 모두 실패해 이전 자료를 유지합니다.');return;}
  await translateAll([...econ,...ai],previous);
  await write('public/data/extra.json',{schemaVersion:1,generatedAt:new Date().toISOString(),quotes,econ,ai,log});
  console.log(JSON.stringify({...log,quotes},null,1));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
