# FitMate v1.5

카메라 기반 실시간 운동 자세 인식 및 개인 운동 기록 관리 웹 앱입니다. 머신러닝 수업 프로젝트로 제작되었습니다.

- GitHub 저장소: https://github.com/kimjaemin123/FitMate
- 실행 주소: https://fitmate-workout.pages.dev/

## 주요 기능

- 스쿼트, 팔굽혀펴기, 윗몸일으키기, 턱걸이 자세 인식 및 횟수 계산
- 목표 횟수, 세트, 휴식시간 설정 및 음성 안내
- 관절 각도, 몸통 움직임, 상승·하강 시간, 반복 간격 그래프
- 수치 기반 종합 점수와 개선 제안, 운동별 기록 및 분석 결과 저장
- CSV 내보내기, JSON 백업·가져오기
- 아이폰 전·후면 카메라 선택 및 홈 화면 설치(PWA)

## 시스템 구성

카메라 → MediaPipe Pose Landmarker Full → 관절 좌표 및 각도 계산 → 운동별 반복 판별 → 통계 분석 → 기록 저장.

사전학습된 비전 모델은 브라우저에서 실행하며 GPU를 우선 사용하고 실패하면 CPU로 대체합니다. 관절 추정은 머신러닝, 반복 계산 및 자동 피드백은 규칙 기반 알고리즘입니다. 자체 모델 학습과 생성형 AI API 호출은 포함하지 않습니다. API 키가 필요하지 않습니다.

## 실행 방법

### 배포된 웹사이트

1. 위에 기입한 실제 HTTPS 서비스 주소를 Chrome 또는 Safari에서 엽니다.
2. 운동을 선택하고 목표·세트·휴식시간을 설정합니다.
3. 운동 시작을 누르고 카메라 접근을 허용합니다. 필요한 관절이 화면 안에 보이도록 촬영합니다.
4. 운동 후 리포트의 그래프와 무료 자세 분석을 확인합니다.

### PC에서 로컬 실행

저장소의 `Code` → `Download ZIP`으로 파일을 내려받고 압축을 해제합니다. Python 3이 설치된 Windows에서 `index.html`이 있는 폴더를 연 뒤 주소 표시줄에 `cmd`를 입력하여 명령 프롬프트를 열고 실행합니다.

```cmd
py -m http.server 8000 --bind 127.0.0.1
```

`py`가 없다면 `python -m http.server 8000 --bind 127.0.0.1`을 사용합니다. 브라우저에서 `http://localhost:8000`에 접속합니다. 모델 로딩을 위해 인터넷 연결이 필요합니다. 종료는 명령 프롬프트에서 Ctrl+C입니다.

### Cloudflare Pages 배포

1. 무료 Cloudflare 계정 → Compute → Workers & Pages → Create application → Continue to Pages로 들어갑니다(메뉴 명칭은 변경될 수 있습니다).
2. Direct Upload 또는 Drag and drop your files를 선택합니다.
3. 프로젝트 이름을 설정하고 정적 파일을 업로드합니다. `index.html`이 사이트 루트에 있어야 합니다.
4. 배포 완료 화면의 HTTPS 주소로 접속합니다. GitHub 저장소 등록은 소스 제출용이며 Direct Upload와 자동 연동되지 않습니다. 코드 변경 시 Cloudflare에도 새 파일을 다시 업로드해야 합니다.

### iPhone 앱 설치

Safari에서 실제 HTTPS 주소를 열고 공유 → 홈 화면에 추가 → 웹 앱으로 열기(표시되는 경우) → 추가를 선택합니다. 홈 화면의 아이콘에서 앱을 열고 카메라를 허용합니다. PC와 같은 Wi-Fi가 아니어도 인터넷 접속을 통해 이용할 수 있는 구조입니다.

## 파일 구성

| 파일 | 역할 |
|---|---|
| `index.html` | UI, 운동별 관절 추정·반복 로직, 그래프, 통계, 기록 관리 |
| `manifest.webmanifest` | 앱 이름, 시작 주소, 화면 표시 방식 및 아이콘 |
| `sw.js` | 기본 앱 화면 파일의 캐시 및 업데이트 |
| `icon-180.png`, `icon-192.png`, `icon-512.png` | 홈 화면용 앱 아이콘 |
| `_headers` | 카메라 등 권한 정책 및 보안·캐시 응답 헤더 |
| `README.md` | 기능, 실행 방법, 배포 및 한계 |

## 검증 범위 및 한계

개발 환경에서는 모의 동작 입력을 이용한 운동 4종 반복 계산, 저장/재열기, JSON 백업·복원 및 문법 검사를 수행했습니다. 개발자 본인의 아이폰에서 정상 동작을 확인했다는 보고가 있습니다. 실제 관절 인식률 및 다수 사용자 테스트 결과는 확보하지 않았습니다.

단일 카메라로 추정한 각도와 시간은 촬영 환경의 영향을 받습니다. 종합 점수는 움직임 일관성과 목표 달성률의 참고 지표이며 의료·안전성 평가가 아닙니다. 턱이 철봉 위로 올라갔는지 직접 인식하지 않습니다. 운동 기록은 기기별 브라우저 저장소에 보관되며 자동 동기화되지 않습니다. 사이트 데이터 삭제 시 손실될 수 있으므로 개인적으로 백업하십시오. 서비스 워커는 기본 화면을 캐시하며 모델까지 완전 오프라인 실행을 보장하지 않습니다.

## 개인정보 및 비용

카메라 영상은 앱 코드에서 외부 서버로 업로드하지 않으며 모델 파일은 외부 CDN에서 다운로드합니다. 외부 라이브러리의 자체 이용 정보 처리에는 제공자 정책이 적용될 수 있습니다. 운동 기록, 개인정보, API 키를 공개 저장소에 올리지 않습니다. 무료 정적 호스팅 범위에서 운영하며 통신비는 별도입니다.

## 기술 출처

- [Google AI Edge – Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker)
- [MediaPipe 라이브러리 라이선스(Apache-2.0)](https://github.com/google-ai-edge/mediapipe/blob/master/LICENSE)
- [Cloudflare Pages Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/)
- [Apple – iPhone Safari 웹 앱](https://support.apple.com/ko-kr/guide/iphone/iphea86e5236/ios)

앱 아이콘은 프로젝트에서 자체 생성했습니다. 외부 모델 및 라이브러리는 제공자의 라이선스와 이용 조건을 따릅니다. ChatGPT를 기획, 코드 작성, 디버깅, 문서화에 활용했습니다.
