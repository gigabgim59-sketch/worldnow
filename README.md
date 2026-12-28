# 세계의 오늘 — GitHub Pages 버전

세계 43개 매체(경제매체 11곳 포함)의 헤드라인을 한 페이지에서 읽습니다.

나라 탭 순서는 전체·미국·중국·한국·일본·러시아·영국·독일·프랑스·중동·인도입니다.  아사히신문(진보)·니혼게이자이신문(경제)·요미우리신문(보수)의 일본어 제목을 기존 수집·번역 방식으로 처리합니다. 브리핑 작성·검사는 `BRIEFING.md`를 따릅니다.

한국은 한겨레·경향신문(진보), 한국경제·매일경제(경제), 조선일보·중앙일보(보수), Reuters·AP·NHK·신화사(외국의 시선)를 묶어 표시합니다. 국내에 한정된 정쟁·사회 이슈는 제외하며, 국제적 파장과 실제 해외 주목을 아침 Claude 검수로 확인한 기사만 브리핑과 원자료에 공개합니다. 첫 승인 전에는 대기 상태이며 다음 승인 전까지 이전 승인본을 유지합니다. `history.json`의 한국 항목은 검수 후보이며 화면 공개 승인이 아닙니다.

화면은 기존 초록색과 브리핑 구성을 유지합니다. 모바일 나라 탭은 6열 두 줄, PC는 한 줄이며, 나라별 본문 폭과 제목 줄바꿈을 다듬었습니다. 공유 버튼은 이슈 하단에 배치하고 기사 갱신 시각과 선택한 브리핑 날짜를 구분합니다.

## 경제·시장, AI 탭

두 탭은 '전체'에서만 보입니다(나라를 고르면 이슈 브리핑과 원자료만 남음). 화면은 `public/market.js`, 자료 수집은 `scripts/extra.mjs`가 맡고 결과는 `public/data/extra.json`에 저장합니다. 이 수집은 브리핑용 수집과 분리되어 있어 실패해도 브리핑에 영향이 없습니다.

- 시세: TradingView 위젯(지연 가능, 키 불필요). 변동률과 변화량이 한 화면에 보입니다. 선물 구역은 CFD 참고가이고, 한국 지수는 미국 상장 ETF(EWY)로 대신합니다.
- 삼성전자·SK하이닉스: TradingView 위젯이 한국거래소 시세를 제공하지 않아, 수집 때마다 Yahoo Finance(실패 시 네이버 증권)에서 받은 원화 값을 기준 시각과 함께 표시합니다. 비공식 접근이라 막힐 수 있습니다.
- 경제 뉴스: Bloomberg·WSJ·CNBC·FT·Economist·한국경제·매일경제·연합인포맥스·니혼게이자이·차이신에서 경제·시장 검색어로 따로 모으고, 제목에 경제 낱말이 있는 기사만 씁니다. 아침 검수는 거치지 않습니다.
- AI 소식: 회사 공식 발표(OpenAI·Anthropic·Google·DeepMind·Meta·Microsoft·NVIDIA, 14일)와 기술 매체(TechCrunch·The Verge·MIT Technology Review·Ars Technica·VentureBeat, 4일). 분야는 제목 키워드로 나눕니다.
- 번역은 브리핑용 수집과 같은 월 한도를 함께 씁니다. 주소 끝에 `#market` 또는 `#ai`를 붙이면 바로 열립니다.

## 긴급 속보

`scripts/alert.mjs`를 `.github/workflows/alert.yml`이 실행합니다. AI 없이 제목 규칙만 씁니다. 서로 다른 매체 3곳 이상이 3시간 안에 같은 사건을 보도하면 `public/data/breaking.json`에 기록하고 '전체' 화면 맨 위에 48시간 표시합니다. 긴급(전쟁 개시·공습, 지도자 유고, 쿠데타·계엄, 100명 이상 참사, 핵실험)만 ntfy로 알립니다. 이미 전쟁 중인 곳의 일상적 공습은 알리지 않고, 매체 6곳 이상이면 화면에만 표시합니다. 같은 사건은 72시간에 한 번만 알립니다. 알림 채널 이름은 저장소 Secret `NTFY_TOPIC`에 둡니다(공개 금지).

## 설치

