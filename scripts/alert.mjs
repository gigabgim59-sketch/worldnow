// 긴급 속보 감시: 여러 매체의 최신 제목만 훑어, 서로 다른 매체 3곳 이상이 같은 사건을 '일어난 일'로 보도하면 알린다.
//   a(긴급)  = 전쟁 개시·공습, 정상 사망·쿠데타, 대형 참사, 핵실험·계엄 → ntfy 알림 + 화면 '속보' 칸
//   b(주요)  = 휴전 성립·붕괴, 정상 사임·탄핵, 증시 급락, 큰 지진, 북한 미사일 → 화면 '속보' 칸에만
// AI를 쓰지 않는다(비용 0). 이미 계속되던 사건은 지난 기록(baseline)과 견주어 거른다.
import fs from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { googleBatch } from './news-lib.mjs';
const root=new URL('../',import.meta.url),HOUR=3600000,WINDOW=3*HOUR,QUORUM=+(process.env.ALERT_QUORUM||3),QUIET=72*HOUR;
const read=async p=>{try{return JSON.parse(await fs.readFile(new URL(p,root),'utf8'));}catch{return null;}};

// 장소: [열쇠, 영어, 한국어]
const PLACES=[
  ['미국','(?:the )?(?:U\\.?S\\.?A?|United States|America)','미국|美'],['쿠바','Cuba|Havana','쿠바'],['이란','Iran|Tehran','이란|테헤란'],['이스라엘','Israel|Tel Aviv','이스라엘'],
  ['가자','Gaza','가자'],['레바논','Lebanon|Beirut|Hezbollah','레바논|베이루트|헤즈볼라'],['시리아','Syria|Damascus','시리아'],['예멘','Yemen|Houthis?','예멘|후티'],['이라크','Iraq|Baghdad','이라크'],
  ['사우디','Saudi(?: Arabia)?','사우디'],['쿠웨이트','Kuwait','쿠웨이트'],['카타르','Qatar|Doha','카타르'],['UAE','UAE|Emirates|Dubai|Abu Dhabi','UAE|아랍에미리트|두바이'],['바레인','Bahrain','바레인'],['튀르키예','Turkey|T(?:ü|u)rkiye|Istanbul','튀르키예|터키'],
  ['우크라이나','Ukraine|Kyiv|Odes+a','우크라이나|우크라|키이우|오데사'],['러시아','Russia|Moscow','러시아|모스크바'],['폴란드','Poland|Warsaw','폴란드'],['발트3국','Estonia|Latvia|Lithuania','에스토니아|라트비아|리투아니아'],['벨라루스','Belarus','벨라루스'],
  ['중국','China|Beijing','중국|베이징'],['대만','Taiwan|Taipei','대만'],['일본','Japan|Tokyo','일본|도쿄'],['북한','North Korea|Pyongyang','북한|평양'],['한국','South Korea|Seoul','한국|서울|국내'],['필리핀','Philippines|Manila','필리핀'],
  ['인도','India|Delhi|Mumbai','인도(?!네시아|주의)'],['파키스탄','Pakistan|Islamabad','파키스탄'],['아프가니스탄','Afghanistan|Kabul','아프가니스탄|아프간'],['인도네시아','Indonesia|Jakarta','인도네시아'],['미얀마','Myanmar','미얀마'],['태국','Thailand|Bangkok','태국'],['캄보디아','Cambodia','캄보디아'],['베트남','Vietnam','베트남'],
  ['영국','Britain|United Kingdom|UK|London','영국|런던'],['프랑스','France|Paris','프랑스|파리'],['독일','Germany|Berlin','독일|베를린'],['이탈리아','Italy|Rome','이탈리아'],['스페인','Spain|Madrid','스페인'],['그린란드','Greenland','그린란드'],
  ['베네수엘라','Venezuela|Caracas','베네수엘라'],['멕시코','Mexico','멕시코'],['콜롬비아','Colombia|Bogot(?:a|á)','콜롬비아'],['브라질','Brazil','브라질'],['아이티','Haiti','아이티'],
  ['이집트','Egypt|Cairo','이집트'],['수단','Sudan','수단'],['나이지리아','Nigeria','나이지리아'],['에티오피아','Ethiopia','에티오피아'],['콩고','Congo','콩고'],['칠레','Chile','칠레'],['페루','Peru','페루'],['차드','Chad','차드'],['케냐','Kenya','케냐'],['소말리아','Somalia','소말리아'],['말리','Mali|Bamako','말리'],['니제르','Niger','니제르'],['모로코','Morocco','모로코'],['리비아','Libya','리비아'],['요르단','Jordan','요르단'],['방글라데시','Bangladesh','방글라데시'],['스리랑카','Sri Lanka','스리랑카'],['네덜란드','Netherlands','네덜란드'],['그리스','Greece','그리스'],['루마니아','Romania','루마니아'],['파나마','Panama','파나마'],['에콰도르','Ecuador','에콰도르'],['네팔','Nepal','네팔'],['스위스','Switzerland|Swiss','스위스'],['캐나다','Canada','캐나다'],['호주','Australia|Sydney','호주|시드니']
].map(([k,en,ko])=>({k,en:new RegExp('(?<![\\w-])(?:'+en+")(?![\\w])",'i'),ens:en,kos:ko,ko:new RegExp(ko)}));
// 전망·주장·해설·회고는 '일어난 일'이 아니다.
const MAYBE=/\b(could|may|might|would|will|should|if|fears?|feared|possible|possibly|potential|threat(?:s|ens?|ened)?|warns? (?:of|against)|warn(?:ing|s|ed)?|what to know|key moments|stories of|mourns?|braces?|prepar\w+|plans?|planned|plot|looms?|consider\w*|weigh\w*|mulls?|vows?|urges?|calls? for|risk|scenario|drills?|exercises?|simulat\w*|avert\w*|foiled|thwart\w*|what if|how|why|explained|explainer|analysis|opinion|podcast|years? (?:ago|after|since)|anniversary|remember\w*|history|trial|sentenced|convicted|alleged\w*|den(?:y|ies|ied)|film|movie|novel|review|talks?|considers|before|ahead of|aftermath|\d+(?:st|nd|rd|th) day|day \d+|weeks? after|months? after|since (?:the|us|war)|claims?|expects?|dismiss\w*|accus\w+|inevitable|ended in|apparently)\b|\?/i;
const MAYBE_KO=/우려|가능성|검토|경고|대비|준비|계획|위협|시사|예고|훈련|전망|만약|하면|할까|될까|나설까|촉구|주년|년 전|추모|재판|선고|혐의|의혹|부인|영화|드라마|사설|칼럼|기고|분석|이유|\?|막아|저지|모의|시나리오|협상|이후|여파|후폭풍|영향|에도|전말|불가피|항복|탓에|때문에|받나/;

