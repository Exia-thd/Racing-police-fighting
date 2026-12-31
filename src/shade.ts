import * as T from 'three';
/** Uniform chung cho mọi vật liệu trong phố: đèn đường, đèn còi cảnh sát, đèn pha, sương. */
export const U = {
  uTime: { value: 0 }, uSun: { value: new T.Vector3(0, .3, 1) }, uSunCol: { value: new T.Color(1, .55, .25) },
  uPol: { value: [new T.Vector3(), new T.Vector3(), new T.Vector3()] }, uPolC: { value: [new T.Color(0), new T.Color(0), new T.Color(0)] },
  uLamp: { value: new T.Vector3(1, .62, .28) }, uFogC: { value: new T.Vector3(.3, .25, .27) }, uFogS: { value: new T.Vector3(1.5, .72, .3) }, uFogD: { value: .0042 }, uWin: { value: 1 }, /* tuyết hoặc cát phủ mặt ngửa: màu và độ dày */ uCover: { value: new T.Vector4(0, 0, 0, 0) },
  /* bóng nắng toàn map của thế giới mở: ảnh độ cao bóng; tâm x z của vùng bóng nét, bật tắt, độ đậm bóng mây */ uFar: { value: null as T.Texture | null }, uFarC: { value: new T.Vector4(0, 0, 0, 0) },
  /* độ cao mặt đất quanh xe, để bóng tối sát đất đúng trên núi */ uGY: { value: 0 }, uHead: { value: new T.Vector3() }, uHeadD: { value: new T.Vector3(0, 0, 1) },
};
export const COMMON = /* glsl */`
varying vec3 vWP; varying vec3 vLP; flat varying float vSeed;
uniform vec3 uHead, uHeadD, uSun, uLamp, uFogC, uFogS; uniform float uFogD, uWin, uGY; uniform vec4 uCover, uFarC; uniform sampler2D uFar;
#define uHeadI 1.
const vec2 uPitch = vec2(92., 74.), uHalf = vec2(37., 28.);
uniform vec3 uPol[3]; uniform vec3 uPolC[3];
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
/* bảng màu neon: xanh lam và cam là chính, xen xanh dương, hồng, vàng, lục */ vec3 neonC(float h){ h = fract(h); return h < .32 ? vec3(.03, .72, 1.) : h < .50 ? vec3(1., .46, .05) : h < .66 ? vec3(.08, .28, 1.) : h < .78 ? vec3(1., .06, .42) : h < .90 ? vec3(1., .80, .10) : vec3(.12, 1., .52); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
/* Đèn đường đứng đều quanh mỗi ô phố nên tính thẳng bằng công thức, không tốn đèn thật. */
vec3 lampAt(vec3 p, vec3 n){
  vec2 q = mod(p.xz + uPitch * 40., uPitch) - uPitch * .5; vec3 s = vec3(0);
  vec2 e = uHalf - .7;
  vec2 a = vec2((floor(q.x / 23.) + .5) * 23., sign(q.y) * e.y); a.x = clamp(a.x, -34.5, 34.5);
  vec2 b = vec2(sign(q.x) * e.x, clamp(floor(q.y / 24. + .5), -1., 1.) * 24.);
  vec3 d = vec3(a.x - q.x, 3.5 - p.y, a.y - q.y); float r = dot(d, d) + .4; s += uLamp * (max(dot(n, d), 0.) / sqrt(r) * .8 + .2) / r;
  d = vec3(b.x - q.x, 3.5 - p.y, b.y - q.y); r = dot(d, d) + .4; s += vec3(.12, .75, 1.) * dot(uLamp, vec3(.5)) * (max(dot(n, d), 0.) / sqrt(r) * .8 + .2) / r;
  return s * 9.;
}
vec3 extraLight(vec3 p, vec3 n){
  vec3 s = lampAt(p, n);
  for (int i = 0; i < 3; i++){ vec3 d = uPol[i] - p; float r = dot(d, d) + 1.5; s += uPolC[i] * (max(dot(n, d), 0.) / sqrt(r) + .12) / r; }
  /* đèn gầm xe người chơi */ { vec3 g = uHead - vec3(uHeadD.x, 0., uHeadD.z) * 2.1 - vec3(0., .45, 0.) - p; float r = dot(g, g); if (r < 60.) s += mix(vec3(.08, .25, 1.), vec3(.05, .8, 1.), .5 + .5 * sin(dot(g.xz, uHeadD.xz) * .9)) * 7. / (1.5 + r * r * .16); }
  vec3 d = p - uHead; float l = length(d) + .01; d /= l; float c = dot(d, uHeadD);
  s += vec3(1., .93, .8) * uHeadI * smoothstep(.86, .985, c) * (.25 + max(-dot(n, d), 0.) * 2.) * 26. / (l * l * .5 + 22.);
  return s;
}
/* Nắng còn lại tại một điểm: bóng núi, bóng nhà ở xa và bóng mây trôi. */
float farSun(vec3 p, float t){
  float s = 1.; vec2 u = p.xz / 4808. + .5; if (max(abs(p.x), abs(p.z)) < 2396.) { vec2 h = texture2D(uFar, u).rg; float hill = smoothstep(-2.5, 2., p.y + 1.2 - h.r), all_ = smoothstep(-2.5, 2., p.y + .6 - h.g); s = mix(hill, min(hill, all_), smoothstep(195., 232., distance(p.xz, uFarC.xy))); }
  if (uFarC.w <= 0. || s <= 0.) return s;
  vec2 q = (p.xz + uSun.xz / max(uSun.y, .2) * (500. - p.y)) / 620. + t * vec2(.012, .007); float c = vn(q) * .68 + vn(q * 3.1 + 5.) * .32; return s * (1. - uFarC.w * smoothstep(.52, .68, c));
}
vec3 fogIt(vec3 c, vec3 p, vec3 eye){
  vec3 v = p - eye; float l = length(v); v /= l; float f = 1. - exp(-pow(l * uFogD, 1.25)); f *= mix(1., .45, smoothstep(10., 70., p.y - uGY));
  float s = max(dot(v, uSun), 0.); return mix(c, uFogC + uFogS * (pow(s, 6.) * .55 + pow(s, 48.) * .8), clamp(f, 0., .96));
}`;
const COVER = 'if (uCover.a > 0.) { float cu = inverseTransformDirection(normalize(vNormal), viewMatrix).y; diffuseColor.rgb = mix(diffuseColor.rgb, uCover.rgb * (.8 + .2 * vn(vWP.xz * 1.7)), uCover.a * smoothstep(.45, .8, cu) * smoothstep(.18, .5, vn(vWP.xz * .7) * .7 + vn(vWP.xz * 3.1) * .3)); }';
type Extra = { uniforms?: Record<string, { value: unknown }>; pars?: string; color?: string; normal?: string; rough?: string; emissive?: string; out?: string; key?: string; ao?: boolean; cover?: boolean };
/** Gắn ánh sáng phố, bóng tối sát đất và sương vào một vật liệu chuẩn của three. */
export function street<M extends T.MeshStandardMaterial>(m: M, x: Extra = {}): M {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uHead: U.uHead, uHeadD: U.uHeadD, uSun: U.uSun, uPol: U.uPol, uPolC: U.uPolC, uLamp: U.uLamp, uFogC: U.uFogC, uFogS: U.uFogS, uFogD: U.uFogD, uWin: U.uWin, uCover: U.uCover, uGY: U.uGY, uFar: U.uFar, uFarC: U.uFarC, uClock: U.uTime }, x.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vLP; flat varying float vSeed;').replace('#include <project_vertex>', `#include <project_vertex>
      vec4 wpp = vec4(transformed, 1.); vLP = transformed; vSeed = 0.;
      #ifdef USE_INSTANCING
        wpp = instanceMatrix * wpp; vSeed = fract(instanceMatrix[3].x * .137 + instanceMatrix[3].z * .311) * 97.;
      #endif
      vWP = (modelMatrix * wpp).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uClock;\n' + COMMON + (x.pars ?? ''))
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + (x.color ?? '') + (x.cover ? COVER : ''))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (x.rough ?? ''))
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (x.normal ?? ''))
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (x.emissive ?? ''))
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        vec3 wN = inverseTransformDirection(normal, viewMatrix);
        ${x.ao === false ? '' : 'float gAO = mix(.42, 1., smoothstep(0., 9., vWP.y - uGY)); reflectedLight.indirectDiffuse *= gAO; reflectedLight.indirectSpecular *= mix(.3, 1., smoothstep(0., 14., vWP.y - uGY));'}
        if (uFarC.z > .5) { float fs = farSun(vWP, uClock); reflectedLight.directDiffuse *= fs; reflectedLight.directSpecular *= fs; }
        reflectedLight.directDiffuse += extraLight(vWP, wN) * diffuseColor.rgb * (1. - metalnessFactor * .7) * .32;`)
      .replace('#include <opaque_fragment>', (x.out ?? '') + '\n#include <opaque_fragment>')
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb = fogIt(gl_FragColor.rgb, vWP, cameraPosition);');
  };
  m.customProgramCacheKey = () => 'street' + (x.key ?? '') + (x.ao === false ? 'n' : '') + (x.cover ? 'c' : '');
  return m;
}
/** Bóng đổ hai lớp: đèn 0 giữ bóng nhà (vẽ một lần), đèn 1 giữ bóng xe (vẽ mỗi khung, vùng nhỏ). */
export function twoLayerShadow() {
  const C = T.ShaderChunk as Record<string, string>, k = 'lights_fragment_begin', a = C[k], i = a.indexOf('directionalLightShadow = directionalLightShadows[ i ]'), e = a.indexOf('#endif', i), r = a.indexOf('RE_Direct(', e), z = a.indexOf(';', r);
  if (i < 0 || e < 0 || r < 0) throw Error('three đổi shader ánh sáng, cần sửa twoLayerShadow');
  // Lấy 9 mẫu có trọng số thay cho khoảng 25 mẫu của PCFSoft, và bỏ qua hẳn mặt quay lưng với nắng.
  const p = 'shadowmap_pars_fragment'; C[p] = C[p].replace(/#endif\s*$/, `
  float citySun( sampler2D m, vec2 size, float bias, vec4 c ) { c.xyz /= c.w; c.z += bias; if (c.x < 0. || c.x > 1. || c.y < 0. || c.y > 1. || c.z > 1.) return 1.; vec2 t = c.xy * size - .5, f = fract(t), b = (floor(t) + .5) / size, o = 1. / size;
    #define SM(x, y) step(c.z, unpackRGBAToDepth(texture2D(m, b + vec2(x, y) * o)))
    vec3 r0 = vec3(SM(-1., -1.), SM(0., -1.), SM(1., -1.)), r1 = vec3(SM(-1., 0.), SM(0., 0.), SM(1., 0.)), r2 = vec3(SM(-1., 1.), SM(0., 1.), SM(1., 1.)); vec3 w = vec3(1. - f.x, 1., f.x); return (dot(r0, w) * (1. - f.y) + dot(r1, w) + dot(r2, w) * f.y) * .25; }
