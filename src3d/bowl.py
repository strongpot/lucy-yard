"""The user's Meshy bowl as a small GLB. args: bowl.obj out.glb. Bowl, pizza and kibble apart; kibble is ordered so the app can take pieces away. One bowl width = .52 dog units."""
import bpy,sys,math,random
from mathutils import Vector,Matrix
obj,out=sys.argv[-2:];U=.52
bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;bpy.ops.wm.obj_import(filepath=obj);o=[x for x in s.objects if x.type=='MESH'][0]
for i in bpy.data.images:
    i.scale(1024,1024);i.pack()
o.data.transform(o.matrix_world);o.matrix_world=Matrix();lo=min(v.co.z for v in o.data.vertices);o.data.transform(Matrix.Scale(U,4)@Matrix.Translation((0,0,-lo)))
bpy.context.view_layer.objects.active=o;o.select_set(True)
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=5e-5);bpy.ops.mesh.separate(type='LOOSE');bpy.ops.object.mode_set(mode='OBJECT')
P=sorted([x for x in s.objects if x.type=='MESH'],key=lambda x:-len(x.data.polygons));w=lambda x:max(v.co.x for v in x.data.vertices)-min(v.co.x for v in x.data.vertices)
bowl=max(P,key=w);bowl.name='SM_Bowl';rest=[x for x in P if x is not bowl];pizza=rest.pop(0);pizza.name='SM_Pizza'
random.seed(3);mid=lambda x:sum((v.co for v in x.data.vertices),Vector())/len(x.data.vertices)
order=sorted(rest,key=lambda x:mid(x).xy.length/U+random.random()*.12-mid(x).z/U*.5)
inner=[p.center.z for p in bowl.data.polygons if p.normal.z>.8 and math.hypot(p.center.x,p.center.y)<.3*U]
print('KIBBLE',len(order),'floor',min(inner),'rim',max(v.co.z for v in bowl.data.vertices),'tris',sum(len(p.vertices)-2 for x in s.objects if x.type=='MESH' for p in x.data.polygons))
for i,x in enumerate(order):x.name='Kibble_%03d'%i
for x in s.objects:
    if x.type=='MESH':
        x.data.name=x.name;x.data.polygons.foreach_set('use_smooth',[False]*len(x.data.polygons))
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_image_format='NONE',export_animations=False)
