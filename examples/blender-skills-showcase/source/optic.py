"""An original studio lens study. All distances are in scene units."""
import math

import bpy
from studio import area, bevel, box, camera, collection, empty, grain, markers, mat, mesh, scene_setup, show_control


def lathe(name, profile, material, group, parent, corrugation=0, count=144):
    verts, faces = [], []
    n = len(profile)
    for i in range(count):
        a = math.tau*i/count
        for r,z in profile:
            fluting = corrugation * (0.5 + 0.5*math.cos(a*60)) if r > 1.13 else 0
            verts.append(((r+fluting)*math.cos(a), (r+fluting)*math.sin(a), z))
    for i in range(count):
        for j in range(n):
            k = (i+1)%count
            faces.append((i*n+j,k*n+j,k*n+(j+1)%n,i*n+(j+1)%n))
    obj = mesh(name, verts, faces, group, [material])
    obj.parent = parent
    for f in obj.data.polygons:
        f.use_smooth = True
    return obj


def collar(name, ro, ri, z, h, material, group, parent, flute=0):
    ch = min(.029, h*.21, (ro-ri)*.21)
    profile = [(ri+ch,z-h/2),(ro-ch,z-h/2),(ro,z-h/2+ch),(ro,z+h/2-ch),
               (ro-ch,z+h/2),(ri+ch,z+h/2),(ri,z+h/2-ch),(ri,z-h/2+ch)]
    return lathe(name,profile,material,group,parent,flute,360 if flute else 144)


def glass(name,r,z,sag,material,group,parent):
    curve = [(max(.00015,r*i/20),z-.03-sag*(1-(i/20)**2)) for i in range(21)]
    curve += [(max(.00015,r*i/20),z+.03+sag*(1-(i/20)**2)) for i in range(20,-1,-1)]
    return lathe(name,curve,material,group,parent)


