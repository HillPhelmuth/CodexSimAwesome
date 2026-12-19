"""Run with Blender in background from the game root. See ART.md for source packs."""
import math, bpy, sys, addon_utils, os, pathlib, bmesh
from mathutils import Vector
cache=pathlib.Path('.cache').resolve()
sys.path.insert(0,str(cache/'mpfb2-master/src'))
bpy.utils.extension_path_user=lambda package,**kw: str(cache)
addon_utils.enable("mpfb", default_set=True)
from mpfb.services.humanservice import HumanService as H
from mpfb.services.targetservice import TargetService as T
from mpfb.services.exportservice import ExportService as E
from mpfb.services.locationservice import LocationService
root=cache/'data'
for i,name in enumerate(['cole','vega']):
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    spec=T.get_default_macro_info_dict()
    spec.update(gender=1,weight=[.70,.62][i],muscle=[1,.97][i],age=[.32,.35][i],height=.56,proportions=.72,
        race={'african':[.93,.13][i],'asian':[.02,.16][i],'caucasian':[.05,.71][i]})
    body=H.create_human(macro_detail_dict=spec)
    def target(key,strength):
        T.load_target(body,os.path.join(LocationService.get_mpfb_data("targets"),key+'-incr.target.gz'),weight=strength)
    for key,w in [('torso/torso-muscle-pectoral',.66),('torso/torso-muscle-dorsi',.5),('torso/torso-vshape',.35),('neck/measure-neck-circ',.66)]:
        target(key,w)
    target('chin/chin-width',.55 if not i else .42)
    target('chin/chin-bones',.40)
    target('chin/chin-prominent',.22)
    target('neck/neck-scale-horiz',.55)
    for side in 'lr':
        for n in '123':
            T.load_target(body,os.path.join(LocationService.get_mpfb_data('targets'),'eyes',side+'-eye-height'+n+'-decr.target.gz'),weight=.39)
        for m in ['upperarm-shoulder-muscle','upperarm-muscle','lowerarm-muscle']:
            target('arms/'+side+'-'+m,.58-.13*i)
    bpy.context.view_layer.objects.active=body
    bpy.ops.object.shape_key_remove(all=True,apply_mix=True)
    rig=H.add_builtin_rig(body,'game_engine')
    body.name='Athlete'
    print('body',body.name,body.dimensions[:])
    for bone in rig.data.bones:
        if not any(num in bone.name for num in ['01_','02_','03_']): print(bone.name,*[round(n,3) for n in bone.head_local])
    for folder,part,typ in [('eyes','low-poly','Eyes'),('eyebrows','eyebrow008','Eyebrows'),('teeth','teeth_base','Teeth')]+([('hair','short01','Hair')] if i else []):
        path=next((root/folder).rglob(part+'.mhclo'))
        child=H.add_mhclo_asset(str(path),body,asset_type=typ,material_type="GAMEENGINE",subdiv_levels=0)
        child.name=typ
        print(typ,child.dimensions[:],child.parent)
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT')
    body.select_set(True)
    bpy.context.view_layer.objects.active=body
    # Remove helper meshes, hands inside gloves and covered pelvis before export.
    original=[tuple(v.co) for v in body.data.vertices]
    if "--crowd" not in sys.argv: E.bake_modifiers_remove_helpers(body,bake_masks=True,remove_helpers=True)
    print('verts',len(body.data.vertices))
    if '--crowd' in sys.argv:
        # Low-detail spectators are instanced in the ringside seats.
        for obj in list(bpy.context.scene.objects):
            if obj.type=='MESH' and obj != body:
                bpy.data.objects.remove(obj,do_unlink=True)
        for part,category,slot in [('male_casualsuit06','clothes','Shirt'),('short01','hair','Crop')]:
            item=H.add_mhclo_asset(str(root/category/part/(part+'.mhclo')),body,asset_type="Hair" if category=='hair' else "Clothes",subdiv_levels=0)
            item.name=slot
        bpy.context.view_layer.update()
        for obj in list(bpy.context.scene.objects):
            if obj.type!='MESH': continue
            bpy.context.view_layer.objects.active=obj
            obj.select_set(True)
            if obj.data.shape_keys: bpy.ops.object.shape_key_remove(all=True,apply_mix=True)
            for mod in list(obj.modifiers):
                obj.modifiers.remove(mod)
            if obj==body: E.bake_modifiers_remove_helpers(body,bake_masks=False,remove_helpers=True)
            fans=bmesh.new()
            fans.from_mesh(obj.data)
            bmesh.ops.delete(fans,geom=[v for v in fans.verts if v.co.z<.84 or (obj==body and v.co.z<1.35 and abs(v.co.x)<.276)],context='VERTS')
            for v in fans.verts:
                if abs(v.co.x)>.19:
                    v.co.x=math.copysign(.19+(abs(v.co.x)-.19)*.38,v.co.x)
            fans.to_mesh(obj.data)
            fans.free()
            obj.parent=None
            obj.data.materials.clear()
            bpy.context.view_layer.objects.active=obj
            dec=obj.modifiers.new('Distance','DECIMATE')
            dec.ratio=.038 if obj==body else .071
            bpy.ops.object.modifier_apply(modifier=dec.name)
            for poly in obj.data.polygons: poly.use_smooth=True
            print(obj.name,len(obj.data.vertices))
        bpy.ops.export_scene.gltf(filepath=str(pathlib.Path('public/media/fan.glb').resolve()),export_format='GLB',export_materials='NONE',export_animations=False,export_yup=True)
        break
    if not i:
        # Orient the cutman's hand with its fingers along -X and palm facing -Z.
        hand=bmesh.new()
        hand.from_mesh(body.data)
        point=lambda bone: rig.data.bones[bone+'_l'].head_local
        origin=point('hand')
        axis=(origin-point('middle_01')).normalized()
        width=(point('index_01')-point('pinky_01')).normalized()
        normal=axis.cross(width).normalized()
        width=normal.cross(axis)
        for v in hand.verts:
            rel=v.co-origin
            v.co=Vector((rel.dot(axis),rel.dot(width),rel.dot(normal)))
        bmesh.ops.delete(hand,geom=[v for v in hand.verts if v.co.x>.059 or abs(v.co.y)>.094 or abs(v.co.z)>.096],context='VERTS')
        for v in hand.verts:
            x,y,z=v.co
            if x<-.079:
                a=-(x+.079)/.037
                x=-.079-math.sin(a)*(.037+z)
                z=math.cos(a)*(.037+z)-.037
            if z<-.02: z=-.02+(z+.02)*.75
            v.co=Vector((x,-z,y))
        geo=bpy.data.meshes.new('Nitrile')
        hand.normal_update()
        hand.to_mesh(geo)
        hand.free()
        prop=bpy.data.objects.new('CornerHand',geo)
        bpy.context.collection.objects.link(prop)
        for poly in geo.polygons: poly.use_smooth=True
        body.select_set(False)
        prop.select_set(True)
        bpy.ops.export_scene.gltf(filepath=str(pathlib.Path('public/media/hand.glb').resolve()),use_selection=True,export_format='GLB',export_materials='NONE',export_animations=False,export_yup=True)
        if "--hand" in sys.argv: break
        bpy.data.objects.remove(prop,do_unlink=True)
        body.select_set(True)
    bm=bmesh.new()
    bm.from_mesh(body.data)
    hip=rig.data.bones['pelvis'].head_local.z
    wrist=rig.data.bones['hand_l'].head_local.x
    def hidden(v):
        x,y,z=v.co
        return (abs(x)<.29 and hip-.13<z<hip+.048) or (abs(x)>wrist-.124 and -y>.167) or z<.093
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if hidden(v)],context='VERTS')
    bm.to_mesh(body.data)
    bm.free()
    # Original body topology is in the first 13380 vertices. Re-index face targets by position.
    print('dimensions',[(o.name, [round(d,3) for d in o.dimensions]) for o in bpy.context.scene.objects])
    for o in bpy.context.scene.objects:
        if o.type=='MESH':
            o.data.materials.clear()
            for p in o.data.polygons: p.use_smooth=True
    body.shape_key_add(name='Basis')
    remap={tuple(v.co):v.index for v in body.data.vertices}
    for key in ['jawOpen','eyeBlinkLeft','eyeBlinkRight','browDownLeft','browDownRight','eyeWideLeft','eyeWideRight','mouthFrownLeft','mouthFrownRight','cheekSquintLeft','cheekSquintRight','noseSneerLeft','noseSneerRight']:
        shape=body.shape_key_add(name=key,from_mix=False)
        for line in (root/'targets/faceunits'/(key+'.target')).read_text().splitlines():
            if not line or line.startswith('#'): continue
            idx,x,y,z=map(float,line.split())
            dest=remap.get(original[int(idx)])
            if dest is not None: shape.data[dest].co += Vector((x,-z,y))*.1
    smooth=body.modifiers.new("Detail","SUBSURF")
    smooth.levels=smooth.render_levels=1
    E.bake_modifiers_remove_helpers(body,bake_subdiv=True,remove_helpers=False)
    bpy.ops.export_scene.gltf(filepath=str(pathlib.Path('public/media',name+'.glb').resolve()),export_format='GLB',export_materials='NONE',export_animations=False,export_morph_normal=False,export_morph=True,export_yup=True)
