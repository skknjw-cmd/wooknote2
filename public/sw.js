/* WOOK'S 회의록 — 최소 서비스워커.
 *
 * 목적은 "설치 가능한 앱"과 오프라인일 때 빈 화면 대신 안내를 보여주는 것뿐이다.
 * 다음 요청은 절대 건드리지 않는다(respondWith 를 부르지 않고 그대로 브라우저에 맡긴다):
 *   - GET 이 아닌 요청(POST 등) — STT 업로드, Notion 저장
 *   - 다른 오리진 요청 — Hugging Face 모델 다운로드, 외부 API
 *   - /api/* — 서버 라우트
 *   - Range 요청 — 오디오/비디오 재생
 *
 * 캐시 정책:
 *   - 페이지 이동(navigate): network-first. 네트워크 실패 시에만 간단한 오프라인 안내 HTML.
 *     페이지 HTML 자체는 캐시하지 않는다(배포가 바뀌면 옛 HTML 이 새 청크를 못 찾는다).
 *   - /_next/static/*: 파일명에 해시가 들어 있어 내용이 바뀌지 않으므로 cache-first.
 *
 * 주의: activate 에서 지우는 캐시는 이 파일이 만든 "wooknote-" 접두사 캐시뿐이다.
 * transformers.js 가 Cache Storage 에 모델을 저장하므로(transformers-cache) 다른 캐시는
 * 지우면 안 된다.
 */

const CACHE_PREFIX = "wooknote-";
const STATIC_CACHE = CACHE_PREFIX + "static-v1";
const STATIC_MAX_ENTRIES = 400;

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith(CACHE_PREFIX) && k !== STATIC_CACHE)
          .map((k) => caches.delete(k))
      );
      await self.clients.claim();
    })()
  );
});

const OFFLINE_HTML = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#18181b">
<title>오프라인 — WOOK'S 회의록</title>
<style>
  html,body{height:100%;margin:0}
  body{display:flex;align-items:center;justify-content:center;background:#fafaf9;color:#18181b;
       font-family:ui-sans-serif,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif;padding:16px;box-sizing:border-box}
  .card{max-width:360px;text-align:center}
  h1{font-size:18px;margin:0 0 8px}
  p{font-size:14px;line-height:1.6;color:#71717a;margin:0 0 20px}
  button{min-height:44px;padding:0 20px;border:none;border-radius:8px;background:#18181b;color:#fff;font-size:14px;font-weight:600}
</style></head>
<body><div class="card">
  <h1>인터넷에 연결되어 있지 않습니다</h1>
  <p>회의록 앱은 연결이 필요합니다. 네트워크를 확인한 뒤 다시 시도해 주세요.</p>
  <button onclick="location.reload()">다시 시도</button>
</div></body></html>`;

self.addEventListener("fetch", (event) => {
  const req = event.request;

  if (req.method !== "GET") return;
  if (req.headers.has("range")) return;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(
        () =>
          new Response(OFFLINE_HTML, {
            status: 503,
            headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
          })
      )
    );
    return;
  }

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC_CACHE);
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok && res.type === "basic") {
          // 배포마다 해시가 바뀐 새 청크가 쌓이므로, 넣을 때 오래된 것부터 잘라 상한을 둔다.
          event.waitUntil(
            cache
              .put(req, res.clone())
              .then(async () => {
                const keys = await cache.keys();
                const extra = keys.length - STATIC_MAX_ENTRIES;
                for (let i = 0; i < extra; i++) await cache.delete(keys[i]);
              })
              .catch(() => {})
          );
        }
        return res;
      })()
    );
  }
  // 그 밖의 같은 오리진 GET(아이콘, manifest, public 파일 등)은 가로채지 않는다.
});
