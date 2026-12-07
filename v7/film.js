/* =========================================================
   Renaissance Capital Management: the hero "film"
   A ~12s looping 3D render of our own mark, live in Three.js,
   seen through a few slow camera shots with hard cuts:
   - the R and the swoosh + bars, extruded from the real logo (assets/mark.svg)
   - the R in ivory crystal (as in the reverse logo); the swoosh in polished silver
   - a night-harbor sky behind (navy, with pale sodium light bands, from mood board 01)
   - a soft studio environment map for the reflections
   - a shot list: each shot = camera start/end + look-at start/end
   ========================================================= */

import * as THREE from "three";
import { SVGLoader } from "three/addons/loaders/SVGLoader.js";

const canvas = document.querySelector(".hero__canvas");

/* ---------- Renderer ---------- */
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
});

renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
// "Neutral" color correction keeps the sky's colors as we set them (ACES greyed them),
// while still taming the brightest glass highlights
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();

/* ---------- Studio light: a blurred "room" the shiny surfaces reflect ---------- */
/* Clear glass shows up through what it reflects. A bright, even room makes it look
   milky; product photographers shoot glass in a dark studio with a few long strip
   lights, which gives crisp white highlights and dark rims along the edges.
   So the "room" we reflect is a dark sphere with four glowing strips. */
function makeStudio() {
  const studio = new THREE.Scene();

  const walls = new THREE.Mesh(
    new THREE.SphereGeometry(50, 32, 16),
    new THREE.MeshBasicMaterial({ color: 0x3a4652, side: THREE.BackSide })
  );
  studio.add(walls);

  const strips = [
    // [x, y, z, width, height, brightness]
    [-30, 20, 25, 6, 40, 4],
    [32, 10, 20, 4, 36, 3],
    [0, 40, 0, 50, 6, 2.5],
    [-10, -5, -40, 30, 10, 1.5],
  ];
  for (const [x, y, z, w, h, brightness] of strips) {
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(brightness) })
    );
    strip.position.set(x, y, z);
    strip.lookAt(0, 0, 0);
    studio.add(strip);
  }
  return studio;
}

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(makeStudio(), 0.02).texture;

