"""Run from Blender in background mode; see the example commands in README.md."""
import argparse
import importlib
from pathlib import Path
import sys

import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
NAMES = {'optic':'01-axial-lens','pavilion':'02-tidal-gallery','drape':'03-silk-drop'}
HERO = {'optic':65, 'pavilion':31, 'drape':54}


def render_device(scene):
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for backend in ('OPTIX','CUDA','HIP','METAL'):
        try:
            prefs.compute_device_type = backend
            prefs.refresh_devices()
            devices = [d for d in prefs.devices if d.type == backend]
            if devices:
                for d in prefs.devices:
                    d.use = d.type == backend
                scene.cycles.device = 'GPU'
                print('Rendering on',backend,devices[0].name,flush=True)
                return
        except (TypeError,RuntimeError):
            continue
    scene.cycles.device = 'CPU'


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('case', choices=NAMES)
    parser.add_argument('action',choices=['build','poster','frames','proof'])
    parser.add_argument('--out',type=Path)
    parser.add_argument('--frame',type=int)
    parser.add_argument('--start',type=int)
    parser.add_argument('--end',type=int)
    parser.add_argument('--width',type=int)
    parser.add_argument('--samples',type=int)
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
    destination = HERE.parent / NAMES[args.case]
    blend = destination / (args.case+'.blend')
    if args.action=='build':
        destination.mkdir(parents=True,exist_ok=True)
        scene=importlib.import_module(args.case).build()
        scene.render.filepath='//renders/frame-'
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(blend),compress=True)
        print('Saved',blend,flush=True)
        return
    bpy.ops.wm.open_mainfile(filepath=str(blend))
    scene=bpy.context.scene
    render_device(scene)
    is_sequence = args.action=='frames'
    is_proof = args.action=='proof'
    scene.render.resolution_x = args.width or (960 if is_sequence else 736 if is_proof else 1440)
    scene.render.resolution_y = round(scene.render.resolution_x * 9/16)
    scene.cycles.samples = args.samples or (14 if is_sequence else 10 if is_proof else 64)
    scene.cycles.use_denoising=True
    scene.render.image_settings.file_format='PNG'
    scene.render.image_settings.color_mode='RGB'
    scene.render.image_settings.compression=15
    scene.render.use_persistent_data=is_sequence
    if is_sequence:
        if args.start is not None:
            scene.frame_start=args.start
        if args.end is not None:
            scene.frame_end=args.end
        directory=(args.out or (destination / 'frames')).resolve()
        directory.mkdir(parents=True,exist_ok=True)
        scene.render.filepath=str(directory / 'frame-')
        bpy.ops.render.render(animation=True)
    else:
        frame=args.frame if args.frame is not None else HERO[args.case]
        scene.frame_set(frame)
        file=(args.out or (destination / ('proof.png' if is_proof else 'poster.png'))).resolve()
        file.parent.mkdir(parents=True,exist_ok=True)
        scene.render.filepath=str(file)
        bpy.ops.render.render(write_still=True)


if __name__=='__main__':
    main()
