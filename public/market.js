// 「경제·시장」 챕터: 시세는 TradingView 위젯, 뉴스는 수집해 둔 경제 매체 제목.
// index.html의 state·esc·rel을 함께 쓴다. render()가 Market.render()를 부른다.
const Market=(()=>{
  const SECTIONS=[
    ['top','시장 한눈에','',[['FOREXCOM:SPXUSD','S&P 500'],['FX_IDC:USDKRW','원/달러'],['TVC:USOIL','WTI 원유'],['TVC:GOLD','금']]],
    ['stock','주식','해외 상장 ETF·CFD 시세 포함',[['AMEX:EWY','한국 (미국 상장 ETF EWY, 달러)'],['FOREXCOM:SPXUSD','S&P 500'],['FOREXCOM:NSXUSD','나스닥100'],['FOREXCOM:DJI','다우30'],['INDEX:NKY','닛케이225'],['SSE:000001','상하이종합'],['FOREXCOM:EU50','유로스톡스50']]],
    ['raw','원자재','',[['TVC:UKOIL','브렌트유'],['TVC:USOIL','WTI 원유'],['TVC:GOLD','금'],['TVC:SILVER','은'],['CAPITALCOM:NATURALGAS','천연가스'],['CAPITALCOM:COPPER','구리'],['CAPITALCOM:CORN','옥수수'],['CAPITALCOM:WHEAT','밀']]],
    ['fut','선물','거래소 선물이 아닌 CFD 참고가',[['CAPITALCOM:US500','S&P 500 CFD'],['CAPITALCOM:US100','나스닥100 CFD'],['CAPITALCOM:OIL_CRUDE','원유 CFD'],['CAPITALCOM:GOLD','금 CFD']]],
    ['rate','금리·환율','',[['FRED:DGS10','미 국채 10년 (%)'],['FX_IDC:USDKRW','원/달러'],['FX_IDC:JPYKRW','원/엔 (1엔)'],['FX_IDC:CNYKRW','원/위안'],['FX_IDC:USDJPY','엔/달러'],['FX:EURUSD','달러/유로'],['CAPITALCOM:DXY','달러지수']]]
  ];
  // 위에 있는 분류가 먼저다 (「석유 선물」은 선물).
  const CATS=[['선물',/선물(?!\s*(세트|용|하|받))/],['주식',/증시|주가|코스피|코스닥|나스닥|다우|상장|IPO|주식/],['원자재',/유가|원유|금값|구리|원자재|천연가스|OPEC|오펙|석유|희토류|곡물/],['금리·환율',/금리|환율|물가|인플레|국채|엔화|달러화|원화|중앙은행|연준/]];
  const KR={hankyung:'한국경제',mk:'매일경제'};
  let cat='전체',limit=20,built='',kr=[],krAt=0,krLoading=false,krError=false;

  const dark=()=>{const t=document.documentElement.dataset.theme;return t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches;};
  function widget(box,symbols){
    box.innerHTML='<div class="tradingview-widget-container"><div class="tradingview-widget-container__widget"></div>'
      +'<div class="mk-attr">시세 제공: <a href="https://kr.tradingview.com/" target="_blank" rel="noopener nofollow">TradingView</a></div></div>';
    const s=document.createElement('script');
    s.src='https://s3.tradingview.com/external-embedding/embed-widget-market-quotes.js';s.async=true;
    s.textContent=JSON.stringify({width:'100%',height:62+symbols.length*(innerWidth<600?48:38),showSymbolLogo:false,isTransparent:false,colorTheme:dark()?'dark':'light',locale:'kr',
      symbolsGroups:[{name:'시세',symbols:symbols.map(([name,displayName])=>({name,displayName}))}]});
    s.onerror=()=>{box.innerHTML='<div class="none">시세를 불러오지 못했습니다. 연결이나 광고 차단 설정을 확인해 주세요.</div>';};
    box.firstChild.appendChild(s);
  }
  function build(root){
    built=dark()?'dark':'light';
    root.innerHTML='<nav class="mk-nav">'+SECTIONS.map(([id,t])=>'<button data-mk="'+id+'">'+t+'</button>').join('')+'<button data-mk="news">경제 뉴스</button></nav>'
      +'<p class="mk-note">시세는 지연될 수 있고 종목마다 기준 시각이 다릅니다. 투자 권유가 아닌 참고 자료입니다.</p>'
      +SECTIONS.map(([id,t,note])=>'<section id="mk-'+id+'"><h2>'+t+'<small>'+note+'</small></h2><div class="mk-w"></div></section>').join('')
      +'<section id="mk-news"><h2>경제 뉴스<small>경제 매체 · 최근 3일</small></h2><div class="mk-chips"></div><div class="mk-list"></div></section>';
    SECTIONS.forEach(([id,,,symbols])=>widget(root.querySelector('#mk-'+id+' .mk-w'),symbols));
  }
  // 한국 경제지는 원자료 탭에서 아침 검수분만 보이므로, 이 챕터는 수집 기록(history.json)의 경제 제목을 쓴다.
  async function loadKr(){
    if(krLoading||Date.now()-krAt<15*60*1000)return;krLoading=true;
    try{const r=await fetch('data/history.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)throw 0;
      kr=(await r.json()).items.filter(a=>KR[a.source]&&!a.opinion);krError=false;}
    catch{krError=true;}
    krAt=Date.now();krLoading=false;if(state.view==='market')news();
  }
  function items(){
    const world=state.feeds.filter(f=>f.source.economy&&f.source.country!=='kr').flatMap(f=>f.items.filter(a=>!a.opinion).map(a=>({...a,outlet:f.source.name,country:f.source.country})));
    const korea=kr.map(a=>({...a,outlet:KR[a.source]}));
    const seen=new Set(),cut=Date.now()-72*3600000;
    return world.concat(korea).sort((a,b)=>new Date(b.date)-new Date(a.date)).filter(a=>{
      const t=a.titleKo||a.title;if(new Date(a.date)<cut||seen.has(t))return false;seen.add(t);
      a.cat=(CATS.find(([,re])=>re.test(t))||['기타'])[0];return true;});
  }
  function news(){
    const root=document.getElementById('marketUI'),all=items(),list=all.filter(a=>cat==='전체'||a.cat===cat);
    root.querySelector('.mk-chips').innerHTML=['전체',...CATS.map(c=>c[0]),'기타'].map(c=>'<button data-mkcat="'+c+'" class="chip'+(c===cat?' on':'')+'" aria-pressed="'+(c===cat)+'">'+c+'</button>').join('');
    root.querySelector('.mk-list').innerHTML=(krError?'<div class="none">한국 경제 뉴스를 불러오지 못했습니다.</div>':'')
      +(list.length?list.slice(0,limit).map(a=>'<a class="mk-item" href="'+esc(/^https?:/.test(a.url)?a.url:'#')+'" target="_blank" rel="noopener noreferrer"><div dir="auto">'+esc(a.titleKo||a.title)+'</div><small>'
        +esc([a.cat,COUNTRIES[a.country]?.[0],a.outlet,rel(a.date)].filter(Boolean).join(' · '))+'</small></a>').join(''):'<div class="none">'+(state.loading||krLoading?'불러오는 중':'해당 제목이 없습니다.')+'</div>')
      +(list.length>limit?'<button class="mk-more" data-mkmore>더 보기</button>':'');
  }
  function render(){
    const root=document.getElementById('marketUI'),on=state.view==='market';
    root.hidden=!on;document.querySelector('.tabs').hidden=on;
    if(!on)return;
    if(built!==(dark()?'dark':'light'))build(root);
    loadKr();news();
  }
  document.addEventListener('click',e=>{const b=e.target.closest('[data-mk],[data-mkcat],[data-mkmore]');if(!b)return;
    if(b.dataset.mk){document.getElementById('mk-'+b.dataset.mk).scrollIntoView({behavior:'smooth',block:'start'});return;}
    if(b.dataset.mkcat){cat=b.dataset.mkcat;limit=20;}else limit+=20;
    news();});
  return {render,theme:()=>{if(state.view==='market')render();}};
})();