/* ---------- Backdrop: a night-harbor sky, navy, lighter toward the top left ---------- */
function makeBackdrop() {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d");

  const vertical = g.createLinearGradient(0, 0, 0, size);
  vertical.addColorStop(0, "#3d5a6e");
  vertical.addColorStop(0.55, "#1b3a52");
  vertical.addColorStop(1, "#0a2436");
  g.fillStyle = vertical;
  g.fillRect(0, 0, size, size);

  const glow = g.createRadialGradient(size * 0.32, size * 0.3, 0, size * 0.32, size * 0.3, size * 0.7);
  glow.addColorStop(0, "rgba(160, 182, 196, 0.6)");
  glow.addColorStop(1, "rgba(160, 182, 196, 0)");
  g.fillStyle = glow;
  g.fillRect(0, 0, size, size);

  // soft diagonal light bands: glass only looks like glass when you can see
  // something behind it bend, so give the refraction something to work on.
  // Pale sodium (#d1cea9), like the street light in the archival night photos.
  g.filter = "blur(18px)";
  const bands = [
    { x: 0.18, width: 0.05, alpha: 0.5 },
    { x: 0.5, width: 0.09, alpha: 0.3 },
    { x: 0.78, width: 0.04, alpha: 0.45 },
  ];
  for (const band of bands) {
    g.save();
    g.translate(size * band.x, size / 2);
    g.rotate(-0.35);
    g.fillStyle = `rgba(209, 206, 169, ${band.alpha})`;
    g.fillRect(-size * band.width / 2, -size, size * band.width, size * 2);
    g.restore();
  }
  // a darker band: refraction shows best where light meets dark
  g.save();
  g.translate(size * 0.64, size / 2);
  g.rotate(-0.35);
  g.fillStyle = "rgba(5, 18, 28, 0.55)";
  g.fillRect(-size * 0.06, -size, size * 0.12, size * 2);
  g.restore();
  g.filter = "none";

  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/* The sky is a real panel, not scene.background: glass in Three.js can only
   see (and bend) objects in the scene, never the flat background image.
   The panel is fixed to the camera, far behind the mark, and resized to fill the view. */
const backdrop = new THREE.Mesh(
  new THREE.PlaneGeometry(1, 1),
  new THREE.MeshBasicMaterial({
    map: makeBackdrop(),
    depthWrite: false,
  })
);
const BACKDROP_DISTANCE = 300;
backdrop.position.z = -BACKDROP_DISTANCE;

/* ---------- A key light from the top left for crisp edge highlights ---------- */
const key = new THREE.DirectionalLight(0xffffff, 1.6);
key.position.set(-20, 30, 25);
scene.add(key);

/* ---------- The mark: the R and the swoosh + bars, from assets/mark.svg ----------
   The SVG is 605 × 444 units; the film works in a world where the mark is 24 tall,
   so every piece is extruded in SVG units, then scaled down by SCALE and flipped
   (SVG's y runs down, Three.js's runs up). */
const SVG_W = 605;
const SVG_H = 444;
const SVG_X = 395;
const SVG_Y = 18;
const SCALE = 24 / SVG_H;

/* Liquid glass has no flat faces: a bevel rounds the front into a soft pillow.
   The bevel's inward offset keeps each outline the same size as the logo.
   The swoosh has thin tips, so its bevel is much smaller or the tips would fold over. */
const rExtrude = {
  depth: 90,
  bevelEnabled: true,
  bevelThickness: 22,
  bevelSize: 9,
  bevelOffset: -8.5,
  bevelSegments: 12,
  curveSegments: 6,
};

const swooshExtrude = {
  depth: 60,
  bevelEnabled: true,
  bevelThickness: 8,
  bevelSize: 2.5,
  bevelOffset: -2.2,
  bevelSegments: 8,
  curveSegments: 6,
};

function makeGeometry(shapes, settings) {
  const geometry = new THREE.ExtrudeGeometry(shapes, settings);
  // center the mark on the origin (and its depth on z = 0), then flip and scale to world units
  geometry.translate(-(SVG_X + SVG_W / 2), -(SVG_Y + SVG_H / 2), -settings.depth / 2);
  // flipping y and z together is a half turn, not a mirror, so the faces keep pointing outward
  geometry.scale(SCALE, -SCALE, -SCALE);
  return geometry;
}

/* Crystal for the R.
   - transmission: how much light passes through (the backdrop bends behind it)
   - roughness: frosts it, so the light inside spreads into a soft glow
   - ior + thickness: how strongly it bends (1.5 = window glass, 1.7 = heavy crystal)
   - clearcoat: a polished skin on top, for crisp edge highlights
   - dispersion: faint rainbow fringes at the edges, like a prism */
const glass = new THREE.MeshPhysicalMaterial({
  // ivory crystal, like the R in the reverse (navy background) logo: part see-through, part milky,
  // so it glows against the night sky instead of vanishing into it
  color: 0xf5f2e8,
  transmission: 0.85,
  roughness: 0.1,
  // keep this small: too much makes the glass sample from off screen, which turns it a flat grey
  thickness: 3,
  ior: 1.55,
  attenuationColor: new THREE.Color(0xf5f2e8),
  attenuationDistance: 40,
  dispersion: 3,
  specularIntensity: 1,
  envMapIntensity: 2.8,
  clearcoat: 1,
  clearcoatRoughness: 0,
});

/* Polished silver for the swoosh and bars, like the logo's grey */
const silver = new THREE.MeshPhysicalMaterial({
  color: 0xc9cbcd,
  metalness: 1,
  roughness: 0.18,
  envMapIntensity: 1.4,
  clearcoat: 0.6,
});

const mark = new THREE.Group();
scene.add(mark);

// load the two paths (#r and #swoosh) and extrude each with its own settings
new SVGLoader().load(new URL("assets/mark.svg", document.baseURI).href, (data) => {
  for (const path of data.paths) {
    const isR = path.userData.node.id === "r";
    const shapes = SVGLoader.createShapes(path);
    const geometry = makeGeometry(shapes, isR ? rExtrude : swooshExtrude);
    mark.add(new THREE.Mesh(geometry, isR ? glass : silver));
  }
});

/* ---------- Shot list ----------
   Each shot: how long it lasts, where the camera starts/ends (from/to),
   what it looks at (lookFrom/lookTo), and its lens (fov). Between shots: a hard cut.
   Landmarks in world units: the R's bowl ≈ (0, 6), the stem's top ≈ (-13, 11),
   the swoosh ≈ (-3, -3), the bars ≈ (-6, -8). */
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 500);
camera.add(backdrop);
scene.add(camera);

