# 우리 반 웹 전시관 (Student Web Gallery)

학생들이 만든 웹사이트를 **로그인 없이** 자유롭게 전시하고, AI 에이전트가 [`llms.txt`](public/llms.txt)를 읽고 바로 작품을 등록할 수 있는 전시 사이트입니다.

## 주요 기능

- **로그인 없는 작품 등록**: 웹 UI에서 바로 업로드 가능 (`작품 올리기` 버튼)
- **AI 에이전트 직접 등록 (`llms.txt`)**: 별도 로그인/API 키 없이 Cloud Firestore REST API v1으로 등록
- **실시간 전시관**: Firebase Firestore `onSnapshot` 실시간 반영
- **검색 · 카테고리 필터 · 정렬**: 최신순 / 응원 많은 순 / 제목순
- **미리보기 모달**: 데스크톱 / 모바일 화면 전환 지원
- **응원(좋아요) 버튼**: 익명 카운터 증가 (보안 규칙으로 `likes + 1`만 허용)

## Firebase 정보

- 프로젝트 ID: `student-web-gallery-2026`
- 데이터베이스: Cloud Firestore (`(default)`, `asia-northeast3`)
- 호스팅: Firebase Hosting (`https://student-web-gallery-2026.web.app`)

## 학생들에게 안내할 한 줄 프롬프트

```text
https://student-web-gallery-2026.web.app/llms.txt 문서를 읽고, 방금 만든 내 웹사이트를 전시 사이트에 등록해줘.
- 작품 제목: ...
- 제작자/팀명: ...
- 배포된 웹사이트 주소: https://...
- 한 줄 설명: ...
- 카테고리: 게임 / 유틸리티 / 포트폴리오 / 교육 / AI/챗봇 / 디자인/아트 / 기타
```

## 관리자(선생님) 작품 관리

부적절하거나 중복된 작품의 수정·삭제는 보안 규칙상 외부에서 차단되어 있습니다.
[Firebase Console](https://console.firebase.google.com/project/student-web-gallery-2026/firestore) → `websites` 컬렉션에서 직접 관리할 수 있습니다.

## 배포 방법

```powershell
npx -y firebase-tools@latest deploy --project student-web-gallery-2026
```
