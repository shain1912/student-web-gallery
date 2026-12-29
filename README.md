# 부산대학교 인공지능 창업 — 로테이션 소개팅 서비스 아카이브

부산대학교 인공지능 창업 수업 수강생들이 개발한 **로테이션 소개팅 웹 서비스**를 별도 로그인 없이 등록·열람할 수 있는 아카이브입니다.

## 아카이브 구성

- **무로그인 프로젝트 등록**: 웹 화면 우측 상단 `프로젝트 등록`에서 즉시 제출 가능
- **코딩 에이전트 제출 (`llms.txt`)**:
  1. **그릴미(Grill-Me) 인터뷰**: 배포 URL, GitHub 저장소 URL, 팀/제작자명, 서비스 소개 및 중점 분야를 먼저 질문해 확정
  2. **사용 데모 영상 촬영**: 로테이션 소개팅 핵심 흐름(신청·매칭·라운드 타이머·호감 투표 등)을 10~20초 영상으로 녹화 후 GitHub 저장소 `demo/`에 업로드
  3. **Firestore REST API v1 제출**: 별도 인증 키 없이 즉시 등록
- **중점 분야 분류**: `종합 플랫폼` / `매칭/알고리즘` / `현장 운영/타이머` / `참가자 신청/프로필` / `피드백/결과 리포트` / `기타`
- **실시간 미리보기 및 데모 영상 재생**: 데스크톱·모바일 웹 프리뷰 및 `.webm`/`.mp4`/`.gif`/YouTube 인라인 재생 지원

## 수강생 안내용 에이전트 프롬프트

```text
https://student-web-gallery-2026.web.app/llms.txt 문서를 읽고, 부산대 인공지능 창업 수업에서 만든 내 로테이션 소개팅 웹 서비스를 아카이브에 등록해줘.

1. 바로 올리지 말고 먼저 그릴미(인터뷰) 방식으로 배포된 페이지 주소(url), GitHub 저장소 주소(githubUrl), 팀명/이름(author), 서비스명(title), 핵심 차별점 설명, 중점 분야(category)를 나한테 질문해서 확정해줘.
2. 확정되면 로테이션 소개팅 핵심 사용 흐름(신청/프로필, 라운드 매칭·타이머, 호감도 선택 등)을 10~20초 데모 영상으로 직접 녹화해서 GitHub 저장소 demo/ 폴더에 올리고 demoVideoUrl로 연결해줘.
3. 최종 제출 내용을 한 번 요약해서 확인받은 뒤 등록해줘.
```

## 관리 및 배포

- **배포 URL**: https://student-web-gallery-2026.web.app
- **Firestore 문서 관리(삭제/수정)**: https://console.firebase.google.com/project/student-web-gallery-2026/firestore

```powershell
npx -y firebase-tools@latest deploy --project student-web-gallery-2026
```
