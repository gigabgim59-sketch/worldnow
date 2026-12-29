// 「경제·시장」·「AI」 챕터('전체'에서만 보임): 시세는 TradingView 위젯, 뉴스와 한국 주식은 scripts/extra.mjs가 모은 data/extra.json.
// index.html의 state·esc·rel을 함께 쓴다. render()가 Market.render()를 부른다.
const Market=(()=>{
  const SECTIONS=[
    ['top','시장 한눈에','',[['FOREXCOM:SPXUSD','S&P 500'],['FX_IDC:USDKRW','원/달러'],['TVC:USOIL','WTI 원유'],['TVC:GOLD','금'],['BITSTAMP:BTCUSD','비트코인 (달러)']]],
    ['stock','주식','해외 지수는 CFD 시세 포함',[['FOREXCOM:SPXUSD','S&P 500'],['FOREXCOM:NSXUSD','나스닥100'],['FOREXCOM:DJI','다우30'],['INDEX:NKY','닛케이225'],['SSE:000001','상하이종합'],['FOREXCOM:EU50','유로스톡스50']]],
    ['each','개별 주식','한국 2 · 미국 업종 대표주 16',[['NASDAQ:NVDA','엔비디아 · 반도체'],['NASDAQ:MSFT','마이크로소프트 · 소프트웨어'],['NASDAQ:AAPL','애플 · 전자기기'],['NASDAQ:GOOGL','알파벳(구글) · 인터넷'],['NASDAQ:AMZN','아마존 · 유통'],['NASDAQ:TSLA','테슬라 · 자동차'],['NYSE:JPM','JP모건 · 은행'],['NYSE:V','비자 · 결제'],['NYSE:LLY','일라이릴리 · 제약'],['NYSE:UNH','유나이티드헬스 · 의료보험'],['NYSE:XOM','엑슨모빌 · 에너지'],['NYSE:LMT','록히드마틴 · 방산'],['NASDAQ:PLTR','팔란티어 · 방산·AI 소프트웨어'],['NYSE:CAT','캐터필러 · 기계'],['NYSE:KO','코카콜라 · 소비재'],['NYSE:NEE','넥스트에라 · 전력']]],
    ['raw','원자재','',[['TVC:UKOIL','브렌트유'],['TVC:USOIL','WTI 원유'],['TVC:GOLD','금'],['TVC:SILVER','은'],['CAPITALCOM:NATURALGAS','천연가스'],['CAPITALCOM:COPPER','구리'],['CAPITALCOM:CORN','옥수수'],['CAPITALCOM:WHEAT','밀']]],
    ['fut','선물','거래소 선물이 아닌 CFD 참고가',[['CAPITALCOM:US500','S&P 500 CFD'],['CAPITALCOM:US100','나스닥100 CFD'],['CAPITALCOM:OIL_CRUDE','원유 CFD'],['CAPITALCOM:GOLD','금 CFD']]],
    ['rate','금리·환율','',[['FRED:DGS10','미 국채 10년 (%)'],['FX_IDC:USDKRW','원/달러'],['FX_IDC:JPYKRW','원/엔 (1엔)'],['FX_IDC:CNYKRW','원/위안'],['FX_IDC:USDJPY','엔/달러'],['FX:EURUSD','달러/유로'],['CAPITALCOM:DXY','달러지수']]]
  ];
  // 위에 있는 분류가 먼저다 (「석유 선물」은 선물).
  const CATS=[['선물',/선물(?!\s*(세트|용|하|받))/],['주식',/증시|주가|코스피|코스닥|나스닥|다우|상장|IPO|주식/],['원자재',/유가|원유|금값|구리|원자재|천연가스|OPEC|오펙|석유|희토류|곡물/],['금리·환율',/금리|환율|물가|인플레|국채|엔화|달러화|원화|중앙은행|연준/]];
  // 한국 시세는 직접 받은 값으로 표를 그린다. 로고는 네이버 증권·TradingView의 그림을 불러오고, 안 되면 첫 글자를 쓴다.
  const KR={stock:['KS11','KQ11'],each:['005930','000660']};
  const LOGO={KS11:'https://s3-symbol-logo.tradingview.com/country/KR--big.svg',KQ11:'https://s3-symbol-logo.tradingview.com/country/KR--big.svg','005930':'https://ssl.pstatic.net/imgstock/fn/real/logo/stock/Stock005930.svg','000660':'https://ssl.pstatic.net/imgstock/fn/real/logo/stock/Stock000660.svg'};
  const SUB={KS11:'KOSPI',KQ11:'KOSDAQ','005930':'반도체·전자','000660':'반도체'};
  let live=null,liveAt=0;
  const AI_CATS=['새 모델·제품','산업·투자·반도체','규제·사회','연구·활용','그 밖의 소식'];
  let built='',extra=null,exAt=0,exLoading=false,exError=false;
  const F={news:{cat:'전체',limit:20},ai:{cat:'전체',limit:20}};

  const dark=()=>{const t=document.documentElement.dataset.theme;return t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches;};
  function widget(box,symbols){
    box.innerHTML='<div class="tradingview-widget-container"><div class="tradingview-widget-container__widget"></div>'
      +'<div class="mk-attr">시세 제공: <a href="https://kr.tradingview.com/" target="_blank" rel="noopener nofollow">TradingView</a></div></div>';
    const s=document.createElement('script');
    s.src='https://s3.tradingview.com/external-embedding/embed-widget-market-overview.js';s.async=true;
    s.textContent=JSON.stringify({width:'100%',height:44+symbols.length*60,showChart:false,showSymbolLogo:true,showFloatingTooltip:false,isTransparent:false,colorTheme:dark()?'dark':'light',locale:'kr',
      tabs:[{title:'시세',symbols:symbols.map(([s,d])=>({s,d}))}]});
    s.onerror=()=>{box.innerHTML='<div class="none">시세를 불러오지 못했습니다. 연결이나 광고 차단 설정을 확인해 주세요.</div>';};
    box.firstChild.appendChild(s);
  }
  function build(root){
    built=dark()?'dark':'light';
    root.innerHTML='<div class="mk-sw" role="tablist"><button data-mkpane="q" role="tab">시세</button><button data-mkpane="n" role="tab">뉴스</button></div><div class="mk-cols"><div class="mk-q"><nav class="mk-nav">'+SECTIONS.map(([id,t])=>'<button data-mk="'+id+'">'+t+'</button>').join('')+'</nav>'
      +'<p class="mk-note">시세는 지연될 수 있고 종목마다 기준 시각이 다릅니다. 투자 권유가 아닌 참고 자료입니다.</p>'
      +SECTIONS.map(([id,t,note])=>'<section id="mk-'+id+'"><h2>'+t+'<small>'+note+'</small></h2>'+(KR[id]?'<div class="mk-kr" data-kr="'+id+'"></div>':'')+'<div class="mk-w"></div></section>').join('')
      +'</div><section id="mk-news"><h2>경제 뉴스<small>중요도순 · 경제전문지 10곳 · 최근 3일</small></h2><div class="mk-chips"></div><div class="mk-list"></div></section></div>';
    SECTIONS.forEach(([id,,,symbols])=>widget(root.querySelector('#mk-'+id+' .mk-w'),symbols));
  }
  async function loadExtra(){
    if(exLoading||Date.now()-exAt<10*60*1000)return;exLoading=true;
    try{const r=await fetch('data/extra.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)throw 0;extra=await r.json();exError=false;}
    catch{exError=true;}
    exAt=Date.now();exLoading=false;
    if(state.view==='market'){korea();list('news');}else if(state.view==='ai')list('ai');
  }
  // 장중에는 10분마다 갱신되는 live 브랜치 값을, 그 밖에는 정기 수집 값을 쓴다(더 최근 것).
  async function loadLive(){
    if(Date.now()-liveAt<4*60*1000)return;liveAt=Date.now();
    try{const r=await fetch('https://raw.githubusercontent.com/gigabgim59-sketch/worldnow/live/quotes.json?t='+Math.floor(Date.now()/60000),{cache:'no-store'});if(r.ok){live=(await r.json()).quotes;if(state.view==='market')korea();}}catch{}
  }
  // 변동률 → 변화 → 값 순서. 받은 때의 값이므로 기준 시각을 함께 적는다.
  function korea(){
    document.querySelectorAll('#marketUI .mk-kr').forEach(box=>{
      const q=KR[box.dataset.kr].map(c=>[live,extra?.quotes].map(L=>L?.find(x=>x.code===c)).filter(Boolean).sort((a,b)=>b.at.localeCompare(a.at))[0]).filter(Boolean);
      if(!q.length){box.innerHTML='<div class="none">'+(exLoading?'불러오는 중':'한국 시세를 아직 받지 못했습니다.')+'</div>';return;}
      const sg=n=>(n>0?'+':n<0?'−':''),f=(n,x)=>Math.abs(n).toLocaleString('ko-KR',x.index?{minimumFractionDigits:2,maximumFractionDigits:2}:{});
      const at=d=>new Date(d).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
      const html='<table><thead><tr><th>이름</th><th>변동률</th><th>변화</th><th>'+(q[0].index?'값':'값(원)')+'</th></tr></thead><tbody>'+q.map(x=>{const c=x.change>0?'up':x.change<0?'dn':'';
        return '<tr><td><span class="mk-co"><span class="mk-lg">'+esc(x.name[0])+'<img src="'+LOGO[x.code]+'" alt="" loading="lazy" onerror="this.remove()"></span><span>'+esc(x.name)+'<small>'+esc(SUB[x.code]||'')+'</small></span></span></td><td class="'+c+'"><b>'+sg(x.pct)+Math.abs(x.pct).toFixed(2)+'%</b></td><td class="'+c+'">'+sg(x.change)+f(x.change,x)+'</td><td>'+f(x.price,x)+'</td></tr>';}).join('')
        +'</tbody></table><div class="mk-attr">한국거래소 · '+esc(at(q.map(x=>x.at).sort()[0]))+' 기준 · 자료: '+esc([...new Set(q.map(x=>x.via))].join(', '))+'</div>';
      if(box._h!==html){box._h=html;box.innerHTML=html;}
    });
  }
  // ── AI 뉴스 중요도: 여러 매체가 함께 다루는 정도 + 분야 + 큰 사건 낱말 + 주요 회사 + 최신성 (제목만으로 계산) ──
  const COMMON=new Set('the a an and or of to in on for with from by at as is are was be its it this that how why what will can new about into over after more than your our you we ai says say said year years 2026 2027 model models tech company companies using use trump google openai anthropic meta microsoft nvidia gemini claude chatgpt gpt agents agent'.split(' '));
  const BIG=/\b(ban(?:s|ned)?|export|bill|law|sues?|lawsuit|antitrust|acquires?|acquisition|merger|ipo|billion|trillion|layoffs?|breach|hack(?:s|ed|ing)?|shut(?:s|ting)? down|outage|resigns?|fired|steps down|emergency|superintelligence|agi)\b/i;
  const LAUNCH=/\b(introducing|introduces|launch(?:es|ed)?|releas(?:es|ed|ing)|unveils?|announc(?:es|ing)|now available)\b|(?:gpt|claude|opus|sonnet|gemini|llama|grok|veo|lyria|muse)[- ](?:\w+ )?\d/i;
  const MAJOR=/openai|chatgpt|gpt-|anthropic|claude|google|gemini|deepmind|\bmeta\b|microsoft|nvidia|\bxai\b|deepseek|apple|samsung/i;
  const LIGHT=/\b(tips|prompts|ways to|resolutions|year in review|highlights|podcast|i['’]m|i['’]ve|my|in defense of|the year|was the year|how to|guide|gift|what artists|sonnet for|animating)\b/i;
  const words=t=>new Set((t.toLowerCase().match(/[a-z][a-z0-9.-]{2,}/g)||[]).filter(w=>!COMMON.has(w)).map(w=>w.replace(/(?:es|s|ed|ing)$/,'')));
  function rankAI(L){
    const pool=L.map(a=>({o:a.outlet,w:words(a.title),d:+new Date(a.date)}));
    state.feeds.filter(f=>f.source.lang==='en').forEach(f=>f.items.forEach(a=>{if(!a.opinion&&/\bAI\b|chip|openai|anthropic|nvidia|artificial/i.test(a.title))pool.push({o:f.source.name,w:words(a.title),d:+new Date(a.date)});}));
    const W={'새 모델·제품':2,'규제·사회':2,'산업·투자·반도체':2,'연구·활용':1,'그 밖의 소식':0};
    L.forEach(a=>{const w=words(a.title),d=+new Date(a.date),same=new Set([a.outlet]);
      pool.forEach(p=>{let n=0;w.forEach(x=>{if(p.w.has(x))n++;});if(n>=3&&Math.abs(p.d-d)<3*86400000)same.add(p.o);});
      a.cover=same.size;const light=LIGHT.test(a.title),age=Math.max(0,(Date.now()-d)/86400000);
      a.score=Math.min(3,same.size-1)*2+(W[a.cat]||0)+(BIG.test(a.title)?2:0)+(!light&&LAUNCH.test(a.title)?2.5:0)+(MAJOR.test(a.title)||a.kind==='official'?1:0)-(light?3:0)-age*.6;});
    return L.sort((a,b)=>b.score-a.score||b.date.localeCompare(a.date));
  }
  // ── 경제 뉴스 중요도: 함께 다룬 매체 수 + 시장을 움직이는 주제 + 최신성. 인터뷰·칼럼·요약물은 아래로. 비슷한 제목이 몰리지 않게 섞는다 ──
  const HOT=/금리|연준|FOMC|기준금리|중앙은행|일본은행|한국은행|인플레|물가|GDP|성장률|관세|수출통제|수출규제|제재|무역적자|무역전쟁|국채|환율|외환|부도|파산|디폴트|재정|예산/;
  const MOVE=/급락|폭락|급등|폭등|사상 최[고대저]|최고치|최저|최대|붕괴|돌파|쇼크|충격|위기|하락 마감|상승 마감|공습|공격|전쟁|인수|합병|상장|파업/;
  const MARKET=/뉴욕증시|미국 증시|나스닥|다우|S&P|코스피|닛케이|아시아 증시|유가|원유|금값|비트코인|달러/;
  const SOFT=/사설|칼럼|기고|인터뷰|말하다|TODAY|투자위원회|주목할 \d|세계 속보|데일리|한눈에|돌아본|회고|이유$|\?$|교훈|"[^"]{6,}"$|추천|짐 크레이머|클럽/;
  const JOSA=/(으로|에서|에게|까지|부터|보다|처럼|이라|라며|하며|은|는|이|가|을|를|에|의|로|과|와|도|만|서)$/;
  const LOOSE=new Set('미국 중국 한국 일본 트럼프 대통령 시장 투자 투자자 경제 올해 내년 지난해 연말 전망 분석 우려 최대 최고 최저 상승 하락 영향 여파 이후 속 개월 만에 달러 기업 주식 증시 주가 2026년 2027년'.split(' '));
  const kw=t=>new Set((t.replace(/美/g,'미국 ').replace(/中/g,'중국 ').replace(/공격|공습|타격|폭격/g,'공습').replace(/칩/g,'반도체').replace(/원\/달러|원·달러|달러-원/g,'원달러 환율').replace(/엔\/달러|달러-엔|엔화 환율|엔화/g,'엔달러 환율').match(/[가-힣A-Za-z]{2,}/g)||[]).map(w=>w.length>2?w.replace(JOSA,''):w).filter(w=>w.length>1&&!LOOSE.has(w)));
  const near=(a,b)=>{let n=0;a.forEach(w=>{if(b.has(w))n++;});return n>=2;};
  function rankEcon(L){
    L.forEach(a=>{a.w=kw(a.t);});
    L.forEach(a=>{const same=new Set([a.outlet]);L.forEach(b=>{if(b!==a&&near(a.w,b.w))same.add(b.outlet);});a.cover=same.size;
      const h=Math.max(0,(Date.now()-new Date(a.date))/3600000);
      a.score=Math.min(4,same.size-1)*1.5+(HOT.test(a.t)?2:0)+(MOVE.test(a.t)?1.5:0)+(MARKET.test(a.t)?1:0)-(SOFT.test(a.t)||a.outlet==='CNBC'&&a.cover<2&&!HOT.test(a.t)?2.5:0)-h*.09;});
    // 이미 위에 놓은 기사와 같은 사건·같은 낱말일수록 뒤로 민다. 거의 같은 제목은 하나만 남긴다.
    const share=(a,b)=>{let n=0;a.forEach(w=>{if(b.has(w))n++;});return n;};
    const pool=L.sort((a,b)=>b.score-a.score),out=[];
    while(pool.length){let bi=-1,bs=-1e9;for(let i=0;i<pool.length;i++){if(pool[i].score<=bs)break;
        let s=pool[i].score;out.slice(-15).forEach(o=>{const n=share(o.w,pool[i].w);s-=n>=2?2.2:n?1.1:0;});if(s>bs){bs=s;bi=i;}}
      const [x]=pool.splice(bi,1);out.push(x);
      for(let i=pool.length-1;i>=0;i--){const n=share(x.w,pool[i].w);if(n>=3&&n/Math.min(x.w.size,pool[i].w.size)>=.75)pool.splice(i,1);}}
    return out;
  }
  // 휴대폰은 '시세 | 뉴스' 중 하나만, 넓은 화면은 왼쪽 시세·오른쪽 뉴스를 함께 보인다(CSS가 나눔).
  let pane='q';
  function setPane(p){pane=p;const m=document.getElementById('marketUI');m.dataset.pane=p;m.querySelectorAll('[data-mkpane]').forEach(b=>{b.classList.toggle('on',b.dataset.mkpane===p);b.setAttribute('aria-selected',b.dataset.mkpane===p);});}
  // 휴대폰에서 옆으로 밀기: 왼쪽으로 밀면 뉴스, 오른쪽으로 밀면 시세. 바뀌면 새 화면 이름을 돌려준다.
  function swipe(dir){const p=dir>0?'n':'q';if(p===pane||matchMedia('(min-width:1000px)').matches)return '';setPane(p);window.scrollTo({top:0});return p==='n'?'뉴스':'시세';}
  function items(k){
    const seen=new Set(),cut=Date.now()-72*3600000;
    return (extra?.[k==='ai'?'ai':'econ']||[]).filter(a=>{const t=a.titleKo||a.title;if(k==='news'&&new Date(a.date)<cut||seen.has(t))return false;seen.add(t);return true;})
      .map(a=>{const t=a.titleKo||a.title;return {...a,t,cat:k==='ai'?a.cat:(CATS.find(([,re])=>re.test(t))||['기타'])[0]};});
  }
  function list(k){
    const root=document.getElementById(k==='ai'?'ai-news':'mk-news');if(!root)return;
    const f=F[k],all=k==='ai'?rankAI(items(k)):rankEcon(items(k)),L=all.filter(a=>f.cat==='전체'||a.cat===f.cat||(f.cat==='공식 발표'&&a.kind==='official'));
    const cats=k==='ai'?['전체','공식 발표',...AI_CATS.filter(c=>c!=='그 밖의 소식'||all.some(a=>a.cat===c))]:['전체',...CATS.map(c=>c[0]),'기타'];
    root.querySelector('.mk-chips').innerHTML=cats.map(c=>'<button data-mkf="'+k+'" data-mkcat="'+c+'" class="chip'+(c===f.cat?' on':'')+'" aria-pressed="'+(c===f.cat)+'">'+c+'</button>').join('');
    const row=(a,bare)=>'<a class="mk-item" href="'+esc(/^https?:/.test(a.url)?a.url:'#')+'" target="_blank" rel="noopener noreferrer"><div dir="auto">'+esc(a.t)+'</div><small>'
        +(a.kind==='official'?'<b class="mk-off">공식</b>':'')+esc([bare?'':a.cat,a.country,a.outlet,a.cover>1?'관련 보도 '+a.cover+'곳':'',rel(a.date)].filter(Boolean).join(' · '))+'</small></a>';
    const box=root.querySelector('.mk-list'),secs=k==='ai'&&f.cat==='전체'&&L.length>0;box.classList.toggle('ai-secs',secs);
    if(secs){ // AI 전체: 주요 소식 3건 → 분야별 묶음(분야마다 중요한 것부터 4건)
      const used=new Set(),top=[];for(const a of L){if(top.length<3&&!used.has(a.cat)){used.add(a.cat);top.push(a);}} // 서로 다른 분야에서 하나씩
      const rest=L.filter(a=>!top.includes(a));
      box.innerHTML='<div class="ai-sec ai-top"><h3>지금 주요 소식</h3>'+top.map(a=>row(a)).join('')+'</div>'
        +AI_CATS.map(c=>{const all=rest.filter(a=>a.cat===c),n=L.filter(a=>a.cat===c).length,show=c==='그 밖의 소식'?2:4;if(!all.length)return '';
          return '<div class="ai-sec"><h3>'+c+'<span>'+n+'건</span></h3>'+all.slice(0,show).map(a=>row(a,true)).join('')+(n>show?'<button class="mk-more" data-mkf="ai" data-mkcat="'+c+'">'+c+' 전체 보기</button>':'')+'</div>';}).join('');
      return;}
    box.innerHTML=(L.length?L.slice(0,f.limit).map(a=>row(a)).join('')
        :'<div class="none">'+(exLoading?'불러오는 중':exError?'소식을 불러오지 못했습니다.':extra?'해당 소식이 없습니다.':'아직 모은 소식이 없습니다.')+'</div>')
      +(L.length>f.limit?'<button class="mk-more" data-mkf="'+k+'" data-mkmore>더 보기</button>':'');
  }
  function render(){
    const m=document.getElementById('marketUI'),ai=document.getElementById('aiUI'),v=state.view,on=v==='market'||v==='ai';
    m.hidden=v!=='market';ai.hidden=v!=='ai';
    if(!on)return;
    loadExtra();
    if(v==='market'){loadLive();if(built!==(dark()?'dark':'light'))build(m);setPane(pane);korea();list('news');return;}
    if(!ai.firstChild)ai.innerHTML='<section id="ai-news"><h2>AI 뉴스<small>중요도순 · 회사 공식 발표와 해외 기술 매체</small></h2><div class="mk-chips"></div><div class="mk-list"></div></section>';
    list('ai');
  }
  document.addEventListener('click',e=>{const b=e.target.closest('[data-mk],[data-mkcat],[data-mkmore],[data-mkpane]');if(!b)return;
    if(b.dataset.mkpane){setPane(b.dataset.mkpane);window.scrollTo({top:0});return;}
    if(b.dataset.mk){navHold();document.getElementById('mk-'+b.dataset.mk).scrollIntoView({behavior:'smooth',block:'start'});return;}
    const f=F[b.dataset.mkf];if(b.dataset.mkcat){f.cat=b.dataset.mkcat;f.limit=20;}else f.limit+=20;
    list(b.dataset.mkf);if(b.closest('.ai-sec')||b.classList.contains('mk-more')&&b.dataset.mkcat)window.scrollTo({top:0});});
  setInterval(()=>{if(!document.hidden&&state.view==='market')loadLive();},5*60*1000);
  return {render,swipe,refresh:()=>{exAt=0;liveAt=0;render();},theme:()=>{if(state.view==='market')render();}};
})();
