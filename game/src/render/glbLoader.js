// Original zero-dependency glTF 2.0 binary (.glb) parser, node cloner, ground placer, and instanced geometry merger.
import * as THREE from 'three';

export const MODEL_IDS = {
  aircraft: 'single-engine-light-aircraft-24478f',
  twinProp: 'twin-engine-piston-light-f417c7',
  helicopter: 'helicopter-9d1986',
  hangar: 'maintenance-hangar-6fab99',
  controlTower: 'control-tower-c95a65',
  radarMast: 'air-traffic-radar-mast-3e5642',
  fireStation: 'airport-fire-station-92c6b7',
  fuelTruck: 'aviation-fuel-tanker-truck-37ed29',
  fuelTank: 'fuel-farm-tank-ed67f0',
  followMe: 'follow-me-car-b3c6a5',
  windsock: 'windsock-d5df79',
  papi: 'papi-unit-adc7c4',
  lighthouse: 'striped-river-lighthouse-90d74d',
  fishingBoat: 'small-fishing-boat-4ac0e3',
  caiqueBoat: 'caique-fishing-boat-262c24',
  cabin: 'a-frame-cabin-6cb550',
  boathouse: 'boathouse-cf20e6',
  lookoutTower: 'fire-lookout-tower-75a129',
  crate: 'cargo-crate-9afc44',
  tallPine: 'tall-pine-tree-ab4108',
  youngPine: 'young-pine-0d7695',
  birchTree: 'birch-tree-181b33',
  mapleTree: 'maple-tree-65fa12',
  roundBush: 'round-bush-cd2ac0',
  boulder: 'large-boulder-a29b99',
  rockSpire: 'rock-spire-13819c',
  floodlight: 'apron-floodlight-mast-e0d04a',
  taxiSign: 'lit-taxiway-sign-206955',
  distBoard: 'runway-distance-remaining-board-9681aa',
  ilsLocalizer: 'ils-localizer-antenna-array-f094b7',
  ilsGlidePath: 'ils-glide-path-antenna-15d814',
  fence: 'perimeter-security-fence-run-f4e838',
  vorBeacon: 'vor-navigation-beacon-9b32ff',
};

const COMP_COUNTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
const COMP_BYTES = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };

function readComponent(view, byteOffset, componentType, normalized) {
  let raw = 0;
  if (componentType === 5126) return view.getFloat32(byteOffset, true);
  if (componentType === 5120) {
    raw = view.getInt8(byteOffset);
    return normalized ? Math.max(raw / 127, -1) : raw;
  }
  if (componentType === 5121) {
    raw = view.getUint8(byteOffset);
    return normalized ? raw / 255 : raw;
  }
  if (componentType === 5122) {
    raw = view.getInt16(byteOffset, true);
    return normalized ? Math.max(raw / 32767, -1) : raw;
  }
  if (componentType === 5123) {
    raw = view.getUint16(byteOffset, true);
    return normalized ? raw / 65535 : raw;
  }
  if (componentType === 5125) return view.getUint32(byteOffset, true);
  throw new Error(`Unsupported glTF componentType ${componentType}`);
}

function readAccessor(gltf, binView, accessorIndex, asIndices = false) {
  const acc = gltf.accessors?.[accessorIndex];
  if (!acc) throw new Error(`Missing glTF accessor ${accessorIndex}`);
  const compCount = COMP_COUNTS[acc.type] ?? 1;
  const elemBytes = COMP_BYTES[acc.componentType];
  if (!elemBytes) throw new Error(`Unsupported glTF componentType ${acc.componentType}`);

  const total = acc.count * compCount;
  const out = asIndices ? new Uint32Array(total) : new Float32Array(total);
  if (acc.bufferView === undefined || !binView) return { data: out, itemSize: compCount, count: acc.count };

  const bv = gltf.bufferViews[acc.bufferView];
  const baseOffset = (bv.byteOffset ?? 0) + (acc.byteOffset ?? 0);
  const stride = bv.byteStride && bv.byteStride > 0 ? bv.byteStride : compCount * elemBytes;
  const norm = Boolean(acc.normalized);

  for (let i = 0; i < acc.count; i += 1) {
    const rowOffset = baseOffset + i * stride;
    for (let c = 0; c < compCount; c += 1) {
      out[i * compCount + c] = readComponent(binView, rowOffset + c * elemBytes, acc.componentType, norm);
    }
  }
  return { data: out, itemSize: compCount, count: acc.count };
}

