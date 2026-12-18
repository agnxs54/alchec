# 편백 가드 by Alchec - 장치 모니터링

## 프로젝트 구성
- `index.html` : 대시보드 화면 (3D 장치 모형, 날씨, 센서, 다음 작동, 시리얼 모니터)
- `api/weather.js` : 기상청 창녕군 기온·습도 조회 (Vercel 서버리스 함수) - 기존 그대로
- `vercel.json` : 함수 설정 - 기존 그대로
- `.env.example` : 환경변수 예시 (실제 값은 Vercel에 입력)

## 날씨 / cron (기존 설정 그대로 유지)
- Vercel 환경변수 `KMA_SERVICE_KEY` (공공데이터포털 일반 인증키, Decoding) 필요
- cron-job.org : `https://본인-도메인.vercel.app/api/weather` / GET / 30분마다 → 기상청 조회 후 Firebase `weather/current`에 저장 시도
- 사이트는 5분마다 `/api/weather`를 다시 불러와 기온·습도를 갱신

## 아두이노 USB 연결 (노트북 Chrome / Edge)
1. 아두이노에 `pyeonbaek_guard_usb.ino`를 올리고, 아두이노 IDE 시리얼 모니터는 닫기
2. 사이트 오른쪽 위 **USB 연결** → 포트 선택 → **연결**
3. 오른쪽 위가 "USB 연결 중"이면 값 수신 중

### 아두이노가 보내는 JSON (1초마다 한 줄)
`{"rain":1,"rainDet":0,"wind":3,"motor":"off","next":7,"nextRun":1,"nextWhy":"rain"}`
- `rain` 빗물센서 원값, `rainDet` 비 감지(1/0)
- `wind` 최근 1초 풍속 펄스 수
- `motor` on/off, `next` 다음 작동까지 남은 초
- `nextRun` 다음 작동 여부(1/0), `nextWhy` 건너뛰는 이유(rain / wind)
- 선택: `battery`(V), `solar`(0~100 %)
- JSON이 아닌 줄(SYSTEM STATUS 등)은 화면 아래 **시리얼 모니터**에 그대로 표시

### 정지 요청
사이트의 정지 요청 → 아두이노로 `STOP` 한 줄 전송 → 서보가 0도로 복귀
