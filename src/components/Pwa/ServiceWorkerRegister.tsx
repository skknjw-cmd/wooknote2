"use client";

import { useEffect } from "react";

/**
 * public/sw.js 를 등록한다. production 빌드에서만 — 개발 서버에서 서비스워커가
 * 붙으면 HMR 청크를 캐시하는 등 헷갈리는 일이 생긴다.
 * 화면에는 아무것도 그리지 않는다.
 */
export default function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch((err) => console.warn("[sw] 등록 실패:", err));
  }, []);
  return null;
}