function createMaterial(matDef, hasColor) {
  const pbr = matDef?.pbrMetallicRoughness ?? {};
  const bf = pbr.baseColorFactor;
  const baseColor = Array.isArray(bf) ? new THREE.Color(bf[0], bf[1], bf[2]) : new THREE.Color(0xffffff);
  const alpha = Array.isArray(bf) && bf.length >= 4 ? bf[3] : 1;
  const material = new THREE.MeshStandardMaterial({
    color: baseColor,
    vertexColors: hasColor,
    roughness: typeof pbr.roughnessFactor === 'number' ? pbr.roughnessFactor : 0.78,
    metalness: typeof pbr.metallicFactor === 'number' ? pbr.metallicFactor : 0.06,
    side: matDef?.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    transparent: matDef?.alphaMode === 'BLEND' || alpha < 0.999,
    opacity: alpha,
  });
  if (Array.isArray(matDef?.emissiveFactor)) {
    material.emissive = new THREE.Color(matDef.emissiveFactor[0], matDef.emissiveFactor[1], matDef.emissiveFactor[2]);
  }
  return material;
}

export function parseGlbArrayBuffer(arrayBuffer) {
  const headerView = new DataView(arrayBuffer);
  if (headerView.getUint32(0, true) !== 0x46546c67) {
    throw new Error('Invalid GLB magic header');
  }
  if (headerView.getUint32(4, true) !== 2) {
    throw new Error(`Unsupported glTF version ${headerView.getUint32(4, true)}`);
  }

  let jsonText = null;
  let binBuffer = null;
  let offset = 12;
  const totalLen = Math.min(headerView.getUint32(8, true), arrayBuffer.byteLength);

  while (offset + 8 <= totalLen) {
    const chunkLen = headerView.getUint32(offset, true);
    const chunkType = headerView.getUint32(offset + 4, true);
    const chunkStart = offset + 8;
    const chunkEnd = chunkStart + chunkLen;
    if (chunkType === 0x4e4f534a) {
      jsonText = new TextDecoder('utf-8').decode(new Uint8Array(arrayBuffer, chunkStart, chunkLen));
    } else if (chunkType === 0x004e4942) {
      binBuffer = arrayBuffer.slice(chunkStart, chunkEnd);
    }
    offset = chunkEnd + ((4 - (chunkLen % 4)) % 4);
  }

  if (!jsonText) throw new Error('GLB missing JSON chunk');
  const gltf = JSON.parse(jsonText);
  const binView = binBuffer ? new DataView(binBuffer) : null;

  const builtMeshes = (gltf.meshes ?? []).map((meshDef) => {
    const primGroup = [];
    for (const prim of meshDef.primitives ?? []) {
      const attrs = prim.attributes ?? {};
      if (attrs.POSITION === undefined) continue;
      const geo = new THREE.BufferGeometry();
      const pos = readAccessor(gltf, binView, attrs.POSITION, false);
      geo.setAttribute('position', new THREE.BufferAttribute(pos.data, pos.itemSize));

      if (attrs.NORMAL !== undefined) {
        const norm = readAccessor(gltf, binView, attrs.NORMAL, false);
        geo.setAttribute('normal', new THREE.BufferAttribute(norm.data, norm.itemSize));
      }
      const hasColor = attrs.COLOR_0 !== undefined;
      if (hasColor) {
        const col = readAccessor(gltf, binView, attrs.COLOR_0, false);
        geo.setAttribute('color', new THREE.BufferAttribute(col.data, col.itemSize));
      }
      if (prim.indices !== undefined) {
        const idx = readAccessor(gltf, binView, prim.indices, true);
        geo.setIndex(new THREE.BufferAttribute(idx.data, 1));
      }
      if (attrs.NORMAL === undefined) {
        geo.computeVertexNormals();
      }
      const matDef = prim.material !== undefined ? gltf.materials?.[prim.material] : null;
      const mat = createMaterial(matDef, hasColor);
      primGroup.push({ geo, mat });
    }
    return primGroup;
  });

  const nodesByName = new Map();
  const nodeObjects = (gltf.nodes ?? []).map((n) => {
    const obj = new THREE.Group();
    if (n.name) {
      obj.name = n.name;
      nodesByName.set(n.name, obj);
    }
    if (Array.isArray(n.matrix) && n.matrix.length === 16) {
      const mat4 = new THREE.Matrix4().fromArray(n.matrix);
      mat4.decompose(obj.position, obj.quaternion, obj.scale);
    } else {
      if (Array.isArray(n.translation)) obj.position.fromArray(n.translation);
      if (Array.isArray(n.rotation)) obj.quaternion.fromArray(n.rotation);
      if (Array.isArray(n.scale)) obj.scale.fromArray(n.scale);
    }
    if (n.mesh !== undefined) {
      for (const { geo, mat } of builtMeshes[n.mesh] ?? []) {
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        obj.add(mesh);
      }
    }
    return obj;
  });

  (gltf.nodes ?? []).forEach((n, idx) => {
    for (const childIdx of n.children ?? []) {
      if (nodeObjects[childIdx]) nodeObjects[idx].add(nodeObjects[childIdx]);
    }
  });

  const scene = new THREE.Group();
  const sceneIdx = gltf.scene ?? 0;
  const rootNodes = gltf.scenes?.[sceneIdx]?.nodes ?? [];
  for (const rIdx of rootNodes) {
    if (nodeObjects[rIdx]) scene.add(nodeObjects[rIdx]);
  }
  scene.updateMatrixWorld(true);
  return { scene, nodesByName };
}

