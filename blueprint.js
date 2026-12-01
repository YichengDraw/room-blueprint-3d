/** Dimensioned architectural drawings. All geometry uses metres. */
export function blueprintSVG(input = {}, view = 'all', theme = 'paper') {
  const p = { width: 7.2, depth: 6, height: 3, thickness: 0.2, doorHeight: 2.105, elevationView: 'exterior', ...input };
  for (const k of ['width','depth','height','thickness','doorHeight']) p[k] = Number(p[k]);
  const inside = p.elevationView !== 'exterior';
  const blue = theme === 'blueprint' || theme === 'blue';
  const c = blue ? {bg:'#123e58',ink:'#edf8fa',dim:'#bad5de',soft:'#6f9aaf',wall:'#2f6077',window:'#467f98',grid:'#27516a',accent:'#8ad5e4'} : {bg:'#fcfaf5',ink:'#213e4d',dim:'#536f7d',soft:'#9eb0b5',wall:'#dbe3e5',window:'#c5e1e9',grid:'#e9edef',accent:'#287d97'};
  const f = v => Number(v).toFixed(Math.abs(Number(v)*100-Math.round(Number(v)*100))>1e-7?3:2);
  const esc = s => String(s).replace(/[&<>"']/g, a => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[a]));
  const pieces=[];
  const add = s => pieces.push(s);
  const text = (x,y,s,size=18,options='') => `<text x="${x}" y="${y}" font-size="${size}" ${options}>${esc(s)}</text>`;
  const line=(x1,y1,x2,y2,extra='')=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${extra}/>`;
  const rect=(x,y,w,h,extra='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" ${extra}/>`;
  const dimH=(x1,x2,edge,y,label,size=16)=>{
    const t=5,dir=y<edge?-1:1;
    return `<g class="dimensions">${line(x1,edge+dir*4,x1,y+dir*10)}${line(x2,edge+dir*4,x2,y+dir*10)}${line(x1,y,x2,y)}${line(x1-t,y+t,x1+t,y-t,'class="tick"')}${line(x2-t,y+t,x2+t,y-t,'class="tick"')}${text((x1+x2)/2,y-8,label,size,'text-anchor="middle"')}</g>`;
  };
  const dimV=(y1,y2,edge,x,label,size=16)=>{
    const t=5,dir=x<edge?-1:1;
    const tx=x-9,ty=(y1+y2)/2;
    return `<g class="dimensions">${line(edge+dir*4,y1,x+dir*10,y1)}${line(edge+dir*4,y2,x+dir*10,y2)}${line(x,y1,x,y2)}${line(x-t,y1+t,x+t,y1-t,'class="tick"')}${line(x-t,y2+t,x+t,y2-t,'class="tick"')}<text x="${tx}" y="${ty}" transform="rotate(-90 ${tx} ${ty})" text-anchor="middle" font-size="${size}">${esc(label)}</text></g>`;
  };
  const heading=(x,y,num,label,sub)=>{
    add(text(x,y,num,16,`fill="${c.accent}" font-family="ui-monospace,monospace" letter-spacing="2"`));
    add(text(x+40,y,label,24,'font-weight="650"'));
    if(sub) add(text(x+40,y+30,sub,14,`fill="${c.dim}"`));
  };
  const rule=(x,y,w)=>add(line(x,y,x+w,y,`stroke="${c.soft}" stroke-width="1"`));
  const drawPlan=(x,y,s,compact=false)=>{
    const w=p.width*s,d=p.depth*s,t=p.thickness*s;
    const southWin=inside?p.width-2.4:1.2, southDoor=inside?p.width-5.105:4.2;
    const eastWinTop=inside?1.2:p.depth-2.4;
    add(`<g aria-label="房间平面图，北上东右">`);
    // All wall thickness extends outside the stated clear internal dimensions.
    add(`<path d="M${x-t},${y-t}H${x+w+t}V${y+d+t}H${x-t}Z M${x},${y}V${y+d}H${x+w}V${y}Z" fill="${c.wall}" stroke="${c.ink}" stroke-width="2.2" fill-rule="evenodd"/>`);
    for(let a=.5;a<p.width;a+=.5) add(line(x+a*s,y+1,x+a*s,y+d-1,`stroke="${c.grid}" stroke-width=".8"`));
    for(let a=.5;a<p.depth;a+=.5) add(line(x+1,y+a*s,x+w-1,y+a*s,`stroke="${c.grid}" stroke-width=".8"`));
    // Window openings are represented with two parallel glazing lines, not a frame design.
    add(rect(x+southWin*s,y+d-1,1.2*s,t+2,`fill="${c.bg}" stroke="none"`));
    add(rect(x+southWin*s,y+d+2,1.2*s,Math.max(t-4,2),`fill="${c.window}" stroke="${c.accent}" stroke-width="1.4"`));
    add(line(x+southWin*s,y+d+t*.5,x+(southWin+1.2)*s,y+d+t*.5,`stroke="${c.accent}" stroke-width="1"`));
    add(rect(x+w-1,y+eastWinTop*s,t+2,1.2*s,`fill="${c.bg}" stroke="none"`));
    add(rect(x+w+2,y+eastWinTop*s,Math.max(t-4,2),1.2*s,`fill="${c.window}" stroke="${c.accent}" stroke-width="1.4"`));
    add(line(x+w+t*.5,y+eastWinTop*s,x+w+t*.5,y+(eastWinTop+1.2)*s,`stroke="${c.accent}" stroke-width="1"`));
    add(rect(x+southDoor*s,y+d-1,.905*s,t+2,`fill="${c.bg}" stroke="none"`));
    add(line(x+southDoor*s,y+d,x+southDoor*s,y+d+t,`stroke="${c.ink}" stroke-width="2"`));
    add(line(x+(southDoor+.905)*s,y+d,x+(southDoor+.905)*s,y+d+t,`stroke="${c.ink}" stroke-width="2"`));
    add(line(x+southDoor*s,y+d+t*.5,x+(southDoor+.905)*s,y+d+t*.5,`stroke="${c.soft}" stroke-width="1" stroke-dasharray="5 5"`));
    add(text(x+w/2,y+d*.45,`${f(p.width*p.depth)} m²`,compact?34:40,'text-anchor="middle" font-weight="500"'));
    add(text(x+w/2,y+d*.45+33,'室内净面积',16,`text-anchor="middle" fill="${c.dim}"`));
    add(text(x+w/2,y+d*.45+61,`净高 ${f(p.height)} m`,15,`text-anchor="middle" fill="${c.dim}"`));
    add(text(x+(southWin+.6)*s,y+d-18,'南窗',15,`text-anchor="middle" fill="${c.accent}"`));
    add(text(x+(southDoor+.4525)*s,y+d-18,'门洞',15,'text-anchor="middle"'));
    add(text(x+w-18,y+(eastWinTop+.6)*s+5,'东窗',15,`text-anchor="end" fill="${c.accent}"`));
    add(text(x+w/2,y+27,'北墙',15,`text-anchor="middle" fill="${c.dim}"`));
    add(text(x+22,y+d/2+55,'西墙',15,`fill="${c.dim}"`));
    add(dimH(x,x+w,y-t,y-54,`${f(p.width)} m`,18));
    add(dimV(y,y+d,x-t,x-59,`${f(p.depth)} m`,18));
    // South chain follows the actual north-up plan, so it mirrors the south elevation in the indoor-view convention.
    const segments=inside?[2.095,.905,1.8,1.2,1.2]:[1.2,1.2,1.8,.905,p.width-5.105];
    let px=x;
    for(const a of segments){add(dimH(px,px+a*s,y+d+t,y+d+57,f(a),compact?14:15));px+=a*s;}
    const eastSegments=inside?[1.2,1.2,p.depth-2.4]:[p.depth-2.4,1.2,1.2];
    let py=y;
    for(const a of eastSegments){add(dimV(py,py+a*s,x+w+t,x+w+55,f(a),15));py+=a*s;}
    const nx=x+w-22,ny=y+45;
    add(`<g stroke="${c.accent}" fill="${c.accent}">${line(nx,ny+42,nx,ny+10,'stroke-width="2"')}<path d="M${nx},${ny}l-7,17 7,-4 7,4Z" stroke="none"/>${text(nx,ny-11,'N',17,'text-anchor="middle" font-weight="650"')}</g>`);
    add(`</g>`);
  };
  const drawElevation=(kind,x,y,s,large=false)=>{
    const len=(kind==='east'||kind==='west')?p.depth:p.width,w=len*s,h=p.height*s;
    const hasWindow=kind==='east'||kind==='south', fs=large?18:15;
    add(`<g aria-label="${{south:'南',east:'东',north:'北',west:'西'}[kind]}墙立面">`);
    add(rect(x,y,w,h,`fill="${c.bg}" stroke="${c.ink}" stroke-width="2.2"`));
    add(line(x-8,y+h,x+w+8,y+h,`stroke="${c.ink}" stroke-width="2.7"`));
    add(dimH(x,x+w,y,y-32,`${f(len)} m`,large?21:18));
    add(dimV(y,y+h,x,x-40,`${f(p.height)} m`,large?20:17));
    if(hasWindow){
      const wx=x+1.2*s,wy=y+(p.height-2.0)*s,ww=1.2*s,wh=1.0*s;
      add(rect(wx,wy,ww,wh,`fill="${c.window}" stroke="${c.accent}" stroke-width="2"`));
      add(line(wx+5,wy+wh-5,wx+ww-5,wy+5,`stroke="${c.accent}" stroke-width=".8" opacity=".4"`));
      add(dimV(wy,wy+wh,wx,wx-20,'1.00',fs));
      add(dimV(wy+wh,y+h,wx,wx-20,'1.00',fs));
      if(large){
        add(text(wx+ww/2,wy+wh/2+6,'窗洞',18,`text-anchor="middle" fill="${c.accent}"`));
        add(dimH(wx,wx+ww,wy,wy-22,'1.20',16));
      }
      const chain=kind==='south'?[1.2,1.2,1.8,.905,len-5.105]:[1.2,1.2,len-2.4];
      let pos=x;
      for(const seg of chain){add(dimH(pos,pos+seg*s,y+h,y+h+(large?54:46),f(seg),fs));pos+=seg*s;}
    }else{
      add(text(x+w/2,y+h/2+6,'无门窗',large?23:18,`fill="${c.soft}" text-anchor="middle"`));
    }
    if(kind==='south'){
      const dx=x+4.2*s,dh=p.doorHeight*s,dy=y+h-dh,dw=.905*s;
      add(rect(dx,dy,dw,dh,`fill="${c.bg}" stroke="${c.ink}" stroke-width="2"`));
      add(line(dx+2,y+h,dx+dw-2,y+h,`stroke="${c.bg}" stroke-width="4"`));
      add(dimV(dy,y+h,dx+dw,dx+dw+26,`${f(p.doorHeight)}`,fs));
      if(large) add(text(dx+dw/2,dy+dh/2,'门洞',18,'text-anchor="middle"'));
    }
    add(`</g>`);
  };
  const scaleBar=(x,y,s,label='图示比例尺')=>{
    add(text(x,y-18,label,14,`fill="${c.dim}"`));
    for(let i=0;i<4;i++) add(rect(x+i*s*.5,y,s*.5,7,`fill="${i%2?c.bg:c.ink}" stroke="${c.ink}" stroke-width="1"`));
    for(const a of [0,1,2]) add(text(x+a*s,y+27,a===2?'2 m':String(a),13,'text-anchor="middle"'));
  };
  let W=1800,H=1273;
  if(view==='plan'){W=1100;H=1050;} else if(view!=='all'){W=1200;H=750;}
  add(rect(0,0,W,H,`fill="${c.bg}"`));
  add(rect(26,26,W-52,H-52,`fill="none" stroke="${c.soft}" stroke-width="1"`));
  add(text(60,78,'空间尺寸蓝图',32,'font-weight="650"'));
  add(text(61,108,'ROOM STUDY  /  DIMENSIONED DRAWINGS',13,`fill="${c.dim}" letter-spacing="2"`));
  add(text(W-60,70,`${f(p.width)} × ${f(p.depth)} × ${f(p.height)} m`,22,'text-anchor="end" font-weight="500"'));
  add(text(W-60,102,`立面视角：${inside?'从室内正视':'从室外正视'}  ·  尺寸单位：米`,15,`text-anchor="end" fill="${c.dim}"`));
  rule(60,132,W-120);
  if(view==='all'){
    heading(96,182,'01','平面图','北上东右 · 墙厚向室外延伸');
    drawPlan(154,282,70);
    scaleBar(154,820,70,'平面图比例尺');
    heading(868,182,'02','南墙立面','一窗一门 · 横向尺寸链闭合');
    drawElevation('south',920,270,52);
    heading(1350,182,'03','东墙立面','窗台高 1.00 m');
    drawElevation('east',1390,270,52);
    heading(868,600,'04','北墙立面','无门窗');
    drawElevation('north',920,686,52);
    heading(1350,600,'05','西墙立面','无门窗');
    drawElevation('west',1390,686,52);
    scaleBar(920,912,52,'四立面共用比例尺');
    add(text(154,920,'墙体',15,`fill="${c.dim}"`));add(rect(119,905,22,18,`fill="${c.wall}" stroke="${c.ink}"`));
    add(text(295,920,'窗洞',15,`fill="${c.dim}"`));add(rect(260,905,22,18,`fill="${c.window}" stroke="${c.accent}"`));
    add(text(430,920,'门洞不指定开启方向',15,`fill="${c.dim}"`));
    rule(60,985,W-120);
    add(text(80,1026,'建模依据与假设',20,'font-weight="650"'));
    add(text(80,1063,'01  根据原手绘图整理；7.20 × 6.00 m 暂按室内净尺寸理解。',16));
    add(text(80,1098,`02  门高确认值 ${f(p.doorHeight)} m；墙厚暂设 ${f(p.thickness)} m，可在网站调整。`,16));
    add(text(80,1133,`03  默认按已确认的室外正视布局；当前为${inside?'镜像布局（室内正视）':'已确认布局（室外正视）'}。`,16));
    add(text(80,1168,'04  两窗均为 1.20 × 1.00 m，窗台高 1.00 m；门宽 0.905 m。',16));
    add(text(1150,1030,'尺寸校核',17,`font-weight="650" fill="${c.accent}"`));
    add(text(1150,1065,'南墙：1.20 + 1.20 + 1.80 + 0.905 + 2.095',15));
    add(text(1150,1100,'= 7.20 m',25,'font-weight="500"'));
    add(text(1150,1145,`室内面积 ${f(p.width*p.depth)} m²  ·  室内容积 ${f(p.width*p.depth*p.height)} m³`,16));
    add(text(80,1224,'依据用户提供手绘图复原  /  无测绘补充数据',13,`fill="${c.dim}"`));
    add(text(W-80,1224,'A3  ·  01 / 01  ·  2026.11.24',13,`fill="${c.dim}" text-anchor="end"`));
  }else if(view==='plan'){
    heading(98,190,'01','平面图','北上东右 · 净尺寸标注');
    drawPlan(180,310,85);
    scaleBar(180,922,85);
    add(text(520,933,`墙厚 ${f(p.thickness)} m（暂定）`,16,`fill="${c.dim}"`));
    add(text(80,1005,'门洞未指定开启方向；内外视角假设见页眉。尺寸依据手绘图。',15,`fill="${c.dim}"`));
  }else{
    const names={south:'南墙立面',east:'东墙立面',north:'北墙立面',west:'西墙立面'};
    const kind=Object.hasOwn(names,view)?view:'south';
    heading(98,198,'01',names[kind],`从${inside?'室内':'室外'}正视 · 水平方向与手绘立面一致`);
    const s=108,len=(kind==='east'||kind==='west')?p.depth:p.width;
    const x=(W-len*s)/2,y=296;
    drawElevation(kind,x,y,s,true);
    add(text(80,718,`门高 ${f(p.doorHeight)} m；尺寸单位：米。墙厚 ${f(p.thickness)} m 未在立面中表达。`,15,`fill="${c.dim}"`));
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" fill="${c.ink}" role="img" aria-labelledby="bp-title bp-desc"><title id="bp-title">7.2 米乘 6 米房间尺寸蓝图</title><desc id="bp-desc">根据用户手绘图复原，包含尺寸、门窗位置及建模假设。门高 ${f(p.doorHeight)} 米，墙厚暂定 ${f(p.thickness)} 米，立面按从${inside?'室内':'室外'}正视理解。</desc><style>text{font-family:Arial,"Noto Sans CJK SC","PingFang SC","Microsoft YaHei",sans-serif;stroke:none}line,rect,path{vector-effect:non-scaling-stroke}.dimensions{fill:none;stroke:${c.dim};stroke-width:1}.dimensions text{fill:${c.dim};stroke:none;font-family:Arial,"Noto Sans CJK SC",sans-serif;font-variant-numeric:tabular-nums}.dimensions .tick{stroke-width:1.7}</style>${pieces.join('')}</svg>`;
}