const first=(t,re)=>{let best=null;for(const p of PLACES){const m=re(p).exec(t);if(m&&(!best||m.index<best.i))best={k:p.k,i:m.index};}return best?.k;};
const S='(?:\\w+[- ]){0,3}?';
// 공격받은 곳을 찾는다 ("US strikes Cuba" → 쿠바, 규탄하는 나라가 아니라)
const TARGET=PLACES.map(p=>{const E='(?:'+p.ens+')(?![\\w])';return [p.k,new RegExp('\\b(?:(?:strikes?|airstrikes?|attacks?|offensive|assault|raids?|bombing|bombardment|invasion|(?:military|ground) (?:operation|action|campaign)|war) (?:on|in|against|inside|of|across)|strikes|struck|bombs|bombed|attacks|attacked|invades|invaded|hits|pounds|declares? war (?:on|against)) '+S+E,'i')];});
const TARGET_KO=PLACES.map(p=>[p.k,new RegExp('(?:'+p.kos+')(?:에 대한|에서|에|를|을|의| 본토| 수도)?\\s*(?:\\S{1,8}\\s){0,2}?(?:전격\\s*|기습\\s*|대규모\\s*)?(?:공습|폭격|침공|공격(?!적)|타격|군사\\s?작전|선전포고)')]);
// '공격·타격·hits'는 비유로도 쓰이므로 군사 낱말이 함께 있어야 한다. 미국이 대상이면 본토 공격만.
const ARMS=/air ?strike|\bstrikes? (?:on|in|against|inside)|\bstrikes\b|struck|missile|drone|bomb|troops|\bjets?\b|\bforces\b|military|\barmy\b|\bnavy\b|invasion|invade|declares? war|offensive on|launch(?:es|ed) (?:an? |major |surprise )*attack|air raid/i;
const ARMS_KO=/공습|폭격|침공|미사일|드론|무인기|전투기|F-?\d\d|미군|군사|무력|핵시설|기지|선전포고|軍/;
const HOME=/soil|mainland|homeland|pearl harbor|본토/i;
const JOINT=/(美|미국|미)\s*[·ㆍ,]\s*이스라엘/; // '美·이스라엘 공격'의 이스라엘은 공격한 쪽
const pick=(L,A,t)=>A.test(t)?L.find(([k,r])=>r.test(t)&&(k!=='미국'||HOME.test(t)))?.[0]:undefined;
const target=t=>pick(TARGET,ARMS,t),targetKo=t=>{if(!ARMS_KO.test(t))return undefined;const J=JOINT.test(t),L=TARGET_KO.map(([k,r])=>[k,r.exec(t)?.index??-1]).filter(([k,i])=>i>=0&&(k!=='미국'||HOME.test(t)));
  const hit=L.filter(([k])=>!(J&&k==='이스라엘')).sort((x,y)=>y[1]-x[1])[0]?.[0];return hit||(J&&L.length?PLACES.find(p=>!['미국','이스라엘'].includes(p.k)&&p.ko.test(t))?.k:undefined);}; // 우리말은 동사에 가장 가까운 나라가 대상
