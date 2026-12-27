import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { blocks, createTraveler, releaseRenderer } from "./stationMeshes.js";
import { lineColors } from "./stationWaypoints.js";

// This is a diagram of a subway ride. The platforms represent ordered stops,
// with no implied distance, geography, platform side or actual train speed.
const spacing=48;
const smooth=(x,a,b)=>T.MathUtils.smoothstep(x,a,b);
export function trainPose(frame,count) {
  const finished=frame.type==="alight";
  const i=finished ? count-1 : frame.index;
  const first=i===0,last=i===count-1;
  const p=finished ? 1 : frame.progress;
  const start=first ? .29 : .107,stop=last ? .71 : .893;
  const travel=smooth(p,start,stop);
  const open=1-smooth(p,start*.59,start*.94)+smooth(p,stop+(1-stop)*.06,stop+(1-stop)*.41);
  const entering=first ? 1-smooth(p,0,start*.56) : 0;
  const leaving=last ? smooth(p,stop+(1-stop)*.44,1) : 0;
  const focus=(first ? 1-smooth(p,start*.51,start*1.22) : 0)+
    (last ? smooth(p,stop-(1-stop)*.22,stop+(1-stop)*.49) : 0);
  return {distance:(i+travel)*spacing,open,entering,leaving,focus};
}

function train(parent,color) {
  const dark=0x17344a,silver=0xc1d1d2,glass=0x375467,white=0xfafcfa;
  const round=new RoundedBoxGeometry(1,1,1,2,.08);
  // Cars, train ends, window surrounds and door pockets stay in a batch.
  blocks(parent,round,box=>{
    for (const x of [0,-12.65,-25.3]) {
      box(dark,x,.65,0,11.95,.62,2.68);
      // Leave an actual open vestibule at the boarding door. Split the
      // body and bands so the pushchair enters without crossing a wall.
      function shell(tint,y,w,h,d) {
        if (x) return box(tint,x,y,0,w,h,d);
        const half=(w-1.66)/2;
        for (const side of [-1,1]) box(tint,side*(.83+half/2),y,0,half,h,d);
      }
      shell(white,2.42,12.36,3.08,3.15);
      if (!x) {
        box(white,0,3.68,0,2.14,.56,3.15);
        box(dark,0,.835,0,2.12,.35,3.15);
        box(0x7a9499,0,1.008,0,1.86,.12,3.38);
        box(0x3b5461,0,2.24,-1.43,2,2.5,.25);
        box(glass,0,2.51,-1.26,1.46,1.29,.17);
        for (const side of [-1,1]) {
          box(0x729396,side*.837,2.23,0,.12,2.4,3.2);
          box(0xffd34b,side*.73,2.22,.76,.053,2.31,.053);
        }
      }
      box(silver,x,4,0,11.96,.28,2.88);
      shell(color,1.34,12.4,.36,3.2);
      box(color,x,3.66,0,12.28,.12,3.16);
      shell(dark,2.63,11.98,1.37,3.2);
      for (const n of [-1,1]) {
        box(glass,x+n*3.42,4.2,0,2.42,.18,1.86);
        for(let j=-3;j<=3;j++)box(silver,x+n*3.42+j*.27,4.307,0,.12,.04,1.53);
        box(0x263841,x+n*4,.34,0,1.95,.57,2.87);
        box(glass,x+n*2,2.63,0,1.96,1.02,3.24);
        box(silver,x+n*2,2.63,0,.055,1.03,3.25);
      }
      for (const dx of [-4,0,4]) {
        if (x || dx) {
          box(silver,x+dx,2.21,1.609,1.83,2.55,.1);
          box(dark,x+dx,2.21,1.673,1.63,2.41,.06);
          box(0xffd34b,x+dx-.61,2.21,1.714,.055,2.2,.06);
        } else {
          for (const side of [-1,1]) box(silver,.866*side,2.21,1.61,.12,2.55,.1);
          box(silver,0,3.45,1.61,1.85,.10,.1);
        }
        box(0x66868c,x+dx,1.012,1.71,1.58,.12,.16);
        box(dx===0 ? 0x96edd6 : 0xe5d879,x+dx,3.53,1.6,.48,.075,.05);
      }
      box(dark,x-6.33,2.25,0,.44,2.43,2.72);
    }
    box(color,6.04,2.4,0,.55,2.92,3.1);
    box(dark,6.33,2.86,0,.16,1.77,2.98);
    box(glass,6.43,2.75,0,.09,1.14,2.55);
    box(0xffd561,6.44,3.53,0,.05,.18,1.21);
    box(0x244154,6.26,1.07,0,.32,.32,2.36);
    for(const z of [-1.05,1.05])box(0xfffbd0,6.37,1.71,z,.16,.29,.52);
  });
  const doors=[-1,1].map(side=>blocks(parent,new T.BoxGeometry(),box=>{
    for(const x of [0,-12.65,-25.3]) for(const dx of [-4,0,4]) {
      const cx=x+dx+side*.401;
      box(0xd4dfe0,cx,2.22,1.751,.779,2.45,.055);
      box(dark,cx,2.67,1.793,.60,1.14,.04);
      box(glass,cx,2.67,1.82,.48,1,.03);
      box(color,cx,1.34,1.8,.78,.36,.06);
    }
  }));
  return open=>doors.forEach((mesh,i)=>{mesh.position.x=(i ? 1 : -1)*open*.82;});
}

