// One material for the whole city. Surface detail comes from a generated texture array, window light
// from a per-window threshold, and street light is computed analytically: every lamp stands on a ring,
// so the nearest one can be found from the angle alone and hundreds of lamps cost the same as three.
import * as T from 'three';
import { rng, clamp, smooth } from './kit.js';
const SZ = 256, LAYERS = 12;
function detail() {
  const data = new Uint8Array(SZ * SZ * 4 * LAYERS), h = new Float32Array(SZ * SZ), al = new Float32Array(SZ * SZ), ro = new Float32Array(SZ * SZ);
  const r = rng(5), lat = new Float32Array(64 * 64).map(() => r());
  const vn = (x, y, n) => { x *= n; y *= n; const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), q = (a, b) => lat[((b % n + n) % n % 64) * 64 + ((a % n + n) % n) % 64]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; };
  const fb = (x, y, n) => vn(x, y, n) * .5 + vn(x, y, n * 2) * .3 + vn(x, y, Math.min(64, n * 4)) * .2;
  const cell = (x, y, nx, ny, off, gap) => { const j = Math.floor(y * ny), X = x * nx + (j % 2) * off, i = Math.floor(X), u = X - i, v = y * ny - j, e = Math.min(u, 1 - u) / nx, f = Math.min(v, 1 - v) / ny; return [smooth(0, gap, Math.min(e, f)), lat[((j * 7 + 3) % 64) * 64 + (((i % nx) + nx) % nx * 13 + 5) % 64], u, v]; };
  const fn = [
    (x, y) => { const n = fb(x, y, 8); return [n * .1, .95 + n * .1, 1]; },
    (x, y) => { const [e, c] = cell(x, y, 2, 5, .5, .012), n = fb(x, y, 16); return [e * .55 + n * .12, (.8 + c * .22 + n * .1) * (.66 + .34 * e), 1.02 - e * .05]; },
    (x, y) => { const [e, c] = cell(x, y, 5, 14, .5, .009), n = fb(x, y, 16); return [e * .5 + n * .14, e > .5 ? .74 + c * .38 + n * .1 : 1.18, 1]; },
    (x, y) => { const ny = 8, nx = 7, j = Math.floor(y * ny), X = x * nx + (j % 2) * .5, i = Math.floor(X), u = X - i - .5, v = y * ny - j, c = lat[(j * 5 % 64) * 64 + ((i % nx + nx) % nx) * 11]; const d = 1 - Math.sqrt(Math.max(0, 1 - 4 * u * u)) * .5, lip = smooth(0, .16, v - d * .24 + .02); return [(1 - v * .75) * lip + (1 - 4 * u * u) * .22, (.72 + c * .36) * (.5 + .5 * lip), 1]; },
    (x, y) => { let b = 9, s = 9, id = 0; const n = 9; const i = Math.floor(x * n), j = Math.floor(y * n); for (let a = -1; a < 2; a++) for (let q = -1; q < 2; q++) { const I = (i + a + n) % n, J = (j + q + n) % n, px = i + a + .5 + (lat[J * 64 + I] - .5) * .55, py = j + q + .5 + (lat[J * 64 + I + 20] - .5) * .55, d = Math.hypot(px - x * n, py - y * n); if (d < b) { s = b; b = d; id = lat[J * 64 + I + 40]; } else if (d < s) s = d; } const e = smooth(.03, .3, s - b); return [e, (.68 + id * .4) * (.58 + .42 * e), .92 + .14 * (1 - e)]; },
    (x, y) => { const n = 6, i = Math.floor(x * n), u = x * n - i, e = smooth(0, .05, Math.min(u, 1 - u)), g = vn(x + i * .17, y * .12, 48) * .6 + vn(x, y * .3, 24) * .4; return [e * .4 + g * .14, (.78 + lat[i * 9] * .28 + g * .2) * (.6 + .4 * e), .95]; },
    (x, y) => { const [e] = cell(x, y, 2, 2, 0, .01), n = fb(x, y, 12); const u = (x * 8) % 1 - .5, v = (y * 8) % 1 - .5, ed = Math.min((x * 2) % 1, 1 - (x * 2) % 1, (y * 2) % 1, 1 - (y * 2) % 1) < .125 ? 1 - smooth(.12, .2, Math.hypot(u, v)) : 0; return [e * .3 + ed * .3 + n * .05, (.86 + n * .22) * (.7 + .3 * e), .9 + n * .25]; },
    (x, y) => { const n = fb(x, y, 20), m = fb(x, y, 4); return [n * .3, .86 + m * .22 + n * .06, 1]; },
    (x, y) => { const [e, c, u, v] = cell(x, y, 6, 10, .5, .006); return [(1 - v) * .5 + e * .3, (.7 + c * .45) * (.6 + .4 * e), .82 + c * .2]; },
    (x, y) => { const n = vn(x, y, 32), m = fb(x, y, 8); return [n * .8, .55 + n * .6 + m * .3, 1]; },
    (x, y) => { const [e, c] = cell(x, y, 3, 3, .5, .008), n = fb(x, y, 16); return [e * .4 + n * .08, (.82 + c * .22 + n * .08) * (.62 + .38 * e), .95]; },
    (x, y) => { const n = vn(x * .25, y, 60), m = fb(x, y, 6); return [n * .1, .94 + n * .08, .8 + m * .45]; },
  ];
  const amp = [1, 5, 3.4, 5, 7, 2.4, 3, 1.6, 3.4, 3, 4, .5];
  for (let k = 0; k < LAYERS; k++) {
    for (let j = 0; j < SZ; j++) for (let i = 0; i < SZ; i++) { const [a, b, c] = fn[k](i / SZ, j / SZ), q = j * SZ + i; h[q] = a; al[q] = b; ro[q] = c; }
    for (let j = 0; j < SZ; j++) for (let i = 0; i < SZ; i++) {
      const q = j * SZ + i, dx = (h[j * SZ + (i + 1) % SZ] - h[j * SZ + (i + SZ - 1) % SZ]) * amp[k], dy = (h[((j + 1) % SZ) * SZ + i] - h[((j + SZ - 1) % SZ) * SZ + i]) * amp[k], o = (k * SZ * SZ + q) * 4;
      data[o] = clamp(al[q] / 2) * 255; data[o + 1] = clamp(ro[q] / 2) * 255; data[o + 2] = clamp(.5 - dx * .5) * 255; data[o + 3] = clamp(.5 - dy * .5) * 255;
    }
  }
  const t = new T.DataArrayTexture(data, SZ, SZ, LAYERS); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export const U = { uArr: { value: null }, uNight: { value: 0 }, uLit: { value: 0 }, uWet: { value: 0 }, uTime: { value: 0 }, uPower: { value: 1 }, uClay: { value: 0 } };