// 이미 전쟁이 이어지는 곳: 그날그날의 공습은 알리지 않는다. 전면전·지상전 확대만 긴급, 매체 6곳 이상이면 화면에만.
const ONGOING=new Set(['우크라이나','러시아','가자','레바논','시리아','예멘','이란','이스라엘','이라크','쿠웨이트','바레인','UAE','사우디','카타르','리비아','수단']);
const ESCALATE=/ground (?:invasion|offensive|troops)|full-?scale|invades|nuclear (?:weapon|bomb|strike)|declares? war|지상군|지상전|전면전|전면 침공|핵무기|선전포고/i;
// 전쟁 중인 곳이라도 멈췄던 공습이 다시 시작되거나 대규모로 새로 시작되면 긴급. 일상적 교전과 구별하려고 이란이 대상이거나, 미국이 공격했거나, '대규모'일 때만.
const RESUME=/(공습|폭격|공격|타격|군사\s?작전)\S*\s*(?:전격\s*)?재개|재공습|재공격|resum(?:es?|ed|ing) (?:\S+ ){0,3}?(?:strikes|attacks|bombing|war)|(?:strikes|attacks|bombing) (?:on \S+ )?resumed?\b|renewed (?:\S+ )?(?:strikes|attacks|bombing)/i;
const MAJOR=/(대규모|합동|전역)\S*\s*(?:\S+\s)?(공습|폭격|공격)\S*\s*(개시|시작|단행|감행)|(?:launch(?:es|ed)?|begins?|began|starts?|started|unleash(?:es|ed)?) (?:\S+ ){0,2}?(?:new|major|massive|joint|fresh|large-scale|sweeping) (?:\S+ ){0,2}?(?:strikes|attacks?|bombing|offensive|assault)/i;
const USA=/미국|미군|(?:^|[^가-힣])미(?=[·ㆍ,\s])|美|\bU\.?S\.?\b|United States|\bTrump\b|트럼프/,BIG=/대규모|massive|large-scale|major/i;
const again=(p,t)=>!/재개\s*(?:시|할|하면|여부|론|설|명분|임박|안)(?![가-힣]*(?:작|했))/.test(t)&&(RESUME.test(t)||MAJOR.test(t))&&(p==='이란'||USA.test(t)||BIG.test(t)&&RESUME.test(t));
const war=(p,t)=>ONGOING.has(p)&&!ESCALATE.test(t)&&again(p,t)?{level:'a',type:RESUME.test(t)?'공습 재개':'대규모 공습',place:p}:({level:ONGOING.has(p)&&!ESCALATE.test(t)?'b':'a',type:'공습·전쟁',place:p,...(ONGOING.has(p)&&!ESCALATE.test(t)?{need:6}:{})});
// 지도자 사건의 나라: 공격한 쪽이 아니라 당한 지도자의 나라("이스라엘, 이란 최고지도자 암살 시도" → 이란)
const WHO=[[/하메네이|khamenei/i,'이란'],[/김정은|kim jong un/i,'북한'],[/시진핑|xi jinping/i,'중국'],[/푸틴|putin/i,'러시아'],[/트럼프|trump/i,'미국'],[/네타냐후|netanyahu/i,'이스라엘'],[/젤렌스키|zelensk/i,'우크라이나']];
const victim=(t,ko)=>{for(const p of PLACES)if(new RegExp(ko?'(?:'+p.kos+')(?:의)?\\s*(?:새\\s|신임\\s)?(?:대통령|총리|최고지도자|국왕)':"(?<![\\w-])(?:"+p.ens+")(?:'s?)? (?:\\w+ )?(?:president|prime minister|supreme leader|king|queen|chancellor)\\b|(?:president|prime minister|supreme leader|king|queen|chancellor) of (?:"+p.ens+")(?!\\w)",'i').test(t))return p.k;return WHO.find(([r])=>r.test(t))?.[1];};
const LEADER='(?:president|prime minister|premier|supreme leader|king|queen|pope|chancellor|kim jong un|xi jinping|putin|trump|khamenei|zelensk\\w+|netanyahu)';
const dead=t=>{let m=/(?:at least |over |more than |some )?(\d[\d,]*)\+?\s+(?:people |others |\w+ )?(?:are |were )?(?:dead|killed|feared dead|die\b|died)|(?:kills?|killed|killing|death toll (?:\w+ ){0,3}?(?:to|at|hits|passes|tops)) (?:at least |more than |over |nearly |some )?(\d[\d,]*)/i.exec(t);
  if(m)return +(m[1]||m[2]).replace(/,/g,'');
  if(/\b(?:dozens|scores) (?:dead|killed|die)|kill(?:s|ed) (?:dozens|scores)/i.test(t))return 50;if(/hundreds (?:dead|killed|die|feared dead)|kill(?:s|ed) hundreds/i.test(t))return 200;
  m=/(?:최소|사망자?|숨진 사람)?\s*(\d[\d,]*)(천|만)?\s*여?명\s*(?:이상\s*)?(?:이\s*)?(?:사망|숨져|숨졌|참변|희생)|사망자?\s*(?:최소\s*)?(\d[\d,]*)(천|만)?\s*여?명/.exec(t);
  if(m)return +(m[1]||m[3]).replace(/,/g,'')*({천:1e3,만:1e4}[m[2]||m[4]]||1);return 0;};

