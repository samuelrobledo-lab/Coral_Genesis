import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/* ============================================================
   Coral Genesis · web
   pantallas: carga -> inicio -> piezas -> color -> resultado
   ============================================================ */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('#app');
const catalogo = await (await fetch('data/catalogo.json')).json();
const porN = Object.fromEntries(catalogo.casas.map(c => [c.n, c]));
const colores = catalogo.colores;

const estado = { techo: null, tronco: null, base: null, color: null };   // catalog house numbers / colour code

/* ---------------- navegación ---------------- */
let pantallaActual = 'carga';
function ir(p, campo) {
  if (p === pantallaActual) return;
  const nueva = $('#' + p);
  $$('.pantalla').forEach(x => x.classList.remove('visible'));
  app.dataset.pantalla = p; pantallaActual = p;
  requestAnimationFrame(() => nueva.classList.add('visible'));
  colocarLienzo();
  if (p === 'resultado') mostrarResultado();
  if (p === 'piezas') {
    $('#btn-piezas').textContent = estado.color ? '完成 · Done' : '下一步 · Next';
    // keep the fields in sync with the current house (e.g. when coming back from the result to edit one piece)
    for (const tipo of ['techo', 'tronco', 'base']) {
      const input = $(`#form-piezas [name=${tipo}]`);
      if (estado[tipo] && !input.classList.contains('ok')) { input.value = formato(tipo, estado[tipo]); input.dispatchEvent(new Event('blur')); }
    }
  }
  if (campo) setTimeout(() => $(`#form-piezas [name=${campo}]`)?.focus(), 350);
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-ir]'); if (!t) return;
  e.preventDefault(); ir(t.dataset.ir, t.dataset.campo);
});

/* ---------------- códigos ---------------- */
const REGLAS = {
  techo:  { letra: 'C',  dig: 2, nombre: '天花板 Ceiling' },
  tronco: { letra: 'T',  dig: 3, nombre: '后备箱 Trunk' },
  base:   { letra: 'B',  dig: 4, nombre: '基地 Base' },
  color:  { letra: 'CL', dig: 2, nombre: '颜色 Color' },
};
const formato = (tipo, n) => REGLAS[tipo].letra + String(n).padStart(REGLAS[tipo].dig, '0');
function leerCodigo(tipo, texto) {
  const t = texto.trim().toUpperCase().replace(/\s+/g, '');
  if (!t) return { vacio: true };
  const m = t.match(/^(CL|C|T|B)?0*(\d{1,4})$/);
  if (!m) return { error: '代码无效 · Código no válido' };
  const letra = m[1] || REGLAS[tipo].letra, n = +m[2];
  if (letra !== REGLAS[tipo].letra) {
    const de = Object.entries(REGLAS).find(([, r]) => r.letra === letra);
    return { error: `Este código es de ${de ? de[1].nombre : 'otra pieza'}` };
  }
  const max = tipo === 'color' ? colores.length : 12;
  if (n < 1 || n > max) return { error: `Solo existen ${formato(tipo, 1)} – ${formato(tipo, max)}` };
  return { n, codigo: formato(tipo, n) };
}

/* ---------------- paso 1 · piezas ---------------- */
const formPiezas = $('#form-piezas');
const bocetoDe = (tipo, n) => `assets/piezas/${formato(tipo, n)}.png`;
for (const pieza of $$('.pieza', formPiezas)) {
  const tipo = pieza.dataset.tipo, input = $('input', pieza), img = $('.boceto', pieza), err = $('.error', pieza);
  img.src = bocetoDe(tipo, 1); img.classList.add('vacio');
  const validar = (final) => {
    const r = leerCodigo(tipo, input.value);
    input.classList.toggle('ok', !!r.n); input.classList.toggle('mal', !!r.error && final);
    err.textContent = final && r.error ? r.error : '';
    estado[tipo] = r.n ?? null;
    if (r.n) { img.src = bocetoDe(tipo, r.n); img.classList.remove('vacio'); }
    else { img.src = bocetoDe(tipo, 1); img.classList.add('vacio'); }
    if (final && r.codigo) input.value = r.codigo;
    actualizarPrevia();
  };
  input.addEventListener('input', () => validar(false));
  input.addEventListener('blur', () => validar(true));
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); validar(true); siguienteVacio(input); } });
}
function siguienteVacio(desde) {
  const ins = $$('input', formPiezas), i = ins.indexOf(desde);
  const sig = ins.slice(i + 1).find(x => !x.classList.contains('ok'));
  if (sig) sig.focus(); else formPiezas.requestSubmit();
}
formPiezas.addEventListener('submit', e => {
  e.preventDefault();
  let ok = true;
  for (const input of $$('input', formPiezas)) { input.dispatchEvent(new Event('blur')); if (!input.classList.contains('ok')) ok = false; }
  if (!ok) { $$('.pildora.mal, .pildora:not(.ok)', formPiezas)[0]?.focus(); return; }
  // colour already chosen (editing from the result) -> straight back to the house
  ir(estado.color ? 'resultado' : 'color');
});

