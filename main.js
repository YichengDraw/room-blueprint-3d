import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { DEFAULTS, buildRoom, buildClosedShell, roomSpec } from './model.js';
import { blueprintSVG } from './blueprint.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
let params = { ...DEFAULTS };
let room, renderer, scene, camera, controls, dimensionGroup, floorGrid, edgeGroup;
let activeTab = 'model', activeDrawing = 'all', drawingTheme = 'paper';
let isTransparent = false, showDimensions = true, autoRotate = false, activeCamera = 'iso';
let toastTimer, cameraTween, blueprintUrl;
const target = new THREE.Vector3(3.6, 1.05, -3);
const clock = new THREE.Clock();

function toast(message) {
  clearTimeout(toastTimer);
  $('#toast').textContent = message;
  $('#toast').classList.add('visible');
  toastTimer = setTimeout(() => $('#toast').classList.remove('visible'), 3600);
}

function saveBlob(data, name, mime = 'application/octet-stream') {
  const blob = data instanceof Blob ? data : new Blob([data], {type:mime});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function disposeObject(object) {
  if (!object) return;
  const geometries = new Set(), materials = new Set(), textures = new Set();
  object.traverse(node => {
    if (node.geometry) geometries.add(node.geometry);
    if (node.material) for (const m of [].concat(node.material)) {
      materials.add(m); if (m.map) textures.add(m.map);
    }
  });
  geometries.forEach(g => g.dispose()); textures.forEach(t => t.dispose()); materials.forEach(m => m.dispose());
}

function label(text, position, {size=.26,color='#596f63',width=3.2,bg=true}={}) {
  const c = document.createElement('canvas'); c.width = 768; c.height = 160;
  const ctx = c.getContext('2d');
  ctx.font = '500 58px -apple-system, "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
  const tw = ctx.measureText(text).width;
  if (bg) { ctx.fillStyle = 'rgba(246,248,240,0.88)'; ctx.beginPath(); ctx.roundRect((768-tw)/2-18,30,tw+36,88,9);ctx.fill(); }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = color; ctx.fillText(text,384,78);
  const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({map:texture,depthTest:false,depthWrite:false,transparent:true});
  const sprite = new THREE.Sprite(mat);sprite.position.copy(position);sprite.scale.set(width,size*2.2,1);sprite.renderOrder=20;
  return sprite;
}

function line(points, color=0x8fa18d, dashed=false) {
  const g = new THREE.BufferGeometry().setFromPoints(points.map(p=>new THREE.Vector3(...p)));
  const m = dashed ? new THREE.LineDashedMaterial({color,dashSize:.08,gapSize:.05,transparent:true,opacity:.7}) : new THREE.LineBasicMaterial({color,transparent:true,opacity:.8});
  const l = new THREE.Line(g,m); if(dashed)l.computeLineDistances();return l;
}

function addDimensions() {
  if(dimensionGroup) { scene.remove(dimensionGroup); disposeObject(dimensionGroup); }
  dimensionGroup = new THREE.Group();dimensionGroup.name='Display_dimensions';
  const w=params.width,d=params.depth,h=params.height;
  dimensionGroup.add(line([[0,.02,.75],[w,.02,.75]]));
  for(const x of [0,w]) { dimensionGroup.add(line([[x,.015,.25],[x,.015,.95]]));dimensionGroup.add(line([[x-.08,.02,.83],[x+.08,.02,.67]],0x728971)); }
  dimensionGroup.add(label(`${w.toFixed(2)} m`, new THREE.Vector3(w/2,.1,.78),{width:2.9,size:.32}));
  dimensionGroup.add(line([[-.75,.02,0],[-.75,.02,-d]]));
  for(const z of [0,-d]) { dimensionGroup.add(line([[-.25,.015,z],[-.95,.015,z]]));dimensionGroup.add(line([[-.83,.02,z-.08],[-.67,.02,z+.08]],0x728971)); }
  dimensionGroup.add(label(`${d.toFixed(2)} m`, new THREE.Vector3(-.86,.12,-d/2),{width:2.9,size:.32}));
  dimensionGroup.add(line([[w+.6,0,-d-.4],[w+.6,h,-d-.4]]));
  for(const y of [0,h])dimensionGroup.add(line([[w+.3,y,-d-.2],[w+.78,y,-d-.52]]));
  dimensionGroup.add(label(`${h.toFixed(2)} m`,new THREE.Vector3(w+.78,h/2,-d-.6),{width:2.9,size:.32}));
  dimensionGroup.add(label('43.20 m²',new THREE.Vector3(w/2,.13,-d/2),{width:3.4,size:.31,color:'#7e8d76',bg:false}));
  const north = new THREE.ArrowHelper(new THREE.Vector3(0,0,-1),new THREE.Vector3(w+1.25,.015,-d+1.2),.9,0x7f9581,.2,.12);
  dimensionGroup.add(north); dimensionGroup.add(label('N · 北',new THREE.Vector3(w+1.25,.06,-d-.08),{width:2.1,size:.25,bg:false}));
  dimensionGroup.visible=showDimensions;scene.add(dimensionGroup);
}

function rebuildRoom() {
  if (!scene) return;
  if(room){scene.remove(room);disposeObject(room);}
  if(edgeGroup){scene.remove(edgeGroup);disposeObject(edgeGroup);}
  room=buildRoom(THREE,params);scene.add(room);
  edgeGroup=new THREE.Group();edgeGroup.name='Display_outlines';
  room.traverse(node=>{
    if(!node.isMesh)return;
    if(node.userData.group==='floor') {
      node.material.color.setHex(0xcdd4c5);
    }

  });
  const solidOutline=buildClosedShell(THREE,params,false);
  edgeGroup.add(new THREE.LineSegments(new THREE.EdgesGeometry(solidOutline.geometry,30),new THREE.LineBasicMaterial({color:0x8b9a88,transparent:true,opacity:.35})));
  disposeObject(solidOutline);
  scene.add(edgeGroup); applyTransparency();addDimensions();
  $('#model-status').textContent='尺寸已同步';
}

function applyTransparency() {
  if(!room)return;
  room.traverse(node=>{
    if(node.isMesh && node.userData.group.startsWith('wall_')) {
      node.material.transparent=isTransparent;node.material.opacity=isTransparent?.22:1;
      node.material.depthWrite=!isTransparent;node.material.needsUpdate=true;
      node.castShadow=!isTransparent;
    }
  });
}

function init3D() {
  const wrap=$('#canvas-wrap');
  scene=new THREE.Scene();scene.background=new THREE.Color(0xedf0e9);
  renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;
  wrap.appendChild(renderer.domElement);renderer.domElement.tabIndex=0;
  renderer.domElement.setAttribute('aria-label','房间三维模型，支持拖动和缩放');
  camera=new THREE.PerspectiveCamera(36,1,.1,120);camera.position.set(-9,11,10);
  controls=new OrbitControls(camera,renderer.domElement);controls.target.copy(target);controls.enableDamping=true;
  controls.dampingFactor=.08;controls.minDistance=5;controls.maxDistance=30;controls.maxPolarAngle=Math.PI/2;
  controls.minPolarAngle=.005;controls.autoRotateSpeed=.7;controls.zoomSpeed=.75;controls.panSpeed=.6;
  controls.addEventListener('start',()=>{cameraTween=null;});
  scene.add(new THREE.HemisphereLight(0xffffff,0xc4cabc,1.45));
  const key=new THREE.DirectionalLight(0xfff9ee,2.8);key.position.set(-4,13,5);key.castShadow=true;
  key.shadow.mapSize.set(2048,2048);key.shadow.camera.left=-12;key.shadow.camera.right=12;key.shadow.camera.top=12;key.shadow.camera.bottom=-12;
  key.shadow.camera.near=.5;key.shadow.camera.far=35;key.shadow.normalBias=.035;key.shadow.bias=-.0002;key.shadow.radius=4;
  key.target.position.set(3.6,0,-3);scene.add(key,key.target);
  const fill=new THREE.DirectionalLight(0xeef7ff,.85);fill.position.set(10,7,-9);scene.add(fill);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshStandardMaterial({color:0xe8ecdf,roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.y=-.14;ground.receiveShadow=true;scene.add(ground);
  floorGrid=new THREE.GridHelper(28,56,0xcbd4c4,0xdde3d5);floorGrid.position.set(3.6,-.135,-3);floorGrid.material.transparent=true;floorGrid.material.opacity=.45;scene.add(floorGrid);
  rebuildRoom();
  $('#loading').remove();
  const observer=new ResizeObserver(resize);observer.observe(wrap);resize();
  changeCamera('iso',false);
  renderer.domElement.addEventListener('webglcontextlost',(event)=>{event.preventDefault();toast('三维显示暂时中断，请刷新页面；蓝图和下载仍可使用。');});
  renderer.setAnimationLoop(()=>{
    const dt=Math.min(clock.getDelta(),.05);
    if(document.hidden||activeTab!=='model')return;
    if(cameraTween){
      cameraTween.t=Math.min(1,cameraTween.t+dt*2.1);let t=cameraTween.t;let ease=1-Math.pow(1-t,3);
      camera.position.lerpVectors(cameraTween.from,cameraTween.to,ease);controls.target.lerpVectors(cameraTween.targetFrom,cameraTween.targetTo,ease);
      if(t===1)cameraTween=null;
    }
    controls.update(dt);renderer.render(scene,camera);
  });
  $('#model-status').textContent='按尺寸建模';
}

function resize(){
  if(!renderer||!camera)return;
  const wrap=$('#canvas-wrap'),w=wrap.clientWidth,h=wrap.clientHeight;
  if(w===0||h===0)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
}

function changeCamera(which,animate=true){
  activeCamera=which;
  const map={iso:['透视总览',[-8.7,10.4,9.1],[3.6,.85,-3]],top:['俯视 · 北向上',[3.6,17,-2.999],[3.6,0,-3]],south:['南墙 · 室外正视',[3.6,1.5,13],[3.6,1.5,0]],east:['东墙 · 室外正视',[20,1.5,-3],[7.2,1.5,-3]]};
  $('#camera-name').textContent=map[which][0];$$('.camera-button').forEach(b=>b.classList.toggle('active',b.dataset.camera===which));
  if(!camera||!controls)return;
  controls.autoRotate=false;autoRotate=false;setToggle('#toggle-rotate',false);
  // -Z is north. Looking down from the south keeps north at the top of the plan.
  const to=new THREE.Vector3(...map[which][1]),targetTo=new THREE.Vector3(...map[which][2]);
  if(animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)cameraTween={from:camera.position.clone(),to,targetFrom:controls.target.clone(),targetTo,t:0};
  else {camera.position.copy(to);controls.target.copy(targetTo);controls.update();}
}

function setToggle(selector,on){$(selector).classList.toggle('active',on);$(selector).setAttribute('aria-pressed',String(on));}

function updateDrawing(){
  const svg=blueprintSVG(params,activeDrawing,drawingTheme);
  $('#drawing-container').innerHTML=svg;
  $('#blueprint-panel').style.background=drawingTheme==='blueprint'?'#173d58':'';
  if(blueprintUrl)URL.revokeObjectURL(blueprintUrl);
  blueprintUrl=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}));
}