// 제목 하나 → {level,type,place} 또는 null
const MEMO=new Map();
export function classify(title){if(!MEMO.has(title))MEMO.set(title,judge(title));return MEMO.get(title);}
function judge(title){
  const t=title.replace(/[‘’]/g,"'").replace(/[“”]/g,'"'),ko=/[가-힣]/.test(t);
  if((ko?MAYBE_KO:MAYBE).test(t))return null;
  const P=()=>ko?first(t,p=>p.ko):first(t,p=>p.en),e=(level,type,place)=>place?{level,type,place}:null;
  if(ko){
    if(/핵실험/.test(t)&&/북한|강행|실시|감행/.test(t))return e('a','핵실험',P());
    if(/(비상)?계엄\s*(령)?\s*(을\s*)?(선포|발령)/.test(t))return e('a','계엄',P());
    if(/쿠데타/.test(t)&&/발생|장악|선언|축출|성공|일으/.test(t))return e('a','쿠데타',P());
    if(/(대통령|총리|최고지도자|국왕|교황|김정은|시진핑|푸틴|트럼프|네타냐후|하메네이)\s*(피격|암살|사망|서거|별세|선종)/.test(t)&&!/전\s?(대통령|총리)|부총리|부대통령|장관/.test(t))return e('a',/(암살|피격)\s*(시도|미수|기도|모면)/.test(t)?'지도자 암살 시도':'지도자 유고',victim(t,true)||P()||'세계');
    const n=dead(t);if(n>=100&&!/전쟁|가자|누적|올해|지난해|연간|매년|이란|우크라/.test(t))return e('a','대형 참사',P()||'세계');
    const w=targetKo(t);if(w&&!/사이버|해킹|규탄|비판|비난|반발|성명/.test(t))return war(w,t);
    if(/휴전/.test(t)&&/합의|발효|타결|파기|붕괴|종료/.test(t))return e('b',/trade|무역/i.test(t)?'무역 휴전':'휴전',P());
    if(/(대통령|총리)\S*\s*(전격\s*)?(사임|사퇴|탄핵|체포|구속)/.test(t)&&!/전\s?(대통령|총리)|부대통령/.test(t))return e('b','지도자 교체',P());
    if(/서킷브레이커|(코스피|나스닥|뉴욕증시|다우|닛케이|증시)\s*(\S+\s)?(폭락|대폭락)/.test(t))return e('b','증시 급락',P()||'세계');
    const g=/규모\s*(\d\.\d)/.exec(t);if(g&&+g[1]>=6.5&&/지진/.test(t))return e(+g[1]>=7.8?'a':'b','지진',P());
    if(/북한/.test(t)&&/(탄도)?미사일|ICBM/.test(t)&&/발사/.test(t))return e('b','북한 미사일','북한');
    return null;
  }
  if(/nuclear test/i.test(t)&&/conduct|carr(?:y|ies|ied) out|detonat/i.test(t))return e('a','핵실험',P());
  if(/(?:declares?|declared|imposes?|imposed) martial law/i.test(t))return e('a','계엄',P());
  if(/\bcoup\b/i.test(t)&&/seize|oust|overthrow|soldiers|army|military|announce|takes? power|toppl/i.test(t))return e('a','쿠데타',P());
  if(new RegExp(LEADER+"(?: \\w+){0,2} (?:is dead\\b|dies\\b|has died\\b|(?:is |was )?killed\\b|assassinated\\b|(?:is |was )?shot\\b(?! down))|(?:assassinat(?:ed|ion of)|death of) (?:\\w+ ){0,3}"+LEADER,'i').test(t)&&!/\bformer\b|\bex-|vice president|deputy|mourn|policeman|officer|detective|aide|killed by|in strike/i.test(t))return e('a','지도자 유고',victim(t,false)||P()||'세계');
  const n=dead(t);if(n>=100&&!/\bwar\b|gaza|this year|last year|so far|total|iran|ukrain|annual|every year/i.test(t))return e('a','대형 참사',P()||'세계');
  const w=target(t);if(w&&!/cyber|hack|boat|vessel|tanker|drug|narco|condemn|critici|react|stock|oil|market|shares|shark|knife|knif|stabb|subway|school|church|synagogue|mosque|tariff|trade|verbal|labou?r|nurses|doctors|rail|union|workers|hunger|earthquake|quake|storm|typhoon|hurricane|cyclone|heat ?wave|flood|cold|snow|series|record|minister hits|bear\b|dog\b/i.test(t))return war(w,t);
  if(/ceasefire|truce/i.test(t)&&/takes? effect|agree[ds]?|reached|collapses?|ends?\b|expires?|signed/i.test(t))return e('b',/trade|무역/i.test(t)?'무역 휴전':'휴전',P());
  if(/(?:president|prime minister|\bPM\b)/i.test(t)&&/\b(?:resigns?|steps down|impeached|ousted|arrested)\b/i.test(t)&&!/\bformer\b|\bex-|vice president|deputy/i.test(t))return e('b','지도자 교체',P());
  if(/circuit breaker|(?:stocks?|markets?|nasdaq|dow|s&p 500|nikkei|kospi)\b.{0,25}\b(?:crash(?:es|ed)?|plunge[sd]?|meltdown)/i.test(t))return e('b','증시 급락',P()||'세계');
  const g=/magnitude[- ](\d\.\d)|(\d\.\d)[- ]magnitude/i.exec(t);if(g&&+(g[1]||g[2])>=6.5)return e(+(g[1]||g[2])>=7.8?'a':'b','지진',P());
  if(/north korea/i.test(t)&&/(?:fires?|fired|launch(?:es|ed)?|test-?fire[sd]?)\b.*(?:missile|icbm)/i.test(t))return e('b','북한 미사일','북한');
  return null;
}
const id=e=>(e.type==='대규모 공습'?'공습 재개':e.type)+'|'+e.place; // 같은 공습이 '재개'와 '대규모'로 두 번 울리지 않게 한 열쇠로
// 최근 3시간의 제목에서 사건을 찾는다. baseline(지난 3일)에서 이미 여러 매체가 다루던 사건은 '계속되는 일'로 보고 뺀다.
export function detect(items,baseline,now=Date.now()){
  const ev=new Map(),old=new Map();
  for(const a of baseline){const d=+new Date(a.date);if(d>now-WINDOW||d<now-QUIET)continue;const e=classify(a.title);if(e){const k=id(e);if(!old.has(k))old.set(k,new Set());old.get(k).add(a.outlet);}}
  for(const a of items){const d=+new Date(a.date);if(d>now||d<=now-WINDOW)continue;const e=classify(a.title);if(!e)continue;const k=id(e);
    if(!ev.has(k))ev.set(k,{key:k,level:'b',type:e.type,place:e.place,items:[],a:new Set(),need:0});const v=ev.get(k);v.need=Math.max(v.need,e.need||0);if(e.level==='a'){v.a.add(a.outlet);if(v.a.size>=QUORUM)v.level='a';}if(!v.items.some(x=>x.outlet===a.outlet))v.items.push(a);}
  return [...ev.values()].filter(v=>(v.level==='a'||v.items.length>=(v.need||QUORUM))&&(old.get(v.key)?.size||0)<2);
}

