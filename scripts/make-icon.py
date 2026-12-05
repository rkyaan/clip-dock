"""Generate the app icon (build/icon.png).

Drawn at 2048px then downscaled to 512px so the edges stay smooth.
Run with: python scripts/make-icon.py
"""

import os

from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(__file__), "..", "build", "icon.png")
SIZE = 512
SS = 2048  # supersampling factor of 4x


def vertical_gradient(size, top, bottom):
    strip = Image.new("RGB", (1, size))
    for y in range(size):
        t = y / max(1, size - 1)
        strip.putpixel(
            (0, y), tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3))
        )
    return strip.resize((size, size))


def build():
    # Rounded background with a subtle vertical gradient.
    radius = int(SS * 0.22)
    bg_mask = Image.new("L", (SS, SS), 0)
    ImageDraw.Draw(bg_mask).rounded_rectangle(
        [0, 0, SS - 1, SS - 1], radius=radius, fill=255
    )

    canvas = Image.new("RGB", (SS, SS), (0, 0, 0))
    canvas.paste(vertical_gradient(SS, (26, 31, 42), (13, 16, 21)), (0, 0), bg_mask)

    # Download arrow silhouette.
    arrow_mask = Image.new("L", (SS, SS), 0)
    ad = ImageDraw.Draw(arrow_mask)

    shaft_left, shaft_right = SS * 0.435, SS * 0.565
    ad.rectangle([shaft_left, SS * 0.235, shaft_right, SS * 0.560], fill=255)

    ad.polygon(
        [
            (SS * 0.305, SS * 0.535),
            (SS * 0.695, SS * 0.535),
            (SS * 0.500, SS * 0.755),
        ],
        fill=255,
    )

    # Tray under the arrow.
    ad.rounded_rectangle(
        [SS * 0.285, SS * 0.830, SS * 0.715, SS * 0.895],
        radius=int(SS * 0.032),
        fill=255,
    )

    canvas.paste(
        vertical_gradient(SS, (122, 176, 255), (79, 140, 255)), (0, 0), arrow_mask
    )

    icon = canvas.resize((SIZE, SIZE), Image.LANCZOS)

    out = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    out.paste(icon, (0, 0), bg_mask.resize((SIZE, SIZE), Image.LANCZOS))

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    out.save(OUT, "PNG")
    print(f"wrote {os.path.abspath(OUT)} ({SIZE}x{SIZE})")


if __name__ == "__main__":
    build()
