// Golden-hour atmospheric GLSL sky dome and drifting luminous volumetric cloud deck.
import * as THREE from 'three';

export function createSkyAndClouds(sunDir, rng) {
  const group = new THREE.Group();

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

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, -0.25, 1.0);
        float horizonBlend = pow(1.0 - clamp(abs(d.y), 0.0, 1.0), 4.0);

        vec3 zenith = vec3(0.09, 0.28, 0.60);
        vec3 midSky = vec3(0.28, 0.56, 0.84);
        vec3 horizon = vec3(0.96, 0.74, 0.50);
        vec3 lowerHaze = vec3(0.56, 0.66, 0.75);

        vec3 col = mix(midSky, zenith, smoothstep(0.08, 0.82, max(h, 0.0)));
        col = mix(col, horizon, horizonBlend * 0.90);
        if (d.y < 0.0) {
          col = mix(horizon, lowerHaze, smoothstep(0.0, -0.22, d.y));
        }

        // Solar glow and crisp disc
        float sunCos = max(dot(d, normalize(uSunDir)), 0.0);
        float mieWide = pow(sunCos, 6.0);
        float mieTight = pow(sunCos, 96.0);
        float sunDisc = smoothstep(0.9986, 0.9994, sunCos);

        col += vec3(1.0, 0.64, 0.30) * mieWide * 0.36;
        col += vec3(1.0, 0.88, 0.62) * mieTight * 0.65;
        col += vec3(1.4, 1.26, 0.96) * sunDisc;

        // Subtle high-altitude cirrus streaks
        float cirrus = sin(d.x * 16.0 + d.z * 9.0 + uTime * 0.015) * cos(d.z * 14.0 - d.x * 7.0);
        float cirrusBand = smoothstep(0.18, 0.55, d.y) * (1.0 - smoothstep(0.55, 0.92, d.y));
        col += vec3(1.0, 0.90, 0.80) * max(0.0, cirrus) * cirrusBand * 0.09;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.frustumCulled = false;
  group.add(skyMesh);

  // Luminous painted cumulus cloud clusters (custom ShaderMaterial for InstancedMesh)
  const puffGeo = new THREE.IcosahedronGeometry(1, 2);
  const puffMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uSunDir: { value: sunDir.clone().normalize() },
      uFogColor: { value: new THREE.Color(0xd0baa3) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        mat4 inst = instanceMatrix;
        vec4 wp = modelMatrix * inst * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * mat3(inst) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vec3 N = normalize(vNormalW);
        vec3 L = normalize(uSunDir);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float sunWrap = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0);
        float topLight = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
        float rim = pow(clamp(dot(-V, L), 0.0, 1.0), 3.0) * (1.0 - abs(dot(N, V)));

        vec3 underCol = vec3(0.76, 0.73, 0.78);
        vec3 midCol = vec3(0.95, 0.89, 0.83);
        vec3 topCol = vec3(1.00, 0.96, 0.90);

        vec3 col = mix(underCol, midCol, smoothstep(0.15, 0.65, topLight));
        col = mix(col, topCol, smoothstep(0.45, 0.95, sunWrap));
        col += vec3(1.0, 0.80, 0.52) * rim * 0.25;

        float dist = length(cameraPosition - vWorldPos);
        float fog = 1.0 - exp(-pow(dist * 0.00024, 1.45));
        col = mix(col, uFogColor, clamp(fog, 0.0, 0.75));
        gl_FragColor = vec4(col, 0.92);
      }
    `,
  });

  const clusterCount = 46;
  const puffsPerCluster = 5;
  const totalPuffs = clusterCount * puffsPerCluster;
  const cloudMesh = new THREE.InstancedMesh(puffGeo, puffMat, totalPuffs);
  cloudMesh.frustumCulled = false;

  const clouds = [];
  const dummy = new THREE.Object3D();
  let idx = 0;

  for (let c = 0; c < clusterCount; c += 1) {
    const cx = rng.range(-2150, 2150);
    const cz = rng.range(-2150, 2150);
    const cy = rng.range(380, 660);
    const driftSpeed = rng.range(2.2, 5.4);
    const puffs = [];

    for (let p = 0; p < puffsPerCluster; p += 1) {
      const ox = (p - 2) * rng.range(26, 44);
      const oy = rng.range(-10, 18);
      const oz = rng.range(-32, 32);
      const sx = rng.range(48, 96);
      const sy = rng.range(20, 36);
      const sz = rng.range(42, 82);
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
      if (cl.cx > 2350) cl.cx = -2350;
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