/* ---------------- paso 2 · color (abanico) ---------------- */
const formColor = $('#form-color'), abanico = $('#abanico'), inColor = $('input', formColor), errColor = $('.error', formColor);
(() => {
  const N = colores.length, r0 = 34, r1 = 104, NS = 'http://www.w3.org/2000/svg';
  colores.forEach((c, i) => {
    const a0 = Math.PI + (i / N) * Math.PI, a1 = Math.PI + ((i + 1) / N) * Math.PI;
    const p = (r, a) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', `M${p(r0, a0)} L${p(r1, a0)} A${r1} ${r1} 0 0 1 ${p(r1, a1)} L${p(r0, a1)} A${r0} ${r0} 0 0 0 ${p(r0, a0)} Z`);
    path.setAttribute('fill', c.hex); path.dataset.codigo = c.codigo;
    const titulo = document.createElementNS(NS, 'title'); titulo.textContent = `${c.codigo} · ${c.nombre}`; path.appendChild(titulo);
    path.addEventListener('click', () => elegirColor(c.codigo, true));
    abanico.appendChild(path);
    const am = (a0 + a1) / 2, t = document.createElementNS(NS, 'text');
    t.setAttribute('x', (88 * Math.cos(am)).toFixed(1)); t.setAttribute('y', (88 * Math.sin(am) + 2).toFixed(1));
    t.setAttribute('text-anchor', 'middle'); t.textContent = String(c.n).padStart(2, '0'); abanico.appendChild(t);
  });
})();
function elegirColor(codigo, escribir) {
  const c = colores.find(x => x.codigo === codigo); if (!c) return;
  estado.color = codigo;
  $$('path', abanico).forEach(p => p.classList.toggle('sel', p.dataset.codigo === codigo));
  if (escribir) { inColor.value = codigo; errColor.textContent = ''; }
  inColor.classList.add('ok'); inColor.classList.remove('mal');
  tinte.value.set(c.hex); tinteOscuro.value.set(c.oscuro);
}
inColor.addEventListener('input', () => { const r = leerCodigo('color', inColor.value); if (r.codigo) elegirColor(r.codigo, false); else inColor.classList.remove('ok'); });
inColor.addEventListener('blur', () => {
  const r = leerCodigo('color', inColor.value);
  if (r.codigo) { inColor.value = r.codigo; elegirColor(r.codigo, false); errColor.textContent = ''; }
  else if (r.error) { errColor.textContent = r.error; inColor.classList.add('mal'); }
});
formColor.addEventListener('submit', e => {
  e.preventDefault(); inColor.dispatchEvent(new Event('blur'));
  if (!estado.color) { errColor.textContent = 'Elige un color · 选择颜色'; inColor.focus(); return; }
  ir('resultado');
});

/* ---------------- resultado ---------------- */
function mostrarResultado() {
  const tarjetas = $$('.tarjeta');
  ['techo', 'tronco', 'base'].forEach((tipo, i) => {
    $('img', tarjetas[i]).src = bocetoDe(tipo, estado[tipo]);
    $('.codigo', tarjetas[i]).textContent = formato(tipo, estado[tipo]);
  });
  const c = colores.find(x => x.codigo === estado.color);
  const tc = $('.tarjeta-color');
  tc.style.setProperty('--c1', c.hex); tc.style.setProperty('--c2', c.oscuro);
  $('.codigo', tc).textContent = c.codigo;
  controles.autoRotate = true;
}

