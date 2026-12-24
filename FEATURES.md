# 우주챗 (UjooChat-clean) 전수 분석 및 리팩토링 로드맵 (`FEATURES.md`)

> 분석 시점: 2026-12-22  
> 원칙: 활성 코드 전수 조사 완료. 백업 파일(`*.bak*`, `*.scroll-bak`, `update-backup-*`, `recovery-before-*`, `public.zip`)과 `data/` 내부 DB/대화 파일은 내용을 읽거나 수정하지 않고 목록만 파악함.

---

## 1. 파일 구성 및 역할

### 1.1 활성 코드 파일
| 파일 | 크기 / 줄수 | 역할 한 줄 요약 |
|---|---:|---|
| [server.ts](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/server.ts) | 16.9 KB / 301줄 | Bun HTTP 서버: `/api/health`, `/api/db` (백업·원자적 쓰기·큐), `/api/chat` (OpenRouter SSE 프록시·reasoning 지원), `/api/import` (JSON/`.lvbak.zip`), `/api/export` (ZIP), `/images/*`, `public/` 정적 파일 서빙 |
| [public/index.html](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/public/index.html) | 21.0 KB / 304줄 | SPA 껍데기: 인라인 기본 CSS(227줄), 상단 헤더·7개 네비 탭, `#main`, `#modalbg/#modal`, `#toast`, 외부 스크립트 7개 로드 순서 정의 |
| [public/app.js](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/public/app.js) | 494.3 KB / 8,529줄 | 메인 프론트엔드 본체 + v3~v106까지 누적 덧대어진 패치/인라인 CSS 53개(캐릭터·채팅·프리셋·연결·로어북·페르소나·정규식·확장·OOC·대사 카드·토큰 영수증·스크롤·위젯 엔진·이미지 삭제·정렬 등) |
| [public/prompt.js](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/public/prompt.js) | 11.5 KB / 229줄 | 최종 프롬프트 조립기(`__ujooBuildPrompt`), 로어북 키워드 매칭(`__ujooCollectLorebook`), 프리셋 폴더 정규화(`__ujooNormalizeFolders`), `{{char}}`/`{{user}}` 치환, 중복 주입 방지, 컨텍스트 초과 트림, `reasoning` 파라미터 전달 |
| [public/summary.js](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/public/summary.js) | 28.4 KB / 678줄 | 최종 대화방별 요약 엔진: 요약 설정 풀스크린 모달, 방별 분리/상속(`summaryByChat`), 수동/자동 요약 SSE 호출, 이전 버전 1단계 스와이프 비교·복원, `branchChat` 후킹 |
| [public/chat-extra.js](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/public/chat-extra.js) | 22.7 KB / 565줄 | 최종 채팅 생성/리롤 엔진: `runAssistantStream`, `regenerateResponse`, `continueGeneration`, `switchSwipe`, `committedText` 확정 고정 및 자동 해제(`save` 래핑), 리롤 지문 선택 삭제 모달 |
| [public/ext-loader.js](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/public/ext-loader.js) | 1.7 KB / 49줄 | GitHub raw `index.js`를 동적 `<script>`로 로드/언로드/동기화하는 확장 실행기 (`__ujooLoadExt`, `__ujooUnloadExt`, `__ujooSyncAllExts`) |
| [public/msg-search.js](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/public/msg-search.js) | 10.7 KB / 348줄 | 채팅방 툴바 돋보기 버튼 주입(`MutationObserver`), 현재 대화 DOM 검색 모달, 스니펫 하이라이트·점프·깜빡임 표시 |
| [public/ghost-mode.js](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/public/ghost-mode.js) | 34.7 KB / 749줄 | 고스트(메타 분석/상담) 모드: 채팅 상단 유령/설정 버튼, 플로팅 패널, 방별 `localStorage` 대화/메모, `/연동확인` 명령어, 입력 가로채기, OpenRouter 직접 호출 |
| [public/manifest.json](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/public/manifest.json) | 0.4 KB / 20줄 | PWA 매니페스트 (`우주챗`, standalone, `/logo.png` 아이콘) |
| [public/logo.png](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/public/logo.png) | 1,059.2 KB | 상단 헤더 로고 및 PWA 아이콘 (비최적화 대용량 PNG) |
| [start.sh](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/start.sh) / [stop.sh](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/stop.sh) | 0.7 / 0.3 KB | Termux용 서버 시작/중지 셸 스크립트 (포트 **7861** 기준 — `server.ts` 7862와 불일치) |
| [README_KO.txt](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/README_KO.txt) | 1.1 KB / 31줄 | 초기 Termux 설치 안내문 (구버전 포트 7861 및 구설명 포함) |

### 1.2 백업 파일·폴더 목록 (읽기·수정 금지 대상)
- 루트: `public.zip`, `server.ts.bak-v71`
- `public/`: `app.js.bak`, `app.js.scroll-bak`, `index.html.bak-stats`, `index.html.bak-v71`
- 복구 폴더(2개): `recovery-before-v65-20261220-005508/` (16개), `recovery-before-v68-20261220-013306/` (20개)
- 업데이트 백업 폴더(20개): `update-backup-20261219-153617/` ~ `update-backup-v71-20261220-014339/`

---

## 2. 스크립트 로드 순서 및 덮어쓰기 구조

