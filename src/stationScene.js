import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const height = 4.6;
const liftX = -2.6;
const doorX = 1.35;
const liftZ = 5.9;
const ink = 0x254953, teal = 0x08755e, cream = 0xfff9e5, stone = 0xb5c9c7, glass = 0x85dbbd;

// Batch repeated architectural details into a single draw call per moving part.
function blocks(parent, geometry, build) {
  const parts = [];
  build((color, x, y, z, w, h, d) => parts.push({ color, x, y, z, w, h, d }));
  const mesh = new T.InstancedMesh(geometry, new T.MeshLambertMaterial(), parts.length);
  const matrix = new T.Matrix4();
  parts.forEach(({ color, x, y, z, w, h, d }, i) => {
    mesh.setMatrixAt(i, matrix.makeScale(w, h, d).setPosition(x, y, z));
    mesh.setColorAt(i, new T.Color(color));
  });
  parent.add(mesh);
  return mesh;
}

function buildStation(scene) {
  const cube = new T.BoxGeometry();
  const lower = blocks(scene, cube, box => {
    box(0x62777b, 0, -.74, 0, 24, .32, 6);
    for (const s of [-1, 1]) {
      box(stone, 0, -.36, s * 5.4, 24, .56, 4.8);
      box(cream, 0, -.08, s * 5.4, 24, .16, 4.8);
      box(0xe8a520, 0, .013, s * 3.5, 24, .026, .15);
      for (const z of [.83, 2.17]) box(ink, 0, -.47, s*z, 24, .16, .1);
      for (let x = -11.5; x < 12; x++) {
        box(0x405861, x, -.55, s*1.5, .23, .1, 2.25);
        box(0xd4d8cd, x, .006, s*5.5, .021, .012, 4.5);
      }
      // Platform screen doors with clear openings and a Line 4 stripe.
      for (let x = -11.25; x < 12; x += 1.5) {
        box(0x768e92, x, .35, s*3.08, .095, .7, .12);
        box(stone, x, 1.6, s*3.08, .065, 1.9, .09);
      }
      box(ink, 0, 2.55, s*3.08, 24, .16, .13);
      box(0x1189ac, 0, .64, s*3.08, 24, .12, .13);
      for (const x of [-10, 0, 10]) {
        box(stone, x, height/2, s*4.35, .32, height, .32);
        box(0x1485a7, x, 2, s*4.35, .35, .38, .35);
      }
      for (let i = 0; i < 18; i++) {
        const y = height*(i+1)/18;
        box(0xe8e8d9, 4.5+i*.29, y-.15, s*5.9, .31, .3, 1.7);
        for (const edge of [-.82,.82]) box(ink, 4.5+i*.29, y+.35, s*5.9+edge, .3, 1, .075);
      }
    }
  });
  const upper = blocks(scene, cube, box => {
    box(stone, 0, height-.28, 0, 24, .36, 8.1);
    box(cream, 0, height-.06, 0, 24, .12, 8.1);
    for (const s of [-1,1]) {
      for (const [x,w] of [[-7.95,8.1],[1.5,5.6],[10.65,2.7]]) {
        box(stone, x, height-.25, s*5.65, w, .32, 3.2);
        box(cream, x, height-.05, s*5.65, w, .1, 3.2);
        box(ink, x, height+.8, s*7.2, w, .06, .07);
        for (let j = .1; j < w; j+=1) box(stone,x-w/2+j,height+.4,s*7.2,.055,.8,.055);
      }
      for (let i = 0; i < 5; i++) {
        const z = s*(.46+i*.77);
        box(0x91a8ae, 3, height+.45, z, 1.24, .9, .3);
        box(ink, 3, height+.95, z, 1.25, .1, .31);
        box(0x67edbc, 2.6, height+1.02, z, .24, .04, .21);
      }
    }
  });
  const trains = blocks(scene, cube, box => {
    for (const s of [-1,1]) {
      box(ink, 0, -.12, s*1.5, 23.8, .53, 2.35);
      box(0xe4eeee, 0, 1.42, s*1.5, 23.8, 2.82, 2.68);
      box(0xf7f9ee, 0, 2.89, s*1.5, 23.75, .17, 2.47);
      for (const x of [-8, -2, 4, 9]) box(stone, x, 3.03, s*1.5, 1.8,.14,1.35);
      for (const z of [s*.14,s*2.86]) {
        box(0x078bb9, 0,.54,z,23.8,.29,.05);
        for (let x = doorX-12; x < 12; x+=4) {
          box(0x91abb0, x, 1.32,z,1.48,2.5,.09);
          box(ink,x,1.32,z,.045,2.5,.12);
          for (const offset of [-.35,.35]) box(ink,x+offset,1.78,z,.52,.97,.12);
          if (x < 9) box(ink,x+2,1.78,z,2.04,1.02,.07);
        }
      }
    }
  });
  const door = blocks(scene, cube, box => {
    box(0xb2ed59, doorX,1.31,2.98,1.5,2.54,.06);
    for (const offset of [-.35,.35]) box(teal,doorX+offset,1.78,3.02,.53,1,.02);
    box(teal,doorX,1.31,3.02,.04,2.54,.02);
    box(0xb2ed59,doorX,.02,3.95,1.6,.04,1.6);
  });
  const lifts = [-1,1].map(s => {
    const shaft = blocks(scene,cube,box => {
      for (const dx of [-1.09,1.09]) for (const dz of [-1.09,1.09])
        box(0x28655c,liftX+dx,3.6,s*liftZ+dz,.14,7.2,.14);
      for (const y of [.08,height,7.18]) box(teal,liftX,y,s*liftZ,2.34,.16,2.34);
      box(0xb4f0d3,liftX,7.32,s*liftZ,2.55,.15,2.55);
    });
    const cabin = blocks(scene,cube,box => {
      box(glass,liftX,1.36,s*liftZ,1.94,2.44,1.94);
      for (const dx of [-.42,.42]) {
        box(teal,liftX+dx,1.2,s*(liftZ+.98),.78,2.05,.04);
        box(0xaef5c5,liftX+dx,1.46,s*(liftZ+1.01),.58,1.06,.03);
      }
      box(0xf0ffd4,liftX,2.42,s*(liftZ+.99),1.72,.09,.04);
    });
    return {s, shaft, cabin};
  });
  return {lower,upper,trains,door,lifts};
}