/* ============================================================
   3D · ensamblaje con estilo acuarela
   ============================================================ */
const lienzo = $('#lienzo');
const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const PAPEL_SRGB = new THREE.Vector3(0xfd / 255, 0xf3 / 255, 0xe8 / 255);
const PAPEL = new THREE.Color().setRGB(PAPEL_SRGB.x, PAPEL_SRGB.y, PAPEL_SRGB.z, THREE.SRGBColorSpace);

const escena = new THREE.Scene();
escena.add(new THREE.HemisphereLight(0xfffaf2, 0xf0dcc2, 2.1));
const sol = new THREE.DirectionalLight(0xfff0dc, 1.05);
sol.position.set(-1.0, 2.8, 1.5); sol.castShadow = true;
sol.shadow.mapSize.set(2048, 2048); sol.shadow.radius = 8; sol.shadow.bias = -0.0004;
Object.assign(sol.shadow.camera, { left: -0.6, right: 0.6, top: 0.9, bottom: -0.3, near: 0.1, far: 6 });
escena.add(sol);
const relleno = new THREE.DirectionalLight(0xf6d9c6, 0.35); relleno.position.set(1.5, 0.6, 1.2); escena.add(relleno);
const suelo = new THREE.Mesh(new THREE.CircleGeometry(1.2, 64), new THREE.ShadowMaterial({ color: 0x8a5a3c, opacity: 0.13, depthWrite: false }));
suelo.rotation.x = -Math.PI / 2; suelo.receiveShadow = true; escena.add(suelo);

const camara = new THREE.PerspectiveCamera(30, 1, 0.05, 20);
camara.position.set(0.35, 0.42, 1.45);
const controles = new OrbitControls(camara, lienzo);
controles.target.set(0, 0.26, 0); controles.enableDamping = true; controles.minDistance = 0.45; controles.maxDistance = 3;
controles.maxPolarAngle = Math.PI * 0.53; controles.autoRotateSpeed = 0.7; controles.enablePan = false;
controles.addEventListener('start', () => { controles.autoRotate = false; });

// colour: habano texture + soft mask (_mascara); light/dark palette pair, veins, grain, edge glow
const tinte = { value: new THREE.Color('#D98976') };
const tinteOscuro = { value: new THREE.Color('#AD6254') };
const uSol = { value: new THREE.Vector3(0, 1, 0) };
const RUIDO = `
  float h3(vec3 p){ p = fract(p*0.3183099 + .1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
    return mix(mix(mix(h3(i+vec3(0,0,0)),h3(i+vec3(1,0,0)),f.x), mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x), mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y), f.z); }
  float f3(vec3 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*n3(p); p*=2.02; a*=.5; } return s; }`;
