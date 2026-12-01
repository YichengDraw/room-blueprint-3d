# 空间复原 · 房间蓝图与三维模型

[打开交互网站](https://yichengdraw.github.io/room-blueprint-3d/)

根据用户提供的四面墙手绘尺寸图制作。网站支持旋转、缩放、俯视、南/东墙正视、透明墙、尺寸开关、截图、参数修改及模型下载；同时提供平面图和四面立面图。

## 已知尺寸

| 项目 | 尺寸（米） |
| --- | --- |
| 东西 × 南北 × 墙高 | 7.20 × 6.00 × 3.00 |
| 东窗、南窗 | 各 1.20 宽 × 1.00 高，窗台高 1.00 |
| 两窗距对应立面图左边 | 1.20 |
| 南门宽 × 高 | 1.00 × 2.00 |
| 南墙从手稿左至右的尺寸链 | 1.20 + 1.20 + 1.80 + 1.00 + 2.00 = 7.20 |
| 西墙、北墙 | 无门窗 |

室内面积按净尺寸计算为 43.20 m²，容积为 129.60 m³。

## 建模假设

- 7.20 × 6.00 米按室内净尺寸解释，墙厚向室外延伸。
- 门宽 1.00 米、门高 2.00 米经用户确认；网站可调整门高。
- 原图未给墙厚，默认 0.20 米，网站可调整。
- 经用户确认，默认四立面均为室外正视。网站仍可切换镜像布局；立面图始终保留手稿的左右顺序。
- 默认南窗靠西南角、东窗靠东南角；南门左边距西墙 4.20 米，右边距东墙 2.00 米。
- 地板仅为厚 0.12 米的示意板，顶面为室内地面标高 0；未添加屋顶、门扇、玻璃或铰链。
- 浅蓝窗边只作示意，位于窗洞周边，不改变洞口净宽高。

## 文件与单位

| 文件 | 内容 |
| --- | --- |
| `downloads/blueprint.pdf` | A3 横向矢量总图，含平面与四面立面 |
| `downloads/blueprint.svg` / `blueprint-blue.svg` | 默认白底 / 蓝底矢量图 |
| `downloads/blueprint.png` | 高清蓝图图片 |
| `downloads/blueprint-plan.svg` 等 | 分图 |
| `downloads/room.glb` | 带材质，米，右手坐标 X 东 / Y 上 / Z 南 |
| `downloads/room.obj` + `room.mtl` | 默认带材质模型，米，X 东 / Y 北 / Z 上 |
| `downloads/room.stl` | 闭合联合实体，毫米，X 东 / Y 北 / Z 上 |
| `downloads/room.blend` | 可编辑 Blender 对象，米，X 东 / Y 北 / Z 上 |
| `downloads/model-spec.json` | 几何参数、洞口位置、假设和检查结果 |
| `downloads/room-complete.zip` | 上述默认方案模型与图纸打包 |

网页上的 GLB、OBJ、STL 与 SVG 按当前设置生成。动态 OBJ 是无外部材质依赖的纯几何版本，单位米、Y 向上；其坐标与 GLB 一致。动态 STL 和默认 STL 均采用真正合并的闭合表面，单位毫米、Z 向上。PDF、Blender 及 ZIP 是默认方案；如需修改后 PDF，进入蓝图视图，点击“打印 / 存为 PDF”。

STL 是全尺寸房间，3D 打印前需按目标比例缩小，例如 1:50 缩放至 2%；它不是已排版好的打印任务。

## 本地查看与重建

无需安装前端依赖，运行：

```sh
python3 -m http.server 8080
```

然后打开 `http://localhost:8080`。浏览器 ES modules 需要 HTTP 访问，直接双击 `index.html` 可能触发浏览器本地文件限制。三维查看需要 WebGL；无法启用时显示静态模型预览，蓝图与模型导出仍可使用。

- `model.js`：模型几何的唯一来源，墙体以分段实体构造真实洞口。
- `blueprint.js`：与相同参数同步的矢量图纸。
- `main.js`：相机、交互、实时导出。
- `scripts/build_models.py`：从同一几何来源重新生成默认模型，需要 Node.js 和 Blender。
- `scripts/generate_blueprint_pdf.py`：从 SVG 生成 PDF，需要 Inkscape。
- `scripts/render_preview.py`：模型预览渲染，需 Blender。

Three.js r170 及所需导出工具已随站点包含，不依赖运行时 CDN。其 MIT 许可证见 `vendor/LICENSE`。

## DXF（CAD 原生格式）

新增文件采用 AutoCAD 2010 DXF，模型空间 1:1，单位为毫米（INSUNITS=4）。与已确认的布局一致，保留原来的全部文件。

- `blueprint.dxf`：完整平面及四面立面，原生可编辑尺寸标注，墙、窗、门、文字分层。
- `blueprint-plan.dxf` 及 `blueprint-south/east/north/west.dxf`：五张独立图纸，几何按实际毫米尺寸。
- `room-3d.dxf`：21 个原生 ACIS 3DSOLID 实体，按墙体、地板、窗边分层，可分别选取及编辑；X 东、Y 北、Z 上。
- `room-mesh.dxf`：直接转换原 STL 的闭合 MESH，保留 550 个顶点和 1108 个三角面；X 东、Y 北、Z 上。
- `room-dxf.zip`：以上 8 个 DXF 和 CAD 使用说明。完整方案 ZIP 也包含新增 DXF。

DXF 采用已确认的默认方案（门宽 1000 mm、门高 2000 mm、墙厚 200 mm、地板厚 120 mm）；暂不随网页参数动态导出。图中文字采用英文 CAD 标签，避免跨软件中文字体缺失。PDF、PNG、SVG 的同一几何由完整二维 DXF 表达；GLB、OBJ、BLEND 的同一几何由三维实体 DXF 表达。DXF 不保留原来的 PBR 材质、渲染效果或 Blender 场景功能。

重建：`python3 scripts/export_dxf.py`（依赖 ezdxf）。输出后重新读取 DXF，校验实体、尺寸、单位和闭合网格。

## 尺寸精度

这是一份依据手稿的空间还原，未补充实测数据。门窗洞口与尺寸链已作几何校核，STL 已作闭合检查。若用于施工，应先核对内外视角、门高、墙厚及现场净尺寸。
