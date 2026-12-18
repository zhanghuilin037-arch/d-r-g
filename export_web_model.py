import bpy
import os


BASE_DIR = os.path.dirname(os.path.abspath(__file__))
SOURCE_BLEND = os.path.join(BASE_DIR, "..", "双脊大棚_Blender", "双脊温室_展示版.blend")
OUTPUT_GLB = os.path.join(BASE_DIR, "assets", "double_ridge_greenhouse.glb")

bpy.ops.wm.open_mainfile(filepath=SOURCE_BLEND)


def viewer_role(name):
    if "顶部通风口闭合膜" in name:
        return "vent-cover"
    if "屋面完整覆膜" in name or "屋脊间倾斜连接面" in name or "薄膜上端竖向包边" in name:
        return "roof-film"
    if "东侧山墙" in name or "西侧山墙" in name:
        return "perimeter-net"
    if "防虫网" in name:
        return "perimeter-net"
    if "薄膜" in name:
        return "perimeter-film"
    if "基础" in name:
        return "foundation"
    if "种植畦" in name:
        return "soil-bed"
    if "作物冠层" in name:
        return "crop"
    if "天沟" in name or "檐沟" in name:
        return "drainage"
    if "门" in name:
        return "door"
    if any(token in name for token in ("中柱", "侧柱", "斜梁", "系杆", "拉杆", "连接梁", "檩条")):
        return "structure"
    return "detail"


bpy.ops.object.select_all(action="DESELECT")
selected = []
for obj in bpy.data.objects:
    if obj.type != "MESH":
        continue
    if obj.name in {"场地", "南侧排水沟", "北侧排水沟"}:
        continue
    if obj.hide_render:
        continue
    obj["viewer_role"] = viewer_role(obj.name)
    obj.select_set(True)
    selected.append(obj)

if not selected:
    raise RuntimeError("No mesh objects selected for GLB export")

bpy.context.view_layer.objects.active = selected[0]
bpy.ops.export_scene.gltf(
    filepath=OUTPUT_GLB,
    export_format="GLB",
    use_selection=True,
    export_extras=True,
    export_yup=True,
    export_apply=True,
    export_animations=False,
    export_cameras=False,
    export_lights=False,
)

print(f"EXPORTED={OUTPUT_GLB}")
print(f"MESH_OBJECTS={len(selected)}")
