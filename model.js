/**
 * Measured room geometry. All distances are metres.
 * Three.js/glTF coordinates: +X east, +Y up, +Z south (right-handed).
 * Origin: inner southwest floor corner. Walls extend outwards.
 */
export const DEFAULTS = Object.freeze({
  width: 7.2,
  depth: 6,
  height: 3,
  thickness: 0.2,
  doorHeight: 2.105,
  elevationView: 'exterior',
});

export const MATERIALS = Object.freeze({
  wall: { color: 0xeeeae1, roughness: 0.88, metalness: 0 },
  floor: { color: 0xd9d5ca, roughness: 0.94, metalness: 0 },
  frame: { color: 0x648591, roughness: 0.65, metalness: 0.06 },
});

function clean(n) { return Math.round(n * 1e9) / 1e9; }

function canonicalSpec(input = DEFAULTS) {
  const p = { ...DEFAULTS, ...input };
  for (const key of ['width', 'depth', 'height', 'thickness', 'doorHeight']) {
    p[key] = Number(p[key]);
    if (!Number.isFinite(p[key]) || p[key] <= 0) throw new Error(`Invalid ${key}`);
  }
  if (p.width < 5.4 || p.depth < 2.6 || p.height < 2.03 || p.doorHeight >= p.height) {
    throw new Error('Dimensions cannot contain the specified openings.');
  }
  if (!['interior', 'exterior'].includes(p.elevationView)) throw new Error('Invalid elevationView');
  const interior = p.elevationView === 'interior';
  const southWindowX = interior ? p.width - 2.4 : 1.2;
  const southDoorX = interior ? p.width - 5.105 : 4.2;
  const eastWindowZ = interior ? p.depth - 2.4 : 1.2;
  return {
    ...p,
    floorThickness: 0.12,
    windowWidth: 1.2,
    windowHeight: 1.0,
    windowSill: 1,
    doorWidth: 0.905,
    southWindow: { min: [clean(southWindowX), 1, -p.thickness], max: [clean(southWindowX + 1.2), 2.0, 0] },
    southDoor: { min: [clean(southDoorX), 0, -p.thickness], max: [clean(southDoorX + 0.905), p.doorHeight, 0] },
    eastWindow: { min: [p.width, 1, clean(eastWindowZ)], max: [p.width + p.thickness, 2.0, clean(eastWindowZ + 1.2)] },
    floorArea: clean(p.width * p.depth),
    roomVolume: clean(p.width * p.depth * p.height),
  };
}

/** World-space AABBs in the right-handed X-east/Y-up/Z-south convention. */
export function roomSpec(input = DEFAULTS) {
  const p = canonicalSpec(input);
  const reflect = bounds => ({
    min: [bounds.min[0], bounds.min[1], clean(-bounds.max[2])],
    max: [bounds.max[0], bounds.max[1], clean(-bounds.min[2])],
  });
  return { ...p, southWindow: reflect(p.southWindow), southDoor: reflect(p.southDoor), eastWindow: reflect(p.eastWindow) };
}

/** One geometric source shared by the browser and offline model exports. */
export function modelParts(input = DEFAULTS) {
  // Construct in a canonical north-positive plan, then reflect Z once on output.
  const p = canonicalSpec(input);
  const { width: w, depth: d, height: h, thickness: t } = p;
  const parts = [];
  function box(name, min, max, material, group) {
    const size = min.map((v, i) => clean(max[i] - v));
    if (size.some(v => v <= 0)) return;
    parts.push({ name, group, material, position: min.map((v, i) => clean((v + max[i]) / 2)), size });
  }
  box('floor_slab', [-t, -p.floorThickness, -t], [w + t, 0, d + t], 'floor', 'floor');
  box('north_wall', [-t, 0, d], [w + t, h, d + t], 'wall', 'wall_north');
  box('west_wall', [-t, 0, 0], [0, h, d], 'wall', 'wall_west');

  // Each opening is a genuine absence of wall geometry, not an overlaid decal.
  const southOpenings = [
    { name: 'window', from: p.southWindow.min[0], to: p.southWindow.max[0], bottom: 1, top: 2.0 },
    { name: 'door', from: p.southDoor.min[0], to: p.southDoor.max[0], bottom: 0, top: p.doorHeight },
  ].sort((a, b) => a.from - b.from);
  let lastX = -t;
  for (const opening of southOpenings) {
    box(`south_pier_before_${opening.name}`, [lastX, 0, -t], [opening.from, h, 0], 'wall', 'wall_south');
    box(`south_${opening.name}_sill`, [opening.from, 0, -t], [opening.to, opening.bottom, 0], 'wall', 'wall_south');
    box(`south_${opening.name}_lintel`, [opening.from, opening.top, -t], [opening.to, h, 0], 'wall', 'wall_south');
    lastX = opening.to;
  }
  box('south_end_pier', [lastX, 0, -t], [w + t, h, 0], 'wall', 'wall_south');

  const z0 = p.eastWindow.min[2], z1 = p.eastWindow.max[2];
  box('east_south_pier', [w, 0, 0], [w + t, h, z0], 'wall', 'wall_east');
  box('east_window_sill', [w, 0, z0], [w + t, 1, z1], 'wall', 'wall_east');
  box('east_window_lintel', [w, 2.0, z0], [w + t, h, z1], 'wall', 'wall_east');
  box('east_north_pier', [w, 0, z1], [w + t, h, d], 'wall', 'wall_east');

  // Schematic trim surrounds the opening; it never reduces the clear aperture.
  const f = 0.03, protrusion = 0.018;
  const x0 = p.southWindow.min[0], x1 = p.southWindow.max[0];
  box('south_window_trim_left', [x0 - f, 1 - f, 0], [x0, 2.0 + f, protrusion], 'frame', 'optional_frames');
  box('south_window_trim_right', [x1, 1 - f, 0], [x1 + f, 2.0 + f, protrusion], 'frame', 'optional_frames');
  box('south_window_trim_bottom', [x0, 1 - f, 0], [x1, 1, protrusion], 'frame', 'optional_frames');
  box('south_window_trim_top', [x0, 2.0, 0], [x1, 2.0 + f, protrusion], 'frame', 'optional_frames');
  box('east_window_trim_south', [w - protrusion, 1 - f, z0 - f], [w, 2.0 + f, z0], 'frame', 'optional_frames');
  box('east_window_trim_north', [w - protrusion, 1 - f, z1], [w, 2.0 + f, z1 + f], 'frame', 'optional_frames');
  box('east_window_trim_bottom', [w - protrusion, 1 - f, z0], [w, 1, z1], 'frame', 'optional_frames');
  box('east_window_trim_top', [w - protrusion, 2.0, z0], [w, 2.0 + f, z1], 'frame', 'optional_frames');
  return parts.map(part => ({ ...part, position: [part.position[0], part.position[1], clean(-part.position[2])] }));
}

