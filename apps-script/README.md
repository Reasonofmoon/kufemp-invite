# Apps Script 백엔드 배포 절차

신청 폼(`#rsvpForm`)이 보낸 데이터를 Google 스프레드시트에 저장하고, 담당자에게 이메일로 알립니다.

## 1. 프로젝트 만들기
1. 새 Google 스프레드시트를 만든 뒤 `apps-script/` 폴더에서 실행합니다.
   ```bash
   cd apps-script
   npx @google/clasp login
   npx @google/clasp create --type sheets --title "KU-FEMP 27기 접수"
   ```
2. `clasp create`가 `appsscript.json`을 덮어쓰므로 복구합니다.
   ```bash
   git checkout -- appsscript.json
   ```
3. 코드를 올립니다.
   ```bash
   npx @google/clasp push --force
   ```

## 2. 초기 설정과 권한 승인
1. 스크립트 편집기에서 `setup` 함수를 실행하고 권한을 승인합니다 (시트 2개 생성: `입학지원사전접수`, `1:1입학상담`).
2. `sendTestNotification`을 실행해 알림 메일이 도착하는지 확인합니다.

## 3. 웹앱 배포
```bash
npx @google/clasp deploy --description "rsvp v1"
```
출력되는 배포 ID로 만든 `https://script.google.com/macros/s/<배포ID>/exec` URL을 `src/form-config.ts`의 `FORM_ENDPOINT`에 입력합니다.

코드 수정 후에는 `clasp push --force` 다음 `clasp update-deployment <배포ID>`로 같은 URL을 유지하며 갱신합니다.

## 4. 알림 수신자 변경
기본 수신자는 `Code.gs`의 `DEFAULT_NOTIFY_EMAILS`입니다. 코드를 고치지 않고 바꾸려면 프로젝트 설정 → 스크립트 속성에 `NOTIFY_EMAIL`을 쉼표로 구분해 추가합니다. 이 값이 있으면 기본값 대신 사용됩니다. 수신자 주소는 프런트 코드에 넣지 않습니다.

## 5. 로컬 테스트
```bash
npm run test:gas
```