// ── 수집 ──
const unx=s=>s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/&#x([0-9a-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16))).replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(+n)).replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&');
const tag=(x,t)=>unx((x.match(new RegExp('<'+t+'(?:\\s[^>]*)?>([\\s\\S]*?)</'+t+'>','i'))||[])[1]||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const G='https://news.google.com/rss/',EN='hl=en-US&gl=US&ceid=US:en',KO='hl=ko&gl=KR&ceid=KR:ko';
const FEEDS=[
  [null,G+'headlines/section/topic/WORLD?'+EN],[null,G+'headlines/section/topic/WORLD?'+KO],[null,G+'?'+EN],[null,G+'?'+KO],
  [null,G+'search?q='+encodeURIComponent('[속보] when:3h')+'&'+KO],[null,G+'search?q='+encodeURIComponent('breaking news (strike OR attack OR killed OR earthquake OR coup) when:3h')+'&'+EN],
  ['BBC','https://feeds.bbci.co.uk/news/world/rss.xml'],['The New York Times','https://rss.nytimes.com/services/xml/rss/nyt/World.xml'],['The Guardian','https://www.theguardian.com/world/rss'],
  ['Al Jazeera','https://www.aljazeera.com/xml/rss/all.xml'],['연합뉴스','https://www.yna.co.kr/rss/news.xml'],['조선일보','https://www.chosun.com/arc/outboundfeeds/rss/category/international/?outputType=xml']
];
const canon=n=>n.replace(/^The /i,'').replace(/\s*(?:News|\.com|\.co\.kr)$/i,'').replace(/^(?:BBC).*/i,'BBC').trim().toLowerCase();
export function parse(xml,name){const out=[];for(const m of xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/g)){const x=m[1];let title=unx(tag(x,'title')),src=name||tag(x,'source');
  if(!name&&src&&title.endsWith(' - '+src))title=title.slice(0,-src.length-3);const url=tag(x,'link'),d=new Date(tag(x,'pubDate')||tag(x,'dc:date'));
  if(src&&title&&/^https:\/\//.test(url)&&!isNaN(d))out.push({outlet:canon(src),name:src,title,url,date:d.toISOString()});}return out;}
async function collect(){const seen=new Set(),out=[];let good=0;
  await Promise.all(FEEDS.map(async([n,u])=>{try{const r=await fetch(u,{headers:{'user-agent':'WorldNewsDesk/1.0'},signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('HTTP '+r.status);const L=parse(await r.text(),n);good+=L.length>0;console.log((n||'google')+' '+L.length);for(const a of L){const k=a.outlet+a.title;if(!seen.has(k)){seen.add(k);out.push(a);}}}catch(e){console.log((n||u.slice(0,70))+': '+e.message);}}));
  if(!good)throw Error('모든 수집 실패');return out;}

// ── 알림 ──
const SITE='https://gigabgim59-sketch.github.io/worldnow/';
async function sent(topic){try{const r=await fetch('https://ntfy.sh/'+topic+'/json?poll=1&since=12h',{signal:AbortSignal.timeout(10000)});if(!r.ok)return '';return await r.text();}catch{return '';}}
async function push(topic,v){const r=await fetch('https://ntfy.sh/',{method:'POST',signal:AbortSignal.timeout(15000),headers:{'content-type':'application/json'},
  body:JSON.stringify({topic,title:'[긴급] '+v.place+' · '+v.type,message:v.headline+'\n('+v.outlets.join(', ')+' 등 '+v.count+'곳 보도)',priority:5,tags:['rotating_light'],click:v.links[0]?.url||SITE})});if(!r.ok)throw Error('ntfy HTTP '+r.status);}
async function main(){
  const topic=process.env.NTFY_TOPIC||'',now=Date.now(),items=await collect();
  const H=(await read('public/data/history.json'))?.items||[],state=await read('public/data/breaking.json')||{items:[]};
  // 지난 3일 동안 본 사건 제목: 브리핑용 기록 + 이 감시가 직접 본 것(.cache). 계속되는 전쟁이 새 사건으로 잡히지 않게 한다.
  const mine=((await read('.cache/alert-seen.json'))||[]).filter(a=>now-new Date(a.date)<QUIET),known=new Set(mine.map(a=>a.outlet+a.title));
  const found=detect(items,[...H.map(a=>({outlet:a.source,title:a.title,date:a.date})),...mine,...items],now);
  for(const a of items)if(classify(a.title)&&!known.has(a.outlet+a.title))mine.push({outlet:a.outlet,title:a.title,date:a.date});
  await fs.mkdir(new URL('.cache/',root),{recursive:true});await fs.writeFile(new URL('.cache/alert-seen.json',root),JSON.stringify(mine));
  let changed=false;const already=topic&&found.some(v=>v.level==='a')?await sent(topic):'';
  for(const v of found){
    let o=state.items.find(x=>x.key===v.key&&now-new Date(x.firstAt)<QUIET);
    if(!o){
      const ko=v.items.find(a=>/[가-힣]/.test(a.title)),head=ko?ko.title:(await googleBatch([v.items[0].title]))?.[0]||v.items[0].title;
      o={key:v.key,level:v.level,type:v.type,place:v.place,headline:head.replace(/^\s*[\[【(]?속보[\]】)]?\s*/,''),outlets:v.items.slice(0,3).map(a=>a.name),count:v.items.length,links:v.items.slice(0,5).map(a=>({name:a.name,title:a.title,url:a.url})),firstAt:new Date(now).toISOString()};
      state.items.unshift(o);changed=true;console.log('새 사건 '+JSON.stringify(o));
    }else if(v.level==='a'&&o.level!=='a'){o.level='a';changed=true;}
    if(o.level==='a'&&!o.pushedAt&&topic&&now-new Date(o.firstAt)<6*HOUR){
      if(!already.includes('[긴급] '+o.place+' · '+o.type))try{await push(topic,o);}catch(e){console.warn('::warning::알림 실패, 다음 실행 때 다시 시도: '+e.message);continue;}
      o.pushedAt=new Date().toISOString();changed=true;}
  }
  const keep=state.items.filter(x=>now-new Date(x.firstAt)<QUIET);if(keep.length!==state.items.length)changed=true;
  // 30일 기록: 다음 날 브리핑 맨 앞 '어제 속보'가 읽는다
  const log=(await read('public/data/breaking-log.json'))?.items||[],LK=x=>x.key+x.firstAt,all=new Map([...log,...state.items].map(x=>[LK(x),x]));
  const L30=[...all.values()].filter(x=>now-new Date(x.firstAt)<30*24*HOUR).sort((a,b)=>a.firstAt<b.firstAt?1:-1);
  if(JSON.stringify(L30)!==JSON.stringify(log))await fs.writeFile(new URL('public/data/breaking-log.json',root),JSON.stringify({items:L30},null,1));
  state.items=keep;
  if(changed){state.updated=new Date(now).toISOString();await fs.writeFile(new URL('public/data/breaking.json',root),JSON.stringify(state,null,1));}
  console.log('제목 '+items.length+'개 · 사건 '+found.length+'건'+(topic?'':' · 알림 주소(NTFY_TOPIC) 없음'));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