const VERT = `attribute vec4 aCol; attribute vec4 aMat; varying vec4 vC; flat varying vec4 vM; varying vec2 vW; varying vec3 vPl; uniform mat4 uPlate;\n`;
const FRAG = `precision highp sampler2DArray; uniform sampler2DArray uArr; uniform float uNight,uLit,uWet,uTime,uPower,uClay; uniform mat4 uPlate; uniform vec3 uLamp[3]; varying vec4 vC; flat varying vec4 vM; varying vec2 vW; varying vec3 vPl; vec4 tx; float wetK;
vec3 lampRing(vec3 L, vec3 p, vec3 n){ if(L.y<.5) return vec3(0.); float st=6.2831853/L.y, a=(floor(atan(p.z,p.x)/st)+.5)*st; vec3 d=vec3(cos(a)*L.x,4.1,sin(a)*L.x)-p; float q=dot(d,d); vec3 l=d/sqrt(q+.01); return vec3(1.,.66,.32)*(max(0.,dot(n,l))*.8+.2)*(17./(q+3.5))*smoothstep(190.,30.,q); }\n`;
export function cityMaterial(lamps = [[0, 0], [0, 0], [0, 0]], o = {}) {
  U.uArr.value ||= detail();
  const m = new T.MeshStandardMaterial({ side: o.side ?? T.FrontSide }); m.userData.u = { uPlate: { value: new T.Matrix4() }, uLamp: { value: lamps.map(l => new T.Vector3(l[0], l[1], 0)) } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, m.userData.u);
    s.vertexShader = VERT + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vC=vec4(pow(aCol.rgb,vec3(2.2)),aCol.a); vM=vec4(aMat.x,aMat.y/255.,aMat.z/255.,aMat.w); vW=uv; vPl=(uPlate*modelMatrix*vec4(position,1.)).xyz;`);
    // uv is only declared by three when a map is bound, so it is requested through a define
    s.fragmentShader = FRAG + s.fragmentShader.replace('#include <map_fragment>', `tx=texture(uArr,vec3(vW,floor(vM.x+.5))); diffuseColor.rgb=mix(vC.rgb*tx.r*2.,vec3(.62),uClay);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(vM.z*tx.g*2.,.05,1.); roughnessFactor=mix(roughnessFactor,.9,uClay);`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor=vM.y*(1.-uClay);`)
      .replace('#include <normal_fragment_maps>', `{ vec3 p=-vViewPosition, q0=dFdx(p), q1=dFdy(p), N=normal; vec2 s0=dFdx(vW), s1=dFdy(vW), nb=(tx.ba-.5)*2.; vec3 a=cross(q1,N), b=cross(N,q0), TT=a*s0.x+b*s1.x, BB=a*s0.y+b*s1.y; float dt=max(dot(TT,TT),dot(BB,BB)), sc=dt==0.?0.:inversesqrt(dt); normal=normalize(TT*nb.x*sc+BB*nb.y*sc+N); }
        vec3 wN=inverseTransformDirection(normal,viewMatrix); wetK=uWet*smoothstep(.55,.95,wN.y)*step(.6,vM.w<.5?vC.a:0.); roughnessFactor=mix(roughnessFactor,.12+.25*tx.g,wetK); diffuseColor.rgb*=1.-.42*wetK;`)
      .replace('#include <emissivemap_fragment>', `{ float g=vM.w; if(g>.5){ float rn=vC.a; if(g<1.5){ float on=step(rn*.97+.015,uLit); totalEmissiveRadiance=mix(vec3(1.,.55,.2),vec3(1.,.74,.42),fract(rn*7.))*on*1.5*(.25+.75*uNight)*uPower; } else if(g<2.5) totalEmissiveRadiance=vec3(1.,.74,.38)*3.2*uNight*uPower; else if(g<3.5) totalEmissiveRadiance=vec3(1.,.3,.05)*(1.5+.4*sin(uTime*9.+vPl.x*4.)+.25*sin(uTime*23.+vPl.z*7.)); else if(g<4.5) totalEmissiveRadiance=vec3(1.,.86,.6)*(.06+1.15*uNight*uPower); else totalEmissiveRadiance=vC.rgb*1.6; } }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { float ao=vM.w>.5?1.:vC.a; reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=ao*ao;
          if(uNight>.01){ vec3 nl=normalize(mat3(uPlate)*wN), Li=lampRing(uLamp[0],vPl,nl)+lampRing(uLamp[1],vPl,nl)+lampRing(uLamp[2],vPl,nl); reflectedLight.directDiffuse+=Li*material.diffuseColor*uNight*uPower*smoothstep(.4,.62,ao)*(1.+wetK); } }`);
  };
  m.customProgramCacheKey = () => 'city'; m.defines = { STANDARD: '', USE_UV: '' };
  return m;
}
