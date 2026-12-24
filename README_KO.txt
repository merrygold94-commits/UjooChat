우주챗 Termux 서버 설치

1) Termux에서 Bun, unzip, zip 설치:
   pkg update
   pkg install bun unzip zip termux-api

2) 이 프로젝트 폴더를 $HOME/UjooChat 위치로 복사하세요.
   폴더 구조:
   UjooChat/server.ts
   UjooChat/start.sh
   UjooChat/stop.sh
   UjooChat/public/index.html

3) 실행:
   cd ~/UjooChat
   chmod +x start.sh stop.sh
   ./start.sh

4) Chrome 주소:
   http://127.0.0.1:7864

데이터는 ~/UjooChat/data/ujoochat-db.json 및 images/에 저장됩니다.
백업 ZIP은 화면의 '가져오기' 메뉴에서 내보내기 할 수 있습니다.
루미버스와 포트를 분리해 7864를 사용합니다.

주의:
- 루미버스 .lvbak 가져오기는 캐릭터, 대화/메시지, 프리셋, 페르소나,
  로어북, 정규식과 캐릭터 이미지의 기본 변환을 지원합니다.
- 고급 프리셋 파라미터/플레이스먼트/확장 전용 데이터는 완전 호환되지 않을 수 있습니다.
- 이미지는 서버 data/images 폴더로 복사됩니다.
- AI API 응답 생성은 아직 이 패키지에 포함되지 않았습니다.
