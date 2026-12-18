// Vercel Serverless Function: /api/weather
// Required: KMA_SERVICE_KEY (공공데이터포털 일반 인증키 - Decoding)
const KMA_URL = "https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getUltraSrtNcst";
const DEFAULT_FIREBASE_URL = "https://alchec-734c7-default-rtdb.firebaseio.com";
const NX = 89;
const NY = 85;

function getBaseDateTime() {
  const kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  let hour = kst.getUTCHours();
  if (kst.getUTCMinutes() < 10) hour -= 1;
  const base = new Date(Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate(), hour));
  return {
    base_date: `${base.getUTCFullYear()}${String(base.getUTCMonth()+1).padStart(2,"0")}${String(base.getUTCDate()).padStart(2,"0")}`,
    base_time: `${String(base.getUTCHours()).padStart(2,"0")}00`
  };
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ success: false, message: "GET 요청만 허용됩니다." });
  }
  const serviceKey = process.env.KMA_SERVICE_KEY;
  if (!serviceKey) return res.status(500).json({ success: false, message: "Vercel 환경변수 KMA_SERVICE_KEY가 설정되지 않았습니다." });

  try {
    const { base_date, base_time } = getBaseDateTime();
    const params = new URLSearchParams({
      serviceKey, pageNo: "1", numOfRows: "100", dataType: "JSON",
      base_date, base_time, nx: String(NX), ny: String(NY)
    });
    const kmaResponse = await fetch(`${KMA_URL}?${params.toString()}`);
    if (!kmaResponse.ok) throw new Error(`기상청 API HTTP 오류 (${kmaResponse.status})`);
    const payload = await kmaResponse.json();
    const header = payload?.response?.header;
    if (header?.resultCode !== "00") throw new Error(header?.resultMsg || "기상청 API 응답 오류");
    const items = payload?.response?.body?.items?.item || [];
    const temp = items.find(item => item.category === "T1H")?.obsrValue;
    const humidity = items.find(item => item.category === "REH")?.obsrValue;
    if (temp === undefined || humidity === undefined) throw new Error("기상청 응답에 기온(T1H) 또는 습도(REH) 값이 없습니다.");

    const weather = {
      success: true, location: "경상남도 창녕군",
      temperature: Number(temp), humidity: Number(humidity),
      baseDate: base_date, baseTime: base_time,
      updatedAt: new Date().toISOString(), source: "기상청 초단기실황"
    };

    // Firebase Realtime Database weather/current 경로에 최신값 저장
    // 해당 경로에 대한 Firebase 규칙의 쓰기 권한이 있어야 저장됩니다.
    const dbUrl = (process.env.FIREBASE_DATABASE_URL || DEFAULT_FIREBASE_URL).replace(/\/$/, "");
    let firebaseSaved = false;
    try {
      const dbResponse = await fetch(`${dbUrl}/weather/current.json`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(weather)
      });
      firebaseSaved = dbResponse.ok;
    } catch (_) { /* API 응답은 계속 반환 */ }
    return res.status(200).json({ ...weather, firebaseSaved });
  } catch (error) {
    return res.status(502).json({ success: false, message: error.message || "날씨 정보를 가져오지 못했습니다." });
  }
};
