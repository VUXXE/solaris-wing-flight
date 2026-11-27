// Golden-hour atmospheric GLSL sky dome with FBM cirrus wisps, PMREM helper, and sculpted billowy cumulus towers.
import * as THREE from 'three';

export function createSkyDomeMesh(sunDir) {
  const skyGeo = new THREE.SphereGeometry(4200, 48, 32);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSunDir: { value: sunDir.clone().normalize() },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform float uTime;
      varying vec3 vWorldDir;

      float sHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float sNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(sHash(i), sHash(i + vec2(1.0, 0.0)), u.x),
          mix(sHash(i + vec2(0.0, 1.0)), sHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float sFbm(vec2 p) {
        float s = 0.0;
        s += 0.52 * sNoise(p);
        s += 0.28 * sNoise(p * 2.13 + 3.7);
        s += 0.20 * sNoise(p * 4.35 - 1.9);
        return s;
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        vec3 L = normalize(uSunDir);
        float h = clamp(d.y, -0.25, 1.0);
        float horizonBlend = pow(1.0 - clamp(abs(d.y), 0.0, 1.0), 3.8);

        vec3 zenith = vec3(0.08, 0.26, 0.58);
        vec3 midSky = vec3(0.28, 0.56, 0.85);
        vec3 horizonBlue = vec3(0.58, 0.73, 0.88);
        vec3 horizonGold = vec3(0.97, 0.76, 0.52);
        vec3 lowerHaze = vec3(0.56, 0.67, 0.78);

        float sunCos = max(dot(d, L), 0.0);
        vec3 horizon = mix(horizonBlue, horizonGold, clamp(pow(sunCos, 2.2) * 0.78 + 0.28, 0.0, 1.0));

        vec3 col = mix(midSky, zenith, smoothstep(0.08, 0.82, max(h, 0.0)));
        col = mix(col, horizon, horizonBlend * 0.92);
        if (d.y < 0.0) {
          col = mix(horizon, lowerHaze, smoothstep(0.0, -0.22, d.y));
        }

        // Solar Mie glow and crisp sun disc
        float mieWide = pow(sunCos, 5.5);
        float mieTight = pow(sunCos, 92.0);
        float sunDisc = smoothstep(0.9986, 0.9994, sunCos);

        col += vec3(1.0, 0.66, 0.32) * mieWide * 0.34;
        col += vec3(1.0, 0.88, 0.62) * mieTight * 0.65;
        col += vec3(1.4, 1.26, 0.96) * sunDisc;

        // Multi-octave domain-warped high-altitude wispy cirrus clouds
        if (d.y > 0.05) {
          vec2 skyUv = d.xz / (d.y + 0.16) * 1.45 + vec2(uTime * 0.0025, 0.0);
          float warp = sFbm(skyUv * 0.9 + vec2(2.3, -1.1));
          float wisps = sFbm(vec2(skyUv.x * 1.8 + warp * 1.1, skyUv.y * 0.55 - warp * 0.6));
          float cirrusMask = smoothstep(0.54, 0.80, wisps) * smoothstep(0.06, 0.28, d.y) * (1.0 - smoothstep(0.60, 0.94, d.y));
          vec3 cirrusCol = mix(vec3(0.95, 0.93, 0.95), vec3(1.0, 0.86, 0.68), pow(sunCos, 2.0) * 0.75 + horizonBlend * 0.35);
          col = mix(col, cirrusCol, cirrusMask * 0.44);
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.frustumCulled = false;
  return { skyMesh, skyMat };
}

export function createSkyAndClouds(sunDir, rng) {
  const group = new THREE.Group();
  const { skyMesh, skyMat } = createSkyDomeMesh(sunDir);
  group.add(skyMesh);

  // Sculpted volumetric-style billowy cumulus towers (flat bases + tall cauliflower turrets)
  const puffGeo = new THREE.IcosahedronGeometry(1, 2);
  const puffMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uSunDir: { value: sunDir.clone().normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying float vLocalY;
      void main() {
        mat4 inst = instanceMatrix;
        vec4 wp = modelMatrix * inst * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vLocalY = position.y;
        vNormalW = normalize(mat3(modelMatrix) * mat3(inst) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying float vLocalY;

      float cHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float cNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(cHash(i), cHash(i + vec2(1.0, 0.0)), u.x),
          mix(cHash(i + vec2(0.0, 1.0)), cHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec3 N = normalize(vNormalW);
        vec3 L = normalize(uSunDir);
        vec3 viewVec = vWorldPos - cameraPosition;
        float dist = length(viewVec);
        vec3 viewDir = viewVec / max(dist, 0.001);
        vec3 V = -viewDir;

        // Subtle procedural surface breakup so billow tufts look organic instead of smooth spheres
        float billowN = cNoise(vWorldPos.xz * 0.018 + vWorldPos.y * 0.025) * 0.65
                      + cNoise(vWorldPos.xz * 0.045 - vWorldPos.y * 0.04) * 0.35;
        float sunWrap = clamp(dot(N, L) * 0.5 + 0.5 + (billowN - 0.5) * 0.22, 0.0, 1.0);
        float topLight = clamp(N.y * 0.52 + 0.52 + vLocalY * 0.14, 0.0, 1.0);
        float silverRim = pow(clamp(dot(viewDir, L), 0.0, 1.0), 4.0) * (1.0 - abs(dot(N, V)));

        vec3 underCol = vec3(0.58, 0.65, 0.77);
        vec3 midCol = vec3(0.93, 0.89, 0.86);
        vec3 topCol = vec3(1.00, 0.97, 0.92);

        vec3 col = mix(underCol, midCol, smoothstep(0.14, 0.68, topLight));
        col = mix(col, topCol, smoothstep(0.42, 0.92, sunWrap));
        col += vec3(1.0, 0.82, 0.54) * silverRim * 0.36;

        float sunAlign = pow(max(dot(viewDir, L), 0.0), 3.0);
        vec3 hazeCol = mix(vec3(0.56, 0.71, 0.87), vec3(0.96, 0.77, 0.54), clamp(sunAlign * 0.72 + 0.24, 0.0, 1.0));
        float fog = 1.0 - exp(-pow(dist * 0.00022, 1.42));
        col = mix(col, hazeCol, clamp(fog, 0.0, 0.78));
        gl_FragColor = vec4(col, 0.95);
      }
    `,
  });

  const clusterCount = 36;
  const puffsPerCluster = 14;
  const totalPuffs = clusterCount * puffsPerCluster;
  const cloudMesh = new THREE.InstancedMesh(puffGeo, puffMat, totalPuffs);
  cloudMesh.frustumCulled = false;

  const clouds = [];
  const dummy = new THREE.Object3D();
  let idx = 0;

  for (let c = 0; c < clusterCount; c += 1) {
    const cx = rng.range(-2200, 2200);
    const cz = rng.range(-2200, 2200);
    const cy = rng.range(390, 680);
    const driftSpeed = rng.range(2.2, 5.0);
    const puffs = [];

    for (let p = 0; p < puffsPerCluster; p += 1) {
      let ox;
      let oy;
      let oz;
      let sx;
      let sy;
      let sz;
      if (p < 7) {
        // Broad flat-bottomed condensation base layer
        const ang = (p / 7) * Math.PI * 2 + rng.range(-0.3, 0.3);
        const rad = p === 0 ? 0 : rng.range(38, 92);
        ox = Math.cos(ang) * rad * 1.25;
        oz = Math.sin(ang) * rad * 0.95;
        oy = rng.range(-6, 8);
        sx = rng.range(62, 108);
        sy = rng.range(22, 34);
        sz = rng.range(56, 98);
      } else {
        // Rising cauliflower cumulus turrets stacked above base
        const tier = p < 11 ? 1 : 2;
        ox = rng.range(-66, 66) / tier;
        oz = rng.range(-48, 48) / tier;
        oy = tier === 1 ? rng.range(18, 42) : rng.range(40, 68);
        const r = tier === 1 ? rng.range(42, 68) : rng.range(30, 50);
        sx = r * rng.range(0.95, 1.25);
        sy = r * rng.range(0.85, 1.15);
        sz = r * rng.range(0.95, 1.2);
      }
      puffs.push({ ox, oy, oz, sx, sy, sz, idx });
      dummy.position.set(cx + ox, cy + oy, cz + oz);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      cloudMesh.setMatrixAt(idx, dummy.matrix);
      idx += 1;
    }
    clouds.push({ cx, cy, cz, driftSpeed, puffs });
  }
  cloudMesh.instanceMatrix.needsUpdate = true;
  group.add(cloudMesh);

  function update(dt, timeSec, camPos) {
    skyMesh.position.set(camPos.x, 0, camPos.z);
    skyMat.uniforms.uTime.value = timeSec;

    for (let i = 0; i < clouds.length; i += 1) {
      const cl = clouds[i];
      cl.cx += cl.driftSpeed * dt;
      if (cl.cx > 2400) cl.cx = -2400;
      for (let j = 0; j < cl.puffs.length; j += 1) {
        const pf = cl.puffs[j];
        dummy.position.set(cl.cx + pf.ox, cl.cy + pf.oy, cl.cz + pf.oz);
        dummy.scale.set(pf.sx, pf.sy, pf.sz);
        dummy.updateMatrix();
        cloudMesh.setMatrixAt(pf.idx, dummy.matrix);
      }
    }
    cloudMesh.instanceMatrix.needsUpdate = true;
  }

  return { group, update };
}
