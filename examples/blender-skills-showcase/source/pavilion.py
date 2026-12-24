"""A tidal gallery. One curved timber rib is the geometry-node group's source."""
import math
import random

import bpy
import bmesh
from mathutils import Vector, noise

from studio import camera, collection, grain, markers, mat, mesh, move, scene_setup, show_control


def timber_rib(group, wood, endgrain):
    points = []
    for i in range(61):
        t = math.pi*i/60
        points.append(Vector((2.34*math.cos(t)+.35*math.sin(t)**2,3.45*math.sin(t)-.035)))
    profile=[(-.42,-.5),(.42,-.5),(.50,-.40),(.50,.40),(.42,.50),(-.42,.50),(-.50,.40),(-.50,-.40)]
    verts=[]
    for i,p in enumerate(points):
        direction=points[min(60,i+1)]-points[max(0,i-1)]
        normal=Vector((direction.y,-direction.x)).normalized()
        for h,y in profile:
            offset=p+normal*h*.256
            verts.append((offset.x,y*.132,offset.y))
    faces=[tuple(reversed(range(8)))]
    for i in range(60):
        for j in range(8):
            faces.append((8*i+j,8*i+(j+1)%8,8*(i+1)+(j+1)%8,8*(i+1)+j))
    faces.append(tuple(range(480,488)))
    obj=mesh('CONTROL / tidal gallery',verts,faces,group,[wood,endgrain])
    for f in obj.data.polygons:
        f.material_index = int(f.index in (0,len(faces)-1))
    bm=bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(obj.data)
    bm.free()
    return obj


