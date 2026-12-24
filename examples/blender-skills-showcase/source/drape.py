"""A two-contact cloth solve with portable, random-access playback."""
import math

import bpy
import numpy as np

from studio import area, box, camera, collection, grain, markers, mat, mesh, scene_setup, show_control, sphere


def silk(name,color):
    fabric=mat(name,color,.39,.06,**{'Sheen Weight':.48,'Sheen Roughness':.42,
                                     'Anisotropic':.26,'Coat Weight':.075})
    tree=fabric.node_tree
    uv=tree.nodes.new('ShaderNodeTexCoord')
    bands=[]
    for direction,scale in [('X',87.),('Y',73.)]:
        w=tree.nodes.new('ShaderNodeTexWave')
        w.wave_type='BANDS'
        w.bands_direction=direction
        w.inputs['Scale'].default_value=scale
        w.inputs['Distortion'].default_value=.16
        tree.links.new(uv.outputs['UV'],w.inputs['Vector'])
        bands.append(w)
    weave=tree.nodes.new('ShaderNodeMath')
    weave.operation='MULTIPLY'
    for i,n in enumerate(bands):
        tree.links.new(n.outputs['Fac'],weave.inputs[i])
    bump=tree.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value=.073
    bump.inputs['Distance'].default_value=.004
    tree.links.new(weave.outputs[0],bump.inputs['Height'])
    tree.links.new(bump.outputs['Normal'],tree.nodes.get('Principled BSDF').inputs['Normal'])
    return fabric


def scarf(group):
    nx,ny=67,53
    verts,faces=[],[]
    for iy in range(ny):
        for ix in range(nx):
            u,v=ix/(nx-1),iy/(ny-1)
            x,y=(u-.5)*4.40,(v-.5)*3.19
            a=math.radians(12)
            verts.append((x*math.cos(a)-y*math.sin(a)-.03,
                          x*math.sin(a)+y*math.cos(a)+.42,
                          3.28+.13*x-.07*y+.027*math.sin(3*x+y)))
            if ix and iy:
                t=iy*nx+ix
                faces.append((t-nx-1,t-nx,t,t-1))
    materials=[silk('Midnight peacock silk',(.015,.115,.218)),
               silk('Bone silk selvage',(.78,.63,.36)),silk('Vermilion thread',(.73,.125,.04)),
               silk('Ink selvage',(.012,.036,.06))]
    obj=mesh('Live cloth / original grid',verts,faces,group,materials)
    uv=obj.data.uv_layers.new(name='Woven coordinates')
    for face in obj.data.polygons:
        iy,ix=divmod(face.index,nx-1)
        edge=min(ix,nx-2-ix,iy,ny-2-iy)
        face.material_index=3 if edge==0 else 1 if edge in (2,3) else 2 if edge==5 else 0
        face.use_smooth=True
        for index in face.loop_indices:
            y,x=divmod(obj.data.loops[index].vertex_index,nx)
            uv.data[index].uv=(x/(nx-1),y/(ny-1))
    return obj


def collision(obj):
    obj.modifiers.new('Cloth contact surface','COLLISION')
    obj.collision.thickness_outer=.015
    obj.collision.cloth_friction=12