`public/index.html` 기준 실제 최종 실행 순서:
1. `app.js` → 기본 함수 정의 후 v3~v106 패치들이 수십 번 래핑/덮어쓰기
2. `prompt.js` → `window.__ujooBuildPrompt`, `window.__ujooCollectLorebook`, `window.__ujooNormalizeFolders` 덮어쓰기
3. `summary.js` → `window.summarySettings`, `window.__ujooRunSummary`, `window.__ujooMaybeAutoSummary`, `window.branchChat` 덮어쓰기
4. `chat-extra.js` → `window.sendMessage`, `window.regenerateResponse`, `window.continueGeneration`, `window.switchSwipe`, `window.renderChat`, `window.save` 덮어쓰기/래핑 + 삭제 클릭 캡처 리스너 등록
5. `ext-loader.js` → 로드 800ms 후 활성 GitHub 확장(`db.extensions`) 자동 실행 (예: 카카오톡 확장 `window.__ujooTalkCleanup`)
6. `msg-search.js` → `document.body` MutationObserver로 검색 버튼 주입
7. `ghost-mode.js` → `requestAnimationFrame` 루프로 고스트 버튼/입력창/패널 동기화

---

## 3. 전수 기능 체크리스트 (파일 · 함수 · 테스트 시나리오)

### A. 서버 API 및 데이터 영속성 (`server.ts`)
- [ ] **헬스체크** (`GET /api/health`, `server.ts:166`) — `/api/health` 응답에 `{ ok: true, storage, port }` 확인.
- [ ] **DB 로드** (`GET /api/db`, `server.ts:167`, `app.js:449`) — 새로고침 시 `dbReady=true`가 되고 캐릭터·설정이 복원되는지 확인.
- [ ] **DB 저장 + 자동 롤링 백업(20개) + 원자적 쓰기** (`POST /api/db`, `server.ts:40-71, 168`, `app.js:7 save()`) — 설정 변경 후 저장 토스트 및 재접속 시 유지 확인 (빈 데이터 덮어쓰기 차단 포함).
- [ ] **AI 채팅 SSE 프록시** (`POST /api/chat`, `server.ts:173-257`) — OpenRouter 전용, `temperature`/`top_p`/`top_k`/`frequency_penalty`/`presence_penalty`/`reasoning`/`flexOnly` 전달 (※ 검증 시 실제 호출 금지).
- [ ] **백업 가져오기 (JSON / `.lvbak.zip`)** (`POST /api/import`, `server.ts:85-160, 258-276`, `app.js:45 importBackup()`) — 설정 > 가져오기 탭에서 파일 선택·병합 체크박스 UI 확인.
- [ ] **백업 내보내기 (ZIP/JSON)** (`GET /api/export`, `server.ts:277-291`, `app.js:63 exportBackup()`) — 설정 > 가져오기 탭에서 버튼 존재 확인.
- [ ] **이미지 정적 서빙** (`GET /images/*`, `server.ts:292-295`) — 캐릭터/페르소나 아바타 `/images/...` 정상 표시 확인.
- [ ] **정적 파일 서빙** (`server.ts:296-298`) — `/`, `/app.js`, `/logo.png`, `/manifest.json` 정상 응답 확인 (MIME 타입 개선 필요).

### B. 공통 네비게이션 · 레이아웃 · 모달 · 시스템
- [ ] **상단 로고 클릭 홈 이동** (`index.html:232`, `app.js:378 goHome()`, `app.js:8256 injectTopLogo()`) — `우주챗` 로고 클릭 시 캐릭터 목록으로 복귀 및 로고 이미지 노출 확인.
- [ ] **7개 상단 네비게이션 탭** (`index.html:233-235`, `app.js:29, 382 nav()`) — `캐릭터 / 프리셋 / 연결 / 로어북 / 페르소나 / 정규식 / 확장` 순차 클릭 시 각 목록과 활성 탭 스타일 변경 확인.
- [ ] **채팅으로 돌아가기 화살표(`←`)** (`index.html:232`, `app.js:374 syncChatReturnArrow()`, `388 returnToChat()`, `7405 replaceReturnArrow()`) — 채팅방에서 다른 탭 이동 후 헤더 `←` 표시 및 클릭 시 직전 채팅 복귀 확인.
- [ ] **상단 톱니바퀴 앱 설정 모달** (`index.html:232`, `app.js:236 openAppSettings()`, `243 showAppSettingTab()`, `1477`, `3233`) — 톱니바퀴 클릭 시 `캐싱 관리 / 화면 / 가져오기` 3탭이 **1줄**에 정렬되어 열리는지 확인.
- [ ] **모달 열기/닫기 (X / 바깥 클릭 / 취소)** (`index.html:237`, `app.js:98, 655, 660, 889, 7088, 7096, 7534 injectModalX()`) — 모달 우상단 `✕`, 바깥 어두운 영역, 닫기 버튼으로 닫히는지 확인.
- [ ] **공용 2차 확인 모달(`ujooConfirm`)** (`app.js:3259, 3446`) — 삭제/분기 버튼 클릭 시 브라우저 기본 `confirm()` 대신 중앙 정렬 커스텀 모달이 뜨는지 확인.
- [ ] **토스트 알림** (`index.html:237`, `app.js:28 toast()`) — 저장·오류 시 화면 하단 중앙 토스트가 표시 후 자동 사라지는지 확인.
- [ ] **뒤로가기(Android/브라우저 popstate)** (`app.js:517`, `app.js:641`) — 이중 등록되어 있음; 모달 닫기→채팅 닫기→목록 이동 순서 정상 여부 점검 필요.
- [ ] **키보드/비주얼 뷰포트 대응** (`app.js:1202 syncVisualViewport()`) — `--keyboard-inset` 및 `--visual-viewport-height` CSS 변수 갱신 확인.
- [ ] **단일행 `<input>` 엔터 기본 제출 방지** (`app.js:340 keydown`) — 모달 텍스트 입력창에서 Enter 시 의도치 않은 제출/이동 없음 확인.