1. GitHub에 `world-news` 등 새 저장소를 만듭니다. GitHub Free의 Pages는 공개 저장소가 필요합니다.
2. 이 폴더 내용을 저장소 루트에 올립니다. **`.github/workflows/news.yml`도 포함**해야 합니다. 다른 프로젝트를 덮어쓰지 마세요.
3. Settings → Pages → Build and deployment → Source를 **GitHub Actions**로 설정합니다.
4. Actions → Collect news and publish Pages → Run workflow를 실행합니다.
5. 성공한 Deploy 작업에 표시된 Pages 주소를 엽니다.

매시 17분에 수집을 시도합니다. 예약 실행은 지연될 수 있으며, 공개 저장소에 활동이 60일간 없으면 예약 작업이 중단될 수 있습니다. Actions에서 다시 활성화할 수 있습니다. 정확한 실행 시각은 보장하지 않습니다.

## 수집과 장애 처리

브라우저는 외부 RSS 서버 대신 같은 사이트의 미리 생성된 데이터를 읽습니다. 화면을 닫아도 GitHub Actions가 수집합니다. 매체 일부가 실패하면 마지막 성공 기사를 보존하고, 모두 실패하면 새 배포를 중단해 기존 게시본을 유지합니다. 마지막 갱신 시각을 표시합니다. 화면의 새로고침은 게시된 데이터 확인이며 수집 즉시 실행 버튼이 아닙니다.

`public/index.html`을 로컬에서 열어도 동봉된 `data/news.js`의 수집본이 표시됩니다. 자동 갱신에는 Pages와 Actions가 필요합니다.

## 번역

번역 순서: ① **Claude**(저장소 Secrets에 `ANTHROPIC_API_KEY`가 있을 때) ② Google 번역 무료 엔드포인트(키 불필요, 20개씩 묶어 요청) ③ 실패한 제목만 DeepL(키가 있을 때) 또는 MyMemory(일일 4,000자 이내) ④ 그래도 안 되면 원문. 번역 결과는 캐시해 재사용하며 제목만 전달합니다.

Claude 번역은 매체·나라·언어 정보와 `scripts/glossary.json`의 용어집을 함께 보내 헤드라인 문체로 옮기고, 원문 숫자가 번역에 남아 있는지 검사해 통과한 것만 씁니다. 키를 넣은 뒤에는 새 제목부터, 이어서 기존 Google 번역을 실행마다 조금씩 Claude 번역으로 바꿉니다. 바뀐 제목의 이전 번역은 비교용으로 `titleKoAlt`에 남깁니다.

**비용 한도**
- 월 한도: 저장소 Settings → Secrets and variables → Actions → **Variables**의 `CLAUDE_MONTHLY_USD`(기본 2달러). 누적액은 `data/translation-spend.json`에 기록되고, 한도에 닿을 요청은 보내지 않으며 남은 제목은 Google 번역으로 넘어갑니다.
- 실행당 상한: `CLAUDE_MAX_TITLES_PER_RUN`(기본 60개).
- 최종 상한: Claude Console에서 이 사이트 전용 워크스페이스를 만들고 그 워크스페이스의 월 지출 한도를 걸어 두세요. 코드의 계산이 어긋나도 이 한도를 넘지 않습니다.
- 단가 기본값은 Claude Haiku 5.5(100만 토큰당 입력 0.10달러, 출력 0.50달러)입니다. 모델을 바꾸면 Variables의 `CLAUDE_MODEL`, `CLAUDE_PRICE_IN`, `CLAUDE_PRICE_OUT`도 함께 바꾸세요.

## 범위

Google News 검색 RSS에서 최근 3일, 매체당 최대 8개를 수집하고 화면에 최대 5개를 표시합니다. 외부 서버 제한·검색 누락은 여전히 발생할 수 있습니다. 토픽은 제목 키워드 분류이며 국가 전체 의제의 정확한 순위가 아닙니다. 유료 구독을 우회하거나 기사 본문을 복제하지 않습니다.

## 로컬 실행

Node.js 22 이상에서 저장소 루트에서 실행합니다. 별도 패키지 설치는 필요 없습니다.

```sh
node scripts/collect.mjs
node scripts/check.mjs
python3 -m http.server 8000 --directory public
```

브라우저에서 http://localhost:8000/ 을 엽니다.

전체 브리핑은 PC에서 이슈 설명·나라별 주제를 왼쪽, 펼친 사진을 오른쪽에 표시합니다. 모바일은 글 다음 사진 순서입니다. ‘알아둘 만한 소식’은 나라별 주요 이슈 목록 아래에 표시합니다.
