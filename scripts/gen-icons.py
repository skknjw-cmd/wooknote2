"""PWA / TWA 아이콘 생성 스크립트.

브랜드 이미지가 따로 없어서 단순한 아이콘을 그린다:
배경 #18181b(앱의 --ink) 위에 흰색 굵은 "W", 오른쪽 위에 녹음 표시처럼 보이는 빨간 점(--rec).

실행 (저장소 루트에서):
    python scripts/gen-icons.py

만드는 파일:
    public/icons/icon-192.png           purpose "any"
    public/icons/icon-512.png           purpose "any"
    public/icons/icon-maskable-512.png  purpose "maskable" — 내용을 가운데 안전영역(지름 80% 원) 안에 둔다
    src/app/apple-icon.png              180x180, Next 파일 규약으로 <link rel="apple-touch-icon"> 가 붙는다

필요: Pillow. 폰트는 Windows 의 굵은 폰트(Segoe UI Bold → Arial Bold → 맑은 고딕 Bold 순)를 쓴다.
"""

from __future__ import annotations

import os
import sys

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

BG = (0x18, 0x18, 0x1B, 255)  # --ink
FG = (0xFF, 0xFF, 0xFF, 255)
REC = (0xDC, 0x26, 0x26, 255)  # --rec

FONT_CANDIDATES = [
    r"C:\Windows\Fonts\segoeuib.ttf",
    r"C:\Windows\Fonts\arialbd.ttf",
    r"C:\Windows\Fonts\malgunbd.ttf",
]

# 크게 그린 뒤 줄여서 가장자리를 매끄럽게 한다.
SUPERSAMPLE = 4


def load_font(px: int) -> ImageFont.FreeTypeFont:
    for path in FONT_CANDIDATES:
        if os.path.exists(path):
            return ImageFont.truetype(path, px)
    sys.exit("굵은 폰트를 찾지 못했다: " + ", ".join(FONT_CANDIDATES))


def draw_icon(size: int, content_scale: float) -> Image.Image:
    """size x size 정사각형 아이콘.

    content_scale: 캔버스 한 변 대비 "W" 글자 높이 비율. maskable 은 안전영역 안에 들도록 작게 준다.
    배경은 언제나 가장자리까지 꽉 채운다(런처/OS가 모양을 잘라낸다).
    """
    s = size * SUPERSAMPLE
    img = Image.new("RGBA", (s, s), BG)
    d = ImageDraw.Draw(img)

    # 글자 높이가 content_scale * s 가 되도록 폰트 크기를 맞춘다.
    target_h = content_scale * s
    font_px = int(target_h)
    font = load_font(font_px)
    bbox = d.textbbox((0, 0), "W", font=font)
    h = bbox[3] - bbox[1]
    font_px = int(font_px * target_h / h)
    font = load_font(font_px)
    bbox = d.textbbox((0, 0), "W", font=font)
    w, h = bbox[2] - bbox[0], bbox[3] - bbox[1]

    # 시각적 중심을 살짝 아래로 — 위에 빨간 점이 들어갈 자리를 남긴다.
    x = (s - w) / 2 - bbox[0]
    y = (s - h) / 2 - bbox[1] + h * 0.06
    d.text((x, y), "W", font=font, fill=FG)

    # 녹음 점: "W" 오른쪽 위 모서리 근처.
    r = h * 0.11
    cx = (s + w) / 2 + r * 0.2
    cy = (s - h) / 2 + h * 0.06 - r * 1.1
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=REC)

    return img.resize((size, size), Image.LANCZOS)


def check_safe_zone(img: Image.Image) -> None:
    """maskable: 배경이 아닌 픽셀이 모두 중심에서 반지름 40% 원 안에 있는지 확인."""
    size = img.width
    cx = cy = (size - 1) / 2
    limit = 0.4 * size
    px = img.load()
    worst = 0.0
    for yy in range(size):
        for xx in range(size):
            r, g, b, _ = px[xx, yy]
            if abs(r - BG[0]) + abs(g - BG[1]) + abs(b - BG[2]) > 24:
                dist = ((xx - cx) ** 2 + (yy - cy) ** 2) ** 0.5
                worst = max(worst, dist)
    if worst > limit:
        sys.exit(f"maskable 아이콘 내용이 안전영역 밖으로 나갔다: {worst:.1f}px > {limit:.1f}px")
    print(f"  safe zone ok: 내용 최대 반지름 {worst:.1f}px / 허용 {limit:.1f}px")


def save(img: Image.Image, rel: str) -> None:
    path = os.path.join(ROOT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.convert("RGB").save(path, "PNG", optimize=True)
    print(f"wrote {rel} ({img.width}x{img.height})")


def main() -> None:
    save(draw_icon(192, 0.46), "public/icons/icon-192.png")
    save(draw_icon(512, 0.46), "public/icons/icon-512.png")

    maskable = draw_icon(512, 0.36)
    check_safe_zone(maskable)
    save(maskable, "public/icons/icon-maskable-512.png")

    save(draw_icon(180, 0.46), "src/app/apple-icon.png")


if __name__ == "__main__":
    main()
