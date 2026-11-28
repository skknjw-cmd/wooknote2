import type { MetadataRoute } from "next";

// /manifest.webmanifest 로 제공된다(Next 파일 규약). 안드로이드 크롬 "앱 설치"와
// 나중에 Bubblewrap(TWA)으로 APK 를 만들 때 이 매니페스트를 읽는다.
// 아이콘 PNG 는 scripts/gen-icons.py 로 다시 만들 수 있다.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "WOOK'S 회의록",
    short_name: "WOOK 회의록",
    description: "회의를 받아쓰고 AI로 정리하는 회의록 앱",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#fafaf9",
    theme_color: "#18181b",
    lang: "ko",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