function fade(mesh, opacity) {
  mesh.visible = opacity > .01;
  const transparent = opacity < .99;
  mesh.material.opacity = opacity;
  if (mesh.material.transparent !== transparent) {
    mesh.material.transparent = transparent;
    mesh.material.depthWrite = !transparent;
    mesh.material.needsUpdate = true;
  }
}

export function createStationScene(canvas, label, pin, pause, fail, pick) {
  const renderer = new T.WebGLRenderer({canvas, alpha:true, antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  const scene = new T.Scene();
  scene.add(new T.HemisphereLight(0xffffff,0xb4cecb,2.12));
  const sun = new T.DirectionalLight(0xfff9e9,2.1);
  sun.position.set(4,10,5);
  scene.add(sun);
  const station = buildStation(scene);
  const grid = new T.GridHelper(90,60,0xbacfc9,0xbacfc9);
  grid.position.y = -1.1;
  grid.material.transparent = true;
  grid.material.opacity = .4;
  scene.add(grid);
  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = shadowCanvas.height = 128;
  const ctx = shadowCanvas.getContext("2d");
  const blur = ctx.createRadialGradient(64,64,5,64,64,64);
  blur.addColorStop(0,"#304e48"); blur.addColorStop(1,"#304e4800");
  ctx.fillStyle = blur; ctx.fillRect(0,0,128,128);
  const texture = new T.CanvasTexture(shadowCanvas);
  const shadow = new T.Mesh(new T.PlaneGeometry(36,24),new T.MeshBasicMaterial({map:texture,transparent:true,opacity:.45}));
  shadow.rotation.x = -Math.PI/2;
  shadow.position.y = -1;
  scene.add(shadow);

  const camera = new T.OrthographicCamera(-1,1,1,-1,.1,180);
  const controls = new OrbitControls(camera,canvas);
  controls.enablePan = false;
  controls.minZoom = .55;
  controls.maxZoom = 3;
  controls.minPolarAngle = .24;
  controls.maxPolarAngle = 1.51;
  let state, width, heightPx, manual = false;
  const point = new T.Vector3();
  function project(el, xyz) {
    if (!xyz) { el.hidden = true; return; }
    point.set(...xyz).project(camera);
    const x = (point.x+1)*width/2, y = (1-point.y)*heightPx/2;
    el.hidden = x < 0 || x > width || y < 0 || y > heightPx;
    el.style.left = x+"px";
    el.style.top = y+"px";
  }
  function draw() {
    if (!state || !width || !heightPx) return;
    renderer.render(scene,camera);
    const {side,position,step,floor,overview} = state;
    const s = side === "hansung" ? -1 : 1;
    const anchors = {
      door:[doorX,.18,3.96],
      lower:[liftX,.22,s*7.15],
      upper:[liftX,height+.15,s*7.15],
    };
    project(pin,position && anchors[position]);
    const lift = station.lifts.find(l => l.s === s);
    project(label,overview || side === "unknown" ? null :
      step === "arrive" ? [doorX,2.72,3.03] :
      [liftX, lift.cabin.position.y+2.62,s*6.95]);
  }
  function fit() {
    if (!state || !width || !heightPx) return;
    const {side,step,phase,overview,floor} = state;
    const all = overview || side === "unknown";
    const s = side === "hansung" ? -1 : 1;
    const rise = station.lifts.find(l => l.s === s).cabin.position.y;
    const arriving = step === "arrive";
    const transition = step === "find" && !floor ? 1-T.MathUtils.smoothstep(phase,0,.28) : 0;
    const aspect = width/heightPx;
    const span = all ? Math.max(22,30/aspect) : Math.max(heightPx < 300 ? 17 : 14, (arriving ? 17-phase*2 : 16-transition)/aspect);
    camera.left = -span*aspect/2; camera.right = -camera.left;
    camera.top = span/2; camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    if (!manual) {
      const targetX = arriving ? .2 : -1.85 + 2.05*transition;
      const targetY = 2.2 + rise*.48 + (heightPx < 300 ? 1.25 : 0);
      controls.target.set(all ? 0 : targetX, all ? 3 : targetY, all ? 0 : s*4.9);
      camera.position.set(-9*s,all ? 19 : 12,26*s).add(controls.target);
      controls.update();
    }
    draw();
  }
  const resize = new ResizeObserver(() => {
    width = canvas.clientWidth; heightPx = canvas.clientHeight;
    if (width && heightPx) renderer.setSize(width,heightPx,false);
    fit();
  });
  resize.observe(canvas);
  function interact() { manual = true; pause(); }
  controls.addEventListener("start", interact);
  controls.addEventListener("change", draw);
  canvas.addEventListener("webglcontextlost",fail);
  // Only deliberate taps on a model landmark should open the confirmation sheet.
  let start;
  function down(event) { start = event.isPrimary ? event : null; }
  function up(event) {
    if (!state || !start || Math.hypot(event.clientX-start.clientX,event.clientY-start.clientY)>6) return;
    const rect = canvas.getBoundingClientRect();
    const ray = new T.Raycaster();
    ray.setFromCamera({ x:2*(event.clientX-rect.left)/width-1, y:1-2*(event.clientY-rect.top)/heightPx },camera);
    const targets = station.lifts.flatMap(l => [l.cabin, l.shaft]);
    if (station.door.visible) targets.push(station.door);
    const hit = ray.intersectObjects(targets,false)[0];
    if (hit) pick(hit.object === station.door ? "door" : hit.point.y >= height ? "upper" : "lower");
  }
  canvas.addEventListener("pointerdown",down);
  canvas.addEventListener("pointerup",up);
  return {
    update(next) {
      if (next.view !== state?.view) { manual = false; camera.zoom = 1; }
      state = next;
      const {side,step,phase,floor,overview,outage} = next;
      const progress = T.MathUtils.smoothstep(phase,.1,.88);
      const all = overview || side === "unknown";
      const arriving = step === "arrive" && !overview;
      station.door.visible = arriving;
      fade(station.trains,overview ? 1 : arriving ? 1 : step === "find" && !floor ? Math.max(0,1-phase*4) : 0);
      const deck = step === "ride" ? .08+.92*T.MathUtils.smoothstep(phase,0,.4) : .08;
      fade(station.upper,floor === "B2" ? 0 : overview || floor === "B1" ? 1 : deck);
      fade(station.lower,floor === "B1" ? .13 : 1);
      for (const {s,shaft,cabin} of station.lifts) {
        const active = all || s === (side === "hansung" ? -1 : 1);
        fade(shaft,active ? 1 : .15);
        fade(cabin,active ? 1 : .15);
        cabin.position.y = height * (floor === "B1" ? 1 : step === "ride" && !floor && !overview && active && !outage ? progress : 0);
      }
      fit();
    },
    adjust(action) {
      interact();
      if (action === "left" || action === "right") {
        camera.position.sub(controls.target).applyAxisAngle(new T.Vector3(0,1,0),action === "left" ? -.32 : .32).add(controls.target);
      } else {
        camera.zoom = T.MathUtils.clamp(camera.zoom*action,controls.minZoom,controls.maxZoom);
        camera.updateProjectionMatrix();
      }
      controls.update();
      draw();
    },
    dispose() {
      resize.disconnect();
      canvas.removeEventListener("pointerdown",down);
      canvas.removeEventListener("pointerup",up);
      canvas.removeEventListener("webglcontextlost",fail);
      controls.dispose();
      scene.traverse(obj => {
        obj.geometry?.dispose();
        obj.material?.dispose();
        if (obj.isInstancedMesh) obj.dispose();
      });
      texture.dispose();
      renderer.dispose();
    },
  };
}