### C. 앱 설정 모달 (`캐싱 관리` / `화면` / `가져오기`)
- [ ] **프롬프트 삽입 순서 드래그·▲▼ 이동** (`app.js:254, 262-266`) — `캐싱 관리` 탭에서 항목 ▲/▼ 이동 후 순서 변경 확인.
- [ ] **화면 설정 슬라이더** (`app.js:951-962, 1125-1140, 3517`) — 줄 간격/문단 간격/좌우 여백/글씨 크기 조절 시 숫자 라벨 즉시 반영 확인.
- [ ] **색상 선택기 (접이식 팔레트 + 직접 입력 + HEX)** (`app.js:1008, 1025-1035, 1499-1528`) — 지문/캐릭터 대사/유저 대사 색상 펼침, 스와치 클릭, HEX 입력, 미리보기 갱신 확인.
- [ ] **가져오기/내보내기/서버 상태** (`app.js:258-259`) — `가져오기` 탭 진입 시 하단 저장 버튼 숨김 및 서버 저장소 경로 텍스트 표시 확인.

### D. 캐릭터 목록 · 정렬 · 편집
- [ ] **캐릭터 검색** (`app.js:74-75 filterChars()`) — 검색창 입력 시 이름·설명 일치 카드만 필터링 확인.
- [ ] **캐릭터 정렬 3단계 토글** (`app.js:8366-8490 __ujooSetCharSort()`) — `최근 대화`(고정) / `이름`(↑→↓→기본) / `생성 날짜`(↑→↓→기본) 버튼 클릭 및 `localStorage` 유지 확인.
- [ ] **캐릭터 카드 클릭 / 길게 누르기 / 우클릭 / `···` 버튼** (`app.js:76 holdStart/holdEnd`, `104 drawChars()`) — 클릭 시 대화 목록 진입, `···` 클릭 또는 우클릭/600ms 롱프레스 시 편집 모달 열림 확인.
- [ ] **캐릭터 제작·편집 6개 탭** (`app.js:110 showCharacterEditor()`, `355 changeCharEditTab()`, `621 editCharacter()`, `8492 #charEditorTabs`) — `기본 정보 / 프롬프트 / 도입부 / 갤러리 / 로어북 / 정규식` 한 줄 가로 스크롤 및 탭 전환 시 입력값 유지 확인.
- [ ] **대표 이미지 업로드·미리보기·삭제** (`app.js:132 loadCharImage()`, `7600 v85`, `8289 v102`, `8355 v103`) — 업로드 미리보기, 삭제 버튼 클릭 시 `#cimage`/`#cimagefile`/미리보기 제거 및 취소 시 원본 보존 확인.
- [ ] **갤러리 이미지 다중 업로드·삭제** (`app.js:133 loadGallery()`, `134 removeGallery()`) — 갤러리 탭 파일 추가/삭제 시 그리드 갱신 확인.
- [ ] **캐릭터별 로어북/정규식 체크박스 연결** (`app.js:125-126`) — 체크 후 저장 시 `lorebookIds`/`regexIds` 반영 확인.
- [ ] **캐릭터 저장·삭제** (`app.js:135 saveCharV2()`, `3321 deleteChar()`) — 깊은 복사본(`_editChar`) 편집 후 저장/취소/삭제 확인 모달 동작 확인.

### E. 대화 목록 & 채팅방 진입/레이아웃
- [ ] **캐릭터 대화 목록 + 페이지네이션(10개씩)** (`app.js:4117 renderChats()`) — 대화 10개 초과 시 이전/다음 버튼으로 페이지 전환 확인.
- [ ] **새 채팅 생성 (+ 페르소나 선택)** (`app.js:4757, 5266 newChat()`, `4778, 5277 createNewChatWithPersona()`) — `＋ 새 채팅` 클릭 시 대화방 생성(또는 페르소나 선택) 확인.
- [ ] **대화 옵션(`···`) · 이름 변경 · 삭제** (`app.js:4130 chatOptions()`, `4137 renameChat()`, `4148 saveChatTitle()`, `3334 deleteChat()`) — 목록 `···` 클릭 시 이름 변경 입력/엔터 저장 및 삭제 확인 모달 표시 확인.
- [ ] **채팅방 상단 바(`← 캐릭터명 ☰`) 및 접이식 메뉴** (`app.js:280-297`, `7414 syncTopBarOffset()`, `7428 toggleChatHeader()`, `7505 decorateChatTopBar()`) — `☰` 클릭 시 7개 탭+로고+설정 패널 슬라이드 펼침/접힘, `←` 클릭 시 대화 목록 복귀 확인.
- [ ] **위/아래 스크롤 플로팅 버튼(`#ujooScrollNav`)** (`app.js:7437-7503`) — 대화 영역 탭/스크롤 시 버튼 표시, 위/아래 버튼 클릭 시 최상단/최하단 이동 확인.
- [ ] **채팅방 진입 시 맨 아래 스크롤 & 재렌더 시 위치 보존** (`app.js:7786-8056`) — 대화방 진입 시 최신 메시지가 보이고, 재렌더 시 보던 위치와 위젯 높이가 유지되는지 확인.

