"""Reopen the delivered files and exercise the controls without saving any edits."""
import json
from pathlib import Path
import sys

import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from make import NAMES


def coords(points):
    values=np.empty(len(points)*3,dtype=np.float32)
    points.foreach_get('co',values)
    return values.reshape(-1,3)


def optic(scene):
    rig=bpy.data.objects['CONTROL / axial separation']
    groups=sorted(rig.children,key=lambda o:o.name)
    dg=bpy.context.evaluated_depsgraph_get()
    assert len(groups)==8
    assert len([obj for obj in scene.objects if obj.name.startswith('Iris leaf')])==9
    limits=[]
    for frame in range(1,scene.frame_end+1,4):
        scene.frame_set(frame)
        cam=scene.camera.evaluated_get(dg)
        for group in groups:
            for part in group.children:
                obj=part.evaluated_get(dg)
                for corner in obj.bound_box:
                    p=world_to_camera_view(scene,cam,obj.matrix_world@Vector(corner))
                    limits.append((p.x,p.y))
    bounds=np.asarray(limits)
    assert bounds.min()>0 and bounds.max()<1, (bounds.min(axis=0),bounds.max(axis=0))
    rig.animation_data_clear()
    spacings=[]
    for value in (0.,1.):
        rig['Separation']=value
        rig.update_tag()
        bpy.context.view_layer.update()
        positions=[obj.evaluated_get(dg).location.z for obj in groups]
        assert np.all(np.diff(positions)>0)
        spacings.append(round(positions[-1]-positions[0],3))
    assert spacings[1]>3*spacings[0]
    return dict(optical_groups=len(groups),iris_leaves=9,axial_span=spacings)


def pavilion(scene):
    obj=bpy.data.objects['CONTROL / tidal gallery']
    mod=obj.modifiers[0]
    ids={s.name:s.identifier for s in mod.node_group.interface.items_tree if s.in_out=='INPUT'}
    tree=bpy.data.node_groups.new('Inspection / realize geometry','GeometryNodeTree')
    for side in ('INPUT','OUTPUT'):
        tree.interface.new_socket(name='Geometry',in_out=side,socket_type='NodeSocketGeometry')
    source=tree.nodes.new('NodeGroupInput')
    out=tree.nodes.new('NodeGroupOutput')
    realize=tree.nodes.new('GeometryNodeRealizeInstances')
    tree.links.new(source.outputs[0],realize.inputs['Geometry'])
    tree.links.new(realize.outputs[0],out.inputs[0])
    obj.modifiers.new('Inspection','NODES').node_group=tree
    measures=[]
    for count,span,crown in [(35,16.,.32),(23,16.,.32),(23,11.,.32),(23,11.,.65)]:
        for name,value in [('Ribs',count),('Span (m)',span),('Crown rise',crown)]:
            mod[ids[name]]=value
        obj.update_tag()
        bpy.context.view_layer.update()
        ev=obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
        geom=ev.to_mesh()
        p=coords(geom.vertices)
        measures.append((len(geom.polygons),round(float(np.ptp(p[:,1])),3),round(float(p[:,2].max()),3)))
        ev.to_mesh_clear()
    assert measures[0][0]-measures[1][0]==12*len(obj.data.polygons),measures
    assert measures[2][1]<measures[1][1]-4.9,measures
    assert measures[3][2]>measures[2][2]+1,measures
    return dict(controls=['Ribs','Span (m)','Crown rise'],faces_length_height=measures)


def drape(scene):
    obj=bpy.data.objects['SILK / baked from cloth solve']
    keys=obj.data.shape_keys.key_blocks
    source=bpy.data.objects['Live cloth / original grid']
    assert any(m.type=='CLOTH' for m in source.modifiers)
    assert source.hide_render and source.hide_viewport and len(keys)==scene.frame_end
    centers=[np.asarray(bpy.data.objects['Collider / '+name].location) for name in ('jade','copper')]
    contacts={}
    closest=[100.,100.]
    floor_min=10.
    def distances(p):
        return [float(np.linalg.norm(p-c,axis=1).min()-r) for c,r in zip(centers,[1.,.67])]
    for i,key in enumerate(keys,1):
        p=coords(key.data)
        floor_min=min(floor_min,float(p[:,2].min()))
        for j,gap in enumerate(distances(p)):
            closest[j]=min(gap,closest[j])
            if gap<=.045:
                contacts.setdefault(('Jade','Copper')[j],i)
    assert len(contacts)==2 and floor_min>=-.005 and min(closest)>=-.01,(contacts,closest,floor_min)
    for name,frame in contacts.items():
        assert scene.timeline_markers[name+' / contact shell'].frame==frame
    def evaluated(frame):
        scene.frame_set(frame)
        ev=obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
        return coords(ev.data.vertices)
    at_end=evaluated(84)
    at_start=evaluated(1)
    visible_clearance=10.
    for f in sorted(set([*contacts.values(),31,54,72,84])):
        p=evaluated(f)
        visible_clearance=min(visible_clearance,*distances(p),float(p[:,2].min()))
    assert visible_clearance>=-.012,visible_clearance
    assert np.max(np.abs(at_end-evaluated(84)))<.0001
    fall=float((at_start-at_end)[:,2].mean())
    assert fall>1.5
    return dict(embedded_frames=len(keys),solver_vertices=len(source.data.vertices),first_contact_frames=contacts,
                mean_descent=round(fall,3),minimum_sampled_surface_clearance=round(visible_clearance,4))


if __name__=='__main__':
    reports={}
    for name,check in [('optic',optic),('pavilion',pavilion),('drape',drape)]:
        path=HERE.parent/NAMES[name]/(name+'.blend')
        bpy.ops.wm.open_mainfile(filepath=str(path))
        scene=bpy.context.scene
        assert scene.camera and scene.render.fps==24
        assert not bpy.data.libraries and not [
            im for im in bpy.data.images if im.source=='FILE' and im.filepath and not im.packed_file]
        reports[name]=check(scene)
        print(name,reports[name],flush=True)
    print('PASS',json.dumps(reports,ensure_ascii=True))
