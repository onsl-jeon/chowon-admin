# 청년부 관리 앱

초원교회 청년부 관리자용 설치형 웹 앱입니다. 이 저장소에는 화면 코드만 있습니다. 명단과 심방 기록은 Firebase에 있고, 승인된 관리자만 읽고 쓸 수 있습니다.

- `index.html`, `app.js`, `app.css`: 화면
- `store.js`: 로그인과 저장소 연결
- `config.js`: Firebase 웹 앱 설정(공개해도 되는 식별자)
- `sw.js`, `manifest.webmanifest`, `icon-*.png`: 설치
- `geo.js`, `*.webp`: 지도(© OpenStreetMap 기여자)와 행정동 경계
- `leaflet.js`: Leaflet(BSD-2), `fb.js`: Firebase JS SDK(Apache-2.0)

개인정보는 이 저장소에 올리지 않습니다.
