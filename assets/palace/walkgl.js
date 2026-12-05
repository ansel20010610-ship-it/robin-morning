// 宮殿穿堂：走路與轉身照深度重投影（WebGL2，網格 DIBR；做法 A 完整版，2026-11-30）
// 每一個來源視圖（一站的算圖，或路上的關鍵格）是一張格點網格：格點在深度圖的每一格（原圖 2×2 像素一格）。頂點著色器把格點
// 照它的逆深度 q 反投影成世界裡的一點，再投到此刻的相機上（位置＋yaw＋眼高，鏡頭水平不仰俯，所以 yaw 只混 x、z 兩軸）：
//   來源相機座標 r = ((u−cx)·k/F, (cy−v)·k/F, 1)·d，q = 1/d；目標相機座標 X·q = R(Δ)·r/d·… 寫成齊次：
//   Xq = (cosΔ·rx − sinΔ + q·tx,  ry + q·ty,  sinΔ·rx + cosΔ + q·tz)，Δ = 來源 yaw − 目標 yaw，(tx, tz) 是來源相機在目標相機右／前軸上的位置，
//   ty = 來源眼高 − 目標眼高（往上為正；換成往下為正就是在目標相機上加 zd − zs）。uTr = (tx, tz, ty)，單位公尺，跟 q（1/公尺）相乘。
//   眼高一樣時 ty = 0，畫出來跟沒有這一項逐位元相同；天空（q = 0）照舊只轉不移，地平線留在 cy。
// w = Xq.z：透視正確內插就是精確的單應；跑到相機後面的點（w < 0）由硬體裁掉；天空（q = 0）只轉不移。直走是 Δ = 0、tx = 0 的特例。
// 四角深度差太多、而且在此刻的相機上真的會被拉開的格是「斷層格」（拉皮）：畫進自己的 FBO 時往後推，只拿來補所有視圖都看不到的洞。
// 每個視圖畫到自己的 FBO（顏色＋輔助：此刻的逆深度 16 位元、權重 15 位元、是不是實的 1 位元）。最後一個全畫面 pass：
// 每個像素只留「實的」而且離最近那一層不遠（同一個表面）的視圖，依權重合成——別的視圖在這裡看到的是後面的東西，就不混進來
// （門框邊的透明重影就是這樣來的）。權重＝呼叫端給的路上權重 × 斷層 × 邊緣羽化 × 銳利度（來源像素被放大幾倍：放大越多越不信）。
// DOM 不動，只有這張 canvas 在畫。
const VS_MESH = `#version 300 es
precision highp float; precision highp int;
layout(location = 0) in vec4 aQ;
uniform ivec2 uG;
uniform vec2 uImg, uC, uOut, uRot;
uniform vec3 uTr;
uniform float uStep, uK, uF, uQz, uTau;
out vec2 vUv;
flat out vec2 vBg;
flat out float vConf;
vec3 H(vec2 s, float q) {
  vec2 r = vec2((s.x - uC.x) * uK / uF, (uC.y - s.y) * uK / uF);
  return vec3(uRot.x * r.x - uRot.y + q * uTr.x, r.y + q * uTr.z, uRot.y * r.x + uRot.x + q * uTr.y);
}
vec2 P(vec3 h) { return vec2(h.x, -h.y) * (uF / h.z); }
void main() {
  ivec2 g = ivec2(gl_VertexID % uG.x, gl_VertexID / uG.x);
  float q = aQ.x * 4.0, hi = aQ.y * 4.0, lo = aQ.z * 4.0;
  vec2 s = (vec2(g) + 0.5) * uStep;
  if (g.x == 0) s.x = 0.0; else if (g.x == uG.x - 1) s.x = uImg.x;
  if (g.y == 0) s.y = 0.0; else if (g.y == uG.y - 1) s.y = uImg.y;
  vUv = s / uImg;
  // a torn quad is painted with its farthest corner's colour: what shows in a hole is the surface behind (not the near thing stretched)
  int kb = int(aQ.w * 65535.0 + 0.5);
  ivec2 gb = g - ivec2(kb == 0 || kb == 2 ? 1 : 0, kb < 2 ? 1 : 0);
  vec2 sb = (vec2(gb) + 0.5) * uStep;
  if (gb.x <= 0) sb.x = 0.0; else if (gb.x >= uG.x - 1) sb.x = uImg.x;
  if (gb.y <= 0) sb.y = 0.0; else if (gb.y >= uG.y - 1) sb.y = uImg.y;
  vBg = sb / uImg;
  vec3 h = H(s, q);
  // the quad this vertex closes (it is the provoking vertex of the quad above-left of it): torn where its corners part on this camera
  float conf = 1.0;
  if (hi > 0.0 && (hi - lo) / hi > uTau) {
    vec3 a = H(s, hi), b = H(s, lo);
    conf = (a.z < 1e-3 || b.z < 1e-3) ? 1e-4 : mix(1.0, 1e-4, smoothstep(0.6, 2.0, length(P(a) - P(b))));
  }
  vConf = conf;
  float w = h.z;
  gl_Position = vec4((2.0 * uC.x / uOut.x - 1.0) * w + 2.0 * uF * h.x / uOut.x,
                     (1.0 - 2.0 * uC.y / uOut.y) * w + 2.0 * uF * h.y / uOut.y,
                     w * 0.99999 - 2.0 * q / uQz, w);
}`;
const FS_MESH = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uImg;
uniform float uFeather, uBase, uQz, uOpaque;
uniform vec2 uTone; // the dark theme's dimming of the pictures, k·c + o (premultiplied: o·a), as style.css dims a station's img
in vec2 vUv;
flat in vec2 vBg;
flat in float vConf;
layout(location = 0) out vec4 oCol;
layout(location = 1) out vec4 oAux;
vec2 b16(float k) { float h = floor(k / 256.0); return vec2(h, k - h * 256.0) / 255.0; }
void main() {
  vec2 s = vUv * uImg;
  bool solid = vConf > 0.5;
  vec4 c = solid ? texture(uTex, vUv) : textureLod(uTex, vBg, 0.0);
  if (uOpaque > 0.5) c.a = 1.0;
  // the source pixel's largest magnification on this camera (1 = as it was taken): from the derivatives of the source position
  vec2 dx = dFdx(s), dy = dFdy(s);
  float a = dot(dx, dx) + dot(dy, dy), det = max(abs(dx.x * dy.y - dx.y * dy.x), 1e-12);
  float s1 = sqrt(0.5 * a + sqrt(max(0.0, 0.25 * a * a - det * det)));
  float st = s1 / det, sharp = 1.0 / max(1.0, st * st);
  float e = 1.0;
  if (uFeather > 0.0) { vec2 n = min(s, uImg - s); e = clamp(min(n.x, n.y) / uFeather, 0.0, 1.0); e = max(e * e * (3.0 - 2.0 * e), 0.004); }
  float w = max(uBase * vConf * sharp * e, exp2(-31.0));
  float iz = (1.99999 - 2.0 * gl_FragCoord.z) * uQz * 0.5; // 1 / the distance along this camera's axis
  float kz = floor(clamp(iz / uQz, 0.0, 1.0) * 65535.0 + 0.5);
  float kw = max(1.0, floor(clamp(1.0 + log2(w) / 32.0, 0.0, 1.0) * 32767.0 + 0.5)) + (solid ? 32768.0 : 0.0);
  oCol = vec4(clamp(c.rgb * uTone.x + uTone.y * c.a, 0.0, c.a), c.a);
  oAux = vec4(b16(kz), b16(kw));
  gl_FragDepth = solid ? gl_FragCoord.z : 0.75 + 0.25 * gl_FragCoord.z; // a torn quad never hides its own view's real surfaces
}`;
// 吊燈殘影樣張（1130，只在網址有 ?ghost= 時換；沒有參數時著色器原文不動）。殘影是一個洞：書房門檻廣角圖從 9.35 m 看，
// 吊燈擋住了它後面的天花板；退到 2～3.5 m，那塊天花板露出來，三張圖都沒拍到，洞照斷層格的補色填，填進來的是 210 拉長的暖色
// 條紋，形狀就是吊燈的剪影。c：斷層格的補色往遠的那一側多取兩格（避開邊上混到吊燈的顏色），補洞時看拉長多少、不看路上權重。
// （b 在合成那一段：洞用四周最遠的實面補。）
// 社長 11-30 選了乙（他答「用推薦」，編輯部推薦的是乙）：b 是預設；?ghost=a 回到原本的合成（對照用），?ghost=c／d 是沒選的樣張
const GHOST = (() => { try { return new URLSearchParams(location.search).get("ghost") || "b"; } catch { return "b"; } })();
const vsMesh = () => (GHOST === "c" ? VS_MESH.replace("  vBg = sb / uImg;", "  sb = clamp(sb + sign(sb - vec2(g) * uStep) * 2.0 * uStep, vec2(0.0), uImg);\n  vBg = sb / uImg;") : VS_MESH);
const fsMesh = () => (GHOST === "c" ? FS_MESH.replace("float w = max(uBase * vConf * sharp * e, exp2(-31.0));", "float w = max((solid ? uBase : 1.0) * vConf * sharp * e, exp2(-31.0));") : FS_MESH);
// the near corner of a quad that tears on this camera, as a small solid square of its own 2×2 pixels at its own depth: the thin
// things (a chandelier's arms, a railing's balusters) stay solid where their quads part, instead of fading into the fill
const VS_PTS = `#version 300 es
precision highp float; precision highp int;
layout(location = 0) in vec4 aQ;
uniform ivec2 uG;
uniform vec2 uImg, uC, uOut, uRot;
uniform vec3 uTr;
uniform float uStep, uK, uF, uQz, uTau;
out vec2 vUv;
flat out float vMag;
vec3 H(vec2 s, float q) {
  vec2 r = vec2((s.x - uC.x) * uK / uF, (uC.y - s.y) * uK / uF);
  return vec3(uRot.x * r.x - uRot.y + q * uTr.x, r.y + q * uTr.z, uRot.y * r.x + uRot.x + q * uTr.y);
}
vec2 P(vec3 h) { return vec2(h.x, -h.y) * (uF / h.z); }
void main() {
  ivec2 g = ivec2(gl_VertexID % uG.x, gl_VertexID / uG.x);
  float q = aQ.x * 4.0, hi = aQ.y * 4.0, lo = aQ.z * 4.0;
  vec2 s = (vec2(g) + 0.5) * uStep;
  vUv = s / uImg;
  vec3 h = H(s, q);
  bool edge = hi > 0.0 && (hi - lo) / hi > uTau && q >= hi * 0.999 && h.z > 1e-3;
  float gap = 0.0;
  if (edge) { vec3 b = H(s, lo); gap = b.z > 1e-3 ? length(P(h) - P(b)) : 99.0; }
  vMag = uK / max(h.z, 1e-3);
  if (!edge || gap < 0.6) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0; return; }
  gl_PointSize = clamp(uStep * vMag * 1.15, 1.0, 8.0);
  float w = h.z;
  gl_Position = vec4((2.0 * uC.x / uOut.x - 1.0) * w + 2.0 * uF * h.x / uOut.x,
                     (1.0 - 2.0 * uC.y / uOut.y) * w + 2.0 * uF * h.y / uOut.y,
                     w * 0.99999 - 2.0 * q / uQz, w);
}`;
const FS_PTS = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uImg;
uniform float uFeather, uBase, uQz, uOpaque, uStep;
uniform vec2 uTone;
in vec2 vUv;
flat in float vMag;
layout(location = 0) out vec4 oCol;
layout(location = 1) out vec4 oAux;
vec2 b16(float k) { float h = floor(k / 256.0); return vec2(h, k - h * 256.0) / 255.0; }
void main() {
  vec2 uv = vUv + (gl_PointCoord - 0.5) * uStep / uImg, s = uv * uImg;
  vec4 c = textureLod(uTex, uv, 0.0);
  if (uOpaque > 0.5) c.a = 1.0;
  float sharp = 1.0 / max(1.0, vMag * vMag), e = 1.0;
  if (uFeather > 0.0) { vec2 n = min(s, uImg - s); e = clamp(min(n.x, n.y) / uFeather, 0.0, 1.0); e = max(e * e * (3.0 - 2.0 * e), 0.004); }
  float w = max(uBase * sharp * e, exp2(-31.0));
  float iz = (1.99999 - 2.0 * gl_FragCoord.z) * uQz * 0.5;
  float kz = floor(clamp(iz / uQz, 0.0, 1.0) * 65535.0 + 0.5);
  float kw = max(1.0, floor(clamp(1.0 + log2(w) / 32.0, 0.0, 1.0) * 32767.0 + 0.5)) + 32768.0;
  oCol = vec4(clamp(c.rgb * uTone.x + uTone.y * c.a, 0.0, c.a), c.a);
  oAux = vec4(b16(kz), b16(kw));
}`;
const VS_FULL = `#version 300 es
void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
const FS_COMP = `#version 300 es
precision highp float;
uniform sampler2D uC0, uC1, uC2, uA0, uA1, uA2;
uniform int uN, uDbg;
uniform float uTol;
out vec4 o;
void dec(vec4 a, out float z, out float w, out float solid) {
  vec4 b = floor(a * 255.0 + 0.5);
  z = (b.r * 256.0 + b.g) / 65535.0;
  float k = b.b * 256.0 + b.a;
  solid = k >= 32768.0 ? 1.0 : 0.0;
  k -= 32768.0 * solid;
  w = k > 0.0 ? exp2((k / 32767.0 - 1.0) * 32.0) : 0.0;
}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec3 z, w, sd;
  float t0, t1, t2;
  dec(texelFetch(uA0, p, 0), z.x, w.x, sd.x);
  if (uN > 1) dec(texelFetch(uA1, p, 0), z.y, w.y, sd.y); else { z.y = 0.0; w.y = 0.0; sd.y = 0.0; }
  if (uN > 2) dec(texelFetch(uA2, p, 0), z.z, w.z, sd.z); else { z.z = 0.0; w.z = 0.0; sd.z = 0.0; }
  sd *= step(1e-30, w);
  float any = max(sd.x, max(sd.y, sd.z));
  // the nearest real surface any view puts here; only views that see that same surface are mixed (torn quads only where none does)
  float zf = max(max(sd.x * z.x, sd.y * z.y), sd.z * z.z) * (1.0 - uTol);
  vec3 use = any > 0.0 ? sd * step(vec3(zf), z + 1e-7) : step(1e-30, w);
  vec3 k = w * use;
  float s = k.x + k.y + k.z;
  if (uDbg == 1) { o = vec4(sd * 0.75 + use * 0.25, 1.0); return; }
  if (s <= 0.0) { o = vec4(0.110, 0.078, 0.055, 1.0); return; }
  vec4 c = vec4(0.0);
  if (k.x > 0.0) c += k.x * texelFetch(uC0, p, 0);
  if (k.y > 0.0) c += k.y * texelFetch(uC1, p, 0);
  if (k.z > 0.0) c += k.z * texelFetch(uC2, p, 0);
  o = c / s;
  if (uDbg == 2 && any == 0.0) o = mix(o, vec4(1.0, 0.0, 1.0, 1.0), 0.7);
}`;

// 吊燈殘影樣張 b（只在 ?ghost=b）：一個沒有任何一張看得到的像素，往八個方向找最近的實面（每 3 px 一步，至多 48 px），
// 只用找到的裡面最遠的那一層（差 15% 以內）的顏色、依距離平均——洞露出來的是後面的東西，不是前面那個東西拉長
const FS_COMP_B = FS_COMP.replace("void main() {", `uniform int uHole;
float solidAt(ivec2 q, out vec4 col) {
  vec3 z, w, sd;
  dec(texelFetch(uA0, q, 0), z.x, w.x, sd.x);
  if (uN > 1) dec(texelFetch(uA1, q, 0), z.y, w.y, sd.y); else { z.y = 0.0; w.y = 0.0; sd.y = 0.0; }
  if (uN > 2) dec(texelFetch(uA2, q, 0), z.z, w.z, sd.z); else { z.z = 0.0; w.z = 0.0; sd.z = 0.0; }
  sd *= step(1e-30, w);
  if (max(sd.x, max(sd.y, sd.z)) == 0.0) return -1.0;
  float zn = max(max(sd.x * z.x, sd.y * z.y), sd.z * z.z);
  vec3 k = w * sd * step(vec3(zn * (1.0 - uTol)), z + 1e-7);
  col = (k.x * texelFetch(uC0, q, 0) + k.y * texelFetch(uC1, q, 0) + k.z * texelFetch(uC2, q, 0)) / (k.x + k.y + k.z);
  return zn;
}
void main() {`).replace("  if (s <= 0.0) { o = vec4(0.110", `  if (any == 0.0 && uHole == 1) {
    ivec2 sz = textureSize(uA0, 0);
    vec4 cs[8]; float zs[8], ds[8]; float zmin = 1e9;
    for (int d = 0; d < 8; d++) {
      ivec2 dir = ivec2(d == 0 || d == 4 || d == 5 ? 1 : d == 1 || d == 6 || d == 7 ? -1 : 0, d == 2 || d == 4 || d == 6 ? 1 : d == 3 || d == 5 || d == 7 ? -1 : 0);
      zs[d] = -1.0; ds[d] = 1.0; cs[d] = vec4(0.0);
      for (int i = 1; i <= 16; i++) {
        ivec2 q = p + dir * (i * 3);
        if (q.x < 0 || q.y < 0 || q.x >= sz.x || q.y >= sz.y) break;
        vec4 c; float zq = solidAt(q, c);
        if (zq >= 0.0) { zs[d] = zq; cs[d] = c; ds[d] = float(i * 3) * length(vec2(dir)); zmin = min(zmin, zq); break; }
      }
    }
    vec4 f = vec4(0.0); float fw = 0.0;
    for (int d = 0; d < 8; d++) if (zs[d] >= 0.0 && zs[d] <= zmin * 1.15 + 1e-6) { float g = 1.0 / ds[d]; f += g * cs[d]; fw += g; }
    if (fw > 0.0) { o = f / fw; return; }
  }
  if (s <= 0.0) { o = vec4(0.110`);

let G = null; // { gl, canvas, mesh, comp, ibo, nIdx, grid, fbo: [{fb, col, aux}] | null, dep, warm, W, H, views: Map, lost } | { dead: true }
// A context the GPU took away (iOS does, the app sent to the background a while) is only marked lost; the next glReady() — or, in 收藏,
// the browser handing it back (webglcontextrestored, enfilade.js glWatch) — lets its canvas go and makes a new one. EPOCH counts the
// contexts made: what was made on an old one (enfilade.js's moves, their pictures) is no good on the next. Made again at most
// REMAKE_MAX times in REMAKE_MS (編輯部自訂: a context that keeps being lost is let go, and moves are drawn as before until the page
// is opened again); ?nogl=1 and no WebGL2 are off for good, as before.
let EPOCH = 0, WATCH = null;
const REMADE = [], REMAKE_MAX = 3, REMAKE_MS = 10 * 60 * 1000;
const usable = (g) => Boolean(g && !g.dead && !g.lost && !g.gl.isContextLost());

function compile(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error("shader: " + gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("link: " + gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
  return { p, u };
}
function tex(gl, w, h, internal, format, type, data, filter) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}
function target(gl, W, H, dep) {
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  const col = tex(gl, W, H, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.NEAREST), aux = tex(gl, W, H, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.NEAREST);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, col, 0);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, aux, 0);
  if (dep) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, dep);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("fbo incomplete");
  return { fb, col, aux };
}

// the views' targets and their one depth buffer (the views are drawn one after another): let go on leaving 收藏 (glFree), made
// again here by the next glReady()
function targets(g) {
  const gl = g.gl;
  g.dep = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, g.dep); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, g.W, g.H);
  g.fbo = [0, 1, 2].map(() => target(gl, g.W, g.H, g.dep));
  g.warm = target(gl, 4, 4, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
// the one WebGL2 context of the page (made at the first move that can use it), or null: then moves are drawn as before
export function glReady(W, H) {
  if (G?.dead) return null;
  if (usable(G)) {
    if (G.fbo) return G;
    try { targets(G); return G; } catch (e) { console.warn("walkgl off:", e.message); G = { dead: true }; return null; }
  }
  if (G) { // lost (or handed back: what was made on it is gone either way): its canvas let go, a new context made
    G.canvas.remove();
    const now = Date.now();
    while (REMADE.length && now - REMADE[0] > REMAKE_MS) REMADE.shift();
    if (REMADE.length >= REMAKE_MAX) { console.warn("walkgl off: the context was lost too often"); G = { dead: true }; return null; }
    REMADE.push(now);
  }
  try {
    if (/[?&]nogl=1/.test(location.search)) throw new Error("nogl");
    const canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H; canvas.className = "pl-gl";
    const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("no webgl2");
    const mesh = compile(gl, vsMesh(), fsMesh()), pts = compile(gl, VS_PTS, FS_PTS), comp = compile(gl, VS_FULL, GHOST === "b" ? FS_COMP_B : FS_COMP);
    const g = { gl, canvas, mesh, pts, comp, fbo: null, dep: null, warm: null, W, H, ibo: null, nIdx: 0, grid: null, views: new Map(), lost: false };
    targets(g);
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); g.lost = true; }); // only marked: made anew when next wanted
    canvas.addEventListener("webglcontextrestored", () => { if (G === g) WATCH?.(); }); // (handed back: still made anew, on a canvas of its own)
    G = g; EPOCH++;
    return G;
  } catch (e) {
    console.warn("walkgl off:", e.message);
    G = { dead: true };
    return null;
  }
}
export const glAlive = (g) => Boolean(g && G === g && !g.lost && !g.gl.isContextLost());
export const glEpoch = () => EPOCH; // the contexts made so far (a move made on an older one cannot be drawn)
export const glStale = () => Boolean(G && !G.dead && !usable(G)); // a context lost and not yet made anew
export const glWatch = (fn) => { WATCH = fn; }; // called when the browser hands a lost context back
// the grid's triangles, each quad's two ending at its lower-right corner (the provoking vertex that carries its tear)
function grid(gw, gh) {
  const gl = G.gl;
  if (G.grid === `${gw}x${gh}`) return;
  const idx = new Uint32Array((gw - 1) * (gh - 1) * 6);
  let k = 0;
  for (let j = 0; j < gh - 1; j++) for (let i = 0; i < gw - 1; i++) {
    const a = j * gw + i, b = a + 1, c = a + gw, d = c + 1;
    idx[k++] = a; idx[k++] = b; idx[k++] = d; idx[k++] = a; idx[k++] = c; idx[k++] = d;
  }
  if (!G.ibo) G.ibo = gl.createBuffer();
  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, G.ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  for (const v of G.views.values()) { gl.bindVertexArray(v.vao); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, G.ibo); }
  gl.bindVertexArray(null);
  G.nIdx = idx.length; G.grid = `${gw}x${gh}`;
}

const DEPTH = new Map(); // url → Promise<Uint16Array> (the file as it is: q = v / 65535 · 4)
export function depthOf(url) {
  let p = DEPTH.get(url);
  if (!p) {
    p = fetch(url).then((r) => { if (!r.ok) throw new Error(`depth ${r.status}`); return r.arrayBuffer(); }).then((b) => new Uint16Array(b));
    p.catch(() => DEPTH.delete(url));
    DEPTH.set(url, p);
    if (DEPTH.size > 12) DEPTH.delete(DEPTH.keys().next().value);
  }
  return p;
}
// 只留 keep(url) 為真的深度（enfilade.js keepNear：這一間和前後各兩間）
export function depthKeep(keep) { for (const u of [...DEPTH.keys()]) if (!keep(u)) DEPTH.delete(u); }
// q at a picture pixel (the nearest grid cell), for the DOM laid on a picture
export function qAt(u16, dw, dh, step, x, y) {
  const i = Math.max(0, Math.min(dw - 1, Math.floor(x / step))), j = Math.max(0, Math.min(dh - 1, Math.floor(y / step)));
  return (u16[j * dw + i] / 65535) * 4;
}
// per vertex: q, and the highest and lowest q of the quad it closes (the one above-left of it) — normalized u16, as in the file
function quadQ(u, dw, dh) {
  const out = new Uint16Array(dw * dh * 4);
  for (let j = 0; j < dh; j++) for (let i = 0; i < dw; i++) {
    const k = j * dw + i, v = u[k];
    let hi = v, lo = v, kb = 3;
    if (i > 0 && j > 0) {
      const c4 = [u[k - dw - 1], u[k - dw], u[k - 1], v];
      for (let n = 0; n < 4; n++) { if (c4[n] > hi) hi = c4[n]; if (c4[n] < lo) { lo = c4[n]; kb = n; } }
    }
    out[k * 4] = v; out[k * 4 + 1] = hi; out[k * 4 + 2] = lo; out[k * 4 + 3] = kb; // kb: the farthest corner (0 ↖, 1 ↑, 2 ←, 3 here)
  }
  return out;
}

// one source view on the GPU: its picture (mipmapped: seen from behind it is drawn smaller) and its grid's depths. Kept by key
// (a station at an hour) so the step and the turn that both start at a threshold share it; made while nothing moves.
export function glView(key, v) {
  const g = usable(G) ? G : null; // glReady first (not onto a context that is lost: the move is made again on the next)
  if (!g) return null;
  let r = g.views.get(key);
  if (r || !v.pic) return r || null;
  const gl = g.gl;
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, v.pic);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const vbo = gl.createBuffer(), vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, quadQ(v.q, v.dw, v.dh), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.UNSIGNED_SHORT, true, 8, 0);
  if (G.ibo) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, G.ibo);
  gl.bindVertexArray(null);
  r = { key, t, vbo, vao, dw: v.dw, dh: v.dh, step: v.step, k: v.k, iw: v.pic.width, ih: v.pic.height, pose: v.pose, opaque: v.opaque ? 1 : 0 };
  g.views.set(key, r);
  grid(v.dw, v.dh);
  return r;
}
export function glHas(key) { return Boolean(G && !G.dead && G.views.has(key)); }
// the views no move from here uses any more (the hour moved on): let go
export function glKeep(keys) {
  if (!G || G.dead) return 0;
  const gl = G.gl; let n = 0;
  for (const [k, v] of G.views) if (!keys.has(k)) { gl.deleteTexture(v.t); gl.deleteBuffer(v.vbo); gl.deleteVertexArray(v.vao); G.views.delete(k); n++; }
  return n;
}
export const glStats = () => (G && !G.dead ? { views: G.views.size, keys: [...G.views.keys()], targets: Boolean(G.fbo), epoch: EPOCH, lost: !usable(G) } : { views: 0, dead: Boolean(G?.dead), epoch: EPOCH });
// everything on the GPU let go (leaving 收藏): the pictures, and the views' targets and their depth buffer (never loseContext: the
// context stays, so coming back needs no new one); made again at the next walk (glReady, glView)
export function glFree() {
  if (!G || G.dead) return;
  const gl = G.gl;
  for (const v of G.views.values()) { gl.deleteTexture(v.t); gl.deleteBuffer(v.vbo); gl.deleteVertexArray(v.vao); }
  G.views.clear();
  if (G.fbo) {
    for (const t of [...G.fbo, G.warm]) { gl.deleteFramebuffer(t.fb); gl.deleteTexture(t.col); gl.deleteTexture(t.aux); }
    gl.deleteRenderbuffer(G.dep);
    G.fbo = null; G.warm = null; G.dep = null;
  }
  G.canvas.remove(); // out of the last move's DOM, which it would otherwise keep (a move puts it back in its own)
}

const rad = (d) => (d * Math.PI) / 180;
// (量測專用，預設關閉：?inv=0 不丟深度緩衝，跟預設比每秒格數用)
const INV = (() => { try { return new URLSearchParams(location.search).get("inv") !== "0"; } catch { return true; } })();
// the eye's height of the view above the camera's (metres, up positive), 0 when either has none (a pose given without it)
const zUp = (a, b) => (Number.isFinite(a?.[3]) && Number.isFinite(b?.[3]) ? a[3] - b[3] : 0);
// draw the views with weight > 0 (at most three) onto the camera at pose [x, y, yaw°, z (eye height, m)]; views: [{ view (glView), w }]
// opt: { F (px focal), c ([cx, cy]), tau, tol, dbg }. Returns false if it cannot (the context is gone).
export function glDraw(g, pose, list, opt) {
  if (!glAlive(g) || !g.fbo) return false;
  const gl = g.gl, use = list.filter((x) => x.w > 0 && x.view && g.views.get(x.view.key) === x.view).slice(0, 3);
  if (!use.length) return false;
  const [px, py, pyaw] = pose, cd = Math.cos(rad(pyaw)), sd = Math.sin(rad(pyaw));
  gl.disable(gl.BLEND);
  const F = opt.F, c = opt.c, tn = opt.tone || [1, 0]; // tone: [k, o], the dark theme's dimming (enfilade.js toneNow), else none
  for (const pr of [g.mesh, g.pts]) {
    const U = pr.u; gl.useProgram(pr.p);
    gl.uniform2f(U.uTone, tn[0], tn[1]);
    gl.uniform1f(U.uQz, 20); gl.uniform1f(U.uTau, opt.tau ?? 0.1); gl.uniform2f(U.uC, c[0], c[1]); gl.uniform2f(U.uOut, g.W, g.H); gl.uniform1f(U.uF, F);
    gl.uniform1i(U.uTex, 0);
  }
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS);
  use.forEach(({ view: v, w }, i) => {
    const f = g.fbo[i], [vx, vy, vyaw] = v.pose, D = rad(vyaw - pyaw), dx = vx - px, dy = vy - py, dz = zUp(v.pose, pose);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f.fb); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.viewport(0, 0, g.W, g.H);
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]); gl.clearBufferfv(gl.DEPTH, 0, [1]);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, v.t);
    const near = Math.hypot(dx, dy) < 1e-4 && Math.abs(dz) < 1e-4 && Math.abs(D) < 1e-6; // drawn from where it was taken: its own edges are the screen's
    gl.bindVertexArray(v.vao);
    for (const pr of [g.mesh, g.pts]) { // the mesh, then (only where a quad tears on this camera) its near corners as squares
      const U = pr.u; gl.useProgram(pr.p);
      gl.uniform2i(U.uG, v.dw, v.dh); gl.uniform2f(U.uImg, v.iw, v.ih); gl.uniform1f(U.uStep, v.step); gl.uniform1f(U.uK, v.k);
      gl.uniform2f(U.uRot, Math.cos(D), Math.sin(D));
      gl.uniform3f(U.uTr, dx * cd + dy * sd, -dx * sd + dy * cd, dz); // the source camera in this camera's right / forward / up axes
      gl.uniform1f(U.uFeather, near ? 0 : 48); gl.uniform1f(U.uBase, w); gl.uniform1f(U.uOpaque, v.opaque);
      if (pr === g.mesh) gl.drawElements(gl.TRIANGLES, g.nIdx, gl.UNSIGNED_INT, 0);
      else if (!near) gl.drawArrays(gl.POINTS, 0, v.dw * v.dh);
    }
    // the depth is wanted only while this view is drawn (the next clears it): not written back to memory (a phone's tiled GPU)
    if (INV) gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]);
  });
  gl.bindVertexArray(null);
  gl.disable(gl.DEPTH_TEST);
  const out = opt.into ?? null;
  gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.fb : null);
  if (out) gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
  gl.viewport(0, 0, out ? 4 : g.W, out ? 4 : g.H);
  gl.useProgram(g.comp.p);
  const C = g.comp.u;
  if (C.uHole) gl.uniform1i(C.uHole, list.kind === "step" ? 1 : 0); // 吊燈殘影樣張 b：只在直走
  for (let i = 0; i < 3; i++) {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, g.fbo[i].col); gl.uniform1i(C[`uC${i}`], i);
    gl.activeTexture(gl.TEXTURE3 + i); gl.bindTexture(gl.TEXTURE_2D, g.fbo[i].aux); gl.uniform1i(C[`uA${i}`], 3 + i);
  }
  gl.uniform1i(C.uN, use.length); gl.uniform1f(C.uTol, opt.tol ?? 0.035); gl.uniform1i(C.uDbg, opt.dbg | 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.activeTexture(gl.TEXTURE0);
  return true;
}
// the pipelines made (and the views' first draw done) while nothing moves, into a hidden 4×4 target: never onto the canvas on screen
export function glWarm(g, pose, list, opt) {
  if (!glAlive(g)) return false;
  return glDraw(g, pose, list, { ...opt, into: g.warm });
}
