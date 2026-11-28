import type { Metadata, Viewport } from "next";
import ServiceWorkerRegister from "@/components/Pwa/ServiceWorkerRegister";
import "./globals.css";

export const metadata: Metadata = {
  title: "WOOK'S 회의록 - 지능형 회의록 시스템",
  description: "Clova Speech와 Gemini Pro를 활용한 맞춤형 다면 회의록 자동 생성 시스템",
  applicationName: "WOOK'S 회의록",
  // manifest 링크는 app/manifest.ts 가 있으면 Next 가 자동으로 붙인다.
  // apple-touch-icon 은 app/apple-icon.png 파일 규약으로 붙는다.
  appleWebApp: {
    capable: true,
    title: "WOOK 회의록",
    statusBarStyle: "default",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#18181b",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body>
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