function switchTab(tab){
  activeTab=tab;
  $$('.main-tab').forEach(b=>{const on=b.dataset.tab===tab;b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on));});
  $('#model-panel').hidden=tab!=='model';$('#blueprint-panel').hidden=tab!=='blueprint';
  $('#model-tools').hidden=tab!=='model';$('#blueprint-tools').hidden=tab!=='blueprint';
  if(tab==='blueprint')updateDrawing();else resize();
}

function setDrawing(view){activeDrawing=view;$$('[data-drawing]').forEach(b=>b.classList.toggle('active',b.dataset.drawing===view));updateDrawing();}

function applySettings(){
  const thickness=Number($('#wall-thickness').value),doorHeight=Number($('#door-height').value);
  if(!Number.isFinite(thickness)||thickness<.05||thickness>.5||!Number.isFinite(doorHeight)||doorHeight<1.8||doorHeight>2.8){
    $('#validation-message').textContent='墙厚请填 0.05–0.50 m，门高请填 1.80–2.80 m。';return;
  }
  $('#validation-message').textContent='';
  params={...params,thickness:Math.round(thickness*1000)/1000,doorHeight:Math.round(doorHeight*1000)/1000,elevationView:$('#elevation-view').value};
  $('#door-height-label').textContent=params.doorHeight.toFixed(2);
  $('#orientation-note').textContent=params.elevationView==='interior'?'镜像布局：南窗靠东南角，南门靠西侧，东窗靠东北角。墙厚向外延伸，保持室内净尺寸。':'南窗靠西南角，南门靠东侧，东窗靠东南角。墙厚向外延伸，保持室内净尺寸。';
  const changed=Object.keys(DEFAULTS).some(k=>params[k]!==DEFAULTS[k]);$('#settings-state').textContent=changed?'已更新 · 导出将使用当前设置':'当前为默认方案';
  rebuildRoom();updateDrawing();
}