export function cloneGlb(template) {
  const group = template.scene.clone(true);
  const byName = new Map();
  group.traverse((obj) => {
    if (obj.name) byName.set(obj.name, obj);
  });
  return {
    group,
    getNode(name) {
      return byName.get(name) ?? null;
    },
  };
}

const _groundBox = new THREE.Box3();

export function placeGlbOnGround(
  template,
  { x = 0, y = 0, z = 0, rotY = 0, scale = 1, yOffset = 0, castShadow = true } = {},
) {
  const { group, getNode } = cloneGlb(template);
  group.scale.setScalar(scale);
  group.rotation.y = rotY;
  group.position.set(0, 0, 0);
  group.updateMatrixWorld(true);
  _groundBox.setFromObject(group);
  group.position.set(x, y - _groundBox.min.y + yOffset, z);
  group.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = castShadow;
      obj.receiveShadow = true;
    }
  });
  return { group, getNode };
}

export function mergeGlbToGeometry(template) {
  template.scene.updateMatrixWorld(true);
  const posList = [];
  const normList = [];
  const colList = [];
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const normalMat = new THREE.Matrix3();

  template.scene.traverse((obj) => {
    if (!obj.isMesh) return;
    const geo = obj.geometry;
    const posAttr = geo.attributes.position;
    if (!posAttr) return;
    const normAttr = geo.attributes.normal;
    const colAttr = geo.attributes.color;
    const matCol = obj.material?.color;
    const mr = matCol ? matCol.r : 1;
    const mg = matCol ? matCol.g : 1;
    const mb = matCol ? matCol.b : 1;

    normalMat.getNormalMatrix(obj.matrixWorld);
    const idx = geo.index;
    const vertCount = idx ? idx.count : posAttr.count;

    for (let i = 0; i < vertCount; i += 1) {
      const vi = idx ? idx.getX(i) : i;
      v.fromBufferAttribute(posAttr, vi).applyMatrix4(obj.matrixWorld);
      posList.push(v.x, v.y, v.z);

      if (normAttr) {
        n.fromBufferAttribute(normAttr, vi).applyMatrix3(normalMat).normalize();
      } else {
        n.set(0, 1, 0);
      }
      normList.push(n.x, n.y, n.z);

      if (colAttr) {
        colList.push(colAttr.getX(vi) * mr, colAttr.getY(vi) * mg, colAttr.getZ(vi) * mb);
      } else {
        colList.push(mr, mg, mb);
      }
    }
  });

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(posList, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normList, 3));
  merged.setAttribute('color', new THREE.Float32BufferAttribute(colList, 3));
  return merged;
}

export async function loadPolyforkAssets(baseUrl = './assets/models') {
  const entries = Object.entries(MODEL_IDS);
  const results = await Promise.all(
    entries.map(async ([key, id]) => {
      const res = await fetch(`${baseUrl}/${id}.glb`);
      if (!res.ok) throw new Error(`Failed to fetch model ${id}.glb (${res.status})`);
      const buf = await res.arrayBuffer();
      return [key, parseGlbArrayBuffer(buf)];
    }),
  );
  return Object.fromEntries(results);
}