function prepararMaterial(mat, yref, rango) {
  mat.metalness = 0; mat.roughness = 1; mat.side = THREE.DoubleSide;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTint = tinte; sh.uniforms.uTintDark = tinteOscuro; sh.uniforms.uSol = uSol;
    sh.uniforms.uYref = { value: yref };
    // baked coral (option 1) already carries pores/relief: tone down the procedural veins and mottling
    sh.uniforms.uProc = { value: mat.userData.material === 'coral_v5' ? 0.2 : 1.0 };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float _mascara;\nvarying float vMascara;\nvarying vec3 vPosO;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMascara = _mascara; vPosO = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uTint, uTintDark, uSol;\nuniform float uYref, uProc;\nvarying float vMascara;\nvarying vec3 vPosO;\n' + RUIDO)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float m = clamp(vMascara, 0.0, 1.0);
        float lum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        float g = clamp(lum / uYref, 0.0, 1.25);
        vec3 tinte = mix(uTintDark, uTint, smoothstep(0.35, 1.1, g)) * mix(0.72, 1.08, clamp(g, 0., 1.));
        vec3 q = vPosO * 15.0 + vec3(0., 0., f3(vPosO * 5.0) * 2.0);
        float r = 1.0 - abs(n3(q) * 2.0 - 1.0);
        float venas = smoothstep(0.70, 0.95, r) * (0.55 + 0.45 * f3(vPosO * 12.0));
        tinte = mix(tinte, uTintDark * 0.78, venas * 0.70 * uProc);
        tinte *= mix(1.0, 0.80 + 0.40 * f3(vPosO * 9.0), uProc);
        float grano = n3(vPosO * 420.0);
        tinte *= 0.92 + 0.16 * grano;
        tinte += uTint * step(0.992, n3(vPosO * 900.0)) * 0.35;
        diffuseColor.rgb = mix(diffuseColor.rgb, tinte, m);
        diffuseColor.rgb *= mix(mix(1.0, 0.965 + 0.07 * f3(vPosO * 14.0), uProc), 1.0, m);
        diffuseColor.rgb *= mix(0.975 + 0.05 * grano, 1.0, m);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float ndl = dot(normalize(normal), uSol);
        float lado = smoothstep(-0.35, 0.75, ndl);
        vec3 sombraPig = uTintDark * (0.78 + 0.22 * lado);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(sombraPig, diffuseColor.rgb, lado), clamp(vMascara, 0.0, 1.0) * 0.8);
        float fres = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.2);
        totalEmissiveRadiance += mix(uTint, vec3(1.0, 0.93, 0.82), 0.35) * fres * 0.45 * clamp(vMascara, 0.0, 1.0);`);
    if (rango) inyectarCorte(sh, rango);
  };
  mat.needsUpdate = true;
  return mat;
}

// watercolour post pass (paper grain, sepia ink edges, pencil circles, soft shadow)
const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
const rtN = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
rtN.depthTexture = new THREE.DepthTexture(1, 1); rtN.depthTexture.type = THREE.FloatType;
const matNormal = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });
const post = new THREE.ShaderMaterial({
  uniforms: {
    tColor: { value: rt.texture }, tNormal: { value: rtN.texture }, tDepth: { value: rtN.depthTexture },
    res: { value: new THREE.Vector2(1, 1) }, papel: { value: PAPEL_SRGB }, near: { value: camara.near }, far: { value: camara.far },
    centro: { value: new THREE.Vector2(.5, .5) }, escala: { value: 1 }
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D tColor, tNormal, tDepth;
    uniform vec2 res, centro; uniform vec3 papel; uniform float near, far, escala;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
    float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p*=2.03; a*=.5; } return s; }
    float lin(float d){ return near*far/(far-d*(far-near)); }
    vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1./2.4))-.055, step(.0031308,c)); }
    void main(){
      vec2 px = 1./res;
      vec3 c = toSRGB(texture2D(tColor, vUv).rgb);
      float d = texture2D(tDepth, vUv).x;
      vec2 sp = vUv*res;
      float grano = fbm(sp/2.2)*.6 + fbm(sp/18.)*.4;
      vec3 pap = papel * (0.965 + 0.05*grano) * (0.99 + 0.02*fbm(sp/220.));
      if (d < 0.99999) {
        float dc = lin(d), e = 0.;
        vec3 nc = texture2D(tNormal, vUv).xyz;
        for (int i=0;i<4;i++){
          vec2 o = (i==0? vec2(1,0): i==1? vec2(-1,0): i==2? vec2(0,1): vec2(0,-1)) * px * 1.2;
          float dd = texture2D(tDepth, vUv+o).x;
          e = max(e, smoothstep(.012, .05, abs(lin(dd)-dc)/dc) * (dd>=.99999? 1.4: 1.));
          e = max(e, smoothstep(.35, .9, length(texture2D(tNormal, vUv+o).xyz - nc)) * .55);
        }
        float l = dot(c, vec3(.299,.587,.114));
        c = mix(c, c*vec3(1.05,.97,.9) + vec3(.03,.01,-.01), (1.-l)*.35);
        c = mix(c, vec3(1.), .10);
        c *= 1. - (fbm(sp/1.6 + 31.)-.5)*.10*(1.2-l);
        c *= pap / papel;
        c = mix(c, vec3(.36,.24,.17), clamp(e,0.,1.)*.45);
        gl_FragColor = vec4(c, 1.);
      } else {
        vec2 q = (vUv - centro) * vec2(res.x/res.y, 1.) / escala;
        float r = length(q), lineas = 0.;
        for (int i=0;i<3;i++){ float R = .30 + float(i)*.09; lineas += (1.-smoothstep(0., 1.3*px.y/escala, abs(r-R))) * (.55 + .45*n(sp/6.)); }
        float ang = atan(q.y, q.x);
        float radios = (1.-smoothstep(0., .004, abs(fract(ang/6.2832*12.)-.5)*r)) * smoothstep(.29,.31,r) * (1.-smoothstep(.47,.49,r));
        vec3 bg = pap * (1. - .08*clamp(lineas + radios*.6, 0., 1.));
        bg *= mix(vec3(1.), clamp(c / papel, 0., 1.), .9);
        gl_FragColor = vec4(bg, 1.);
      }
    }`
});
const escenaPost = new THREE.Scene(); escenaPost.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post));
const camPost = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