async function exportModel(type){
  const button=$(`#export-${type}`);button.disabled=true;
  let fresh;
  try{
    const snapshot={...params};
    if(type==='glb'){
      const {GLTFExporter}=await import('./vendor/GLTFExporter.js');fresh=buildRoom(THREE,snapshot);fresh.updateMatrixWorld(true);
      const binary=await new GLTFExporter().parseAsync(fresh,{binary:true,onlyVisible:true});
      saveBlob(binary,'room-current.glb','model/gltf-binary');
    }else if(type==='obj'){
      const {OBJExporter}=await import('./vendor/OBJExporter.js');fresh=buildRoom(THREE,snapshot);fresh.updateMatrixWorld(true);
      let text=new OBJExporter().parse(fresh);
      // This download intentionally contains pure geometry and has no external MTL dependency.
      text=text.replace(/^usemtl .*\n/gm,'');
      saveBlob(`# Units: metres\n# Axes: X east, Y up, Z south\n# Parameters: ${JSON.stringify(snapshot)}\n${text}`,'room-current.obj','text/plain');
    }else if(type==='stl'){
      const {STLExporter}=await import('./vendor/STLExporter.js');fresh=buildClosedShell(THREE,snapshot);fresh.rotation.x=Math.PI/2;fresh.scale.setScalar(1000);fresh.updateMatrixWorld(true);
      const binary=new STLExporter().parse(fresh,{binary:true});saveBlob(binary,'room-current-mm.stl');
    }
    toast(`${type.toUpperCase()} 已按当前设置导出${type==='stl'?'（单位：毫米）':'（单位：米）'}`);
  }catch(error){console.error(error);toast('导出未完成。你可以先下载下方的完整方案 ZIP。');}
  finally{if(fresh)disposeObject(fresh);button.disabled=false;}
}

