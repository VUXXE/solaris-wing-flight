// High-res shadowed archipelago terrain (triplanar cliffs, biomes, cloud shadows, aerial perspective) and depth-aware surf ocean.
import * as THREE from 'three';
import { CALDERA, SEA_LEVEL, WORLD_SIZE } from '../config.js';
import { sampleTerrainHeight } from '../sim/worldMap.js';

function createBakedHeightTexture(heights, gridSegs, size = 256) {
  const data = new Uint8Array(size * size * 4);
  const stride = gridSegs + 1;
  for (let iz = 0; iz < size; iz += 1) {
    const gz = (iz / (size - 1)) * gridSegs;
    const z0 = Math.min(gridSegs - 1, Math.floor(gz));
    const fz = gz - z0;
    for (let ix = 0; ix < size; ix += 1) {
      const gx = (ix / (size - 1)) * gridSegs;
      const x0 = Math.min(gridSegs - 1, Math.floor(gx));
      const fx = gx - x0;
      const h00 = heights[z0 * stride + x0];
      const h10 = heights[z0 * stride + x0 + 1];
      const h01 = heights[(z0 + 1) * stride + x0];
      const h11 = heights[(z0 + 1) * stride + x0 + 1];
      const h = (h00 * (1 - fx) + h10 * fx) * (1 - fz) + (h01 * (1 - fx) + h11 * fx) * fz;
      const encoded = Math.max(0, Math.min(255, Math.round(((h + 30.0) / 60.0) * 255.0)));
      const idx = (iz * size + ix) * 4;
      data[idx] = encoded;
      data[idx + 1] = encoded;
      data[idx + 2] = encoded;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createTerrainAndOcean(sunDir) {
  const group = new THREE.Group();
  const sunNorm = sunDir.clone().normalize();

  // 1. Displaced high-resolution archipelago heightfield (264x264 vertices across 4800m, fast grid-finite normals)
  const segments = 264;
  const stride = segments + 1;
  const cellStep = WORLD_SIZE / segments;
  const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segments, segments);
  geo.rotateX(-Math.PI / 2);

  const posAttr = geo.attributes.position;
  const normAttr = geo.attributes.normal;
  const heights = new Float32Array(posAttr.count);
  for (let i = 0; i < posAttr.count; i += 1) {
    const h = sampleTerrainHeight(posAttr.getX(i), posAttr.getZ(i));
    heights[i] = h;
    posAttr.setY(i, h);
  }
  for (let iz = 0; iz <= segments; iz += 1) {
    const zPrev = Math.max(0, iz - 1);
    const zNext = Math.min(segments, iz + 1);
    for (let ix = 0; ix <= segments; ix += 1) {
      const xPrev = Math.max(0, ix - 1);
      const xNext = Math.min(segments, ix + 1);
      const nx = (heights[iz * stride + xPrev] - heights[iz * stride + xNext]) / ((xNext - xPrev) * cellStep);
      const nz = (heights[zPrev * stride + ix] - heights[zNext * stride + ix]) / ((zNext - zPrev) * cellStep);
      const invLen = 1 / Math.hypot(nx, 1, nz);
      normAttr.setXYZ(iz * stride + ix, nx * invLen, invLen, nz * invLen);
    }
  }
  posAttr.needsUpdate = true;
  normAttr.needsUpdate = true;

  const heightTex = createBakedHeightTexture(heights, segments, 256);

  const terrainUniforms = {
    uSunDir: { value: sunNorm },
    uCalderaPos: { value: new THREE.Vector3(CALDERA.x, CALDERA.craterFloor, CALDERA.z) },
    uTime: { value: 0 },
  };

  // MeshStandardMaterial + onBeforeCompile enables real PCFSoftShadowMap receiving + PMREM IBL + triplanar strata
  const terrainMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.02,
  });

  terrainMat.onBeforeCompile = (shader) => {
    shader.uniforms.uSunDir = terrainUniforms.uSunDir;
    shader.uniforms.uCalderaPos = terrainUniforms.uCalderaPos;
    shader.uniforms.uTime = terrainUniforms.uTime;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vTerrainWorldPos;
        varying vec3 vTerrainWorldNorm;
        varying vec3 vViewTanX;
        varying vec3 vViewTanZ;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vTerrainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vTerrainWorldNorm = normalize(mat3(modelMatrix) * objectNormal);
        vViewTanX = normalize(mat3(modelViewMatrix) * vec3(1.0, 0.0, 0.0));
        vViewTanZ = normalize(mat3(modelViewMatrix) * vec3(0.0, 0.0, 1.0));`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uSunDir;
        uniform vec3 uCalderaPos;
        uniform float uTime;
        varying vec3 vTerrainWorldPos;
        varying vec3 vTerrainWorldNorm;
        varying vec3 vViewTanX;
        varying vec3 vViewTanZ;

        float tHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float tNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(tHash(i), tHash(i + vec2(1.0, 0.0)), u.x),
            mix(tHash(i + vec2(0.0, 1.0)), tHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float tFbm(vec2 p) {
          float s = 0.0;
          s += 0.50 * tNoise(p);
          s += 0.25 * tNoise(p * 2.07 + 4.3);
          s += 0.15 * tNoise(p * 4.21 - 2.1);
          s += 0.10 * tNoise(p * 8.53 + 7.7);
          return s;
        }
        float tTriFbm(vec3 wp, vec3 w) {
          return tFbm(wp.yz) * w.x + tFbm(wp.xz) * w.y + tFbm(wp.xy) * w.z;
        }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec3 baseN = normalize(vTerrainWorldNorm);
        float h = vTerrainWorldPos.y;
        float slope = 1.0 - clamp(baseN.y, 0.0, 1.0);
        vec3 triW = pow(abs(baseN), vec3(4.0));
        triW /= max(triW.x + triW.y + triW.z, 0.0001);

        float dMacro = tFbm(vTerrainWorldPos.xz * 0.0042 + vec2(3.1, -1.7));
        float dMed = tFbm(vTerrainWorldPos.xz * 0.036);
        float dMicro = tNoise(vTerrainWorldPos.xz * 0.24);
        float triRock = tTriFbm(vTerrainWorldPos * 0.038, triW);
        float triFine = tTriFbm(vTerrainWorldPos * 0.16, triW);

        // Linear-space Mediterranean-alpine biome palette calibrated for ACES Filmic
        vec3 wetSand = vec3(0.24, 0.18, 0.11);
        vec3 beachSand = vec3(0.66, 0.49, 0.26);
        vec3 oliveMeadow = vec3(0.14, 0.23, 0.065);
        vec3 goldenGrass = vec3(0.32, 0.27, 0.085);
        vec3 pineFloor = vec3(0.055, 0.125, 0.042);
        vec3 talusCol = vec3(0.24, 0.19, 0.14);
        vec3 sandstoneCol = vec3(0.42, 0.24, 0.13);
        vec3 alpineSlate = vec3(0.21, 0.19, 0.19);
        vec3 basaltCol = vec3(0.065, 0.055, 0.06);
        vec3 snowCol = vec3(0.84, 0.89, 0.96);

        // Rich hillside ground variation + darker floor under noise-clumped pine groves
        vec3 meadowCol = mix(oliveMeadow, goldenGrass, smoothstep(0.32, 0.68, dMacro + (dMed - 0.5) * 0.35));
        float groveMask = smoothstep(0.42, 0.60, dMacro);
        meadowCol = mix(meadowCol, pineFloor, groveMask * 0.65);
        meadowCol *= (0.84 + 0.32 * dMicro);

        vec3 col = mix(wetSand, beachSand, smoothstep(0.2, 2.6, h));
        col = mix(col, meadowCol, smoothstep(2.4, 9.5, h + (dMed - 0.45) * 4.5));
        col = mix(col, alpineSlate * (0.82 + 0.35 * triFine), smoothstep(128.0, 205.0, h + (dMed - 0.45) * 20.0));
        col = mix(col, snowCol, smoothstep(212.0, 260.0, h + (dMed - 0.45) * 16.0) * (1.0 - smoothstep(0.24, 0.48, slope)));

        // Crisp domain-warped triplanar sandstone strata, horizontal bedding ledges & dark crevices on steep cliffs
        float strataWave = sin(h * 0.30 + triRock * 14.0 + triFine * 3.8) * 0.5 + 0.5;
        float strataDetail = 0.72 + 0.36 * strataWave + 0.24 * (triFine - 0.5);
        float creviceAO = smoothstep(0.20, 0.72, triRock * 0.65 + triFine * 0.35);
        vec3 cliffShaded = mix(sandstoneCol * 0.80, sandstoneCol * 1.24, strataWave) * strataDetail * (0.80 + 0.26 * creviceAO);
        col = mix(col, talusCol * (0.82 + 0.32 * triFine), smoothstep(0.13, 0.25, slope) * (1.0 - smoothstep(0.25, 0.39, slope)));
        col = mix(col, cliffShaded, smoothstep(0.20, 0.42, slope));

        // Mount Pyra basalt cone & molten caldera veins
        float vDist = length(vTerrainWorldPos.xz - uCalderaPos.xz);
        float volcanicMask = 1.0 - smoothstep(185.0, 445.0, vDist);
        col = mix(col, basaltCol * (0.75 + 0.55 * triFine), volcanicMask * smoothstep(95.0, 185.0, h));

        float emberRing = 1.0 - smoothstep(18.0, 152.0, vDist);
        float lavaCrack = smoothstep(0.56, 0.76, triFine) * 0.55 + 0.45;
        float lavaPulse = 0.82 + 0.18 * sin(uTime * 2.4 + dMed * 8.0);
        vec3 terrainLavaGlow = vec3(2.2, 0.46, 0.07) * emberRing * lavaCrack * lavaPulse * (1.0 - smoothstep(215.0, 265.0, h));

        // Mowed airfield apron grass stripes & dirt service road connecting airfield -> harbor village
        float apronX = 1.0 - smoothstep(375.0, 455.0, abs(vTerrainWorldPos.x));
        float apronZ = 1.0 - smoothstep(64.0, 108.0, abs(vTerrainWorldPos.z));
        float mowStripe = 0.93 + 0.07 * sin(vTerrainWorldPos.x * 0.26);
        col = mix(col, vec3(0.12, 0.24, 0.06) * mowStripe * (0.90 + 0.16 * dMicro), apronX * apronZ * 0.78);

        float roadTargetZ = mix(-32.0, 168.0, smoothstep(-35.0, 225.0, vTerrainWorldPos.x));
        float onRoad = (1.0 - smoothstep(3.5, 9.0, abs(vTerrainWorldPos.z - roadTargetZ)))
          * smoothstep(-42.0, -15.0, vTerrainWorldPos.x)
          * (1.0 - smoothstep(215.0, 255.0, vTerrainWorldPos.x));
        col = mix(col, vec3(0.32, 0.25, 0.16) * (0.88 + 0.22 * dMicro), onRoad * 0.85);

        // White coastal surf wet-line collar
        float surfBand = (1.0 - smoothstep(0.0, 1.8, abs(h - 0.35))) * smoothstep(-1.0, 0.15, h);
        float surfWave = 0.52 + 0.48 * sin(uTime * 2.3 + vTerrainWorldPos.x * 0.08 + vTerrainWorldPos.z * 0.07 + dMed * 6.0);
        col = mix(col, vec3(0.84, 0.90, 0.94), surfBand * surfWave * 0.65);

        // Drifting volumetric cloud shadows dappling the archipelago
        float cloudShadow = smoothstep(0.49, 0.73, tFbm(vTerrainWorldPos.xz * 0.00085 + vec2(uTime * 0.008, -uTime * 0.003)));
        col *= mix(1.0, 0.72, cloudShadow * 0.62);

        diffuseColor.rgb *= col;
        float tTerrainRough = mix(0.26, 0.91, smoothstep(0.4, 2.8, h));
        tTerrainRough = mix(tTerrainRough, 0.48, smoothstep(215.0, 260.0, h) * (1.0 - smoothstep(0.24, 0.48, slope)));`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = tTerrainRough;`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        float tBumpDx = tTriFbm((vTerrainWorldPos + vec3(1.2, 0.0, 0.0)) * 0.055, triW) - tTriFbm(vTerrainWorldPos * 0.055, triW);
        float tBumpDz = tTriFbm((vTerrainWorldPos + vec3(0.0, 0.0, 1.2)) * 0.055, triW) - tTriFbm(vTerrainWorldPos * 0.055, triW);
        float tBumpAmp = mix(0.26, 0.92, smoothstep(0.10, 0.45, slope));
        normal = normalize(normal - vViewTanX * (tBumpDx * tBumpAmp) - vViewTanZ * (tBumpDz * tBumpAmp));`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += terrainLavaGlow;`,
      )
      .replace(
        '#include <fog_fragment>',
        `#include <fog_fragment>
        vec3 tViewVec = vTerrainWorldPos - cameraPosition;
        float tCamDist = length(tViewVec);
        vec3 tViewDir = tViewVec / max(tCamDist, 0.001);
        float tSunAlign = pow(max(dot(tViewDir, normalize(uSunDir)), 0.0), 3.0);
        vec3 tRayleigh = vec3(0.56, 0.71, 0.87);
        vec3 tMie = vec3(0.96, 0.77, 0.54);
        vec3 tHazeCol = mix(tRayleigh, tMie, clamp(tSunAlign * 0.72 + 0.24, 0.0, 1.0));
        float tAltAtten = exp(-max(vTerrainWorldPos.y - 12.0, 0.0) * 0.0022);
        float tFogFactor = 1.0 - exp(-pow(tCamDist * 0.00027 * (0.72 + 0.28 * tAltAtten), 1.42));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, tHazeCol, clamp(tFogFactor, 0.0, 0.86));`,
      );
  };

  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  group.add(terrainMesh);

  // 2. Depth-Aware Animated Ocean with Turquoise Shallows, Breaking Surf Foam & Golden Sun Glitter
  const oceanGeo = new THREE.PlaneGeometry(WORLD_SIZE * 2.4, WORLD_SIZE * 2.4, 112, 112);
  oceanGeo.rotateX(-Math.PI / 2);

  const oceanMat = new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: sunNorm },
      uHeightTex: { value: heightTex },
      uWorldSize: { value: WORLD_SIZE },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        wp.y += sin(wp.x * 0.022 + wp.z * 0.013 + uTime * 1.4) * 0.22
              + cos(wp.z * 0.029 - wp.x * 0.011 - uTime * 1.1) * 0.18;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform sampler2D uHeightTex;
      uniform float uWorldSize;
      uniform float uTime;
      varying vec3 vWorldPos;

      float oHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float oNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(oHash(i), oHash(i + vec2(1.0, 0.0)), u.x),
          mix(oHash(i + vec2(0.0, 1.0)), oHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec2 p = vWorldPos.xz;
        vec3 viewVec = vWorldPos - cameraPosition;
        float camDist = length(viewVec);
        vec3 viewDir = viewVec / max(camDist, 0.001);

        // True seabed depth sampled from baked archipelago heightmap texture
        vec2 hUv = p / uWorldSize + 0.5;
        float inMap = step(0.0, hUv.x) * step(hUv.x, 1.0) * step(0.0, hUv.y) * step(hUv.y, 1.0);
        float sampledH = mix(-26.0, texture2D(uHeightTex, clamp(hUv, 0.002, 0.998)).r * 60.0 - 30.0, inMap);
        float depth = max(0.0, -sampledH);

        // 5 non-orthogonal wave octaves smoothly attenuated by distance (zero moire)
        float farFade = 1.0 - smoothstep(550.0, 2200.0, camDist);
        float detailFade = 1.0 - smoothstep(180.0, 980.0, camDist);
        float ph1 = dot(p, vec2(0.86, 0.51)) * 0.068 + uTime * 1.5;
        float ph2 = dot(p, vec2(-0.42, 0.91)) * 0.095 - uTime * 1.25;
        float ph3 = dot(p, vec2(0.29, -0.96)) * 0.145 + uTime * 1.95;
        float ph4 = dot(p, vec2(-0.94, -0.34)) * 0.215 - uTime * 2.35;
        float ph5 = dot(p, vec2(0.61, -0.79)) * 0.340 + uTime * 2.8;

        vec2 grad = (vec2(0.86, 0.51) * cos(ph1) * 0.068 + vec2(-0.42, 0.91) * cos(ph2) * 0.052) * farFade
                  + (vec2(0.29, -0.96) * cos(ph3) * 0.038 + vec2(-0.94, -0.34) * cos(ph4) * 0.028 + vec2(0.61, -0.79) * cos(ph5) * 0.018) * detailFade;
        vec3 N = normalize(vec3(-grad.x, 1.0, -grad.y));

        vec3 V = -viewDir;
        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);
        vec3 R = reflect(-V, N);

        // Depth-stratified water colors: deep cobalt -> cerulean -> crystal turquoise reef shallows
        vec3 deepWater = vec3(0.03, 0.18, 0.38);
        vec3 midWater = vec3(0.05, 0.37, 0.52);
        vec3 shallowTurquoise = vec3(0.11, 0.62, 0.64);
        vec3 coveAqua = vec3(0.32, 0.75, 0.68);

        vec3 waterCol = mix(deepWater, midWater, 1.0 - smoothstep(8.0, 22.0, depth));
        waterCol = mix(waterCol, shallowTurquoise, 1.0 - smoothstep(2.2, 10.5, depth));
        waterCol = mix(waterCol, coveAqua, 1.0 - smoothstep(0.2, 3.2, depth));

        // Subtle underwater caustic shimmer in shallow coves and fjord margins
        float caustic = oNoise(p * 0.16 + vec2(uTime * 0.45, -uTime * 0.35)) * oNoise(p * 0.19 - vec2(uTime * 0.3, uTime * 0.4));
        waterCol += vec3(0.12, 0.24, 0.22) * smoothstep(0.18, 0.55, caustic) * (1.0 - smoothstep(0.5, 8.0, depth)) * detailFade;

        // Golden-hour sky reflection via Schlick Fresnel
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.8);
        float reflSun = pow(max(dot(R, L), 0.0), 4.0);
        vec3 skyRefl = mix(vec3(0.36, 0.58, 0.84), vec3(0.96, 0.78, 0.54), clamp(reflSun * 0.82 + (1.0 - clamp(R.y, 0.0, 1.0)) * 0.55, 0.0, 1.0));
        vec3 col = mix(waterCol, skyRefl, clamp(fresnel * 0.78 + 0.07, 0.0, 0.84));

        // Animated multi-band white shoreline breaking surf foam around canyon walls, sea-arch & beaches
        float surfN = oNoise(p * 0.075 + vec2(uTime * 0.18, -uTime * 0.12));
        float surfMask = 1.0 - smoothstep(0.3, 4.8, depth);
        float surfCrests = smoothstep(0.58, 0.90, sin(depth * 3.6 - uTime * 2.5 + surfN * 5.2) * 0.5 + 0.5);
        float shoreCollar = 1.0 - smoothstep(0.0, 1.35, depth);
        float foamAmt = clamp((surfCrests * surfMask * 0.78 + shoreCollar * 0.92) * (0.65 + 0.35 * surfN), 0.0, 0.95);
        col = mix(col, vec3(0.94, 0.97, 0.99), foamAmt);

        // Sparkling golden sun glitter & subtle open-ocean crest foam
        float specTight = pow(max(dot(N, H), 0.0), 140.0);
        float specBroad = pow(max(dot(N, H), 0.0), 22.0);
        col += vec3(1.45, 1.06, 0.62) * specTight * 1.25 + vec3(0.95, 0.74, 0.44) * specBroad * 0.24;

        // Matching directional Rayleigh + Mie horizon haze
        float sunAlign = pow(max(dot(viewDir, L), 0.0), 3.0);
        vec3 hazeCol = mix(vec3(0.56, 0.71, 0.87), vec3(0.96, 0.77, 0.54), clamp(sunAlign * 0.72 + 0.24, 0.0, 1.0));
        float fogFactor = 1.0 - exp(-pow(camDist * 0.00027, 1.42));
        col = mix(col, hazeCol, clamp(fogFactor, 0.0, 0.90));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.y = SEA_LEVEL;
  group.add(oceanMesh);

  function update(timeSec) {
    terrainUniforms.uTime.value = timeSec;
    oceanMat.uniforms.uTime.value = timeSec;
  }

  return { group, update };
}
