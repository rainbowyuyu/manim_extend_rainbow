"""Decode, sample and audit the actual deliveries. Pass a scratch directory for evidence."""
import argparse
import io
import json
from pathlib import Path
import subprocess
import wave

import numpy as np
from PIL import Image, ImageDraw


parser = argparse.ArgumentParser()
parser.add_argument("scratch", type=Path)
args = parser.parse_args()
scratch = args.scratch.resolve()
scratch.mkdir(parents=True, exist_ok=True)
project = Path(__file__).resolve().parents[1]
source = project / "source"
samples = {
    "eclipse": (600, [0.1, 2.15, 4.25, 5.65, 9.9]),
    "rail": (720, [1.0, 2.80, 3.83, 5.32, 11.2]),
    "music": (630, [1.76, 3.64, 4.96, 6.85, 9.36]),
    "type": (510, [0.1, 2.56, 3.54, 5.55, 7.8]),
}
sheet = Image.new("RGB", (1500, 764), "#f4f4ee")
pen = ImageDraw.Draw(sheet)
result = {}
for i, (scene, (count, times)) in enumerate(samples.items()):
    movie = str(project / "out" / (scene + ".mp4"))
    streams = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-show_streams", "-of", "json", movie]))["streams"]
    v = next(s for s in streams if s["codec_type"] == "video")
    assert (v["width"], v["height"], v["r_frame_rate"], int(v["nb_frames"])) == (1280,720,"60/1",count)
    assert len(streams) == (2 if scene == "music" else 1)
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-xerror", "-i", movie,
                    "-map", "0", "-f", "null", "-"], check=True)
    result[scene] = {"frames": count, "seconds": float(v["duration"]), "full_decode": True}
    for j, t in enumerate(times):
        data = subprocess.check_output(["ffmpeg", "-hide_banner", "-loglevel", "error", "-ss", str(t),
            "-i", movie, "-frames:v", "1", "-vf", "scale=300:168", "-c:v", "png", "-f", "image2pipe", "pipe:1"])
        frame = Image.open(io.BytesIO(data)).convert("RGB")
        assert np.asarray(frame).std() > 12
        sheet.paste(frame, (300*j,191*i))
        pen.text((300*j+5,191*i+170),f"{scene}    {t:.2f} s",fill="#243829")
sheet.save(scratch / "storyboard.jpg", quality=93)
pcm = np.frombuffer(subprocess.check_output(["ffmpeg", "-hide_banner", "-loglevel", "error", "-i",
    str(project / "out" / "music.mp4"), "-vn", "-ar", "48000", "-ac", "1", "-f", "f32le", "pipe:1"]), dtype="<f4")
js = """global.window=globalThis;require('./model.js');require('./sound.js');
process.stdout.write(Buffer.from(PocketSound.render('music'),'base64'));"""
wav = subprocess.check_output(["node","-e",js], cwd=source)
with wave.open(io.BytesIO(wav), "rb") as stream:
    reference = np.frombuffer(stream.readframes(stream.getnframes()),dtype="<i2").astype(float)/32768
assert len(reference) == 504000 and len(pcm) >= len(reference)
correlations = {}
for onset in [0.56, 4.96, 9.36]:
    start = round(onset*48000)
    a, b = pcm[start:start+4800], reference[start:start+4800]
    similarity = float(np.corrcoef(a,b)[0,1])
    assert similarity > .95, (onset,similarity)
    correlations[str(onset)] = round(similarity,5)
def pitches(t, frequencies):
    a=pcm[round((t+.015)*48000):round((t+.135)*48000)]
    fft=np.abs(np.fft.rfft(a*np.hanning(len(a)),n=16384))
    bins=np.fft.rfftfreq(16384,1/48000)
    levels=[]
    for f in frequencies:
        k=min(np.where(np.abs(bins-f)<10)[0],key=lambda k:-fft[k])
        levels.append([round(float(bins[k]),1), round(float(fft[k]),2)])
        assert fft[k]>20
    return levels
result["music"].update({"sample_rate":48000,"correlation_at_notes":correlations,
    "new_fundamental":pitches(4.96,[784]),"chord_fundamentals":pitches(9.36,[659.26,392]),
    "peak_dBFS":round(float(20*np.log10(np.abs(pcm).max())),2)})
(scratch / "media-audit.json").write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf-8")
print(json.dumps(result,ensure_ascii=False,indent=2))