/* ---- carga de modelos ---- */
const loader = new GLTFLoader();
const cacheModelos = new Map();
function cargarModelo(n) {
  const casa = porN[n];
  if (!cacheModelos.has(n)) {
    cacheModelos.set(n, loader.loadAsync(casa.glb).then(gltf => {
      const raiz = gltf.scene; raiz.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(raiz);
      const c = box.getCenter(new THREE.Vector3());
      const alto = box.max.y - box.min.y;
      const posiciones = [];
      raiz.traverse(o => { if (o.isMesh) { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += 2) posiciones.push(p.getX(i) - c.x, p.getY(i) - box.min.y, p.getZ(i) - c.z); } });
      return { casa, raiz, centro: c, minY: box.min.y, alto, pos: new Float32Array(posiciones) };
    }));
  }
  return cacheModelos.get(n);
}
/* ---- seam blending ("unión deformada y difuminada") ----
   1. each piece is baked into its own local frame (centred, ground at y=0)
   2. at every seam we measure the outline of both pieces (radius per angle) and morph both,
      inside a band around the seam, towards the average outline -> the pieces meet with the same shape
   3. the pieces overlap a little and cross-fade there with a dither, so texture and colour blend too */
const NB = 72;                                     // angular bins for outlines
function perfil(pos, y, banda) {
  const r = new Float32Array(NB);
  for (let i = 0; i < pos.length; i += 3) {
    if (Math.abs(pos[i + 1] - y) > banda) continue;
    const x = pos[i], z = pos[i + 2], rr = Math.hypot(x, z);
    const k = Math.floor(((Math.atan2(z, x) + Math.PI) / (2 * Math.PI)) * NB) % NB;
    if (rr > r[k]) r[k] = rr;
  }
  // fill empty bins (gaps between branches) by circular interpolation, then smooth
  const llenos = [...r.keys()].filter(k => r[k] > 0);
  if (!llenos.length) return r.fill(0.05);
  for (let k = 0; k < NB; k++) if (r[k] === 0) {
    let a = k, b = k; while (r[(a - 1 + NB) % NB] === 0) a--; while (r[(b + 1) % NB] === 0) b++;
    const ra = r[(a - 1 + NB) % NB], rb = r[(b + 1) % NB], t = (k - a + 1) / (b - a + 2);
    r[k] = ra + (rb - ra) * t;
  }
  const s = new Float32Array(NB);
  for (let k = 0; k < NB; k++) { let acc = 0; for (let j = -3; j <= 3; j++) acc += r[(k + j + NB) % NB]; s[k] = acc / 7; }
  return s;
}
const muestra = (perf, ang) => {
  const f = ((ang + Math.PI) / (2 * Math.PI)) * NB - 0.5, i = Math.floor(f), t = f - i;
  return perf[(i % NB + NB) % NB] * (1 - t) + perf[((i + 1) % NB + NB) % NB] * t;
};
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// all meshes of a model, baked into piece-local coordinates (fresh copy every time: morph is per combination)
function geometriasLocales(mod) {
  const out = [];
  mod.raiz.traverse(o => {
    if (!o.isMesh) return;
    const g = o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    g.translate(-mod.centro.x, -mod.minY, -mod.centro.z);
    out.push({ g, mat: o.material });
  });
  return out;
}
const todasPos = geos => { let n = 0; geos.forEach(x => n += x.g.attributes.position.array.length); const p = new Float32Array(n); let o = 0; geos.forEach(x => { p.set(x.g.attributes.position.array, o); o += x.g.attributes.position.array.length; }); return p; };

