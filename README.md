# 空间复原 · 房间蓝图与三维模型

[打开交互网站](https://yichengdraw.github.io/room-blueprint-3d/)

根据用户提供的四面墙手绘尺寸图制作。网站支持旋转、缩放、俯视、南/东墙正视、透明墙、尺寸开关、截图、参数修改及模型下载；同时提供平面图和四面立面图。

## 已知尺寸

| 项目 | 尺寸（米） |
| --- | --- |
| 东西 × 南北 × 墙高 | 7.20 × 6.00 × 3.00 |
| 东窗、南窗 | 各 1.20 宽 × 0.80 高，窗台高 1.00 |
| 两窗距对应立面图左边 | 1.20 |
| 南门宽 | 0.95 |
| 南墙从手稿左至右的尺寸链 | 1.20 + 1.20 + 1.80 + 0.95 + 2.05 = 7.20 |
| 西墙、北墙 | 无门窗 |

室内面积按净尺寸计算为 43.20 m²，容积为 129.60 m³。

## 建模假设

- 7.20 × 6.00 米按室内净尺寸解释，墙厚向室外延伸。
- 门高笔迹暂读作 2.15 米，网站可调整。
- 原图未给墙厚，默认 0.20 米，网站可调整。
- 原图未注明室内/室外观察方向，默认四立面均为室内正视。网站可切换，两扇窗及南门的物理位置会对应镜像；立面图始终保留手稿的左右顺序。
- 默认南窗靠东南角、东窗靠东北角，南门距西墙 2.05 米。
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

## 尺寸精度

这是一份依据手稿的空间还原，未补充实测数据。门窗洞口与尺寸链已作几何校核，STL 已作闭合检查。若用于施工，应先核对内外视角、门高、墙厚及现场净尺寸。