function printDrawing(){
  const win=window.open('','_blank');
  if(!win){toast('请允许此网站打开打印窗口，或直接下载 PDF。');return;}
  const svg=blueprintSVG(params,'all','paper');
  win.document.open();win.document.write(`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>房间尺寸蓝图 · 当前设置</title><style>body{margin:0;background:#fff}svg{display:block;width:100%;height:auto}.print-bar{font:14px sans-serif;padding:16px;text-align:center;color:#526d64}button{padding:8px 16px;margin-left:12px;background:#385757;color:white;border:0;border-radius:5px;cursor:pointer}@page{size:A3 landscape;margin:8mm}@media print{.print-bar{display:none}svg{width:100%;height:auto;max-height:279mm}}</style></head><body><div class="print-bar">A3 横向 · 打印时选择“保存为 PDF”<button onclick="window.print()">打印 / 保存 PDF</button></div>${svg}</body></html>`);win.document.close();win.focus();
}

$$('.main-tab').forEach(b=>b.addEventListener('click',()=>switchTab(b.dataset.tab)));
$$('.camera-button').forEach(b=>b.addEventListener('click',()=>changeCamera(b.dataset.camera)));
$$('[data-drawing]').forEach(b=>b.addEventListener('click',()=>setDrawing(b.dataset.drawing)));
$('#reset-camera').addEventListener('click',()=>changeCamera('iso'));
$('#toggle-dimensions').addEventListener('click',()=>{showDimensions=!showDimensions;if(dimensionGroup)dimensionGroup.visible=showDimensions;setToggle('#toggle-dimensions',showDimensions);});
$('#toggle-transparent').addEventListener('click',()=>{isTransparent=!isTransparent;applyTransparency();setToggle('#toggle-transparent',isTransparent);});
$('#toggle-rotate').addEventListener('click',()=>{autoRotate=!autoRotate;if(controls)controls.autoRotate=autoRotate;setToggle('#toggle-rotate',autoRotate);});
$('#fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('#model-panel').requestFullscreen();}catch{toast('此设备暂不支持全屏，可横屏放大查看。');}});
$('#capture').addEventListener('click',()=>{if(!renderer){toast('此设备未启用三维显示，可下载蓝图或模型。');return;}renderer.render(scene,camera);renderer.domElement.toBlob(blob=>{if(blob){saveBlob(blob,'room-view.png');toast('当前视角已保存为 PNG');}});});
$('#wall-thickness').addEventListener('change',applySettings);$('#door-height').addEventListener('change',applySettings);$('#elevation-view').addEventListener('change',applySettings);
$('#reset-settings').addEventListener('click',()=>{$('#wall-thickness').value=DEFAULTS.thickness.toFixed(2);$('#door-height').value=DEFAULTS.doorHeight.toFixed(2);$('#elevation-view').value=DEFAULTS.elevationView;applySettings();toast('已恢复手稿默认方案');});
$('#blueprint-theme').addEventListener('click',()=>{drawingTheme=drawingTheme==='paper'?'blueprint':'paper';$('#blueprint-theme').textContent=drawingTheme==='paper'?'切换蓝底':'切换白底';updateDrawing();});
$('#expand-drawing').addEventListener('click',()=>window.open(blueprintUrl,'_blank','noopener'));
$('#download-svg').addEventListener('click',()=>{saveBlob(blueprintSVG(params,activeDrawing,drawingTheme),`blueprint-${activeDrawing}-current.svg`,'image/svg+xml;charset=utf-8');toast('当前图纸已导出为 SVG');});
$('#export-svg-all').addEventListener('click',()=>{saveBlob(blueprintSVG(params,'all','paper'),'blueprint-current.svg','image/svg+xml;charset=utf-8');toast('完整蓝图已按当前设置导出');});
$('#print-blueprint').addEventListener('click',printDrawing);
for(const type of ['glb','obj','stl'])$(`#export-${type}`).addEventListener('click',()=>exportModel(type));
$('#show-south-drawing').addEventListener('click',()=>{switchTab('blueprint');setDrawing('south');$('#workspace').scrollIntoView({behavior:'smooth'});});
$('#nav-drawings').addEventListener('click',e=>{e.preventDefault();switchTab('blueprint');setDrawing('all');$('#workspace').scrollIntoView({behavior:'smooth'});});
$('nav a[href="#workspace"]').addEventListener('click',()=>switchTab('model'));
for(const id of ['#show-source','#show-source-bottom'])$(id).addEventListener('click',()=>$('#source-dialog').showModal());
$('#close-source').addEventListener('click',()=>$('#source-dialog').close());
$('#source-dialog').addEventListener('click',e=>{if(e.target===$('#source-dialog'))$('#source-dialog').close();});
document.addEventListener('fullscreenchange',resize);

// Independent of WebGL: drawings, settings and exports also work without a renderer.
updateDrawing();
try{init3D();}catch(error){
  console.error('WebGL unavailable:',error);scene=null;renderer=null;camera=null;controls=null;
  $('#canvas-wrap').innerHTML='<img src="./assets/preview.webp" alt="房间静态三维示意图" style="width:100%;height:100%;object-fit:contain"><div style="position:absolute;bottom:50px;left:20px;right:20px;text-align:center;font-size:11px;color:#667d71;background:#f5f6efdd;padding:10px;border-radius:4px">此图为默认方案。当前设备无法启动三维交互，修改后的尺寸可查看蓝图或导出模型。</div>';
  $('#model-status').textContent='静态预览';
}

// Small diagnostics surface for validating dimensions and current view.
window.roomStudy={get parameters(){return {...params};},get spec(){return roomSpec(params);},get webglReady(){return !!renderer;},get view(){return activeCamera;}};
