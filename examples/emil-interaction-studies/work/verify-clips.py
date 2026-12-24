"""Inspect encoded video, including the actual pixels at interaction boundaries."""
from pathlib import Path
import json
import subprocess
import numpy as np
from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parents[1]
SCENES = {
    "ridge": (450, 129, [0.5, 2.15, 3.3, 6.4]),
    "archive": (480, 72, [0.6, 1.20, 1.65, 5.87]),
    "press": (420, 282, [1.38, 1.85, 4.12, 4.70]),
}
W, H = 384, 216
sheet = Image.new("RGB", (4 * W, 3 * (H + 22)), "white")
label = ImageDraw.Draw(sheet)
report = {}


for row, (scene, (frames, poster_frame, times)) in enumerate(SCENES.items()):
    path = ROOT / "out" / f"{scene}.mp4"
    meta = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries",
        "stream=index,codec_name,width,height,r_frame_rate,nb_frames,duration,pix_fmt",
        "-of", "json", str(path),
    ]))["streams"]
    assert len(meta) == 1
    stream = meta[0]
    assert (stream["width"], stream["height"], stream["codec_name"], stream["r_frame_rate"],
            stream["pix_fmt"], int(stream["nb_frames"])) == (1280, 720, "h264", "60/1", "yuv420p", frames)
    assert abs(float(stream["duration"]) - frames / 60) < .001
    # Decode every frame, through EOF, and keep only the frames selected for the sheet.
    chosen = {round(t * 60) for t in times} | {poster_frame}
    samples = {}
    min_range = 255
    count = 0
    with subprocess.Popen([
            "ffmpeg", "-hide_banner", "-loglevel", "error", "-xerror", "-i", str(path),
            "-map", "0:v:0", "-vf", f"scale={W}:{H}:flags=bicubic", "-pix_fmt", "rgb24",
            "-fps_mode", "passthrough", "-f", "rawvideo", "pipe:1"], stdout=subprocess.PIPE) as decoder:
        while data := decoder.stdout.read(W * H * 3):
            assert len(data) == W * H * 3
            pixels = np.frombuffer(data, dtype=np.uint8)
            min_range = min(min_range, int(pixels.max()) - int(pixels.min()))
            if count in chosen:
                samples[count] = Image.frombytes("RGB", (W,H), data)
            count += 1
        assert decoder.wait() == 0 and count == frames and min_range > 100
    poster = Image.open(path.with_suffix(".png")).convert("RGB").resize((W,H), Image.Resampling.BICUBIC)
    delta = float(np.abs(np.asarray(poster, dtype=float) - np.asarray(samples[poster_frame], dtype=float)).mean())
    assert delta < 4, f"Poster diverges from film at frame {poster_frame}: {delta}"
    for col, t in enumerate(times):
        x, y = W * col, (H + 22) * row
        sheet.paste(samples[round(t * 60)], (x, y))
        label.text((x + 6, y + H + 3), f"{scene}   {t:.2f} s", fill="#203633")
    report[scene] = {**stream, "decoded_frames":count, "poster_frame_zero_based":poster_frame,
                     "poster_mean_rgb_difference_0_to_255":round(delta, 3), "size_bytes":path.stat().st_size}

sheet.save(ROOT / "work" / "film-review.jpg", quality=92)
(ROOT / "work" / "film-verify.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
print(json.dumps(report, indent=2))
