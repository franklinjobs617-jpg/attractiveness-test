"""Create capped, metadata-free JPEGs only from the audited synthetic fixtures."""
from base64 import b64encode
from io import BytesIO
from pathlib import Path
import json
import sys

from PIL import Image, ImageDraw, ImageOps

SITE = Path(__file__).resolve().parents[2] / "site"
STUDY = SITE / "research" / "attractiveness-test-repeatability" / "files"


def image(file):
    with Image.open(file) as opened:
        return ImageOps.exif_transpose(opened).convert("RGB")


def background(original):
    result = original.copy()
    draw = ImageDraw.Draw(result)
    width, height = original.size
    # Only alter the upper corners well outside the rendered portrait.
    for row in range(0, round(height * 0.14), 12):
        for col in range(0, round(width * 0.23), 12):
            shade = "#8a765c" if (row + col) % 24 else "#423a37"
            draw.rectangle((col, row, col + 8, row + 8), fill=shade)
            draw.rectangle((width - col - 9, row, width - col - 1, row + 8), fill=shade)
    return result


def fixtures():
    studio = image(SITE / "assets" / "studio.webp")
    width, height = studio.size
    crop = studio.crop((round(width * .13), round(height * .23), round(width * .87), round(height * .90)))
    return {
        "light": (image(STUDY / "s02-normalized.webp"), image(STUDY / "s02-left_dimmed.webp")),
        "background": (studio, background(studio)),
        "crop": (studio, crop),
        "identical": (studio, studio),
        "insufficient": (Image.new("RGB", (512, 512), "#bbb8b0"), Image.new("RGB", (512, 512), "#74726c")),
    }


def jpeg(original):
    frame = original.copy()
    frame.thumbnail((512, 512), Image.Resampling.LANCZOS)
    # A fresh image avoids carrying EXIF, XMP, ICC or comments across decoding.
    clean = Image.new("RGB", frame.size)
    clean.paste(frame)
    with BytesIO() as output:
        clean.save(output, format="JPEG", quality=85)
        return {"width": clean.width, "height": clean.height, "jpeg": b64encode(output.getvalue()).decode("ascii")}


if __name__ == "__main__":
    pairs = fixtures()
    if len(sys.argv) != 2 or sys.argv[1] not in pairs:
        raise SystemExit("Unknown preapproved synthetic fixture.")
    print(json.dumps([jpeg(frame) for frame in pairs[sys.argv[1]]]))