function platform(parent,color) {
  return blocks(parent,new T.BoxGeometry(),box=>{
    box(0x7e989a,0,.19,4.99,27,1.49,6);
    box(0xdfebe7,0,.94,4.99,27,.15,6);
    box(0xf5b82d,0,1.035,2.72,27,.05,.37);
    box(0xf8fcf7,0,1.04,2.15,27,.05,.16);
    box(color,0,.68,8,27,.19,.08);
    for (let x=-13;x<=13;x++) {
      box(0xb0c6c0,x,1.02,5.47,.02,.01,4.89);
      box(0xffdf6b,x,1.067,2.72,.9,.026,.23);
    }
    for (const x of [-10,9]) {
      for (const dx of [-1,1])box(0x475e62,x+dx,1.27,6.22,.16,.52,.7);
      box(0x729799,x,1.58,6.22,3.15,.19,.9);
      box(0x668487,x,1.94,6.64,3.15,.66,.15);
    }
    // Opposite platform and station furniture, kept clear of the rider.
    box(0x799499,0,.22,-4.92,27,1.42,6);
    box(0xd4e2df,0,.94,-4.92,27,.15,6);
    box(0xf2bc37,0,1.03,-2.6,27,.05,.39);
    for (const x of [-11,-5,1,7,13]) {
      box(0x91aaae,x,3.05,-5.61,.57,4.14,.57);
      box(color,x,3.25,-5.61,.61,.8,.61);
      box(0xf3fbf8,x,5.13,-5.61,4.83,.2,1.08);
    }
    box(0x435e68,0,5.42,-5.61,27,.38,1.72);
  });
}

export function createTrainScene(canvas,{section,fail}) {
  const scene=new T.Scene();
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,250);
  const sun=new T.DirectionalLight(0xfff9eb,1.72);
  sun.position.set(6,12,5);
  scene.add(new T.HemisphereLight(0xffffff,0xb7cacf,1.76),sun);
  const color=lineColors[section.line] || "#176d53";
  const moveDoors=train(scene,color);
  const {rider,step}=createTraveler(scene);
  const platforms=[platform(scene,color),platform(scene,color)];
  const track=blocks(scene,new T.BoxGeometry(),box=>{
    box(0x5e777a,0,-.37,0,120,.46,3.7);
    for (let x=-60;x<60;x++) box(0x879b9b,x,-.094,0,.32,.12,3.32);
    for (const z of [-1,1])box(0xb2c4c8,0,.02,z,120,.17,.21);
    box(0x536e73,0,-.72,0,120,.32,3.44);
    for (let x=-60;x<60;x+=6) {
      box(0x8fa6a5,x,-2.69,0,1.5,3.69,2.6);
      box(0xafc4bf,x,-4.41,0,2.25,.41,3.22);
    }
  });
  const grid=new T.GridHelper(180,90,0xb8cec6,0xb8cec6);
  grid.material.opacity=.32;
  grid.material.transparent=true;
  grid.position.y=-4.65;
  scene.add(grid);
  const count=section.stops.length-1;
  let width=0,height=0,focus=0;
  // Move in for the stroller and other travelers at the platform. The
  // wider train view returns smoothly as the service pulls away.
  function frameDoor() {
    if (!width || !height) return;
    const aspect=width/height;
    const half=T.MathUtils.lerp(Math.max(6.55,10.6/aspect),Math.max(4.25,5.45/aspect),focus);
    camera.left=-half*aspect;
    camera.right=half*aspect;
    camera.top=half;
    camera.bottom=-half;
    camera.position.set(18,16-4*focus,26);
    camera.lookAt(-1.05+1.05*focus,1.68+.43*focus,.45+2.08*focus);
    camera.updateProjectionMatrix();
  }
  function render() {
    if (width && height) renderer.render(scene,camera);
  }
  function drawWalk(frame) {
    const pose=trainPose(frame,count);
    const {distance,open,entering,leaving}=pose;
    if (focus!==pose.focus) {
      focus=pose.focus;
      frameDoor();
    }
    moveDoors(open);
    // Keep the camera with the train. The geometry repeats on exact
    // sleeper and platform intervals so seeking is deterministic.
    track.position.x=-(distance%6);
    grid.position.x=-(distance%2);
    platforms[0].position.x=-(distance%spacing);
    platforms[1].position.x=platforms[0].position.x+spacing;
    rider.visible=distance===0 || distance===count*spacing;
    rider.rotation.y=distance===0 ? Math.PI : .16;
    // Clear the entire pushchair or wheelchair before the doors slide shut.
    rider.position.set(0,1.07,.62+4.35*(entering+leaving));
    step(Math.sin((entering+leaving)*Math.PI*4),4.35*(leaving-entering));
    render();
    return distance/(count*spacing);
  }
  const resize=new ResizeObserver(()=>{
    width=canvas.clientWidth;
    height=canvas.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width,height,false);
    frameDoor();
    render();
  });
  resize.observe(canvas);
  canvas.addEventListener("webglcontextlost",fail);
  return {drawWalk,dispose(){
    resize.disconnect();
    canvas.removeEventListener("webglcontextlost",fail);
    scene.traverse(o=>{
      if (o.isInstancedMesh) o.dispose();
      o.geometry?.dispose();
      o.material?.dispose();
    });
    releaseRenderer(renderer);
  }};
}