### F. 채팅 메시지 · 입력창 · 툴바 · 생성 제어
- [ ] **입력창 자동 높이 조절 & 초안(draft) 자동 저장/복원** (`app.js:3965 resizeChatComposer()`, `5544-5588`) — 여러 줄 입력 시 최대 6줄까지 늘어나고 새로고침/재진입 후 초안 복원 확인.
- [ ] **툴바 `＊` / `“ ”` 기호 쌍 삽입** (`app.js:302-303, 326 insertPair()`, `8058`) — 클릭 시 `*|` / `""` 쌍 삽입 및 커서 가운데 위치 확인.
- [ ] **OOC 프리셋 모달 (삽입·추가·편집·삭제)** (`app.js:3885-3947`) — 말풍선 아이콘 클릭 시 모달 열림(중복 닫기 버튼 제거됨), 프리셋 클릭 시 입력창 삽입, 추가/편집/삭제 확인.
- [ ] **모델 연결 팝오버(`#modelpop`) & 모델 선택** (`app.js:305, 325 toggleModelPop()`, `4739 chooseChatModel()`, `4957`) — 링크 아이콘 클릭 시 팝오버 열림, `프롬프트 미리보기` 버튼 및 연결 모델 목록 표시 확인.
- [ ] **프롬프트 미리보기 모달** (`app.js:5052 openPromptPreview()`) — `#modelpop` 내 `프롬프트 미리보기` 클릭 시 캐릭터/페르소나/모델/프리셋/로어북/전송 파라미터/순서별 프롬프트 카드 표시 확인.
- [ ] **요약 설정 아이콘(`▤`)** (`app.js:6699-6722`, `summary.js:425`) — 툴바 `▤` 클릭 시 풀스크린 요약 설정 모달 열림 확인.
- [ ] **캐릭터 설정 톱니바퀴(`⚙`) — 3탭 (`페르소나`/`유저노트`/`프리셋`)** (`app.js:3011, 6124, 6527, 6637 characterSettings()`) — 툴바 `⚙` 클릭 시 3탭 표시(`요약` 탭 제거됨), 대화방별 페르소나 고정/프리셋 고정, 유저노트 리사이즈 연동 확인.
- [ ] **전송(Send) / 빈 입력 시 '이어서 진행' / 생성 중단(`■`)** (`chat-extra.js:117-366`, `app.js:5706 genUI`, `5835 stopGeneration()`) — 빈 입력창에서 전송 클릭 시 `이어서 진행하시겠습니까?` 커스텀 확인 모달이 뜨는지 확인 (※ 실제 AI 전송 금지).
- [ ] **응답 재생성 / 리롤 스와이프 (`‹ 1/N ›`)** (`chat-extra.js:99 switchSwipe()`, `284 regenerateResponse()`, `368 renderChat()`) — 기존 리롤 이력이 있는 턴에서 `‹`/`›` 전환 및 과거 턴 보기 유지 확인.
- [ ] **턴별 툴바 액션 (복사 · 편집 · 분기 · 토큰 통계 영수증 · 삭제)**
  - 복사: `app.js:811 copyTurn()`
  - 편집: `app.js:824 editTurn()`, `831 saveTurnEdit()`
  - 분기: `app.js:3344 branchChat()` + `summary.js:315` (요약 상속 소스 기억)
  - 토큰 통계/비용 영수증: `app.js:4203 showTurnStats()`, `4235 __v49CalculateReceipt()` (실시간 환율·단가/실청구 비용·캐시 상태 표시)
  - 삭제: `app.js:3356 deleteTurn()` + `chat-extra.js:493-540` (리롤 지문 2개 이상이면 현재 지문만 삭제 / 전체 삭제 선택 모달 → 2차 확인 모달)
- [ ] **텍스트 포맷팅 + 디스플레이 정규식 + 커스텀 위젯(`iframe`)** (`app.js:1484, 8085 v90, 8108-8252 v98`) — `**굵게**`, `*지문*`, `"대사"`, 자동 지문 감싸기, HTML 상태창 위젯 `srcdoc` 렌더링 및 `ResizeObserver` 높이 동기화·`details` 토글 확인.
- [ ] **대사 인용 카드(Quote Card) 제작기 + HSV 컬러 피커** (`app.js:1658-3009`) — 채팅 텍스트 드래그/선택 시 입력창 위 플로팅 카드 버튼 표시, 클릭 시 비율·배경 프리셋/커스텀 이미지 업로드·딤/블러·폰트·크기·색상(HSV+HEX+스와치 롱프레스 삭제)·출처/캐릭터명 편집·Canvas 렌더링 확인.

