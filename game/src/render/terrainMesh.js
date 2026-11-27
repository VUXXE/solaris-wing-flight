// Archipelago displaced terrain mesh with procedural cliff/meadow bump shader and non-moire animated ocean.
import * as THREE from 'three';
import { CALDERA, SEA_LEVEL, WORLD_SIZE } from '../config.js';
import { sampleTerrainHeight, sampleTerrainNormal } from '../sim/worldMap.js';

export function createTerrainAndOcean(sunDir) {
  const group = new THREE.Group();

  // 1. Displaced archipelago heightfield (220x220 vertices across 4800m)
  const segments = 220;
  const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segments, segments);
  geo.rotateX(-Math.PI / 2);

  const posAttr = geo.attributes.position;
  const normAttr = geo.attributes.normal;
  for (let i = 0; i < posAttr.count; i += 1) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const h = sampleTerrainHeight(x, z);
    posAttr.setY(i, h);
    const n = sampleTerrainNormal(x, z, 6.0);
    normAttr.setXYZ(i, n.x, n.y, n.z);
  }
  posAttr.needsUpdate = true;
  normAttr.needsUpdate = true;

  const terrainMat = new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: sunDir.clone().normalize() },
      uCalderaPos: { value: new THREE.Vector3(CALDERA.x, CALDERA.craterFloor, CALDERA.z) },
      uFogColor: { value: new THREE.Color(0xd0baa3) },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uCalderaPos;
      uniform vec3 uFogColor;
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float s = 0.0;
        s += 0.50 * noise(p);
        s += 0.25 * noise(p * 2.13 + 3.7);
        s += 0.15 * noise(p * 4.41 - 1.9);
        return s;
      }

      void main() {
        vec3 baseN = normalize(vWorldNormal);
        float h = vWorldPos.y;
        float slope = 1.0 - clamp(baseN.y, 0.0, 1.0);

        // 3-octave surface bump perturbation for crisp geological ledges, crevices & meadow grain
        float d0 = fbm(vWorldPos.xz * 0.045);
        float dMicro = noise(vWorldPos.xz * 0.24);
        float dx = fbm((vWorldPos.xz + vec2(1.4, 0.0)) * 0.045) - d0 + (noise((vWorldPos.xz + vec2(0.8, 0.0)) * 0.24) - dMicro) * 0.35;
        float dz = fbm((vWorldPos.xz + vec2(0.0, 1.4)) * 0.045) - d0 + (noise((vWorldPos.xz + vec2(0.0, 0.8)) * 0.24) - dMicro) * 0.35;
        float bumpAmp = mix(0.32, 0.88, smoothstep(0.10, 0.45, slope));
        vec3 N = normalize(baseN + vec3(-dx * bumpAmp, 0.0, -dz * bumpAmp));

        // Sunlit Mediterranean-alpine biome palette
        vec3 sandCol = vec3(0.89, 0.79, 0.57);
        vec3 grassCol = vec3(0.26, 0.52, 0.24) * (0.86 + 0.28 * dMicro);
        vec3 alpineCol = vec3(0.15, 0.36, 0.20) * (0.88 + 0.24 * dMicro);
        vec3 cliffCol = vec3(0.57, 0.47, 0.37);
        vec3 basaltCol = vec3(0.23, 0.20, 0.21);
        vec3 snowCol = vec3(0.95, 0.97, 1.00);

        vec3 col = mix(sandCol, grassCol, smoothstep(1.5, 10.5, h + (d0 - 0.45) * 6.0));
        col = mix(col, alpineCol, smoothstep(42.0, 118.0, h + (d0 - 0.45) * 18.0));
        col = mix(col, cliffCol, smoothstep(140.0, 210.0, h + (d0 - 0.45) * 22.0));
        col = mix(col, snowCol, smoothstep(215.0, 265.0, h + (d0 - 0.45) * 18.0) * (1.0 - smoothstep(0.22, 0.48, slope)));

        // Sandstone/ochre rock strata & dark crevices on steep canyon cliffs
        float strata = 0.78 + 0.28 * sin(h * 0.36 + d0 * 7.0) + 0.10 * (dMicro - 0.5);
        col = mix(col, cliffCol * strata, smoothstep(0.13, 0.38, slope));

        // Coastal white shoreline surf foam where terrain meets sea level
        float surfBand = (1.0 - smoothstep(0.0, 2.2, abs(h - 0.45))) * smoothstep(-1.0, 0.2, h);
        float surfWave = 0.55 + 0.45 * sin(uTime * 2.2 + vWorldPos.x * 0.08 + vWorldPos.z * 0.07 + d0 * 6.0);
        col = mix(col, vec3(0.92, 0.96, 0.98), surfBand * surfWave * 0.68);

        // Mount Pyra basalt slope & glowing molten caldera rim
        float vDist = length(vWorldPos.xz - uCalderaPos.xz);
        float volcanicMask = 1.0 - smoothstep(190.0, 450.0, vDist);
        col = mix(col, basaltCol * (0.85 + 0.35 * d0), volcanicMask * smoothstep(105.0, 195.0, h));

        float emberRing = 1.0 - smoothstep(18.0, 152.0, vDist);
        float pulse = 0.80 + 0.20 * sin(uTime * 2.4 + d0 * 8.0);
        vec3 lavaGlow = vec3(1.55, 0.44, 0.08) * emberRing * pulse * (1.0 - smoothstep(218.0, 265.0, h));
        col += lavaGlow;

        // Airfield island mowed turf apron tint
        float apronX = 1.0 - smoothstep(380.0, 460.0, abs(vWorldPos.x));
        float apronZ = 1.0 - smoothstep(65.0, 108.0, abs(vWorldPos.z));
        col = mix(col, vec3(0.28, 0.50, 0.23) * (0.90 + 0.16 * d0), apronX * apronZ * 0.72);

        // Rich cross-lit sun + warm sky hemisphere fill so shadowed cliffs stay sculpted
        vec3 L = normalize(uSunDir);
        float ndotl = max(dot(N, L), 0.0);
        vec3 sunLight = vec3(1.18, 0.98, 0.78) * ndotl;
        vec3 hemiLight = mix(vec3(0.30, 0.32, 0.35), vec3(0.56, 0.68, 0.85), N.y * 0.5 + 0.5);
        vec3 lit = col * (sunLight + hemiLight * 0.78) + lavaGlow * 0.85;

        // Aerial perspective atmospheric haze
        float camDist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-pow(camDist * 0.00030, 1.45));
        lit = mix(lit, uFogColor, clamp(fogFactor, 0.0, 0.90));

        gl_FragColor = vec4(lit, 1.0);
      }
    `,
  });

  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // 2. Animated Ocean Surface with 4 non-orthogonal irrational wave octaves (zero moire!)
  const oceanGeo = new THREE.PlaneGeometry(WORLD_SIZE * 2.4, WORLD_SIZE * 2.4, 96, 96);
  oceanGeo.rotateX(-Math.PI / 2);

  const oceanMat = new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: sunDir.clone().normalize() },
      uFogColor: { value: new THREE.Color(0xd0baa3) },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        wp.y += sin(wp.x * 0.022 + wp.z * 0.013 + uTime * 1.4) * 0.25 + cos(wp.z * 0.029 - wp.x * 0.011 - uTime * 1.1) * 0.22;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      uniform float uTime;
      varying vec3 vWorldPos;

      void main() {
        vec2 p = vWorldPos.xz;
        float camDist = length(cameraPosition - vWorldPos);
        // Attenuate wave normals smoothly with distance to prevent grazing-angle moire
        float farFade = 1.0 - smoothstep(500.0, 2000.0, camDist);
        float detailFade = 1.0 - smoothstep(220.0, 1050.0, camDist);

        float ph1 = dot(p, vec2(0.86, 0.51)) * 0.068 + uTime * 1.5;
        float ph2 = dot(p, vec2(-0.42, 0.91)) * 0.093 - uTime * 1.2;
        float ph3 = dot(p, vec2(0.29, -0.96)) * 0.141 + uTime * 1.9;
        float ph4 = dot(p, vec2(-0.94, -0.34)) * 0.207 - uTime * 2.3;

        vec2 grad = (vec2(0.86, 0.51) * cos(ph1) * 0.055 + vec2(-0.42, 0.91) * cos(ph2) * 0.042) * farFade
                  + (vec2(0.29, -0.96) * cos(ph3) * 0.032 + vec2(-0.94, -0.34) * cos(ph4) * 0.024) * detailFade;
        vec3 N = normalize(vec3(-grad.x, 1.0, -grad.y));

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);

        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.6);
        vec3 deepWater = vec3(0.04, 0.23, 0.40);
        vec3 shallowWater = vec3(0.08, 0.52, 0.56);
        vec3 skyReflect = vec3(0.76, 0.72, 0.66);

        float islandProx = exp(-length(p) * 0.00052);
        vec3 baseCol = mix(deepWater, shallowWater, islandProx * 0.72);
        vec3 col = mix(baseCol, skyReflect, clamp(fresnel * 0.72 + 0.08, 0.0, 0.82));

        // Sparkling golden sun glitter
        float spec = pow(max(dot(N, H), 0.0), 120.0);
        float specBroad = pow(max(dot(N, H), 0.0), 20.0);
        col += vec3(1.35, 1.00, 0.62) * spec * 1.15 + vec3(0.95, 0.72, 0.40) * specBroad * 0.24;

        float fogFactor = 1.0 - exp(-pow(camDist * 0.00029, 1.45));
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 0.92));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.y = SEA_LEVEL;
  group.add(oceanMesh);

  function update(timeSec) {
    terrainMat.uniforms.uTime.value = timeSec;
    oceanMat.uniforms.uTime.value = timeSec;
  }

  return { group, update };
}
