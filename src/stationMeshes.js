import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { chosenTraveler, travelerType } from "./travelerChoice.js";

import { Line2 } from "three/addons/lines/Line2.js";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { LineGeometry } from "three/addons/lines/LineGeometry.js";

// Wrapping the next instruction can change the viewport mid-walk. Resizing
// a live WebGL drawing buffer can leave WebKit presenting transparent frames.
// Allocate it once per scene. CSS fills the stage and the camera and labels
// follow the actual visible size, including after rotation or a text reflow.
export function observeSceneSize(renderer,onSize,maxRatio=2) {
  const canvas=renderer.domElement;
  const view=canvas.ownerDocument.defaultView;
  let allocated=false;
  const observer=new view.ResizeObserver(()=>{
    const {clientWidth:width,clientHeight:height}=canvas;
    if (!width || !height) return;
    if (!allocated) {
      renderer.setDrawingBufferSize(width,height,Math.min(view.devicePixelRatio,maxRatio));
      allocated=true;
    }
    onSize(width,height);
  });
  observer.observe(canvas);
  return observer;
}

// Phones have a small pool of WebGL contexts. Disposing GPU resources
// alone leaves the context alive until the canvas is garbage collected.
// A still-mounted canvas can be reused when switching models.
export function releaseRenderer(renderer) {
  renderer.dispose();
  if (!renderer.domElement.isConnected && !renderer.getContext().isContextLost()) {
    renderer.forceContextLoss();
  }
}

