import assert from "node:assert/strict";
import test from "node:test";
import * as T from "three";
import { createTraveler } from "./stationMeshes.js";
import { chooseTraveler, chosenTraveler, subscribeTraveler, travelerStorageKey, travelerTypes } from "./travelerChoice.js";

test("stroller is the default and an invalid or inaccessible preference cannot break the guide",async t=>{
  assert.equal(chosenTraveler(),"stroller");
  assert.equal(createTraveler(new T.Group()).rider.userData.traveler,"stroller");
  assert.equal(createTraveler(new T.Group(),"not-a-model").rider.userData.traveler,"stroller");
  const before=globalThis.window;
  t.after(()=>{
    if (before===undefined) delete globalThis.window;
    else globalThis.window=before;
    chooseTraveler("stroller");
  });
  const storage=new Map();
  globalThis.window={localStorage:{
    getItem:key=>storage.get(key),
    setItem:(key,value)=>storage.set(key,value),
  }};
  const updates=[];
  const remove=subscribeTraveler(()=>updates.push(chosenTraveler()));
  chooseTraveler("wheelchair");
  chooseTraveler("wheelchair");
  assert.equal(storage.get(travelerStorageKey),"wheelchair");
  assert.equal((await import("./travelerChoice.js?reload")).chosenTraveler(),"wheelchair");
  assert.equal(createTraveler(new T.Group()).rider.userData.traveler,"wheelchair");
  storage.set(travelerStorageKey,"unknown");
  assert.equal((await import("./travelerChoice.js?invalid")).chosenTraveler(),"stroller");
  globalThis.window={get localStorage(){ throw new Error("Storage disabled"); }};
  assert.equal((await import("./travelerChoice.js?private")).chosenTraveler(),"stroller");
  chooseTraveler("suitcase");
  assert.equal(createTraveler(new T.Group()).rider.userData.traveler,"suitcase");
  remove();
  chooseTraveler(null);
  assert.equal(chosenTraveler(),"stroller");
  assert.deepEqual(updates,["wheelchair","suitcase"]);
});

test("all traveler poses fit the lift, keep wheels grounded and return to the same frame on seek",()=>{
  assert.deepEqual(travelerTypes,["stroller","wheelchair","suitcase","walking"]);
  for (const type of travelerTypes) {
    const scene=new T.Group();
    const {rider,step,rolling}=createTraveler(scene,type);
    assert.equal(scene.getObjectByName("preview"),rider);
    assert.equal(rider.userData.traveler,type);
    assert.equal(rolling,type!=="walking");
    const body=rider.children[0],wheels=rider.getObjectByName("wheels");
    assert.equal(Boolean(wheels),rolling);
    const rest=body.instanceMatrix.array.slice();
    for (const stride of [-1,-.5,0,.5,1]) {
      step(stride,3+stride);
      // Measure each instance in world space. Rotating one combined box
      // for the wheel spokes would count its empty corners as geometry.
      const bounds=new T.Box3(),matrix=new T.Matrix4();
      rider.updateMatrixWorld(true);
      rider.traverse(child=>{
        if (!child.isInstancedMesh) return;
        child.geometry.computeBoundingBox();
        child.computeBoundingBox();
        for (let i=0;i<child.count;i++) {
          child.getMatrixAt(i,matrix);
          bounds.union(child.geometry.boundingBox.clone().applyMatrix4(matrix.premultiply(child.matrixWorld)));
        }
      });
      const {min,max}=bounds;
      const note=type+" "+stride+" "+JSON.stringify([min,max]);
      assert.ok(min.x>=-.56 && max.x<=.56 && min.z>=-.85 && max.z<=.85,note);
      assert.ok(min.y>=-.015 && max.y<2 && max.y>1.4,note);
      if (rolling) assert.ok(Math.abs(new T.Box3().setFromObject(wheels).min.y)<.00001,note);
      if (stride) assert.notDeepEqual(body.instanceMatrix.array,rest);
    }
    step(0,0);
    assert.deepEqual(body.instanceMatrix.array,rest);
  }
});
