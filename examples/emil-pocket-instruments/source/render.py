"""Render the four seekable interaction films and their original paper-reed soundtrack."""
import argparse
import base64
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright


SOURCE = Path(__file__).resolve().parent
SCENES = ("eclipse", "rail", "music", "type")
FPS = 60


def pixels(page, scene, second, mime):
    frame = page.evaluate("""([id, t, mime]) => {
        PocketPlayer.seek(id,t);
        return document.getElementById('film').toDataURL(mime, 0.96).split(',')[1];
    }""", [scene, second, mime])
    return base64.b64decode(frame)


def render(page, scene, output, ffmpeg, posters_only):
    config = page.evaluate("id => PocketModel.configs[id]", scene)
    duration = config["duration"]
    poster = pixels(page, scene, config["poster"], "image/png")
    if posters_only:
        (output / f"{scene}.png").write_bytes(poster)
        return
    frame_count = round(duration * FPS)
    with TemporaryDirectory(prefix=f".{scene}-", dir=output) as folder:
        scratch = Path(folder)
        audio_options = ["-an"]
        if scene == "music":
            wav = scratch / "reeds.wav"
            wav.write_bytes(base64.b64decode(page.evaluate("() => PocketSound.render('music')")))
            audio_options = ["-i", str(wav), "-map", "0:v:0", "-map", "1:a:0",
                             "-c:a", "aac", "-b:a", "160k", "-ar", "48000"]
        movie = scratch / f"{scene}.mp4"
        command = [
            ffmpeg, "-hide_banner", "-loglevel", "error", "-nostdin", "-f", "image2pipe",
            "-framerate", str(FPS), "-c:v", "mjpeg", "-i", "pipe:0", *audio_options,
            "-vf", "scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p",
            "-c:v", "libx264", "-threads", "4", "-preset", "fast", "-crf", "16",
            "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "iec61966-2-1",
            "-movflags", "+faststart", str(movie),
        ]
        with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
            try:
                for i in range(frame_count):
                    encoder.stdin.write(pixels(page, scene, i / FPS, "image/jpeg"))
                    if (i + 1) % 180 == 0:
                        print(f"{scene}  {i+1}/{frame_count}", flush=True)
            except BaseException:
                encoder.kill()
                raise
            finally:
                encoder.stdin.close()
            if encoder.wait():
                raise RuntimeError(f"Encoding failed for {scene}")
        movie.replace(output / movie.name)
        (output / f"{scene}.png").write_bytes(poster)
    print(f"{scene}  {frame_count} frames  {duration:g}s", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--scene", choices=SCENES, action="append")
    parser.add_argument("--out", type=Path, default=SOURCE.parent / "out")
    parser.add_argument("--chrome", type=Path)
    parser.add_argument("--posters-only", action="store_true")
    args = parser.parse_args()
    output = args.out.resolve()
    output.mkdir(parents=True, exist_ok=True)
    ffmpeg = shutil.which("ffmpeg")
    if not args.posters_only and not ffmpeg:
        parser.error("ffmpeg must be on PATH")
    with sync_playwright() as pw:
        launch = {"executable_path": str(args.chrome)} if args.chrome else {"channel": "chrome"}
        browser = pw.chromium.launch(headless=True, **launch)
        try:
            page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
            page.on("pageerror", lambda err: print(f"pageerror: {err}", flush=True))
            page.goto((SOURCE / "index.html").as_uri() + "?capture=1")
            page.evaluate("() => PocketPlayer.ready")
            for scene in dict.fromkeys(args.scene or SCENES):
                render(page, scene, output, ffmpeg, args.posters_only)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