// Batch repeated architectural details into a single draw call per moving part.
export function blocks(parent, geometry, build) {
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

// One local frame for every traveler. The cabin, platform and train use
// the same ground origin and +Z is always the direction of travel.
export function createTraveler(scene, selection = chosenTraveler()) {
  const type = travelerType(selection);
  const stroller = type === "stroller", seated = type === "wheelchair", luggage = type === "suitcase";
  const navy=0x17364a, tyre=0x233342, teal=0x00876f, gold=0xffca55, ivory=0xfff7e6;
  const coat=seated ? 0x138a80 : luggage ? 0x506ebc : stroller ? 0xe96a3a : 0xce4e42;
  const skin=seated ? 0xc88458 : luggage ? 0xdf9b66 : 0xffc291;
  const rider=new T.Group();
  rider.name="preview";
  rider.userData.traveler=type;
  scene.add(rider);

  const x=luggage ? -.16 : 0, z=stroller ? -.405 : seated ? -.09 : .04;
  const animated=[], angled=[], wheels=[];
  // Keep the assembly compact while leaving enough space to see the hands
  // on the push bar, the chair rims and the telescoping suitcase handle.
  const body=blocks(rider,new RoundedBoxGeometry(1,1,1,2,.19),add=>{
    let count=0;
    function box(...args) { add(...args); return count++; }
    function beam(color,x,y1,z1,y2,z2,width,depth=width) {
      const index=box(color,x,(y1+y2)/2,(z1+z2)/2,width,Math.hypot(y2-y1,z2-z1),depth);
      angled.push({index,angle:Math.atan2(z2-z1,y2-y1)});
      return index;
    }
    function joint(parts,y,z,amount) { animated.push({parts,y,z,amount}); }
    const drop=seated ? .23 : 0;
    box(coat,x,.91-drop,z,.49,.66,.37);
    box(ivory,x,1.18-drop,z+.13,.39,.12,.12);
    box(navy,x,1.475-drop,z-.045,.53,.52,.48);
    box(skin,x,1.445-drop,z+.103,.45,.41,.326);
    box(navy,x,1.625-drop,z+.19,.47,.095,.17);
    if (!stroller) {
      box(luggage ? navy : gold,x,1.704-drop,z,.56,.165,.55);
      box(luggage ? navy : gold,x,1.65-drop,z+.255,.53,.06,.285);
    } else {
      box(navy,x,1.735,z-.138,.27,.23,.26);
      box(gold,x,1.671,z-.145,.29,.066,.26);
    }
    for (const side of [-1,1]) {
      box(navy,x+.111*side,1.46-drop,z+.269,.046,.063,.021);
      box(skin,x+.244*side,1.434-drop,z,.068,.116,.082);
      const a=x+.30*side,b=x+.126*side;
      if (seated) {
        box(navy,b,.505,.187,.2,.20,.55);
        beam(navy,b,.50,.414,.17,.493,.184,.175);
        box(ivory,b,.155,.546,.195,.13,.277);
        const arm=beam(coat,a,.89,z,.74,-.229,.136);
        const sleeve=beam(coat,a,.74,-.229,.64,.035,.13);
        const hand=box(skin,side*.35,.642,.054,.116,.116,.125);
        joint([arm,sleeve,hand],.89,z,.42);
        continue;
      }
      const leg=box(navy,b,.375,z,.174,.588,.217);
      const shoe=box(ivory,b,.089,z+.044,.207,.14,.307);
      joint([leg,shoe],.61,z,.38*side);
      if (stroller) {
        beam(coat,a,1.095,z,.911,z+.198,.149);
        beam(coat,a,.911,z+.198,.918,.035,.144);
        box(skin,a,.919,.038,.129,.136,.133);
      } else {
        const fixed=luggage && side===1,handZ=fixed ? -.128 : z+.04;
        const arm=beam(coat,a,1.12,z,fixed ? .82 : .729,handZ,.158,.19);
        const hand=box(skin,fixed ? .242 : a,fixed ? .818 : .677,handZ,.145,.139,.146);
        if (!fixed) joint([arm,hand],1.1,z,-side*.46);
      }
    }
    if (stroller) {
      // Four wheel contacts, crossed frame braces and a folded canopy.
      for (const side of [-1,1]) {
        beam(tyre,side*.287,.911,.038,.145,.635,.051);
        beam(teal,side*.262,.15,.175,.658,.501,.068);
        beam(teal,side*.285,.428,.31,.683,.526,.058);
        box(tyre,side*.285,.58,.553,.052,.076,.44);
        box(gold,side*.272,.733,.285,.058,.254,.244);
        wheels.push([side*.335,.166,.166],[side*.315,.643,.118]);
      }
      box(tyre,0,.913,.035,.68,.071,.075);
      box(navy,0,.226,.395,.572,.121,.5);
      box(teal,0,.438,.461,.593,.235,.53);
      box(tyre,0,.262,.718,.403,.062,.118);
      box(teal,0,.633,.294,.548,.44,.13);
      box(ivory,0,.599,.55,.452,.195,.282);
      beam(gold,0,.631,.196,.925,.312,.644,.106);
      beam(gold,0,.925,.285,.92,.60,.654,.128);
      beam(gold,0,.925,.578,.833,.711,.643,.081);
      box(tyre,0,.596,.741,.598,.067,.069);
    } else if (seated) {
      box(navy,0,.42,.005,.613,.124,.665);
      box(navy,0,.669,-.313,.604,.561,.112);
      box(tyre,0,.08,.539,.472,.048,.324);
      for (const side of [-1,1]) {
        beam(teal,side*.26,.371,-.104,.112,.488,.062);
        box(teal,side*.25,.728,-.337,.061,.776,.067);
        box(tyre,side*.25,1.11,-.394,.082,.074,.188);
        wheels.push([side*.366,-.109,.365],[side*.262,.428,.104]);
      }
    } else if (luggage) {
      box(gold,.35,.335,-.114,.314,.52,.41);
      for (const side of [-1,1]) {
        box(navy,.31,.685,-.128+side*.084,.031,.253,.035);
        box(0xdb781e,.51,.33,-.114+side*.084,.022,.395,.023);
        wheels.push([.409,-.114+side*.119,.056]);
      }
      box(navy,.28,.811,-.128,.133,.059,.246);
      box(0xdb781e,.35,.448,.093,.239,.058,.02);
    } else {
      box(teal,0,.892,-.204,.422,.521,.232);
      box(gold,0,.878,-.334,.319,.214,.055);
    }
  });

  const pose=new T.Matrix4(), pivot=new T.Matrix4(), scale=new T.Vector3(), center=new T.Vector3();
  for (const {index,angle} of angled) {
    body.getMatrixAt(index,pose);
    scale.setFromMatrixScale(pose);
    center.setFromMatrixPosition(pose);
    body.setMatrixAt(index,pose.makeRotationX(angle).scale(scale).setPosition(center));
  }
  // Always animate from the rest pose. Scrubbing backwards must give exactly
  // the same stance as playing forwards, including the hand rims of the chair.
  const moving=animated.flatMap(({parts,y,z,amount})=>parts.map(index=>{
    const rest=new T.Matrix4();
    body.getMatrixAt(index,rest);
    return {index,rest,y,z,amount};
  }));
  body.frustumCulled=false;
  if (wheels.length) {
    const round=new T.CylinderGeometry(1,1,1,24).rotateZ(Math.PI/2);
    const tyres=blocks(rider,round,add=>{
      for (const [x,z,r] of wheels) {
        const big=r>.3;
        const width=big ? .071 : .082;
        if (!big) add(tyre,x,r,z,width,r,r);
        const hub=r*(big ? .16 : .49);
        add(big ? teal : ivory,x,r,z,width+.012,hub,hub);
        add(navy,x,r,z,width+.022,r*.09,r*.09);
      }
    });
    tyres.name="wheels";
  }
  let spokes;
  if (seated) {
    function rims(color,radius,thickness,x) {
      blocks(rider,new T.TorusGeometry(radius,thickness,8,40).rotateY(Math.PI/2),add=>{
        for (const side of [-1,1]) add(color,side*x,.365,-.109,1,1,1);
      });
    }
    rims(tyre,.339,.026,.366);
    rims(0xc4d9dd,.288,.014,.399);
    spokes=new T.Group();
    spokes.position.set(0,.365,-.109);
    rider.add(spokes);
    const bars=blocks(spokes,new T.BoxGeometry(),add=>{
      for (const side of [-1,1]) for (let i=0;i<6;i++) add(0x7398a8,side*.366,0,0,.024,.66,.013);
    });
    for (let i=0;i<bars.count;i++) {
      bars.getMatrixAt(i,pose);
      bars.setMatrixAt(i,pose.premultiply(pivot.makeRotationX(i*Math.PI/6)));
    }
  }
  function step(stride,distance=0) {
    for (const {index,rest,y,z,amount} of moving) {
      pose.makeRotationX(amount*stride).multiply(pivot.makeTranslation(0,-y,-z));
      pose.premultiply(pivot.makeTranslation(0,y,z));
      body.setMatrixAt(index,pose.multiply(rest));
    }
    body.instanceMatrix.needsUpdate=true;
    if (spokes) spokes.rotation.x=distance/.365;
  }
  return {rider,step,rolling:wheels.length>0};
}

const ink = 0x254953, teal = 0x08755e, glass = 0x85dbbd;

// Each car uses local coordinates with the doorway facing +Z. Mirroring the
// entire lift keeps the rider, sill and doors together on either platform.
export function buildLift(parent, cube, x, z, s, height) {
  const root = new T.Group(), cabin = new T.Group();
  root.position.set(x,0,z);
  root.rotation.y = s === 1 ? 0 : Math.PI;
  parent.add(root);
  root.add(cabin);
  const shaft = blocks(root,cube,box => {
    const top = height+2.7;
    for (const dx of [-1.12,1.12]) for (const dz of [-1.12,1.12])
      box(0x28655c,dx,top/2,dz,.12,top,.12);
    // Open perimeter beams leave the full center of the shaft clear.
    for (const dx of [-1.12,1.12]) {
      box(teal,dx,height-.10,0,.15,.20,2.35);
      box(teal,dx,top+.01,0,.18,.16,2.4);
    }
    for (const dz of [-1.12,1.12]) box(teal,0,top+.01,dz,2.07,.16,.18);
    for (const y of [0,height]) {
      box(0x91b3ac,0,y+.019,1.11,1.97,.038,.24);
      box(teal,0,y+2.41,1.12,2.08,.15,.14);
      for (const side of [-1,1]) box(0x7ab6a6,side*.992,y+1.18,1.128,.12,2.30,.106);
      box(ink,.99,y+1.26,1.194,.104,.23,.032);
      box(0xffe48b,.99,y+1.29,1.215,.056,.059,.015);
    }
  });
  // The landing doors stay on their own floor when the cabin departs.
  // Animate all four glass leaves together in one instanced draw.
  const landings = blocks(root,cube,box => {
    for (const y of [0,height]) for (const side of [-1,1])
      box(0x61aa9c,side*.47,y+1.18,1.066,.91,2.28,.036);
  });
  const leaf = new T.Matrix4();
  let lowerDoor, upperDoor;
  function slideLanding(index,y,open) {
    const width = .91-.58*open;
    for (const side of [-1,1]) {
      const x = side*(.47+.29*open);
      landings.setMatrixAt(index++,leaf.makeScale(width,2.28,.036).setPosition(x,y+1.18,1.066));
    }
    landings.instanceMatrix.needsUpdate = true;
  }
  const body = blocks(cabin,cube,box => {
    box(teal,0,-.048,0,1.99,.15,1.96);
    box(0xe5f5e8,0,.036,0,1.95,.018,1.94);
    box(teal,0,.86,-.88,1.91,.055,.055);
    for (const side of [-1,1]) {
      box(teal,side*.96,1.18,-.93,.08,2.3,.11);
      box(teal,side*.96,1.18,.95,.08,2.3,.09);
      box(teal,side*.96,2.33,0,.09,.13,1.97);
      box(teal,side*.95,.21,0,.08,.32,1.92);
      box(0x409c83,side*.78,1.17,.825,.37,2.22,.075);
    }
    box(teal,0,2.33,.94,1.84,.14,.10);
    box(0xf6ffdd,0,2.33,1.0,1.45,.065,.025);
    box(ink,.77,1.27,.88,.115,.27,.03);
    box(0xffde78,.77,1.32,.9,.06,.06,.02);
  });
  const sides = blocks(cabin,cube,box => {
    box(glass,0,1.18,-.94,1.94,2.27,.07);
    for (const side of [-1,1]) box(glass,side*.95,1.32,0,.02,1.90,1.75);
    box(glass,0,2.34,0,1.8,.025,1.76);
  });
  const doors = [-1,1].map(side => {
    const panel = new T.Group();
    cabin.add(panel);
    const trim = blocks(panel,cube,box => {
      box(teal,0,.16,.934,.57,.22,.06);
      box(teal,0,2.19,.934,.57,.10,.06);
      box(teal,-side*.273,1.205,.934,.025,1.87,.06);
      box(teal,side*.262,1.205,.934,.046,1.87,.06);
    });
    const pane = blocks(panel,cube,box => box(glass,-side*.01,1.205,.934,.496,1.87,.025));
    return {panel, side, trim, pane};
  });
  const solid = [shaft,body,...doors.map(d => d.trim)];
  const windows = [sides,...doors.map(d => d.pane)];
  for (const mesh of windows) fade(mesh,.23);
  fade(landings,.36);
  let active = true;
  function setPose({rise,door}, visible = true) {
    cabin.position.y = height*rise;
    for (const {panel,side} of doors) panel.position.x = side*(.29+.585*door);
    const lower = rise === 0 ? door : 0;
    const upper = rise === 1 ? door : 0;
    if (lowerDoor !== lower) slideLanding(0,0,lower);
    if (upperDoor !== upper) slideLanding(2,height,upper);
    lowerDoor = lower;
    upperDoor = upper;
    if (active !== visible) {
      active = visible;
      for (const mesh of solid) fade(mesh,active ? 1 : .15);
      for (const mesh of windows) fade(mesh,active ? .23 : .04);
      fade(landings,active ? .36 : .05);
    }
  }
  setPose({rise:0,door:0});
  return {root,s,shaft,cabin,landings,setPose,height};
}

export function fade(mesh, opacity) {
  mesh.visible = opacity > .01;
  fadeMaterial(mesh.material,opacity);
}

export function fadeMaterial(material, opacity) {
  const transparent = opacity < .99;
  material.opacity = opacity;
  if (material.transparent !== transparent) {
    material.transparent = transparent;
    material.depthWrite = !transparent;
    material.needsUpdate = true;
  }
}

// Shared centerline for the solid outline and the dotted, depth-tested path.
export function trailMaterials() {
  return [
    new LineMaterial({color:0xffffff, linewidth:10, depthWrite:false}),
    new LineMaterial({color:0x00604e, linewidth:7, depthWrite:false}),
    new LineMaterial({color:0xc5ff65, linewidth:3.5, depthWrite:false, dashed:true, dashSize:.25, gapSize:.44}),
  ];
}

export function trailLine(points,strokes) {
  const geometry = new LineGeometry().setPositions(points.flatMap(p => p.toArray()));
  const group = new T.Group();
  strokes.forEach((material,i) => {
    const layer = new Line2(geometry,material);
    layer.renderOrder = i+1;
    if (i === 0) layer.computeLineDistances();
    group.add(layer);
  });
  return group;
}