def gallery_nodes(obj, deck, steel):
    tree=bpy.data.node_groups.new('Tidal gallery / rib rhythm and deck','GeometryNodeTree')
    def socket(name, side, kind, default=None, limits=None):
        s=tree.interface.new_socket(name=name,in_out=side,socket_type=kind)
        if default is not None:
            s.default_value=default
            s.min_value,s.max_value=limits
        return s
    socket('Geometry','OUTPUT','NodeSocketGeometry')
    socket('Geometry','INPUT','NodeSocketGeometry')
    socket('Ribs','INPUT','NodeSocketInt',35,(4,100))
    socket('Span (m)','INPUT','NodeSocketFloat',16.,(4.,32.))
    socket('Crown rise','INPUT','NodeSocketFloat',.32,(0.,.8))
    def node(kind,label,x,y):
        n=tree.nodes.new(kind)
        n.label=label
        n.location=(x,y)
        return n
    def put(target,value):
        if isinstance(value,bpy.types.NodeSocket):
            tree.links.new(value,target)
        else:
            target.default_value=value
    def mathop(op,label,a,b,x,y):
        n=node('ShaderNodeMath',label,x,y)
        n.operation=op
        put(n.inputs[0],a)
        if b is not None:
            put(n.inputs[1],b)
        return n.outputs[0]
    def vector(label,xyz,x,y):
        n=node('ShaderNodeCombineXYZ',label,x,y)
        for i,value in enumerate(xyz):
            put(n.inputs[i],value)
        return n.outputs[0]
    def line(label,count,offset,start,x,y):
        n=node('GeometryNodeMeshLine',label,x,y)
        put(n.inputs['Count'],count)
        put(n.inputs['Offset'],offset)
        put(n.inputs['Start Location'],start)
        return n.outputs['Mesh']
    def block(label,size,material,x,y):
        cube=node('GeometryNodeMeshCube',label,x,y)
        put(cube.inputs['Size'],size)
        m=node('GeometryNodeSetMaterial',material.name,x+185,y)
        put(m.inputs['Geometry'],cube.outputs['Mesh'])
        put(m.inputs['Material'],material)
        return m.outputs[0]
    def instances(label,points,shape,scale,x,y):
        n=node('GeometryNodeInstanceOnPoints',label,x,y)
        put(n.inputs['Points'],points)
        put(n.inputs['Instance'],shape)
        put(n.inputs['Scale'],scale)
        return n.outputs['Instances']
    ctrl=node('NodeGroupInput','Gallery dimensions',-1260,380).outputs
    gaps=mathop('SUBTRACT','Spaces between ribs',ctrl['Ribs'],1,-1030,600)
    step=mathop('DIVIDE','Bay spacing',ctrl['Span (m)'],gaps,-830,650)
    rib_points=line('Rib stations',ctrl['Ribs'],vector('Longitudinal spacing',(0,step,0),-630,660),(0,0,0),-430,680)
    index=node('GeometryNodeInputIndex','Rib index',-1030,320).outputs[0]
    t=mathop('DIVIDE','Position along gallery',index,gaps,-830,320)
    phase=mathop('MULTIPLY','Half wave',t,math.pi,-630,320)
    wave=mathop('SINE','Crown profile',phase,None,-430,320)
    rise=mathop('MULTIPLY','Crown amplitude',wave,ctrl['Crown rise'],-230,320)
    scale=mathop('ADD','Base height',rise,1,-30,320)
    ribs=instances('Bent timber ribs',rib_points,ctrl['Geometry'],vector('Crown scale',(1,1,scale),180,320),410,640)
    plank_step=mathop('DIVIDE','Plank pitch',ctrl['Span (m)'],84,-1030,-100)
    plank_width=mathop('MULTIPLY','Open seams',plank_step,.967,-820,-270)
    plank_size=vector('Deck module',(5.13,plank_width,.16),-600,-250)
    plank=block('One timber board',plank_size,deck,-395,-235)
    plank_points=line('Deck board centres',85,vector('Board spacing',(0,plank_step,0),-600,0),(0,0,-.10),-395,-20)
    planks=instances('Walk surface',plank_points,plank,(1,1,1),200,-40)
    support_step=mathop('DIVIDE','Pier spacing',ctrl['Span (m)'],6,-1030,-600)
    direction=vector('Pier stations',(0,support_step,0),-820,-600)
    piers=[]
    pier=block('One pile',(.19,.26,2.7),steel,-395,-800)
    for i,xpos in enumerate([-1.94,1.94]):
        stations=line('Pile row',7,direction,(xpos,0,-1.52),-395,-495-i*155)
        piers.append(instances('Marine pile row',stations,pier,(1,1,1),200,-505-i*170))
    bench_length=mathop('MULTIPLY','Bench length',ctrl['Span (m)'],.32,-1030,-1050)
    bench_middle=mathop('MULTIPLY','Bench centre',ctrl['Span (m)'],.61,-1030,-1240)
    def placed(label,shape,translation,x,y):
        transform=node('GeometryNodeTransform',label,x,y)
        put(transform.inputs['Geometry'],shape)
        put(transform.inputs['Translation'],translation)
        return transform.outputs[0]
    seat=block('Bench seat',vector('Seat sizes',(.49,bench_length,.10),-820,-1040),deck,-600,-1040)
    seat=placed('Place bench top',seat,vector('Seat position',(-1.64,bench_middle,.43),-230,-1100),200,-1040)
    foot=block('Bench pedestal',(.29,.17,.39),steel,-600,-1460)
    bench_parts=[seat]
    for i,ratio in enumerate([.48,.74]):
        position=mathop('MULTIPLY','Leg station',ctrl['Span (m)'],ratio,-1030,-1460-i*180)
        bench_parts.append(placed('Place bench leg',foot,vector('Foot location',(-1.64,position,.18),-230,-1380-i*180),200,-1330-i*210))
    join=node('GeometryNodeJoinGeometry','Gallery',730,260)
    for part in [ribs,planks,*piers,*bench_parts]:
        put(join.inputs[0],part)
    output=node('NodeGroupOutput','Output',960,260)
    put(output.inputs['Geometry'],join.outputs[0])
    mod=obj.modifiers.new('Gallery / editable dimensions','NODES')
    mod.node_group=tree
    return mod


def coastal_water(group):
    green=mat('Atlantic / wind riffle',(.013,.078,.073),.20,.10,**{'IOR':1.333,'Coat Weight':.28,'Coat Roughness':.13})
    tree=green.node_tree
    tex=tree.nodes.new('ShaderNodeTexCoord')
    vec=tree.nodes.new('ShaderNodeVectorMath')
    vec.operation='MULTIPLY'
    vec.inputs[1].default_value=(.75,2.8,.4)
    tree.links.new(tex.outputs['Object'],vec.inputs[0])
    drift=tree.nodes.new('ShaderNodeVectorMath')
    drift.operation='ADD'
    tree.links.new(vec.outputs[0],drift.inputs[0])
    for frame,shift in ((1,0.),(96,1.3)):
        drift.inputs[1].default_value=(shift*.4,shift,0)
        drift.inputs[1].keyframe_insert('default_value',frame=frame)
    n=tree.nodes.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value=2.1
    n.inputs['Detail'].default_value=2
    tree.links.new(drift.outputs[0],n.inputs['Vector'])
    bump=tree.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value=.20
    bump.inputs['Distance'].default_value=.07
    tree.links.new(n.outputs['Fac'],bump.inputs['Height'])
    tree.links.new(bump.outputs['Normal'],tree.nodes.get('Principled BSDF').inputs['Normal'])
    verts,faces=[],[]
    nx,ny=194,180
    for j in range(ny):
        y=-39+j*.73
        for i in range(nx):
            x=-71+i*.73
            z=-1.02+.052*math.sin(x*.72+y*.47)+.023*math.sin(y*1.52-x*.18)
            verts.append((x,y,z))
            if i and j:
                a=j*nx+i
                faces.append((a-nx-1,a-nx,a,a-1))
    sea=mesh('Wind over the inlet',verts,faces,group,[green])
    for f in sea.data.polygons:
        f.use_smooth=True
    mesh('Open sea to the horizon',[(-9000,-9000,-1.16),(9000,-9000,-1.16),(9000,9000,-1.16),(-9000,9000,-1.16)],[(0,1,2,3)],group,[green])