// stretch the sky panel so it exactly fills the camera's view at its distance
function fitBackdrop() {
  const height = 2 * BACKDROP_DISTANCE * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  backdrop.scale.set(height * camera.aspect, height, 1);
}

const shots = [
  {
    // 1. close-up from below (the original film's moves, unchanged)
    duration: 3.6,
    fov: 32,
    from: [9, 1, 21],
    to: [6, 2.5, 20],
    lookFrom: [-2, 9, 0],
    lookTo: [-3, 9.5, 0],
  },
  {
    // 2. pull back: the whole mark floats in the middle, turning slightly
    duration: 4,
    fov: 30,
    from: [18, 4, 98],
    to: [-12, 2, 92],
    lookFrom: [0, 0, 0],
    lookTo: [0, 0, 0],
  },
  {
    // 3. low close-up against the sky
    duration: 2.3,
    fov: 34,
    from: [-2, 2, 16],
    to: [-4, 3, 15],
    lookFrom: [-7, 11, 1],
    lookTo: [-8, 12, 1],
  },
  {
    // 4. looking down from above
    duration: 2.3,
    fov: 34,
    from: [4, 26, 16],
    to: [2, 25, 13],
    lookFrom: [-4, 10, 2],
    lookTo: [-4.5, 10, 2],
  },
];

const loopLength = shots.reduce((sum, shot) => sum + shot.duration, 0);

const easeInOut = (t) => 0.5 - Math.cos(Math.PI * t) / 2;
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// On tall screens, widen the lens so the same subject still fits across
function fovFor(base) {
  const aspect = camera.aspect;
  if (aspect >= 1.6) {
    return base;
  }
  const stretch = Math.pow(1.6 / aspect, 0.6);
  const half = Math.atan(Math.tan(THREE.MathUtils.degToRad(base / 2)) * stretch);
  return THREE.MathUtils.radToDeg(half * 2);
}

const stillParam = new URLSearchParams(location.search).get("still");
const still = stillParam ? stillParam.split(",").map(Number) : null;

function placeCamera(seconds) {
  let t = seconds % loopLength;
  let shot = shots[0];
  for (const s of shots) {
    if (t < s.duration) {
      shot = s;
      break;
    }
    t -= s.duration;
  }
  const p = easeInOut(t / shot.duration);

  // ?still=x,y,z,lookX,lookY,lookZ,fov places the camera by hand (used once to render the stats background)
  if (still) {
    shot = { fov: still[6], from: still.slice(0, 3), to: still.slice(0, 3), lookFrom: still.slice(3, 6), lookTo: still.slice(3, 6) };
  }

  // the mark sways slowly, so highlights and refractions slide across the rounded glass
  mark.rotation.y = Math.sin(seconds * 0.6) * 0.18;
  mark.rotation.x = Math.sin(seconds * 0.45) * 0.06;
  camera.position.set(...lerp3(shot.from, shot.to, p));
  camera.lookAt(...lerp3(shot.lookFrom, shot.lookTo, p));
  camera.fov = fovFor(shot.fov);
  camera.updateProjectionMatrix();
  fitBackdrop();
}

/* ---------- Size: match the canvas's CSS box ---------- */
function resize() {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
}

window.addEventListener("resize", resize);
resize();

/* ---------- Loop: only runs while the hero is on screen and the tab is visible ---------- */
// ?t=5 freezes the film at 5 seconds (used to check each shot)
const frozen = new URLSearchParams(location.search).get("t");
let visible = true;
let elapsed = 0;
let last = performance.now();

new IntersectionObserver((entries) => {
  visible = entries[0].isIntersecting;
}).observe(canvas);

function frame(now) {
  const delta = Math.min((now - last) / 1000, 0.1);
  last = now;
  if (visible && !document.hidden) {
    elapsed += delta;
    placeCamera(frozen !== null ? Number(frozen) : elapsed);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
