# FitMate v1.6.2 — 최종 제출용 소스 코드

- 제작자: 김재민 (2215124), 국립한국교통대학교 기계공학과
- 실행: https://fitmate-workout.pages.dev/
- GitHub: https://github.com/kimjaemin123/FitMate
- Supabase 프로젝트 URL: https://mtwrgwbyhnwedjrtahls.supabase.co

## 폴더 구성
- `public/`: Cloudflare Pages에 배포하는 웹 앱 파일 8개
- `supabase/01_database.sql`: 운동 기록, GPT 분석, 사용량 테이블 및 RLS 정책
- `supabase/functions/fitmate-coach/index.ts`: GPT 정밀 분석 Edge Function

## 핵심 기능
- MediaPipe Pose Landmarker Full 기반 33개 신체 랜드마크 추정
- 스쿼트, 팔굽혀펴기, 윗몸일으키기, 턱걸이 반복 측정
- 관절 각도·몸통 지표·상승/하강 시간·반복 간격 그래프
- 규칙 기반 무료 기본 분석 및 100점 환산 참고 점수
- Supabase 이메일 인증, 회원별 기록 저장·동기화, RLS
- 선택형 GPT-5.4 mini 정밀 분석, 결과 저장 및 중복 호출 방지
- iPhone PWA 및 모바일 반응형 UI

## 배포 개요
1. `supabase/01_database.sql`을 Supabase SQL Editor에서 실행합니다.
2. Supabase Edge Function 이름을 `fitmate-coach`로 생성하고 `index.ts` 내용을 배포합니다.
3. Edge Function Secrets에 `OPENAI_API_KEY`, `FITMATE_AI_EMAILS`를 등록합니다.
4. `public/` 폴더의 파일을 기존 Cloudflare Pages `fitmate-workout` 프로젝트에 Direct Upload로 배포합니다.

## 보안 주의
- OpenAI API 키, Supabase Secret/Service Role Key, DB 비밀번호는 이 저장소에 포함하지 않습니다.
- 프런트엔드의 Supabase Publishable Key는 공개용 키이며, 데이터 접근은 RLS 정책으로 제한합니다.
- GPT 분석은 허용 이메일 계정만 사용할 수 있습니다.
- GPT 요청에는 운동 수치만 전달하며 카메라 영상은 전송하지 않습니다.

## 비용 및 제한
- Cloudflare Pages와 Supabase는 각 무료 플랜 한도 내에서 운영할 수 있습니다.
- OpenAI API는 사용량 기반 별도 과금입니다.
- GPT 분석 제한: 회원별 하루 3회, 서비스 전체 하루 20회.
- 같은 세션에 완료된 GPT 분석이 있으면 저장된 결과를 재사용합니다.

## 주의 및 한계
- MediaPipe는 사전학습 모델이며 본 프로젝트에서 자체 재학습하지 않았습니다.
- 운동 반복 임계값은 프로그램 내부 판별값이며 공식 운동 자세 기준이 아닙니다.
- 종합 점수는 자체 참고 지표이며 의료 진단이나 부상 위험 평가가 아닙니다.
- 정량적 인식률 및 다수 사용자 시험 결과는 아직 확보하지 않았습니다.