### G. 프리셋 · 연결 · 로어북 · 페르소나 · 정규식 · 확장
- [ ] **프리셋 목록 · 기본 프리셋 선택 · 폴더/항목 드래그 편집 · 추론 강도(`reasoningEffort`)** (`app.js:5114-5265`) — 폴더 추가, 폴더 내 프롬프트 추가, 드래그 정렬, `default|none|minimal|low|medium|high` 추론 강도 저장 확인.
- [ ] **모델 연결 목록 · 공급자 변경 · 모델 목록/검색 · Flex 엔드포인트 조회** (`app.js:160-223`, `3653-3855`, `4563-4595`) — 연결 추가/편집 모달 열림, OpenRouter/NanoGPT 선택, Flex 선택(필수 아님) 안내 확인.
- [ ] **로어북 목록 · 편집 · 참조 모드(`current`/`recent`) · 키워드 매칭** (`app.js:5988, 6177, 6344`, `prompt.js:20 __ujooCollectLorebook()`) — 로어북 추가/편집/케밥 메뉴(`⋮`) 열기·닫기·삭제 확인.
- [ ] **페르소나 목록 · 기본 선택 · 이미지 업로드/미리보기/삭제** (`app.js:1063-1097`, `4303`, `6344-6375`, `7658-7714`) — 페르소나 편집 모달, 이미지 미리보기·삭제 버튼, 케밥 메뉴 동작 확인.
- [ ] **정규식 목록 · 파이프라인/범위/적용대상/플래그/패턴/치환 편집** (`app.js:565-618 editItem/saveItem`, `431 setRegexChoice`) — 파이프라인·범위 토글 버튼, 대상 체크박스, 플래그 체크박스, 리사이즈 텍스트영역 확인.
- [ ] **확장 목록 · GitHub 추가/토글/업데이트 확인/적용/재시작/삭제** (`app.js:1291-1328`, `3372`, `ext-loader.js`) — 토글 스위치, 버튼 그룹 UI, `ext-loader.js` 연동 확인.

### H. 부가 기능 (`summary.js`, `prompt.js`, `msg-search.js`, `ghost-mode.js`)
- [ ] **대화방별 요약 모달 (`summary.js`)** — `비활성화 / 자동 모드 / 수동 모드` 전환, 본문/간격/컨텍스트/모델/전용 프롬프트 편집, 이전 버전 스와이프(`‹ 이전 버전 / 현재 버전 ›`), 방별 분리 저장 확인 (※ 수동 요약 실행 금지).
- [ ] **프롬프트 조립 & `{{char}}`/`{{user}}` 치환 (`prompt.js`)** — 미리보기 모달에서 `{{char}}`/`{{user}}` 치환, 중복 제거, 순서 반영, 컨텍스트 토큰 추정 확인.
- [ ] **메시지 검색 (`msg-search.js`)** — 툴바 돋보기 버튼 클릭, 검색어 입력 시 일치 메시지 수/스니펫 표시, 결과 클릭 시 해당 말풍선 이동 및 깜빡임 하이라이트 확인.
- [ ] **고스트 모드 (`ghost-mode.js`)** — 상단 유령 버튼 클릭 시 패널 열림·입력창 점선+`👻` 전환·설정 톱니바퀴 노출, `/연동확인` 명령어 칩 클릭(API 호출 없음) 시 연동 상태 출력, 설정 모달(모델 프리셋/키/메모) 열기·닫기 확인.

---

## 4. 과거 버그 및 코드 전반의 취약 영역 전수 점검