function deformar(geos, ySeam, propio, objetivo, ancho, nucleo) {
  for (const { g } of geos) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), d = Math.abs(y - ySeam);
      if (d > ancho) continue;
      const w = d < nucleo ? 1 : 1 - suave(nucleo, ancho, d);
      const x = p.getX(i), z = p.getZ(i), ang = Math.atan2(z, x);
      const k = Math.min(2.2, Math.max(0.45, muestra(objetivo, ang) / Math.max(1e-4, muestra(propio, ang))));
      const f = 1 + (k - 1) * w;
      p.setX(i, x * f); p.setZ(i, z * f);
    }
    p.needsUpdate = true; g.computeBoundingSphere();
  }
}

// average colour mask of a piece right at a seam
function mascaraMedia(geos, y, banda) {
  let s = 0, n = 0;
  for (const { g } of geos) {
    const p = g.attributes.position, m = g.attributes._mascara; if (!m) continue;
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - y) < banda) { s += m.getX(i); n++; }
  }
  return n ? s / n : 0;
}
// pull the mask towards the shared seam value, fading out over `ancho` on the piece's own side (lado: -1 below, +1 above)
function mezclarMascara(geos, ySeam, objetivo, ancho, lado) {
  for (const { g } of geos) {
    const p = g.attributes.position, m = g.attributes._mascara; if (!m) continue;
    for (let i = 0; i < p.count; i++) {
      const d = (p.getY(i) - ySeam) * lado;          // distance into the piece
      if (d > ancho) continue;
      const w = d <= 0 ? 1 : 1 - suave(0, ancho, d);
      m.setX(i, m.getX(i) * (1 - w) + objetivo * w);
    }
    m.needsUpdate = true;
  }
}

// dither cross-fade: keep world-y range [lo, hi], fading over +-f
const CORTE_GLSL = `
  float aCorte = smoothstep(uLo - uF, uLo + uF, vWY) * (1.0 - smoothstep(uHi - uF, uHi + uF, vWY));
  float hCorte = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  if (hCorte >= aCorte) discard;`;
// ink/normal and shadow passes use a clean cut at the middle of the fade (no dither noise -> no fuzzy line)
const CORTE_DURO_GLSL = `
  if (vWY < uLo || vWY > uHi) discard;`;