export function buildRoom(THREE, input = DEFAULTS) {
  const p = roomSpec(input);
  const root = new THREE.Group();
  root.name = 'Measured_Room_7_2x6_0x3_0m';
  root.userData = {
    units: 'metres',
    axes: '+X east, +Y up, +Z south',
    origin: 'Inner southwest floor corner',
    parameters: { ...DEFAULTS, ...input },
    assumptions: ['Inner clear dimensions', 'Door width 0.905 m and height 2.105 m confirmed by user on 2026-11-27', 'Wall thickness assumed 0.20 m by default', 'No roof or door leaf; window trim is schematic'],
  };
  const materials = {};
  for (const [key, config] of Object.entries(MATERIALS)) {
    materials[key] = new THREE.MeshStandardMaterial(config);
    materials[key].name = `${key}_material`;
  }
  const groups = {};
  for (const name of ['wall_south', 'wall_east', 'wall_north', 'wall_west', 'floor', 'optional_frames']) {
    const group = new THREE.Group();
    group.name = name;
    groups[name] = group;
    root.add(group);
  }
  for (const part of modelParts(p)) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...part.size), materials[part.material]);
    mesh.name = part.name;
    mesh.position.set(...part.position);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { dimensionsMetres: part.size, group: part.group, schematic: part.group === 'optional_frames' };
    groups[part.group].add(mesh);
  }
  return root;
}

/** Exact closed union for STL exports; result remains Y-up in metres. */
export function buildClosedShell(THREE, input = DEFAULTS, includeFrames = true) {
  const boxes = modelParts(input)
    .filter(part => includeFrames || part.group !== 'optional_frames')
    .map(part => ({
      min: part.position.map((c, i) => clean(c - part.size[i] / 2)),
      max: part.position.map((c, i) => clean(c + part.size[i] / 2)),
    }));
  const axes = [0, 1, 2].map(a => [...new Set(boxes.flatMap(box => [box.min[a], box.max[a]]))].sort((a, b) => a - b));
  const indices = axes.map(axis => new Map(axis.map((value, i) => [value, i])));
  const key = (i, j, k) => `${i},${j},${k}`;
  const filled = new Set();
  for (const box of boxes) {
    const start = box.min.map((v, a) => indices[a].get(v));
    const end = box.max.map((v, a) => indices[a].get(v));
    for (let i = start[0]; i < end[0]; i++)
      for (let j = start[1]; j < end[1]; j++)
        for (let k = start[2]; k < end[2]; k++) filled.add(key(i, j, k));
  }
  const directions = [
    [[-1, 0, 0], [[0,0,0],[0,0,1],[0,1,1],[0,1,0]]],
    [[ 1, 0, 0], [[1,0,0],[1,1,0],[1,1,1],[1,0,1]]],
    [[0,-1, 0], [[0,0,0],[1,0,0],[1,0,1],[0,0,1]]],
    [[0, 1, 0], [[0,1,0],[0,1,1],[1,1,1],[1,1,0]]],
    [[0, 0,-1], [[0,0,0],[0,1,0],[1,1,0],[1,0,0]]],
    [[0, 0, 1], [[0,0,1],[1,0,1],[1,1,1],[0,1,1]]],
  ];
  const positions = [];
  for (const cell of filled) {
    const [i, j, k] = cell.split(',').map(Number);
    for (const [direction, corners] of directions) {
      if (filled.has(key(i + direction[0], j + direction[1], k + direction[2]))) continue;
      const points = corners.map(([di, dj, dk]) => [axes[0][i + di], axes[1][j + dj], axes[2][k + dk]]);
      for (const corner of [0, 1, 2, 0, 2, 3]) positions.push(...points[corner]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial(MATERIALS.wall));
  mesh.name = 'Closed_Room_Shell';
  mesh.userData = { units: 'metres', axes: '+X east, +Y up, +Z south', parameters: { ...DEFAULTS, ...input } };
  return mesh;
}