def build():
    scene = scene_setup('01 / Axial lens',96,(.23,.30,.40),.46)
    studio = collection('Studio')
    parts = collection('Optical assembly')
    dark = mat('Anodized graphite',(.07,.082,.092),.27,.85)
    rubber = mat('Fine grip / graphite',(.023,.030,.034),.45,.16)
    silver = mat('Diamond cut aluminium',(.63,.69,.72),.23,.92)
    brass = mat('Champagne brass',(.68,.32,.075),.25,.86)
    iris = mat('Titanium iris',(.19,.225,.24),.32,.79)
    orange = mat('Vermilion index',(.90,.14,.034),.31,.30)
    letter = mat('Engraving infill',(.77,.72,.53),.34,.3)
    coat = mat('Coated optical crown',(.65,.88,.94),.055,.06,
               **{'Transmission Weight':.9,'IOR':1.49,'Coat Weight':.32,'Coat Roughness':.055,
                  'Thin Film Thickness':390.,'Thin Film IOR':1.39})
    rearcoat = mat('Rear optical flint',(.85,.72,.92),.055,.055,**{'Transmission Weight':.88,'IOR':1.59,'Coat Weight':.28})
    floor = grain(mat('Slate cyclorama',(.10,.13,.15),.51,.12),(3,3,3),(.038,.056,.067),(.068,.092,.106),.035,.005)
    sweep=[(-35,0),(8,0)]
    for i in range(1,25):
        angle=math.pi*i/48
        sweep.append((8+6*math.sin(angle),6-6*math.cos(angle)))
    sweep.append((14,32))
    verts=[(x,y,z) for y,z in sweep for x in (-50,50)]
    backdrop=mesh('Seamless studio sweep',verts,[(i,i+1,i+3,i+2) for i in range(0,len(verts)-2,2)],studio,[floor])
    for face in backdrop.data.polygons:
        face.use_smooth=True

    rig = empty('CONTROL / axial separation',parts)
    rig.location = (0,0,2.78)
    rig.rotation_euler = (0,math.radians(76),math.radians(-33))
    rig['Separation'] = 0.0
    rig.id_properties_ui('Separation').update(min=0,max=1,description='Assembled at 0, fully exploded at 1')
    for f,v in [(1,0.),(13,0.),(58,1.),(72,1.),(96,.09)]:
        rig['Separation'] = v
        rig.keyframe_insert(data_path='["Separation"]',frame=f)
    layout = [
        ('01 / bayonet',-1.16,-4.12),('02 / flint doublet',-.81,-2.95),
        ('03 / helicoid',-.5,-1.94),('04 / nine-blade diaphragm',-.09,-.80),
        ('05 / crown element',.15,.44),('06 / focusing barrel',.46,1.67),
        ('07 / front element',.79,2.89),('08 / name ring',1.02,4.02)]
    layers = []
    for label,rest,opened in layout:
        layer = empty(label,parts)
        layer.parent = rig
        driver = layer.driver_add('location',2).driver
        var = driver.variables.new()
        var.name = 'opening'
        var.targets[0].id, var.targets[0].data_path = rig,'["Separation"]'
        driver.expression = f'{rest}+({opened-rest})*opening'
        layers.append(layer)
    collar('Rear bayonet / base',1.10,.70,0,.22,silver,parts,layers[0])
    collar('Mount / inner light trap',.85,.63,.085,.12,dark,parts,layers[0])
    for i in range(6):
        a = math.tau*i/6
        o = box('Mount lug',(.97*math.cos(a),.97*math.sin(a),.13),(.34,.14,.085),parts,brass,.028)
        o.rotation_euler.z=a+math.pi/2
        o.parent=layers[0]
    collar('Doublet carrier',.88,.76,0,.15,dark,parts,layers[1])
    glass('Rear glass',.79,0,.10,rearcoat,parts,layers[1])
    collar('Helicoid core',1.19,.92,0,.42,dark,parts,layers[2])
    for i in range(7):
        collar('Turned thread %02d'%i,1.206,.998,-.165+.055*i,.028,brass,parts,layers[2])
    collar('Diaphragm carrier',1.06,.79,0,.13,brass,parts,layers[3])
    collar('Diaphragm retainer',.99,.80,.075,.035,dark,parts,layers[3])
    for i in range(9):
        a = math.tau*i/9
        outline=[(.83,0),(.83,.71),(.42,1.04),(.28,1.02),(.31,.48),(.63,.12)]
        pts=[(r*math.cos(a+b),r*math.sin(a+b),.025+i*.0018) for r,b in outline]
        blade=mesh('Iris leaf %02d'%(i+1),pts,[tuple(range(len(pts)))],parts,[iris if i%2 else dark])
        blade.parent=layers[3]
        solid=blade.modifiers.new('Leaf gauge','SOLIDIFY')
        solid.thickness=.006
    collar('Cemented group bezel',1.00,.88,0,.10,silver,parts,layers[4])
    glass('Positive crown glass',.905,0,.15,coat,parts,layers[4])
    collar('Scalloped focus barrel',1.25,1.02,0,.58,rubber,parts,layers[5],.065)
    for z in [-.285,.285]:
        collar('Bright barrel edge',1.27,1.035,z,.034,silver,parts,layers[5])
    collar('Front cell',1.16,1.015,0,.14,dark,parts,layers[6])
    glass('Large front glass',1.035,0,.14,coat,parts,layers[6])
    collar('Front brass hairline',1.18,1.125,.048,.032,brass,parts,layers[6])
    collar('Engraved face',1.29,.99,0,.165,dark,parts,layers[7])
    collar('Front face chamfer',1.293,1.265,.055,.025,silver,parts,layers[7])
    for i in range(64):
        a=math.tau*i/64
        r=1.172
        line=box('Index %02d'%i,(r*math.cos(a),r*math.sin(a),.084),
                 (.105 if i%8==0 else .041,.030 if i%8==0 else .015,.004),
                 parts,orange if i%8==0 else letter)
        line.parent=layers[7]
        line.rotation_euler.z=a
    area('Key / sail',(-2.5,-3.5,9),(0,0,2),1050,(.92,.96,1),7,3)
    area('Warm edge',(0,4,6.5),(0,0,2.2),1750,(1,.72,.43),8,1.65)
    area('Left cool strip',(-5,-3.3,3),(0,0,2.3),520,(.60,.85,1),1,5)
    area('Optical reflection',(6,-4.2,5.6),(1,0,2.6),1100,(1,.95,.84),1.5,6)
    area('Front card',(1,-7,3),(0,0,2),260,(.82,.91,1),6,2)
    camera([(1,(3,-8.7,4.65),(0,0,2.76)),(36,(1.35,-12.1,5.12),(0,0,2.78)),
            (65,(.3,-13.7,5.36),(0,0,2.83)),(96,(2,-9.9,4.7),(0,0,2.77))],49)
    markers(scene,[(1,'Mount'),(13,'Separate'),(58,'Eight groups'),(72,'Reassemble')])
    scene.frame_set(65)
    show_control(rig)
    return scene