def build():
    scene=scene_setup('02 / Tidal gallery',96,(.5,.62,.8))
    main,coast=collection('Architecture'),collection('Coast')
    timber=grain(mat('Steam bent larch',(.5,.22,.075),.40),(5.8,32,2.4),(.16,.056,.016),(.55,.265,.085),.08,.009)
    endgrain=mat('Sealed end grain',(.28,.14,.055),.43)
    oak=grain(mat('Salt washed deck',(.33,.22,.125),.5),(.65,16,4),(.19,.12,.064),(.47,.32,.17),.11,.012)
    steel=mat('Weathered piles',(.11,.14,.14),.48,.42)
    obj=timber_rib(main,timber,endgrain)
    gallery_nodes(obj,oak,steel)
    coastal_water(coast)

    rock=grain(mat('Tidal basalt',(.12,.15,.15),.57),(1.9,2.4,4),(.068,.084,.079),(.25,.28,.25),.21,.10)
    rng=random.Random(34)
    for i in range(34):
        side=-1 if i%3 else 1
        x=side*rng.uniform(4.1,15)
        y=rng.uniform(-6,31)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3,radius=1,location=(x,y,-1.12))
        objrock=bpy.context.object
        move(objrock,coast)
        objrock.name='Basalt outcrop'
        size=rng.uniform(.25,1.17)
        for v in objrock.data.vertices:
            n=noise.noise_vector(v.co*2.25+Vector((i,0,0))).x
            v.co*=1+.19*n
            v.co.z=min(.69,v.co.z)
        objrock.scale=(2.3*size,1.24*size,.87*size)
        objrock.rotation_euler.z=rng.uniform(-2,2)
        objrock.data.materials.append(rock)
        for f in objrock.data.polygons:
            f.use_smooth=True
    for row,(distance,height,tint) in enumerate([(55,4.4,(.055,.10,.091)),(82,7.1,(.10,.17,.19))]):
        coastmat=mat('Distant headland '+str(row),tint,.93)
        verts,faces=[],[]
        for j in range(14):
            for i in range(181):
                x=-90+i
                y=distance+j*.88+2.1*math.sin(x*.11)
                h=height*(.44+.24*math.sin(x*.121+row*1.4)+.15*math.cos(x*.30+row)+.17*math.sin(x*.063))
                h*=max(0.,min(1.,(abs(x-2)-4)/16))
                terrain=noise.fractal(Vector((x*.21,j*.22,row+.8)),1.2,2.,3)
                crest=max(0.,math.sin(math.pi*j/13))
                verts.append((x,y,-1.21+max(0,h)*crest**.77*(1+.18*terrain)))
                if i and j:
                    a=j*181+i
                    faces.append((a-182,a-181,a,a-1))
        land=mesh('Headland '+str(row),verts,faces,coast,[coastmat])
        for face in land.data.polygons:
            face.use_smooth=True

    world=scene.world.node_tree
    sky=world.nodes.new('ShaderNodeTexSky')
    sky.sky_type='MULTIPLE_SCATTERING'
    sky.sun_elevation=math.radians(15)
    sky.sun_rotation=math.radians(153)
    sky.sun_size=math.radians(1.2)
    sky.sun_disc=True
    world.links.new(sky.outputs[0],world.nodes.get('Background').inputs[0])
    world.nodes.get('Background').inputs['Strength'].default_value=.23
    scene.view_settings.exposure=-.60
    cam=camera([(1,(-11.1,-10.7,6.1),(0,6.7,1.45)),(31,(-7.2,-8.7,4.1),(0,6.1,1.70)),
            (66,(-.9,-4.2,2.05),(.05,8.9,1.85)),(96,(.34,2.1,1.70),(.15,13.2,1.95))],30)
    cam.data.clip_end=15000
    markers(scene,[(1,'Coastal elevation'),(31,'Bent wood'),(66,'Threshold'),(96,'Inside the arcade')])
    scene.frame_set(31)
    show_control(obj)
    return scene
