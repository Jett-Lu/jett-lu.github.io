import * as THREE from "./vendor/three/three.module.min.js";

// All gameplay coordinates remain in script.js's 400 x 600 plane. Height is
// presentation only: no camera, animation or particle writes to game state.
const PROFILES = {
  asteroids: { eye: [0, 1000, 0], target: [0, 0, 0], fov: 40, background: 0x030714, sky: 0x96b9ea, ground: 0x17162a, key: 0xffdbba, rim: 0x478cff, shadows: false },
  invaders: { eye: [0, 1000, 0], target: [0, 0, 0], fov: 38, background: 0x040917, sky: 0xa3c5ef, ground: 0x171b31, key: 0xffebce, rim: 0x667aff, shadows: false },
  brick: { eye: [0, 1000, 0], target: [0, 0, 0], fov: 38, background: 0x070d1c, sky: 0xc2d8f7, ground: 0x20243c, key: 0xffe1c1, rim: 0x3c91dc, shadows: true },
  snake: { eye: [0, 1000, 0], target: [0, 0, 0], fov: 35, background: 0x040e0c, sky: 0xc6e9d3, ground: 0x122a22, key: 0xffebc6, rim: 0x5dcca5, shadows: true }
};

export function createArcadePortal(canvas, kind) {
  const profile = PROFILES[kind];
  if (!profile) throw new Error(`Unknown arcade scene: ${kind}`);
  const panel = canvas.parentElement;
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: "low-power" });
  renderer.setPixelRatio(1);
  renderer.setSize(200, 300, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.shadowMap.enabled = profile.shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.className = "arcade-webgl";
  renderer.domElement.setAttribute("aria-hidden", "true");

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(profile.background);
  scene.fog = new THREE.Fog(profile.background, 1400, 2600);
  const camera = new THREE.PerspectiveCamera(profile.fov, 2 / 3, 1, 4500);
  // Align the grid with pixel centres at rest instead of splitting each
  // thin line across two pixels. Move the entire view, including the snake.
  if (kind === "snake") camera.setViewOffset(200, 300, -0.5, -0.5, 200, 300);
  // Screen-up is negative gameplay Y (world Z). An explicit up vector avoids
  // the lookAt singularity directly over the field and keeps the grid square.
  camera.up.set(0, 0, -1);
  const target = new THREE.Vector3(...profile.target);
  const eye = new THREE.Vector3(...profile.eye).normalize();
  camera.position.copy(eye); camera.lookAt(target); camera.updateMatrixWorld();
  // Fit the entire authoritative field (including raised geometry) with safe
  // margins for the HUD and wrapped ships. Never crop the board on mobile.
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  const corner = new THREE.Vector3();
  const tangent = Math.tan(THREE.MathUtils.degToRad(profile.fov / 2));
  const padding = kind === "asteroids" ? 26 : 8;
  let distance = 0;
  for (const x of [-200 - padding, 200 + padding]) for (const y of [-32, 28]) for (const z of [-300 - padding, 300 + padding]) {
    corner.set(x, y, z).sub(target);
    distance = Math.max(distance, Math.abs(corner.dot(right)) / (tangent * camera.aspect * 0.88) + corner.dot(eye),
      Math.abs(corner.dot(up)) / (tangent * 0.83) + corner.dot(eye));
  }
  const baseEye = eye.multiplyScalar(distance).add(target);
  // Eight pixels per cell keeps lines crisp and close to Brick Breaker's width.
  const snakeZoom = distance * tangent * 0.8 / 300;
  scene.add(new THREE.HemisphereLight(profile.sky, profile.ground, 1.65));
  const key = new THREE.DirectionalLight(profile.key, 2.7);
  key.position.set(-260, 500, -180); key.castShadow = profile.shadows;
  key.shadow.mapSize.set(512, 512);
  Object.assign(key.shadow.camera, { left: -440, right: 440, top: 440, bottom: -440, near: 1, far: 1200 });
  key.shadow.bias = -0.0007; key.shadow.normalBias = 1.5;
  scene.add(key);
  const rim = new THREE.DirectionalLight(profile.rim, 1.6);
  rim.position.set(250, 100, 260); scene.add(rim);

  const geometries = new Set(), materials = new Set();
  const geometry = g => { geometries.add(g); return g; };
  const material = m => { materials.add(m); return m; };
  const cube = geometry(new THREE.BoxGeometry(1, 1, 1));
  const paint = (color, extra = {}) => material(new THREE.MeshStandardMaterial({ color, roughness: 0.66, metalness: 0.12, flatShading: true, ...extra }));
  const unlit = color => material(new THREE.MeshBasicMaterial({ color, toneMapped: false }));
  const scratch = new THREE.Object3D(), colorScratch = new THREE.Color();
  const white = paint(0xbcd3e4), hull = paint(0x527d9d), dark = paint(0x111c2c), cyan = unlit(0x73e4ff);
  const glass = paint(0x135a83, { metalness: 0.5, roughness: 0.25, emissive: 0x063448 });
  let seed = 7421;
  const random = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; };
  function mesh(parent, geo, mat) {
    const object = new THREE.Mesh(geo, mat);
    object.castShadow = profile.shadows; object.receiveShadow = profile.shadows;
    parent.add(object); return object;
  }
  function box(parent, size, position, mat) {
    const object = mesh(parent, cube, mat);
    object.scale.set(...size); object.position.set(...position); return object;
  }
  function place(object, x, y, height = 0) { object.position.set(x - 200, height, y - 300); }
  function instances(mat, capacity, geo = cube) {
    const object = new THREE.InstancedMesh(geo, mat, capacity);
    object.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    object.frustumCulled = false; object.castShadow = profile.shadows; object.receiveShadow = profile.shadows;
    scene.add(object); return object;
  }
  function stamp(object, index, x, y, height, width, length, depth, angle = 0) {
    scratch.position.set(x - 200, height, y - 300);
    scratch.scale.set(width, depth, length); scratch.rotation.set(0, angle, 0);
    scratch.updateMatrix(); object.setMatrixAt(index, scratch.matrix);
  }
  function finish(object, count) { object.count = count; object.instanceMatrix.needsUpdate = true; }

  // Extruded chamfered footprints: bevels stay INSIDE the collision rectangle.
  function beveled(width, length, height, bevel = 2) {
    const inset = Math.min(1, bevel / 2);
    const x = width / 2 - inset, z = length / 2 - inset;
    const shape = new THREE.Shape();
    shape.moveTo(-x + bevel, -z); shape.lineTo(x - bevel, -z);
    shape.lineTo(x, -z + bevel); shape.lineTo(x, z - bevel);
    shape.lineTo(x - bevel, z); shape.lineTo(-x + bevel, z);
    shape.lineTo(-x, z - bevel); shape.lineTo(-x, -z + bevel); shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: height - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: inset, bevelSegments: 1, steps: 1 });
    geo.rotateX(-Math.PI / 2); geo.translate(0, bevel, 0);
    return geometry(geo);
  }

  // The silhouette is still the original 22 x 24 footprint. Wings, raised
  // cockpit, engine nacelles and exhaust are built in the horizontal plane.
  const wingGeo = geometry(new THREE.ConeGeometry(1, 1, 3));
  function ship() {
    const group = new THREE.Group();
    const body = mesh(group, beveled(7, 23, 4, 1), white); body.position.y = -1;
    box(group, [3.5, 3, 9], [0, 4, -1], glass);
    box(group, [1.8, 0.6, 4], [0, 5.7, -1], cyan);
    box(group, [1.2, 4, 6], [0, 3, 7], hull);
    box(group, [2, 0.6, 5], [0, 3.3, -8], hull);
    for (const side of [-1, 1]) {
      const wing = mesh(group, wingGeo, hull);
      wing.rotation.x = -Math.PI / 2; wing.rotation.z = side * 0.25;
      wing.scale.set(7, 15, 1.8); wing.position.set(side * 5, 0, 3);
      box(group, [3.1, 3.8, 13], [side * 7.5, 1, 5], white);
      box(group, [2.6, 3.2, 3], [side * 7.5, 1, 11], dark);
      box(group, [1.9, 2.2, 0.6], [side * 7.5, 1, 12.7], cyan);
      box(group, [1.1, 1.1, 5], [side * 9.5, 1, -3], dark);
    }
    const exhaust = new THREE.Group(); group.add(exhaust);
    const blue = unlit(0x176bd6);
    for (const side of [-1, 1]) {
      box(exhaust, [2.3, 1.9, 7], [side * 7.5, 1, 16], blue);
      box(exhaust, [1.2, 1.1, 4], [side * 7.5, 1, 14.5], cyan);
    }
    group.userData.exhaust = exhaust;
    scene.add(group); return group;
  }
  function animateShip(player, time) { player.userData.exhaust.scale.z = 1 + Math.sin(time * 12) * 0.12; }

  function stars() {
    const layers = [];
    for (let layer = 0; layer < 3; layer++) {
      const star = instances(unlit([0x486590, 0x90bde6, 0xf2fbff][layer]), 100);
      star.castShadow = false; star.receiveShadow = false;
      for (let i = 0; i < 100; i++) {
        const size = (i % 19 === 0 ? 4 : 2) + layer * 0.35;
        stamp(star, i, random() * 1350 - 475, random() * 1650 - 525, -120 - layer * 180 - random() * 160, size, size, size);
      }
      finish(star, 100); layers.push(star);
    }
    return time => layers.forEach((layer, i) => {
      layer.position.x = (Math.sin(time * 0.07) * 5 - viewpoint.x * 4) * (i + 1);
      layer.position.z = (Math.cos(time * 0.05) * 6 + viewpoint.y * 4) * (i + 1);
    });
  }

  function floor({ color, gridColor, cell = 40, top = 0, bottom = 600, inset = 0 }) {
    const length = bottom - top, center = (top + bottom) / 2 - 300, width = 400 - 2 * inset;
    const surfaceGeometry = geometry(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
    const surface = mesh(scene, surfaceGeometry, paint(color, { roughness: 1, metalness: 0 }));
    surface.scale.set(width, 1, length);
    surface.position.set(0, 0, center);
    surface.castShadow = false;
    if (kind === "snake") {
      // Filter the thin lines across a pixel so they stay continuous on tilt.
      const ink = material(new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, toneMapped: false,
        uniforms: { ink: { value: new THREE.Color(gridColor) } },
        vertexShader: `
          varying vec2 cellCoord;
          void main() {
            cellCoord = uv * vec2(20.0, 30.0);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          uniform vec3 ink;
          varying vec2 cellCoord;
          void main() {
            vec2 d = abs(fract(cellCoord + 0.5) - 0.5);
            vec2 pixel = fwidth(cellCoord);
            vec2 coverage = clamp((0.0375 - d) / pixel + 0.5, 0.0, 1.0);
            gl_FragColor = vec4(ink, max(coverage.x, coverage.y));
            #include <colorspace_fragment>
          }`
      }));
      const markings = mesh(scene, surfaceGeometry, ink);
      markings.scale.copy(surface.scale);
      markings.position.set(0, 0.5, center);
      markings.castShadow = false;
      return;
    }
    const grid = unlit(gridColor);
    grid.polygonOffset = true;
    grid.polygonOffsetFactor = -2;
    grid.polygonOffsetUnits = -2;
    // Brick Breaker's surface and markings are planes, with no side faces/lip.
    const lines = instances(grid, 64, surfaceGeometry); lines.castShadow = false;
    const gridHeight = 0.05;
    let n = 0;
    for (let x = inset; x <= 400 - inset; x += cell) stamp(lines, n++, x, center + 300, gridHeight, 3, length, 0.5);
    if (width % cell) stamp(lines, n++, 400 - inset, center + 300, gridHeight, 3, length, 0.5);
    for (let y = top; y <= bottom; y += cell) stamp(lines, n++, 200, y, gridHeight, width, 3, 0.5);
    finish(lines, n);
  }

  // A fixed fragment pool, emitted only on alive -> dead transitions within
  // the same round. It cannot change score, collisions or simulation timing.
  function fragments() {
    const pieces = instances(paint(0xffffff), 96);
    pieces.castShadow = false;
    const pool = Array.from({ length: 96 }, () => ({ life: 0, x: 0, y: 0, h: 0, vx: 0, vy: 0, vh: 0, color: 0 }));
    let cursor = 0;
    return {
      clear() { for (const p of pool) p.life = 0; finish(pieces, 0); },
      emit(x, y, color) {
        for (let i = 0; i < 6; i++) {
          const p = pool[cursor++ % pool.length], angle = i * Math.PI / 3;
          Object.assign(p, { life: 0.45, x, y, h: 12, vx: Math.cos(angle) * 38, vy: Math.sin(angle) * 38, vh: 40 + i * 5, color });
        }
      },
      update(dt) {
        let count = 0;
        for (const p of pool) {
          if (p.life <= 0) continue;
          p.life -= dt; if (p.life <= 0) continue;
          p.x += p.vx * dt; p.y += p.vy * dt; p.vh -= dt * 160; p.h = Math.max(2, p.h + p.vh * dt);
          const size = 4 * Math.min(1, p.life * 7);
          stamp(pieces, count, p.x, p.y, p.h, size, size, size, p.life * 7);
          pieces.setColorAt(count++, colorScratch.setHex(p.color));
        }
        finish(pieces, count); if (pieces.instanceColor) pieces.instanceColor.needsUpdate = true;
      }
    };
  }

  function buildAsteroids() {
    const animateStars = stars(), player = ship();
    const rockPaint = [paint(0xa4745e), paint(0x747891), paint(0x93868b)];
    const rockGeos = Array.from({ length: 3 }, (_, style) => {
      const geo = new THREE.IcosahedronGeometry(1, 1), positions = geo.attributes.position;
      for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
        // Coordinate-based noise keeps duplicated triangle vertices welded.
        const radius = 0.9 + 0.1 * Math.sin(x * 13 + style * 4) * Math.cos(y * 11 - z * 9);
        positions.setXYZ(i, x * radius, y * radius, z * radius);
      }
      geo.computeVertexNormals(); return geometry(geo);
    });
    const styles = new WeakMap(); let nextStyle = 0;
    const rocks = Array.from({ length: 8 }, (_, i) => mesh(scene, rockGeos[i % 3], rockPaint[i % 3]));
    const distantPaint = paint(0x1c283b);
    const distant = Array.from({ length: 11 }, (_, i) => {
      const rock = mesh(scene, rockGeos[i % 3], distantPaint);
      rock.position.set((random() - 0.5) * 1300, -240 - random() * 300, (random() - 0.5) * 1600);
      rock.scale.setScalar(10 + random() * 25); return rock;
    });
    // Large, dim silhouettes beyond the interactive plane establish the scale
    // of the surrounding belt, without placing false targets inside the arena.
    const horizonPaint = paint(0x1b253c, { roughness: 1, metalness: 0 });
    for (const [x, y, z, radius] of [[280, -280, -800, 145], [-320, -240, -720, 90]]) {
      const rock = mesh(scene, rockGeos[distant.length % 3], horizonPaint);
      rock.position.set(x, y, z); rock.scale.setScalar(radius); distant.push(rock);
    }
    const bolts = instances(cyan, 16); bolts.castShadow = false;
    const demo = [{ x: 77, y: 164, r: 33 }, { x: 320, y: 126, r: 25 }, { x: 302, y: 307, r: 43 }, { x: 80, y: 347, r: 38 }, { x: 308, y: 515, r: 30 }, { x: 70, y: 535, r: 28 }];
    return (state, preview, time) => {
      animateStars(time); animateShip(player, time);
      place(player, preview ? 200 : state.shipX, preview ? 453 : state.shipY, 0);
      player.rotation.y = preview ? 0 : -state.angle - Math.PI / 2;
      player.scale.setScalar(state.shipScale ?? 2.1);
      const items = preview ? demo : state.rocks;
      rocks.forEach((rock, i) => {
        const item = items[i]; rock.visible = Boolean(item); if (!item) return;
        if (!styles.has(item)) styles.set(item, nextStyle++);
        const style = styles.get(item);
        rock.geometry = rockGeos[style % 3]; rock.material = rockPaint[style % 3];
        // Idle drift is presentation-only; live rocks use exact collision coordinates.
        const driftX = preview ? Math.sin(time * 0.24 + i * 1.1) * 10 : 0;
        const driftY = preview ? Math.sin(time * 0.18 + i * 0.8) * 7 : 0;
        place(rock, item.x + driftX, item.y + driftY, 0); rock.scale.setScalar(item.r);
        rock.rotation.set(style + time * 0.13, style * 0.7 + time * 0.09, style * 0.2);
      });
      distant.forEach((rock, i) => { rock.rotation.y = i + time * 0.025; rock.rotation.x = i * 0.3; });
      let count = 0;
      if (!preview) for (const bullet of state.bullets) {
        if (bullet.dead || count === 16) continue;
        stamp(bolts, count++, bullet.x, bullet.y, 0, 3, 12, 3, -bullet.angle - Math.PI / 2);
      }
      finish(bolts, count);
    };
  }

  function voxelSprite(rows, mat, unit = 2) {
    const pixels = [];
    rows.forEach((row, y) => [...row].forEach((symbol, x) => { if (symbol === "X") pixels.push([x, y]); }));
    const object = new THREE.InstancedMesh(cube, mat, pixels.length);
    pixels.forEach(([x, y], i) => {
      scratch.position.set((x - 5) * unit, 0, (y - 3.5) * unit);
      scratch.scale.set(unit, 7, unit); scratch.rotation.set(0, 0, 0); scratch.updateMatrix(); object.setMatrixAt(i, scratch.matrix);
    });
    object.castShadow = true; object.receiveShadow = true;
    scene.add(object); return object;
  }
  function buildInvaders() {
    const animateStars = stars(), player = ship(), particles = fragments();
    const patterns = [
      ["..X.....X..", "...X...X...", "..XXXXXXX..", ".XX.XXX.XX.", "XXXXXXXXXXX", "X.XXXXXXX.X", "X.X.....X.X", "...XX.XX..."],
      ["...XXXXX...", ".XXXXXXXXX.", "XXXXXXXXXXX", "XXX..X..XXX", "XXXXXXXXXXX", "..XX...XX..", ".XX.XXX.XX.", "X.........X"]
    ];
    const colors = [0xff314b, 0xffcc1c, 0x59eb34, 0xa864ff], paints = colors.map(color => paint(color));
    const aliens = Array.from({ length: 20 }, (_, i) => voxelSprite(patterns[Math.floor(i / 5) % 2], paints[Math.floor(i / 5)]));
    const bolts = instances(cyan, 16); bolts.castShadow = false;
    const alive = new Uint8Array(20); let previousFormation, previousPreview;
    return (state, preview, time, dt, still) => {
      animateStars(time); animateShip(player, time);
      place(player, preview ? 200 : state.shipX, preview ? 535 : state.shipY, 14);
      player.scale.setScalar(state.shipScale ?? 1.8);
      const reset = previousFormation !== state.aliens || previousPreview !== preview;
      if (reset || still) particles.clear();
      // Move the whole idle formation together to preserve straight rows and spacing.
      const driftX = preview ? Math.sin(time * 0.3) * 12 : 0;
      const driftY = preview ? Math.sin(time * 0.2) * 3 : 0;
      aliens.forEach((alien, i) => {
        const item = state.aliens[i], row = Math.floor(i / 5), col = i % 5;
        const visible = preview || Boolean(item?.alive);
        if (!reset && !still && !preview && alive[i] && !visible && item) particles.emit(item.x, item.y, colors[row]);
        alive[i] = Number(visible); alien.visible = visible; if (!visible) return;
        place(alien, preview ? 70 + col * 65 + driftX : item.x, preview ? 152 + row * 51 + driftY : item.y, 14);
        alien.scale.setScalar(state.alienScale ?? 1.65);
      });
      let count = 0;
      if (!preview) for (const bullet of state.bullets) {
        if (bullet.dead || count === 16) continue;
        stamp(bolts, count++, bullet.x, bullet.y, 14, 3, 12, 3);
      }
      finish(bolts, count); particles.update(dt);
      previousFormation = state.aliens; previousPreview = preview;
    };
  }

  function buildBrick() {
    // Flat grid edges x=5/395 and y=53 meet the radius-7 ball at its
    // existing bounce limits (center x=12/388, y=60).
    floor({ color: 0x040b1b, gridColor: 0x14243a, cell: 40, top: 53, bottom: 600, inset: 5 });
    const colors = [0xff2157, 0xff9120, 0xffe323, 0x19daca, 0x536fff];
    const brickGeometry = beveled(32, 20, 16, 3);
    const blocks = colors.map(color => instances(paint(color), 9, brickGeometry));
    const glints = instances(unlit(0xfff6dc), 45);
    glints.castShadow = false;
    const paddle = new THREE.Group(); scene.add(paddle);
    mesh(paddle, beveled(80, 12, 12, 2), white);
    box(paddle, [64, 1, 3], [0, 12.2, 0], dark);
    for (const x of [-34, 34]) box(paddle, [6, 1, 8], [x, 12.8, 0], cyan);
    const ball = mesh(scene, geometry(new THREE.SphereGeometry(7, 12, 8)), paint(0xe4f7ff, { roughness: 0.22, metalness: 0.28 }));
    const particles = fragments(), alive = new Uint8Array(45);
    let previousBricks, previousPreview, previousScore;
    function updateBlocks(state, preview, reset, still) {
      let highlights = 0;
      for (let row = 0; row < 5; row++) {
        let count = 0;
        for (let col = 0; col < 9; col++) {
          const i = row * 9 + col, block = state.bricks[i], visible = preview || Boolean(block?.alive);
          if (!reset && !still && !preview && alive[i] && !visible && block) particles.emit(block.x + 10, block.y - 8, colors[row]);
          alive[i] = Number(visible); if (!visible) continue;
          const x = preview ? 38 + col * 40 : block.x + 10;
          const y = preview ? 145 + row * 30 : block.y - 8;
          stamp(blocks[row], count++, x, y, 0, 1, 1, 1);
          stamp(glints, highlights++, x - 10, y - 6, 16.4, 5, 2.5, 0.5);
        }
        finish(blocks[row], count);
      }
      finish(glints, highlights);
    }
    return (state, preview, time, dt, still) => {
      const reset = previousBricks !== state.bricks || previousPreview !== preview;
      if (reset || still) particles.clear();
      // Each destroyed brick increments the score. Resets replace the array.
      if (reset || state.score !== previousScore) updateBlocks(state, preview, reset, still);
      previousScore = state.score;
      place(paddle, preview ? 200 + Math.sin(time * 0.7) * 55 : state.paddleX + 40, 554, 0);
      place(ball, preview ? 235 + Math.sin(time * 0.7) * 45 : state.ballX, preview ? 397 + Math.cos(time * 0.7) * 45 : state.ballY, 7);
      particles.update(dt); previousBricks = state.bricks; previousPreview = preview;
    };
  }

  function buildSnake() {
    floor({ color: 0x03170d, gridColor: 0x104423, cell: 20 });
    const segments = instances(paint(0x91df19), 599, beveled(18, 18, 18, 2));
    for (let i = 0; i < 599; i++) segments.setColorAt(i, colorScratch.setHex(i % 3 === 0 ? 0xc1ed8d : i % 3 === 1 ? 0xe2f8ba : 0xffffff));
    const head = new THREE.Group(); scene.add(head);
    box(head, [18, 18, 18], [0, 9, 0], paint(0x9dde4e));
    const eyeWhite = paint(0xf3f7cf), pupil = unlit(0x102718);
    for (const z of [-5, 5]) {
      box(head, [7, 2, 7], [4, 18.7, z], eyeWhite);
      box(head, [3, 1, 3], [5, 20, z], pupil);
    }
    box(head, [0.7, 2, 9], [9.1, 5, 0], dark);
    const apple = new THREE.Group(); scene.add(apple);
    const red = paint(0xff1435), appleHighlight = paint(0xffafa1);
    box(apple, [14, 12, 14], [0, 8, 0], red);
    box(apple, [10, 16, 12], [0, 8, 0], red);
    box(apple, [4, 1, 4], [-3, 16.6, -3], appleHighlight);
    box(apple, [2.5, 5, 2.5], [1, 18, 0], paint(0x8e603b));
    const leaf = box(apple, [7, 2, 4], [5, 19, 0], paint(0x7fca43)); leaf.rotation.z = 0.3;
    const demoFood = { x: 15, y: 15 };
    const demo = Array.from({ length: 8 }, (_, i) => ({ x: 11 - i, y: 15 }));
    let lastHead;
    return (state, preview, time) => {
      const body = preview ? demo : state.body;
      // The controller creates a new head on every step and restart. Between
      // steps the entire play frame is identical, including its shadow map.
      if (lastHead === body[0] && !needsRedraw) {
        if (!preview) return false;
        apple.rotation.y = Math.sin(time * 0.7) * 0.12;
        return;
      }
      lastHead = body[0];
      // Match legacy Snake: show the new cell immediately on each game tick.
      for (let i = 0; i < body.length; i++) {
        const x = body[i].x * 20 + 10;
        const y = body[i].y * 20 + 10;
        if (i === 0) place(head, x, y, 0);
        else stamp(segments, i - 1, x, y, 0, 1, 1, 1);
      }
      finish(segments, Math.max(0, body.length - 1)); head.visible = body.length > 0;
      head.rotation.y = preview ? 0 : Math.atan2(-state.dirY, state.dirX);
      const food = preview ? demoFood : state.food;
      apple.visible = Boolean(food); if (food) place(apple, food.x * 20 + 10, food.y * 20 + 10, 0);
      apple.rotation.y = preview ? Math.sin(time * 0.7) * 0.12 : 0;
    };
  }

  const update = ({ asteroids: buildAsteroids, invaders: buildInvaders, brick: buildBrick, snake: buildSnake })[kind]();
  const hud = document.createElement("div"); hud.className = "arcade-hud";
  if (kind === "snake") hud.classList.add("snake-hud");
  const score = document.createElement("div"), best = document.createElement("div");
  hud.append(score, best); panel.append(renderer.domElement, hud); canvas.classList.add("arcade-fallback");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const pointer = new THREE.Vector2(), viewpoint = new THREE.Vector2();
  let available = true, disposed = false, inView = true, lastState, lastOptions;
  let needsRedraw = true, wasPaused = false, sceneTime = 0, lastTime = performance.now();
  function resetPointer() { pointer.set(0, 0); }
  function followPointer(event) {
    if (event.pointerType !== "mouse" || event.buttons || reducedMotion.matches || !lastOptions?.preview || !panel.classList.contains("active")) { resetPointer(); return; }
    const rect = panel.getBoundingClientRect();
    pointer.set(THREE.MathUtils.clamp((event.clientX - rect.left) / rect.width * 2 - 1, -1, 1), THREE.MathUtils.clamp(1 - (event.clientY - rect.top) / rect.height * 2, -1, 1));
  }
  function redraw() { needsRedraw = true; if (lastState && !disposed) render(lastState, lastOptions); }
  function visibilityChanged() { if (!document.hidden) redraw(); }
  function motionChanged() { resetPointer(); redraw(); }
  function releaseGPUResources() {
    scene.traverse(object => { if (object.isInstancedMesh) object.dispose(); });
    key.shadow.dispose(); key.shadow.map = null; key.shadow.mapPass = null;
    geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose());
  }
  function contextLost(event) {
    event.preventDefault(); available = false;
    // Remove the old context's disposal listeners while it is still lost.
    // CPU geometry survives; Three.js uploads it again after restoration.
    releaseGPUResources();
    panel.classList.remove("has-arcade-portal"); lastOptions?.onUnavailable?.();
  }
  function contextRestored() { if (disposed) return; available = true; redraw(); }
  function pageHidden(event) { if (!event.persisted) dispose(); }
  panel.addEventListener("pointermove", followPointer, { passive: true });
  panel.addEventListener("pointerleave", resetPointer);
  renderer.domElement.addEventListener("webglcontextlost", contextLost);
  renderer.domElement.addEventListener("webglcontextrestored", contextRestored);
  reducedMotion.addEventListener("change", motionChanged);
  document.addEventListener("visibilitychange", visibilityChanged);
  window.addEventListener("pagehide", pageHidden);
  const visibility = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; if (inView) redraw(); }); visibility.observe(panel);

  function render(state, options = {}) {
    if (disposed) return false;
    lastState = state; lastOptions = options;
    if (!available) return false;
    if (!inView || document.hidden) return true;
    const paused = !options.preview && Boolean(options.paused);
    if (paused && wasPaused && !needsRedraw) return true;
    const now = performance.now(), elapsed = Math.min((now - lastTime) / 1000, 0.05); lastTime = now;
    if (options.preview && panel.classList.contains("active") && !reducedMotion.matches) viewpoint.lerp(pointer, 1 - Math.exp(-9 * elapsed));
    else {
      resetPointer();
      if (reducedMotion.matches || !options.preview) viewpoint.set(0, 0);
      else viewpoint.lerp(pointer, 1 - Math.exp(-12 * elapsed));
    }
    // Finish the return exactly at neutral instead of retaining a tiny tilt.
    if (pointer.lengthSq() === 0 && viewpoint.lengthSq() < 0.000001) viewpoint.set(0, 0);
    camera.position.copy(baseEye);
    camera.position.x += viewpoint.x * distance * 0.16;
    camera.position.z -= viewpoint.y * distance * 0.16;
    camera.lookAt(target);
    if (kind === "snake") {
      // Reserve extra corner room only while the pointer tilts the board.
      const zoom = snakeZoom / (1 + 0.045 * viewpoint.lengthSq());
      if (camera.zoom !== zoom) {
        camera.zoom = zoom;
        camera.updateProjectionMatrix();
      }
    }
    if (!paused) sceneTime = reducedMotion.matches ? 0 : options.time || 0;
    if (update(state, Boolean(options.preview), sceneTime,
      paused || reducedMotion.matches ? 0 : elapsed, reducedMotion.matches) === false) {
      wasPaused = paused;
      return true;
    }
    const scoreText = `[ SCORE ${String(Math.floor(state.score)).padStart(5, "0")} ]`, bestText = `[ BEST  ${String(Math.floor(state.high)).padStart(5, "0")} ]`;
    if (score.textContent !== scoreText) score.textContent = scoreText;
    if (best.textContent !== bestText) best.textContent = bestText;
    renderer.render(scene, camera); panel.classList.add("has-arcade-portal"); wasPaused = paused; needsRedraw = false;
    return true;
  }
  function dispose() {
    if (disposed) return;
    disposed = true; available = false;
    visibility.disconnect(); panel.removeEventListener("pointermove", followPointer); panel.removeEventListener("pointerleave", resetPointer);
    reducedMotion.removeEventListener("change", motionChanged); document.removeEventListener("visibilitychange", visibilityChanged); window.removeEventListener("pagehide", pageHidden);
    renderer.domElement.removeEventListener("webglcontextlost", contextLost); renderer.domElement.removeEventListener("webglcontextrestored", contextRestored);
    releaseGPUResources();
    renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); hud.remove();
    panel.classList.remove("has-arcade-portal"); canvas.classList.remove("arcade-fallback"); lastState = lastOptions = undefined;
  }
  return { render, dispose, get visible() { return inView; }, get available() { return available; } };
}