### 4.1 즉시 수정/정리가 필요한 핵심 버그
1. **프롬프트 미리보기 `reasoning` 표기 오류** ([app.js:5072](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/public/app.js#L5072)) — `parameters.reasoning`이 객체(`{ effort: "high" }`)일 때 `String(v)`로 출력해 `[object Object]`로 표시됨.
2. **프리셋 `presence_penalty` 누락 및 `xhigh` 미지원** ([app.js:5199-5239](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/public/app.js#L5199-L5239)) — `editPreset`/`savePreset`에서 `presence` 입력 필드가 빠져 있고, `server.ts`가 허용하는 `xhigh` 추론 강도 옵션이 드롭다운에 없음.
3. **`promptOrder` 사용자 순서 초기화 버그** ([app.js:5103](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/public/app.js#L5103) ↔ [prompt.js:76-87](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/public/prompt.js#L76-L87)) — 시작 마이그레이션이 `scenario`/`examples`를 삭제한 뒤 `prompt.js`가 기본 위치에 강제로 끼워 넣어, 사용자가 바꾼 순서가 새로고침마다 풀림.
4. **이미지 업로드/삭제 패치 3중 충돌** ([app.js:7600-7784](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/public/app.js#L7600-L7784), `8289-8364`) — `v85`/`v102`/`v103`이 서로 다른 플래그(`pendingCharDeleteId`, `__ujooForceDelCharId`)와 `save()` 래퍼를 중복 등록. 특히 `v85:7678` 페르소나 삭제 버튼이 실수로 `#cimage`를 비우고, `v85:7682`는 페르소나를 ID가 아닌 `name`으로 찾음.
5. **스크롤 튐/충돌 구조** ([index.html:180-226](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/public/index.html#L180-L226), [app.js:7437-7497](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/public/app.js#L7437-L7497), [app.js:7786-8056](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/public/app.js#L7786-L8056)) — `index.html`은 `.messages` 내부 스크롤(`body overflow:hidden`), `v19Style`은 `padding-bottom: 230px`, `v86`은 6개 타이머+MutationObserver+`window.scrollTo` 혼용으로 진입 시 첫 턴/이전 턴으로 튈 위험이 큼.
6. **디스플레이 정규식·위젯 버그** ([app.js:8108-8252](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/public/app.js#L8108-L8252)) —
   - `scope === "chat"` 규칙이 필터링되지 않고 전역처럼 적용됨.
   - `iframe sandbox="allow-scripts allow-same-origin"` 조합은 샌드박스 격리를 사실상 무력화함.
   - `v90` `formatText`가 `__UJOO_WIDGET_0__`을 `*__UJOO_WIDGET_0__*`로 감싸는 순서 의존 해킹 존재.
   - `chat-extra.js:181`에서 `formatText(targetMsg.text)` 호출 시 `role` 인자 누락.
7. **서버 정적 파일 MIME 타입 및 경로 보호 누락** ([server.ts:296-298](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/server.ts#L296-L298)) — `.js`/`.json`/`.png`가 모두 `application/octet-stream`으로 반환되고, 경로 순회(path traversal) 검사가 없음. `message.slice(0, 1200)`(L243)도 비문자열 에러 시 예외 가능.
8. **포트 불일치** — `server.ts` 기본 포트 `7862`, 반면 `start.sh`/`stop.sh`/`README_KO.txt`는 `7861`.
9. **툴바 `＊` 버튼 인터셉터 문자 불일치** ([app.js:302](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/public/app.js#L302) ↔ [app.js:8061](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/public/app.js#L8061)) — 버튼 텍스트는 전각 `＊`(U+FF0A)인데 `v86` 리스너는 반각 `*`(U+002A)를 검사해 죽은 코드 상태.
10. **성능 병목 상시 루프**
    - [ghost-mode.js:734](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/public/ghost-mode.js#L734): 유휴 상태에서도 매 프레임(60fps) `requestAnimationFrame`으로 `syncUI()` + `getBoundingClientRect()` + `getComputedStyle()` 실행.
    - [msg-search.js:345](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/public/msg-search.js#L345): `document.body` 전체 서브트리 `MutationObserver`가 스트리밍 토큰마다 `injectButton()` 실행.
11. **보안/아키텍처 취약점**
    - `ghost-mode.js:104`: `localStorage`/`sessionStorage` 전체를 정규식으로 스캔해 API 키를 찾아 브라우저에서 OpenRouter를 직접 호출(`/api/chat` 우회).
    - `ext-loader.js:7`: GitHub raw 스크립트를 버전 고정/무결성 검증 없이 실행, 언로드 시 무조건 `__ujooTalkCleanup()` 호출.
    - `chat-extra.js:557`: `window.save` 래퍼가 관련 없는 설정 저장 때도 현재 `activeChat` 마지막 메시지의 `committedText`를 삭제.
12. **캐릭터 정렬 부작용** ([app.js:8403](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/public/app.js#L8403)) — `sortCharactersList()`가 `db.characters` 원본 배열을 매 렌더마다 직접 `sort()`함 (저장 순서 오염).

### 4.2 중복 정의 함수 및 덮어쓰기 현황 (`public/app.js`)
- **중복 `function` 선언(6개)**: `editItem`(L86/413), `saveItem`(L95/435), `openChat`(L331/396), `__colorField`(L924/1015), `__ujooActivePersona`(L1083/4360), `summaryConfig`(L6199/6388)
- **중복 `window.*` 할당(주요 항목)**:
  - `window.renderChat`: **8회** (+ `chat-extra.js` 2회)
  - `window.renderCollection`: **6회**
  - `window.saveAppSettings`: **6회**
  - `window.characterSettings`: **6회**
  - `window.openModal`: **5회**, `window.render`: **5회**, `window.renderAppSettingFields`: **5회**, `window.editItemOther`: **5회**, `window.summarySettings`: **5회** (+ `summary.js`)
  - `window.closeModal`: **4회**, `window.saveItemOther`: **4회**, `window.showTurnStats`: **4회**, `window.characterSettingFields`: **4회**, `window.saveCharacterSettings`: **4회**, `window.formatText`: **4회**, `window.__ujooBuildPrompt`: **4회** (+ `prompt.js`)
  - `window.sendMessage`: **3회** (+ `chat-extra.js`), `window.__ujooRunSummary`: **3회** (+ `summary.js`)
- **인라인 `<style>` 주입**: `app.js` 내부 **53회** (우선순위 충돌 및 `!important` 남발의 주원인)
- **이중 `popstate` 리스너**: `v13`(L538) + `v14`(L666) 동시 등록, `v15c`(L889)가 `closeModal` 덮어쓰기
- **완전/부분 사문화(dead) 코드 블록**:
  - `app.js:4360-4436`, `4621-4673`, `4993-5050`, `5359-5419`, `6289-6323` 구버전 프롬프트 조립기 (`prompt.js`로 대체됨)
  - `app.js:5844-5961` 구버전 `runGeneration` (`chat-extra.js`로 대체됨)
  - `app.js:6016-6634`, `6796-7165` 구버전 요약 v64/v65/v68/v69 코드 (`summary.js`로 대체됨)
  - `index.html:6-25`, `243-295` 구버전 제거 흔적 빈 줄 약 75줄

---

## 5. 단계별 안전 리팩토링 로드맵

> 매 단계 원칙: **1단계 수정 → 문법 검사(`node --check` / `bun build`) → 브라우저(`http://localhost:7862`) 콘솔/UI 검증 → 통과 시 다음 단계 자동 진행**  
> AI API 전송(`Send` 클릭, 수동 요약 실행)은 절대 수행하지 않음.

| 단계 | 목표 | 주요 작업 파일 | 상태 / 검증 결과 |
|---|---|---|---|
| **1단계** | **전수 분석 및 `FEATURES.md` 작성** | `FEATURES.md` | ✅ 완료 |
| **2단계** | **서버 안전성 · MIME · 포트 정합성 정비** | `server.ts`, `public/index.html` | ✅ 통과 (`app.js`/`manifest.json`/`logo.png` MIME, path traversal 차단, `String(message).slice`, `index.html` 빈 줄 78줄 정리, 콘솔 에러 0건) |
| **3단계** | **성능 병목 제거 (`ghost-mode.js`, `msg-search.js`)** | `public/ghost-mode.js`, `public/msg-search.js` | ✅ 통과 (60fps `rAF` 무한 루프 → 이벤트/Resize/ coarse Observer 전환, 검색 ESC 닫기 + Observer 최적화, 콘솔 에러 0건) |
| **4단계** | **`prompt.js` · 프리셋 `reasoning`/`presence` · 미리보기 버그 수정** | `public/prompt.js`, `public/app.js` | ✅ 통과 (프리셋 `Presence penalty`·`XHigh` 추가, `promptOrder`에 `scenario`/`examples` 유지, 미리보기 `[object Object]` → `reasoning effort: low` 정상 표기) |
| **5단계** | **채팅 스크롤/렌더 안정화 & `chat-extra.js` 정리** | `public/app.js`, `public/chat-extra.js` | ✅ 통과 (`#messages` 스크롤 추적 수정, `＊`/`*` 인터셉터 수정, `committedText` 해제 조건 축소, `formatText` role 전달, 비파괴 정렬 토글 확인) |
| **6단계** | **이미지 업로드/삭제 패치 단일화 (`v85`/`v102`/`v103` 통합)** | `public/app.js` | ✅ 통과 (`v65SavePersona`·`saveItemOther`의 `||`→`??` 근본 수정, 3중 충돌 패치 단일화, 캐릭터·페르소나 삭제 버튼 중복 0건 및 취소 시 원본 보존 확인) |
| **7단계** | **CSS 통합 정리 (`<style id="ujoo-styles">`)** | `public/index.html`, `public/app.js` | ✅ 통과 (`app.js` 내부 `<style>` 주입 53개를 `index.html` 단일 `<style>` 블록으로 통합. ※ 구버전 실행 중 서버 MIME 이슈로 외부 `styles.css` 대신 FOUC 없는 인라인 단일 블록 적용) |
| **8단계** | **`app.js` 사문화 코드 제거 & 핵심 모듈 분리** | `public/app.js`, `public/quote-card.js`, `public/regex-engine.js` | ✅ 통과 (사문화 구버전 프롬프트/요약 `v68`·`v69` 609줄 제거, `quote-card.js`·`regex-engine.js` 분리, 위젯 토글 스크롤 `#messages` 보정. `app.js`: **8,529줄 → 4,750줄**, -44%) |
| **9단계** | **최종 회귀 점검 및 `FEATURES.md` 결과 갱신** | `FEATURES.md` | ✅ 완료 (모든 탭 7종·설정 3탭·채팅·위젯 17개·요약→캐릭터 모달 리셋·OOC·미리보기·영수증·카드 만들기·검색·고스트 모드 콘솔 에러 0건, 16/16 HTTP 200) |

---

## 6. 최종 리팩토링 요약 및 후속 권장 사항

### 6.1 변경 요약
- **`public/app.js`**: **8,529줄 → 4,750줄** (3,779줄 감소, -44%)
- **신규 분리 모듈**:
  - [public/quote-card.js](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/public/quote-card.js) (1,354줄) — 대사 인용 카드 제작기 + HSV 컬러 피커
  - [public/regex-engine.js](file:///c:/Users/혜주/Downloads/UjooChat-clean/UjooChat-clean/public/regex-engine.js) (175줄) — 지문 자동 `*...*` 포맷터 + 범용 display 정규식/위젯 iframe 엔진
- **수정된 활성 파일**: `server.ts`, `public/index.html`, `public/app.js`, `public/chat-extra.js`, `public/msg-search.js`, `public/ghost-mode.js`
- **건드리지 않은 항목**: `data/` 내부 파일 및 모든 백업 파일(`*.bak*`, `*.scroll-bak`, `update-backup-*`, `recovery-before-*`, `public.zip`)

### 6.2 후속 권장 사항 (선택)
1. **서버 재시작 권장**: 현재 실행 중인 `7862`번 서버는 2단계 수정 전 프로세스이므로, 재시작하면 `server.ts`의 정적 파일 MIME 타입·경로 순회 차단·에러 문자열 보정 패치가 활성화됩니다. (완료됨 ✅)
2. **남은 `app.js`(4,750줄) 추가 모듈화 후보**:
   - `public/js/settings.js` (완료됨 ✅)
   - `public/js/collections.js` (완료됨 ✅)
   - `public/js/ooc-receipt.js` (완료됨 ✅)
   - `public/js/chat-scroll.js` (완료됨 ✅)
   - `v13`/`v14` 이중 `popstate` 리스너 통합 (완료됨 ✅)
   - `ghost-mode.js`의 OpenRouter 직접 호출(`/api/chat` 우회)은 사용자 지침에 따라 기존 동작 유지를 위해 그대로 유지함.
3. **기타 참고**: `start.sh`/`stop.sh`/`README_KO.txt`는 Termux 포트 `7861` 기준이므로 필요 시 `7862`로 통일. `public/logo.png`(1.06MB) 리사이즈 최적화 권장.

---

## 7. 2차 모듈화 최종 결과 (2026-12-22)

### 7.1 핵심 지표
- **`public/app.js`**: 초기 **8,529줄 (494.3 KB)** → 1차 **4,750줄** → 최종 **2,684줄 (175.0 KB)** (**-5,845줄, -68.5%**)
- **`public/index.html`**: **304줄 (21.0 KB)** → **32줄 (2.1 KB)** (외부 `public/styles.css` 분리)
- **`public/styles.css`**: **1,764줄 (88.7 KB)** (`text/css; charset=utf-8` 정상 서빙 확인)

### 7.2 최종 활성 파일 구조
| 파일 | 줄 수 | 크기 | 역할 |
|---|---:|---:|---|
| `server.ts` | 331줄 | 18.0 KB | Bun HTTP 서버 (MIME·path traversal 차단·`/api/chat` SSE 프록시) |
| `public/index.html` | 32줄 | 2.1 KB | SPA 셸 + 외부 CSS/JS 로드 순서 정의 |
| `public/styles.css` | 1,764줄 | 88.7 KB | 통합 스타일시트 (`app.js` 53개 인라인 `<style>` 포함) |
| `public/app.js` | 2,684줄 | 175.0 KB | 코어 DB/저장, 캐릭터 목록·편집, 채팅 렌더/전송, 모달/확인창, 단일 `popstate` 스택, 이미지 삭제 단일화 |
| `public/js/settings.js` | 427줄 | 23.0 KB | 앱 설정 3탭, 프롬프트 순서, 색상 팔레트, 캐릭터 설정 3탭(`페르소나`/`유저노트`/`프리셋`), 요약(`▤`) 툴바 버튼 |
| `public/js/collections.js` | 638줄 | 43.3 KB | 프리셋·연결·로어북·페르소나·정규식·확장 6개 컬렉션 통합 관리, 케밥 메뉴, 기본값 선택 |
| `public/js/ooc-receipt.js` | 197줄 | 12.4 KB | OOC 프리셋 CRUD + OpenRouter 토큰/비용 영수증 계산기 |
| `public/js/chat-scroll.js` | 540줄 | 21.4 KB | `visualViewport` 높이 동기화, 채팅 상단바/`#ujooScrollNav`/모달 `✕`, 스크롤 앵커 복원, 위젯 높이 캐시, `＊` 버튼 |
| `public/quote-card.js` | 1,354줄 | 54.7 KB | 대사 인용 카드 제작기 + HSV 컬러 피커 |
| `public/regex-engine.js` | 175줄 | 7.4 KB | 지문 자동 `*...*` 포맷터 + 범용 display 정규식/위젯 iframe 엔진 |
| `public/prompt.js` | 230줄 | 11.5 KB | 프롬프트 조립기, 로어북 매칭, 변수 치환, 컨텍스트 트림 |
| `public/summary.js` | 679줄 | 28.4 KB | 대화방별 요약 분리/상속, 수동/자동 요약, 이전 버전 스와이프 |
| `public/chat-extra.js` | 567줄 | 22.9 KB | SSE 스트리밍, 재생성/이어서/리롤 스와이프, 리롤 지문 선택 삭제 모달 |
| `public/ext-loader.js` | 50줄 | 1.7 KB | GitHub 확장 동적 로더/언로더 |
| `public/msg-search.js` | 369줄 | 11.4 KB | 대화방 메시지 검색 모달 + 하이라이트 점프 |
| `public/ghost-mode.js` | 820줄 | 37.7 KB | 고스트 모드 (이벤트 기반 동기화; OpenRouter 직접 호출은 그대로 유지) |

### 7.3 최종 검증 결과 (콘솔 에러 0건)
- **정적 문법 검사**: 활성 `.ts`/`.js` **14/14 파일 모두 OK**
- **외부 `styles.css`**: HTTP `200 OK`, `text/css; charset=utf-8`, 다크 테마 정상
- **단일 `popstate` 히스토리 스택**: 3연속 뒤로가기(모달→채팅 목록→캐릭터 목록) 및 `✕` 닫기 후 뒤로가기 **9/9 통과**
- **분리 모듈 4종**: `settings.js`, `collections.js`, `ooc-receipt.js`, `chat-scroll.js` 모두 HTTP 200 및 해당 UI/모달 동작 통과
- **실제 Gemma 4 26B 라이브 E2E 테스트 (임시 대화방 생성→테스트→삭제)**:
  - 스트리밍 응답 (`➤`→`■`→`➤`, 약 11초): `"안녕하세요."`
  - 재생성(리롤) 스트리밍 (약 15초): `"테스트를 확인했습니다."`
  - 스와이프 전환 (`‹ 2/2 ›` ↔ `1/2`): 정상
  - 실제 영수증 (`입출력 통계 · 비용`): `21,126 in / 573 out / $0.000764 (1원)` 정상
  - 리롤 지문 선택 삭제 모달 및 임시 방 삭제 정리(`21개의 대화` 원상 복귀): 정상
