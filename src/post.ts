import * as T from 'three';
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
/** Hậu kỳ: MSAA HDR → bloom nhiều tầng + tia nắng → nhòe chuyển động → chỉnh màu vàng nâu kiểu Most Wanted. */
export class Post {
  scene!: T.WebGLRenderTarget; private mips: T.WebGLRenderTarget[] = []; private q = new T.Mesh(new T.PlaneGeometry(2, 2)); private s = new T.Scene(); private c = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); samples = 4; blurOn = true;
  private down = new T.ShaderMaterial({ vertexShader: VS, depthTest: false, depthWrite: false, uniforms: { t: { value: null }, px: { value: new T.Vector2() }, first: { value: 0 }, uF: { value: 1 } }, fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first, uF;
    vec3 g(vec2 o){ vec3 c = min(texture2D(t, min(vUv * uF + o * px, vec2(uF) - px)).rgb, vec3(24.)); if (first > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.9, 2.6, l) / (1. + l * .06); } return c; }
    void main(){ gl_FragColor = vec4(g(vec2(0)) * .25 + (g(vec2(1,1)) + g(vec2(-1,1)) + g(vec2(1,-1)) + g(vec2(-1,-1))) * .125 + (g(vec2(2,0)) + g(vec2(-2,0)) + g(vec2(0,2)) + g(vec2(0,-2))) * .0625, 1.); }` });
  private up = new T.ShaderMaterial({ vertexShader: VS, depthTest: false, depthWrite: false, transparent: true, blending: T.AdditiveBlending, uniforms: { t: { value: null }, px: { value: new T.Vector2() }, k: { value: .7 } }, fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 c = vec3(0); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += texture2D(t, vUv + vec2(x, y) * px).rgb * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); gl_FragColor = vec4(c / 16. * k, 1.); }` });
  comp = new T.ShaderMaterial({ vertexShader: VS, depthTest: false, depthWrite: false, defines: { BLUR: 1 }, uniforms: { tC: { value: null }, tD: { value: null }, tB: { value: null }, uInv: { value: new T.Matrix4() }, uPrev: { value: new T.Matrix4() }, uCar: { value: new T.Matrix4() }, uAmt: { value: 1 }, uSunP: { value: new T.Vector3() }, uExp: { value: 1 }, uHit: { value: 0 }, uTime: { value: 0 }, uF: { value: 1 }, uPx: { value: new T.Vector2() } },
    fragmentShader: `uniform float uF; uniform vec2 uPx; vec2 sub(vec2 u){ return clamp(u, vec2(0.), vec2(1.)) * (uF - uPx) + uPx * .5; } varying vec2 vUv; uniform sampler2D tC, tB; uniform highp sampler2D tD; uniform mat4 uInv, uPrev, uCar; uniform float uAmt, uExp, uHit, uTime; uniform vec3 uSunP;
    float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
    float inCar(vec3 w){ vec3 l = (uCar * vec4(w, 1.)).xyz; vec3 a = abs(l - vec3(0., .75, 0.)); return step(a.x, 1.35) * step(a.y, .95) * step(a.z, 2.7); }
    vec3 wpos(vec2 u){ float d = texture2D(tD, sub(u)).r; vec4 h = uInv * vec4(vec3(u, d) * 2. - 1., 1.); return h.xyz / h.w; }
    vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
    void main(){
      vec3 c = texture2D(tC, sub(vUv)).rgb; float n = ign(gl_FragCoord.xy + fract(uTime) * 61.);
      #ifdef BLUR
      { vec3 w = wpos(vUv); if (uAmt > .01 && inCar(w) < .5) { vec4 p = uPrev * vec4(w, 1.); vec2 v = (vUv - (p.xy / p.w * .5 + .5)) * uAmt; float l = length(v); if (l > .0012) { v *= min(1., .035 / l); float k = 1.; for (int i = 1; i < 8; i++){ vec2 u = vUv - v * ((float(i) + n - .5) / 7. - .35); float ok = 1. - inCar(wpos(u)); c += min(texture2D(tC, sub(u)).rgb, vec3(16.)) * ok; k += ok; } c /= k; } } }
      #endif
      vec3 b = texture2D(tB, vUv).rgb;
      if (uSunP.z > 0.) { vec2 d = (uSunP.xy - vUv) * .11; vec3 g = vec3(0); vec2 u = vUv + d * n; float k = 1.; for (int i = 0; i < 8; i++){ g += texture2D(tB, u).rgb * k; u += d; k *= .86; } b += g * .055 * uSunP.z; }
      c += b * .085; c *= uExp;
      /* Sáng tối gắt, bóng ngả xanh rêu, vùng sáng ngả vàng nâu. */
      c = aces(c * .82); float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, .90); c *= mix(vec3(.93, 1.0, .97), vec3(1.07, 1.0, .86), smoothstep(.05, .7, l)); c = mix(c, c * c * (3. - 2. * c), .28);
      vec2 q = vUv - .5; c *= 1. - dot(q, q) * .62; c += vec3(.35, .04, 0.) * uHit * dot(q, q) * 1.6;
      c = pow(clamp(c, 0., 1.), vec3(1. / 2.2)); c += (n - .5) * .014; gl_FragColor = vec4(c, 1.); }` });
  /** Tỉ lệ độ nét: chỉ vẽ vào một góc của khung có sẵn, không cấp lại bộ nhớ nên không khựng. */
  fine = 1; setFine(f: number) { this.fine = f; const w = Math.round(this.scene.width * f), h = Math.round(this.scene.height * f); this.scene.viewport.set(0, 0, w, h); this.scene.scissor.set(0, 0, w, h); this.scene.scissorTest = f < 1; }
  private prev = new T.Matrix4(); private vp = new T.Matrix4();
  constructor(private r: T.WebGLRenderer) { this.s.add(this.q); this.q.frustumCulled = false; }
  resize(w: number, h: number) { this.scene?.dispose(); this.scene?.depthTexture?.dispose(); this.mips.forEach(m => m.dispose()); const d = new T.DepthTexture(w, h, T.UnsignedIntType); this.scene = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: this.samples, depthTexture: d }); this.mips = []; for (let i = 1; i <= 6; i++) this.mips.push(new T.WebGLRenderTarget(Math.max(2, w >> i), Math.max(2, h >> i), { type: T.HalfFloatType, depthBuffer: false })); }
  private go(m: T.ShaderMaterial, to: T.WebGLRenderTarget | null) { this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.s, this.c); }
  render(cam: T.PerspectiveCamera, car: T.Matrix4, sun: T.Vector3, dt: number, hit: number, t: number) {
    const u = this.comp.uniforms, ac = this.r.autoClear; let src: T.Texture = this.scene.texture, w = this.scene.width, h = this.scene.height; this.r.autoClear = false;
    this.mips.forEach((m, i) => { this.down.uniforms.t.value = src; this.down.uniforms.px.value.set(1 / w, 1 / h); this.down.uniforms.first.value = i ? 0 : 1; this.down.uniforms.uF.value = i ? 1 : this.fine; this.go(this.down, m); src = m.texture; w = m.width; h = m.height; });
    for (let i = this.mips.length - 1; i > 0; i--) { const m = this.mips[i]; this.up.uniforms.t.value = m.texture; this.up.uniforms.px.value.set(1 / m.width, 1 / m.height); this.up.uniforms.k.value = .85; this.go(this.up, this.mips[i - 1]); }
    this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); u.uInv.value.copy(this.vp).invert(); u.uPrev.value.copy(this.prev); this.prev.copy(this.vp); u.uCar.value.copy(car).invert(); u.uAmt.value = this.blurOn ? Math.min(1.6, .55 / 60 / Math.max(dt, .004)) : 0;
    const s = sun.clone().multiplyScalar(500).add(cam.position).project(cam), f = sun.dot(cam.getWorldDirection(new T.Vector3())); u.uSunP.value.set(s.x * .5 + .5, s.y * .5 + .5, f > 0 ? T.MathUtils.smoothstep(f, .1, .6) : 0);
    u.tC.value = this.scene.texture; u.tD.value = this.scene.depthTexture; u.tB.value = this.mips[0].texture; u.uHit.value = hit; u.uF.value = this.fine; u.uPx.value.set(1 / this.scene.width, 1 / this.scene.height); u.uTime.value = t; this.go(this.comp, null); this.r.autoClear = ac;
  }
}
