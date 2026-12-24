"""Render the offline interaction studies from their real, seekable canvas."""

import argparse
import base64
import functools
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import sync_playwright


SOURCE = Path(__file__).resolve().parent
FPS = 60
POSTER_AT = {"ridge": 2.15, "archive": 1.20, "press": 4.70}


class AssetHandler(SimpleHTTPRequestHandler):
    def log_request(self, code="-", size="-"):
        if isinstance(code, int) and code >= 400:
            super().log_request(code, size)


def render_scene(page, scene, output, ffmpeg):
    duration = page.evaluate("key => StudyMotion.tracks[key].duration", scene)
    frames = round(duration * FPS)
    poster_frame = round(POSTER_AT[scene] * FPS)
    with TemporaryDirectory(prefix=f".{scene}-", dir=output) as scratch:
        film = Path(scratch) / f"{scene}.mp4"
        poster = Path(scratch) / f"{scene}.png"
        command = [
            ffmpeg, "-nostdin", "-hide_banner", "-loglevel", "error",
            "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "png", "-i", "pipe:0",
            "-an", "-vf", "scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p",
            "-c:v", "libx264", "-preset", "fast", "-crf", "16", "-threads", "4",
            "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "iec61966-2-1",
            "-movflags", "+faststart", str(film),
        ]
        with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
            try:
                for frame in range(frames):
                    encoded = page.evaluate("""([key, seconds]) => {
                        StudyPlayer.seek(key, seconds);
                        return document.getElementById("film").toDataURL("image/png").split(",")[1];
                    }""", [scene, frame / FPS])
                    data = base64.b64decode(encoded)
                    encoder.stdin.write(data)
                    if frame == poster_frame:
                        poster.write_bytes(data)
                    if (frame + 1) % 120 == 0:
                        print(f"{scene}: {frame + 1}/{frames}", flush=True)
            except BaseException:
                encoder.kill()
                raise
            finally:
                encoder.stdin.close()
            if encoder.wait() != 0:
                raise RuntimeError(f"FFmpeg could not finish {film.name}")
        poster.replace(output / poster.name)
        film.replace(output / film.name)
    print(f"{scene}: {frames} frames, {duration:g} s -> {output / film.name}", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--scene", choices=POSTER_AT, action="append",
                        help="Render just this scene; can be repeated. Default: all three.")
    parser.add_argument("--out", type=Path, default=SOURCE.parent / "out")
    parser.add_argument("--chrome", type=Path, help="Use this Chromium or Chrome executable")
    args = parser.parse_args()
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        parser.error("ffmpeg must be on PATH")
    output = args.out.resolve()
    output.mkdir(parents=True, exist_ok=True)
    handler = functools.partial(AssetHandler, directory=str(SOURCE))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            with sync_playwright() as pw:
                launch = {"executable_path": os.fspath(args.chrome)} if args.chrome else {"channel": "chrome"}
                browser = pw.chromium.launch(headless=True, **launch)
                try:
                    page = browser.new_page(viewport={"width": 1280, "height": 720},
                                            device_scale_factor=1, reduced_motion="no-preference")
                    page.goto(f"http://127.0.0.1:{server.server_port}/index.html?capture=1")
                    page.evaluate("() => StudyPlayer.ready")
                    for scene in dict.fromkeys(args.scene or POSTER_AT):
                        render_scene(page, scene, output, ffmpeg)
                finally:
                    browser.close()
        finally:
            server.shutdown()
            worker.join()


if __name__ == "__main__":
    main()
