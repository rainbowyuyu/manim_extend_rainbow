"""Make the frame-matched review reel and inspect the encoded study clips."""
import argparse
from fractions import Fraction
import io
import json
from pathlib import Path
import subprocess
import tempfile

from PIL import Image, ImageDraw, ImageFont


PROJECT = Path(__file__).resolve().parent
ORIGINAL = PROJECT.parent / "blender-skills-showcase"
# Frame numbers here are zero-based video indices.
CASES = [
    ("01-axial-lens", "axial-lens", 96, 60, "镜筒沿轴拆解", "八组零件 · 同一段驱动位移"),
    ("02-tidal-gallery", "rib-gallery", 96, 42, "潮汐木廊 · 35 榀海岸原景", "同跨度 16 米 · 23 榀建筑变体"),
    ("03-silk-drop", "cloth-contact", 84, 38, "丝巾落上双球", "同一段布料解算 · 环绕重拍"),
]


def video_info(path, count):
    result = subprocess.check_output([
        "ffprobe", "-v", "error", "-select_streams", "v:0", "-count_frames",
        "-show_entries", "stream=width,height,r_frame_rate,nb_read_frames,duration",
        "-of", "json", str(path),
    ])
    stream = json.loads(result)["streams"][0]
    assert Fraction(stream["r_frame_rate"]) == 24 and int(stream["nb_read_frames"]) == count, path
    assert abs(float(stream["duration"]) - count / 24) < 1e-5, path
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-xerror", "-i", str(path),
                    "-map", "0:v:0", "-f", "null", "-"], check=True)
    return stream


def frame_at(path, frame):
    encoded = subprocess.check_output([
        "ffmpeg", "-nostdin", "-v", "error", "-ss", f"{frame / 24:.8f}", "-i", str(path),
        "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-",
    ])
    return Image.open(io.BytesIO(encoded)).convert("RGB")


def make_header(path, left, right):
    strip = Image.new("RGB", (1920, 76), "#202625")
    draw = ImageDraw.Draw(strip)
    bold = ImageFont.truetype("C:/Windows/Fonts/msyhbd.ttc", 31)
    body = ImageFont.truetype("C:/Windows/Fonts/msyh.ttc", 25)
    for x, title, note in [(0, "Blender 原版", left), (960, "Vork 重拍", right)]:
        draw.text((x + 26, 37), title, font=bold, anchor="lm", fill="#f5f2e8")
        draw.text((x + 934, 37), note, font=body, anchor="rm", fill="#d4dacd")
    draw.line((959, 10, 959, 65), fill="#61685f", width=2)
    strip.save(path)


def build(out):
    checks = PROJECT / "checks"
    checks.mkdir(exist_ok=True)
    out.parent.mkdir(parents=True, exist_ok=True)
    proof = Image.new("RGB", (1080, 3 * 302), "#202625")
    report = {}
    with tempfile.TemporaryDirectory(dir=out.parent) as scratch:
        inputs, filters = [], []
        for i, (orig, slug, count, poster, left, right) in enumerate(CASES):
            blender = ORIGINAL / orig / "preview.mp4"
            vork = PROJECT / "previews" / (slug + ".mp4")
            streams = [video_info(p, count) for p in (blender, vork)]
            assert all((s["width"], s["height"]) == (1280, 720) for s in streams)
            meta = json.loads(vork.with_suffix(".mp4.meta.json").read_text(encoding="utf-8"))
            assert [f["index"] for f in meta["frames"]] == list(range(count))
            invalid = sum(f["invalid_pixel_count"] for f in meta["frames"])
            assert invalid == 0, (slug, invalid)
            report[slug] = {"frames": count, "sources_fully_decoded": 2, "invalid_pixels": invalid,
                            "render_warnings": [w["code"] for w in meta["warnings"]]}
            frame_at(vork, poster).save(vork.with_suffix(".jpg"), quality=93, subsampling=0)
            for col, n in enumerate((0, poster, count - 1)):
                for row, path in enumerate((blender, vork)):
                    image = frame_at(path, n).resize((264, 148), Image.Resampling.LANCZOS)
                    proof.paste(image, (136 + col * 306, 302 * i + row * 150))
            label = ImageDraw.Draw(proof)
            font = ImageFont.truetype("C:/Windows/Fonts/msyh.ttc", 17)
            for row, name in enumerate(("Blender", "Vork")):
                label.text((16, i * 302 + row * 150 + 63), name, font=font, fill="#f5f2e8")
            header = Path(scratch) / (slug + ".png")
            make_header(header, left, right)
            inputs.extend(["-i", str(blender), "-i", str(vork), "-loop", "1", "-framerate", "24",
                           "-t", str(count / 24), "-i", str(header)])
            # The original PNG-to-x264 command uses swscale's default 601 matrix
            # and carries the sRGB transfer tag. Put both display encodings in 709.
            filters.extend([
                f"[{i*3}:v]zscale=w=960:h=540:filter=lanczos:matrixin=170m:transferin=iec61966-2-1:"
                f"primariesin=709:matrix=709:transfer=709:primaries=709:range=limited,setsar=1[l{i}]",
                f"[{i*3+1}:v]scale=960:540:flags=lanczos,setsar=1[r{i}]",
                f"[l{i}][r{i}]hstack=inputs=2:shortest=1[p{i}]",
                f"[{i*3+2}:v]scale=out_color_matrix=bt709,format=yuv420p,setsar=1[t{i}]",
                f"[t{i}][p{i}]vstack=inputs=2:shortest=1,setpts=PTS-STARTPTS[s{i}]",
            ])
        filters.append("[s0][s1][s2]concat=n=3:v=1:a=0[out]")
        temp = Path(scratch) / out.name
        subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-xerror", *inputs, "-filter_complex",
                        ";".join(filters), "-map", "[out]", "-an", "-c:v", "libx264", "-preset", "medium",
                        "-crf", "17", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_trc", "bt709",
                        "-color_primaries", "bt709", "-movflags", "+faststart", str(temp)], check=True)
        report["comparison"] = video_info(temp, sum(c[2] for c in CASES))
        temp.replace(out)
    proof.save(checks / "encoded-contact-sheet.jpg", quality=91)
    (checks / "encoded-video.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True)
    build(parser.parse_args().out.resolve())