function inyectarCorte(sh, rango, duro = false) {
  sh.uniforms.uLo = { value: rango.lo }; sh.uniforms.uHi = { value: rango.hi }; sh.uniforms.uF = { value: rango.f };
  sh.uniforms.uS1 = { value: rango.s1 ?? -1e3 }; sh.uniforms.uS2 = { value: rango.s2 ?? -1e3 }; sh.uniforms.uSW = { value: rango.w ?? 1 };
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying float vWY;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWY = (modelMatrix * vec4(transformed, 1.0)).y;');
  sh.fragmentShader = sh.fragmentShader
    .replace('void main() {', 'varying float vWY;\nuniform float uLo, uHi, uF, uS1, uS2, uSW;\nvoid main() {\n' + (duro ? CORTE_DURO_GLSL : CORTE_GLSL));
  if (!duro) sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // near a seam both textures fade into the same soft habano wash, so nothing reads as a hard cut
        float wc = max(1.0 - smoothstep(0.0, uSW, abs(vWY - uS1)), 1.0 - smoothstep(0.0, uSW, abs(vWY - uS2)));
        float lumC = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        vec3 lavado = mix(vec3(0.74, 0.52, 0.37) * (0.55 + 0.6 * lumC), diffuseColor.rgb, 0.55);
        diffuseColor.rgb = mix(diffuseColor.rgb, lavado, wc * wc * 0.6);`);
}

function parte(mod, geos, rango, dy) {
  const g = new THREE.Group();
  for (const { g: geo, mat: base } of geos) {
    const mat = prepararMaterial(base.clone(), base.userData.yref ?? mod.casa.yref ?? 0.6, rango);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = m.receiveShadow = true;
    const mn = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });
    mn.onBeforeCompile = sh => inyectarCorte(sh, rango, true);
    const md = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    md.onBeforeCompile = sh => inyectarCorte(sh, rango, true);
    m.customDepthMaterial = md;
    m.userData.matColor = mat; m.userData.matNormal = mn;
    g.add(m);
  }
  g.position.y = dy;
  return g;
}

let casaActual = null, claveActual = '', pedido = 0, altoCasa = 0.52;
function encuadrar() {
  // fit the whole house (height and ~0.85 x height width) with some air, keep the current orbit direction
  const t = Math.tan(THREE.MathUtils.degToRad(camara.fov / 2));
  const d = Math.max(altoCasa * 0.62 / t, altoCasa * 0.55 / (t * camara.aspect)) * 1.35;
  const dir = camara.position.clone().sub(controles.target).normalize();
  if (!isFinite(dir.x) || dir.lengthSq() < 0.5) dir.set(0.23, 0.3, 0.93).normalize();
  controles.target.set(0, altoCasa * 0.47, 0);
  camara.position.copy(controles.target).addScaledVector(dir, d);
  controles.maxDistance = d * 2.2; controles.minDistance = d * 0.35;
  controles.update();
}
async function construir(nT, nTr, nB) {
  const clave = `${nT}-${nTr}-${nB}`;
  if (clave === claveActual) return; claveActual = clave;
  const yo = ++pedido;
  $('#cargando3d')?.classList.remove('oculto');
  const [A, B, C] = await Promise.all([cargarModelo(nT), cargarModelo(nTr), cargarModelo(nB)]);
  if (yo !== pedido) return;
  const yBaseC = C.alto * C.casa.corte_base;                       // top of the base piece
  const yBaseB = B.alto * B.casa.corte_base, yTopB = B.alto * B.casa.corte_techo;
  const yTopA = A.alto * A.casa.corte_techo;
  const dyT = yBaseC - yBaseB, dyR = yTopB + dyT - yTopA;
  const H = (A.alto + B.alto + C.alto) / 3;
  const F = 0.007 * H;              // cross-fade half width
  const ANCHO = 0.11 * H, NUCLEO = F * 1.3, BANDA = 0.012 * H;
  const gA = geometriasLocales(A), gB = geometriasLocales(B), gC = geometriasLocales(C);
  const pA = todasPos(gA), pB = todasPos(gB), pC = todasPos(gC);
  // seam 1: base (C) top  <->  trunk (B) bottom
  const s1C = perfil(pC, yBaseC, BANDA), s1B = perfil(pB, yBaseB, BANDA);
  const t1 = s1C.map((v, k) => (v + s1B[k]) / 2);
  // seam 2: trunk (B) top  <->  roof (A) bottom
  const s2B = perfil(pB, yTopB, BANDA), s2A = perfil(pA, yTopA, BANDA);
  const t2 = s2B.map((v, k) => (v + s2A[k]) / 2);
  deformar(gC, yBaseC, s1C, t1, ANCHO, NUCLEO);
  deformar(gB, yBaseB, s1B, t1, ANCHO, NUCLEO);
  deformar(gB, yTopB, s2B, t2, ANCHO, NUCLEO);
  deformar(gA, yTopA, s2A, t2, ANCHO, NUCLEO);
  // colour: the coloured mask of both pieces meets at the same value on every seam, as a soft gradient
  const ANCHO_C = 0.16 * H;
  const m1 = (mascaraMedia(gC, yBaseC, BANDA) + mascaraMedia(gB, yBaseB, BANDA)) / 2;
  const m2 = (mascaraMedia(gB, yTopB, BANDA) + mascaraMedia(gA, yTopA, BANDA)) / 2;
  mezclarMascara(gC, yBaseC, m1, ANCHO_C, -1);
  mezclarMascara(gB, yBaseB, m1, ANCHO_C, +1);
  mezclarMascara(gB, yTopB, m2, ANCHO_C, -1);
  mezclarMascara(gA, yTopA, m2, ANCHO_C, +1);
  const seam1 = yBaseC, seam2 = yTopB + dyT;
  const costuras = { s1: seam1, s2: seam2, w: 0.09 * H };
  const g = new THREE.Group();
  g.add(parte(C, gC, { lo: -1e3, hi: seam1, f: F, ...costuras }, 0));
  g.add(parte(B, gB, { lo: seam1, hi: seam2, f: F, ...costuras }, dyT));
  g.add(parte(A, gA, { lo: seam2, hi: 1e3, f: F, ...costuras }, dyR));
  if (casaActual) casaActual.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.userData.matColor.dispose(); o.userData.matNormal.dispose(); o.customDepthMaterial.dispose(); } });
  if (casaActual) escena.remove(casaActual);
  casaActual = g; escena.add(g);
  altoCasa = yTopB + dyT + (A.alto - yTopA);
  encuadrar();
  $('#cargando3d')?.classList.add('oculto');
}

function actualizarPrevia() {
  const { techo, tronco, base } = estado;
  const alguno = techo || tronco || base;
  if (!alguno) return;
  construir(techo || alguno, tronco || alguno, base || alguno);
}

/* ---- the single canvas goes to whichever 3D area is visible ---- */
function contenedorLienzo() {
  if (pantallaActual === 'resultado') return $('#escenario');
  const escritorio = matchMedia('(min-width: 900px)').matches;
  if (!escritorio) return null;
  if (pantallaActual === 'piezas') return $('#previa-piezas');
  if (pantallaActual === 'color') return $('#previa-color');
  return null;
}
function colocarLienzo() {
  const c = contenedorLienzo();
  if (c && lienzo.parentElement !== c) c.prepend(lienzo);
  lienzo.style.display = c ? 'block' : 'none';
  if (pantallaActual === 'resultado' && estado.techo) construir(estado.techo, estado.tronco, estado.base);
  medir();
}
function medir() {
  const c = lienzo.parentElement; if (!c || lienzo.style.display === 'none') return;
  const r = c.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return;
  const pr = renderer.getPixelRatio();
  renderer.setSize(r.width, r.height, false); lienzo.style.width = r.width + 'px'; lienzo.style.height = r.height + 'px';
  camara.aspect = r.width / r.height; camara.updateProjectionMatrix(); if (casaActual) encuadrar();
  rt.setSize(r.width * pr, r.height * pr); rtN.setSize(r.width * pr, r.height * pr);
  post.uniforms.res.value.set(r.width * pr, r.height * pr);
}
addEventListener('resize', colocarLienzo);
new ResizeObserver(medir).observe(document.body);

const v = new THREE.Vector3();
function cuadro() {
  if (lienzo.style.display === 'none' || !casaActual) return;
  controles.update();
  uSol.value.copy(sol.position).normalize().transformDirection(camara.matrixWorldInverse);
  v.copy(controles.target).project(camara); post.uniforms.centro.value.set(v.x * .5 + .5, v.y * .5 + .5);
  post.uniforms.escala.value = 1.45 / camara.position.distanceTo(controles.target);
  renderer.setClearColor(PAPEL, 1);
  renderer.setRenderTarget(rt); renderer.render(escena, camara);
  suelo.visible = false;
  casaActual.traverse(o => { if (o.isMesh) o.material = o.userData.matNormal; });
  renderer.setRenderTarget(rtN); renderer.render(escena, camara);
  casaActual.traverse(o => { if (o.isMesh) o.material = o.userData.matColor; });
  suelo.visible = true;
  renderer.setRenderTarget(null); renderer.render(escenaPost, camPost);
}
renderer.setAnimationLoop(cuadro);

/* ---------------- carga inicial ---------------- */
(async () => {
  $('#carga').classList.add('visible');
  const barra = $('#progreso');
  const tareas = [];
  for (const c of catalogo.casas) for (const t of ['techo', 'tronco', 'base'])
    tareas.push(new Promise(res => { const im = new Image(); im.onload = im.onerror = res; im.src = bocetoDe(t, c.n); }));
  tareas.push(cargarModelo(1));
  let hechas = 0; const t0 = performance.now();
  await Promise.all(tareas.map(p => p.then(() => { hechas++; barra.style.width = (100 * hechas / tareas.length) + '%'; })));
  const resto = 1400 - (performance.now() - t0); if (resto > 0) await new Promise(r => setTimeout(r, resto));
  ir('inicio');
  elegirColor(colores[1].codigo, false); inColor.value = ''; inColor.classList.remove('ok');
  $$('path', abanico).forEach(p => p.classList.remove('sel')); estado.color = null;
})();

// test hooks
window.__coral = { estado, ir, construir, elegirColor, camara, controles, cuadro };