#endif`);
  if (!C[p].includes('citySun')) throw Error('không gắn được citySun');
  const own = a.lastIndexOf('directLight.color *=', e), b1 = a.slice(0, own) + `#if UNROLLED_LOOP_INDEX == 0
      if (receiveShadow && dot(geometryNormal, directLight.direction) > 0.) directLight.color *= citySun(directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, vDirectionalShadowCoord[ i ]);
    #endif\n`;
  C[k] = b1 + `#if !defined(NO_CAR_SHADOW) && UNROLLED_LOOP_INDEX == 0 && NUM_DIR_LIGHT_SHADOWS > 1
      directionalLightShadow = directionalLightShadows[ 1 ];
      if (receiveShadow && dot(geometryNormal, directLight.direction) > 0.) directLight.color *= citySun(directionalShadowMap[ 1 ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, vDirectionalShadowCoord[ 1 ]);
    #endif\n` + a.slice(e, r) + '\n#if UNROLLED_LOOP_INDEX == 0\n' + a.slice(r, z + 1) + '\n#endif\n' + a.slice(z + 1);
}

/** Móp méo và trầy sơn khi va chạm. one: xe người chơi, từng vết móp một; many: xe chạy theo bầy, mỗi xe bốn mức hỏng (đầu, đuôi, hai sườn). */
export function dentable<M extends T.Material>(m: M, u: { uDent: { value: T.Vector4[] }; uDentK: { value: Float32Array } } | null, paint: boolean): M {
  const f = m.onBeforeCompile, key = m.customProgramCacheKey, noise = 'float dn(vec3 p){ return .5 + .5 * sin(p.x * 7.3 + sin(p.y * 9.1 + p.z * 3.7) * 1.7) * sin(p.z * 6.1 + sin(p.x * 5.3 + p.y * 7.9) * 1.9); }\n';
  m.onBeforeCompile = (s, r) => { f.call(m, s, r); if (u) Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vDm; ' + noise + (u ? 'uniform vec4 uDent[12]; uniform float uDentK[12];' : 'attribute vec4 aDmg;')).replace('#include <begin_vertex>', '#include <begin_vertex>\n vDm = 0.; { vec3 P = position; float N = dn(P); ' + (u
      ? 'for (int i = 0; i < 12; i++) { float k = uDentK[i]; if (k <= 0.) continue; float w = smoothstep(1.05, 0., length(vec3(P.x - uDent[i].x, (P.y - .62) * .6, P.z - uDent[i].y))) * k; transformed += vec3(uDent[i].z, -.16, uDent[i].w) * w * (.55 + .9 * N); vDm += w * 4.2; }'
      : 'float a = smoothstep(.9, 2.4, P.z) * aDmg.x, b = smoothstep(.9, 2.4, -P.z) * aDmg.y, c = smoothstep(.45, 1., P.x) * aDmg.z, d = smoothstep(.45, 1., -P.x) * aDmg.w; transformed.z += (b - a) * (.2 + .5 * N); transformed.x += (d - c) * (.08 + .24 * N); transformed.y += (a * smoothstep(2.3, 1.5, P.z) * .16 - (a + b) * .05) * N; vDm = (a + b + c + d) * (.6 + .5 * N);') + ' }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vDm;').replace('#include <map_fragment>', '#include <map_fragment>\n float dmgK = 0.; if (vDm > .02) { float n1 = vn(vLP.zy * 7. + vLP.x * 5.), n2 = vn(vec2(vLP.z * 3. + vLP.x * 4., vLP.y * 46.)); dmgK = clamp(vDm, 0., 1.); ' + (paint ? 'float sc = smoothstep(.75, .95, n2 + dmgK * .35) * smoothstep(.05, .3, dmgK), pr = smoothstep(.82, .98, n1 * .75 + dmgK * .5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42), sc * .75); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.07, .065, .06), pr * .85); diffuseColor.rgb *= 1. - .35 * dmgK;' : 'vec2 g = vLP.xy * 5. + vLP.z * 4.; float cr = min(abs(vn(g) - .5), abs(vn(g * 1.9 + 7.) - .5)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5), smoothstep(.03, .0, cr) * smoothstep(.12, .5, dmgK) * .8);') + ' }')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if (dmgK > .02) normal = normalize(normal + (vec3(vn(vLP.zy * 8.), vn(vLP.xz * 8. + 3.), vn(vLP.xy * 8. + 9.)) - .5) * dmgK * 1.3);'); };
  m.customProgramCacheKey = () => key.call(m) + (u ? 'D1' : 'D2') + paint; return m;
}