def bake_scarf(scene,source,exhibit,colliders):
    cloth=source.modifiers.new('Woven silk / unpinned','CLOTH')
    cfg=cloth.settings
    cfg.quality=8
    cfg.mass=.18
    cfg.tension_stiffness=32
    cfg.compression_stiffness=32
    cfg.shear_stiffness=14
    cfg.bending_stiffness=.31
    cfg.air_damping=1.1
    cfg.time_scale=.84
    contact=cloth.collision_settings
    contact.use_collision=True
    contact.collision_quality=6
    contact.distance_min=.016
    contact.use_self_collision=True
    contact.self_distance_min=.014
    cloth.point_cache.frame_start=1
    cloth.point_cache.frame_end=scene.frame_end
    baked=bpy.data.objects.new('SILK / baked from cloth solve',source.data.copy())
    exhibit.objects.link(baked)
    baked.shape_key_add(name='Release')
    keys=baked.data.shape_keys
    keys.use_relative=False
    coords=np.empty(len(source.data.vertices)*3,dtype=np.float32)
    first_contact={}
    for f in range(1,scene.frame_end+1):
        scene.frame_set(f)
        evaluated=source.evaluated_get(bpy.context.evaluated_depsgraph_get())
        evaluated.data.vertices.foreach_get('co',coords)
        key=keys.key_blocks[0] if f==1 else baked.shape_key_add(name='Solve %03d'%f,from_mix=False)
        key.data.foreach_set('co',coords)
        key.interpolation='KEY_LINEAR'
        for name,center,radius in colliders:
            distance=np.linalg.norm(coords.reshape(-1,3)-center,axis=1).min()-radius
            if name not in first_contact and distance<=.045:
                first_contact[name]=f
        if f%20==0:
            print('Cloth sample',f,'lowest vertex',round(float(coords[2::3].min()),3),flush=True)
    pref=bpy.context.preferences.edit
    old=pref.keyframe_new_interpolation_type
    try:
        pref.keyframe_new_interpolation_type='LINEAR'
        for f,key in [(1,keys.key_blocks[0]),(scene.frame_end,keys.key_blocks[-1])]:
            keys.eval_time=key.frame
            keys.keyframe_insert(data_path='eval_time',frame=f)
    finally:
        pref.keyframe_new_interpolation_type=old
    source.hide_render=True
    source.hide_viewport=True
    smooth=baked.modifiers.new('Smooth the solved folds','SUBSURF')
    smooth.levels=1
    smooth.render_levels=2
    hem=baked.modifiers.new('Textile thickness','SOLIDIFY')
    hem.thickness=.008
    hem.offset=0
    return baked,first_contact


def build():
    scene=scene_setup('03 / Silk in free fall',84,(.57,.58,.65),.36)
    exhibit,source_collection,studio=collection('Drop study'),collection('Simulation source'),collection('Studio')
    surface=grain(mat('Warm cast plaster',(.44,.34,.25),.7),(.8,.8,.8),
                  (.38,.30,.225),(.48,.385,.29),.06,.014)
    floor=box('Plaster / collision plane',(0,0,-.15),(160,160,.30),studio,surface)
    collision(floor)
    stone=grain(mat('Deep green serpentine',(.04,.12,.11),.29,.23),(3.6,3.6,3.6),
                (.035,.074,.061),(.15,.21,.16),.08,.014)
    copper=mat('Brushed copper',(.58,.215,.075),.30,.84)
    ball1=sphere('Collider / jade',(-.79,-.08,1.00),1.00,exhibit,stone)
    ball2=sphere('Collider / copper',(.98,-.34,.67),.67,exhibit,copper)
    for obj in [ball1,ball2]:
        collision(obj)
    source=scarf(source_collection)
    baked,first_contact=bake_scarf(scene,source,exhibit,[
        ('Jade',np.array(ball1.location),1.00),('Copper',np.array(ball2.location),.67)])
    area('Tall softbox',(-3.4,-2.8,7.2),(0,0,1.2),620,(1,.90,.77),4,5)
    area('Sky through window',(2.9,2.6,6.3),(0,0,1.3),880,(.73,.87,1),3,5)
    area('Front bounce',(2,-5,2.4),(0,0,1),180,(1,.89,.77),3,3.2)
    camera([(1,(-3.2,-9.3,5.85),(0,.14,1.88)),(25,(-5.9,-5.8,5.05),(0,.10,1.63)),
            (54,(-6.4,2.75,4.55),(-.06,.19,1.03)),(84,(-5.30,5.95,4.82),(-.04,.26,.97))],43)
    markers(scene,[(1,'Release'),(41,'Slip and fold'),(67,'Settling')])
    for name,frame in first_contact.items():
        markers(scene,[(frame,name+' / contact shell')])
    scene.frame_set(54)
    show_control(baked)
    return scene
