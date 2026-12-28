import assert from "node:assert/strict";
import test from "node:test";
import { endpointCases, transferCases } from "../qa/journeyCases.js";
import { buildJourney, refreshedTripData, stationReports, updateReport } from "./journeyModel.js";
import { trainPose } from "./journeyTrainScene.js";
import { arrivalPaths } from "./arrivalPaths.js";
import { stationPlans } from "./stationPlans.js";
import { roomFrame } from "./roomRoutes.js";
import { stationElevators } from "./stationGuides.js";
import en from "./i18n/en.js";
import ko from "./i18n/ko.js";

const ddp="동대문역사문화공원";
const leg=(line,...stops)=>({mode:"SUBWAY",route:line+"호선",stops,
  start:{name:stops[0]},end:{name:stops.at(-1)}});
const trip=(...legs)=>({route:{legs}});
const line4=leg(4,"혜화역","동대문",ddp+"(DDP)");
const change=trip(line4,{mode:"WALK"},leg(5,ddp,"청구"));
const direct=trip(leg(2,"뚝섬","성수"));
const report=(station,line,id,operating)=>{
  const car=stationElevators(station).records.find(r=>r.line===line && r.id===id);
  return {line,location:car.place,section:car.levels,operating};
};

test("one itinerary covers entrance, train stops, an island transfer and the chosen exit",()=>{
  const sections=buildJourney(change,{departure:"3",arrival:"3"});
  assert.deepEqual(sections.map(s=>s.kind),["departure","ride","transfer","ride","arrival"]);
  const [start,ride,transfer,,end]=sections;
  assert.equal(start.exit,"3");
  assert.equal(start.route.board.sign.door,"3-4");
  assert.deepEqual(ride.stops,["혜화","동대문",ddp]);
  assert.deepEqual(ride.timeline.steps.map(s=>s.to),["동대문",ddp,ddp]);
  assert.deepEqual(transfer.timeline.steps.map(s=>s.type),["platform","lift","approach","arrived"]);
  assert.equal(transfer.route.from,"B3");
  assert.equal(transfer.route.to,"B5");
  assert.ok(transfer.route.mapOnly && !transfer.confirmed);
  assert.ok(!transfer.route.gate && !transfer.route.reader);
  assert.equal(transfer.maps.length,2);
  assert.equal(end.exit,"3");
  // Cheonggu's Line 5 directions are filed under Line 6. Keep the
  // mapped walk, without presenting a door on the wrong line.
  assert.equal(end.route.from,"B4");
  assert.equal(end.route.lift.sign,undefined);
  assert.equal(end.alightSign,undefined);
  assert.deepEqual(end.timeline.steps.filter(s=>s.type==="lift").map(s=>s.to),["B3","B1","1F"]);
  assert.equal(end.route.gate.floor,"B1");
});

test("direct and multi-transfer trips keep the boarding and alighting platforms separate",()=>{
  const [start,ride,end]=buildJourney(direct,{}, {성수:{facilities:[
    report("성수","2","내부#1",true),report("성수","2","내부#2",true)]}});
  assert.equal(ride.kind,"ride");
  assert.equal(start.route.board.sign.door,"7-1");
  assert.equal(end.route.lift.sign.door,"4-4");
  assert.equal(end.exit,"4");
  assert.equal(end.route.gate.floor,"2F");
  const sections=buildJourney(trip(line4,leg(5,ddp,"청구"),leg(6,"청구","신당","동묘앞")));
  assert.deepEqual(sections.map(s=>s.kind),["departure","ride","transfer","ride","transfer","ride","arrival"]);
  assert.equal(sections[4].route.transfer.lift.id,"3");
  assert.equal(sections[4].route.board.direction,"신당");
  assert.equal(sections[4].alightSign,undefined);
  assert.equal(sections[6].issue,"journey.unmapped");
});

test("an unverified door never replaces a known walk or becomes a train cue",()=>{
  const left=report("성수","2","내부#1",true);
  const right=report("성수","2","내부#2",true);
  const mismatch={...right,name:"성수 내부#2",location:"건대입구 방면5-1"};
  for (const facilities of [[],[left],[left,mismatch],[left,{...right,operating:null}]]) {
    const end=buildJourney(direct,{}, {성수:{facilities}}).at(-1);
    assert.equal(end.route.gate.floor,"2F");
    assert.equal(end.exit,"4");
    assert.equal(end.alightSign,undefined);
    assert.equal(end.route.lift.sign,undefined);
  }
});

test("unverified changes never turn into a through walk or authorize the opposite platform",()=>{
  const cases=[
    [line4,leg(2,ddp,"신당","상왕십리","왕십리","한양대","뚝섬","성수"),"transferGap.ddp4"],
    [leg(5,"행당","왕십리"),leg(2,"왕십리","한양대"),"transferGap.wangsimni"],
    [leg(2,"잠실나루","잠실"),leg(8,"잠실","석촌"),"transferGap.jamsil"],
    [leg(2,"성수","뚝섬"),leg(2,"뚝섬","한양대"),"journey.changeUnknown"],
    [leg(4,"혜화","동대문"),leg(9,"동대문","미상"),"journey.unmapped"],
  ];
  for (const [a,b,issue] of cases) {
    const sections=buildJourney(trip(a,b));
    assert.equal(sections[2].issue,issue);
    assert.ok(en[issue] && ko[issue]);
    assert.ok(!sections[2].route && !sections[2].timeline);
    assert.equal(sections[3].kind,"ride");
  }
  assert.equal(buildJourney(trip(leg(2,"왕십리","한양대"))).at(-1).issue,"journey.sideUnknown");
  assert.equal(buildJourney(trip(leg(2,"뚝섬","한양대"))).at(-1).route.lift.id,"내부#1");
});

test("arrival and transfer door hints belong to the signed elevator on that leg",()=>{
  const visit=(a,prev,station,b,next)=>buildJourney(trip(leg(a,prev,station),leg(b,station,next)))[2];
  const toward5=visit(2,"한양대","왕십리",5,"행당");
  assert.equal(toward5.alightSign,undefined);
  assert.equal(toward5.route.board.sign.door,"3-3");
  const toward2=buildJourney(trip(leg(5,"행당","왕십리"),leg(2,"왕십리","상왕십리")),{}, {
    왕십리:{facilities:[report("왕십리","5","3",true)]},
  })[2];
  assert.equal(toward2.alightSign.door,"6-2");
  assert.equal(toward2.route.board.sign,undefined);
  const from6=visit(6,"신당","청구",5,ddp);
  assert.equal(from6.route.board.direction,ddp);
  assert.equal(from6.route.board.sign,undefined);
  assert.equal(from6.alightSign,undefined);
  assert.equal(visit(4,"동대문",ddp,5,"청구").alightSign,undefined);
});

test("partial street approaches and schematic elevators stay labeled in the journey",()=>{
  const start=(line,first,other)=>buildJourney(trip(leg(line,first,other)))[0];
  for (const [station,other,departure,arrival] of [
    ["강변","구의","journey.insideStart","arrival.steps"],
    ["상왕십리","신당","journey.liftStart","arrival.directionOnly"],
  ]) {
    const sections=buildJourney(trip(leg(2,other,station)));
    for (const [section,key] of [[start(2,station,other),departure],[sections.at(-1),arrival]]) {
      assert.equal(section.streetNotice,key);
      assert.ok(en[key] && ko[key] && section.notes.includes(key));
    }
  }
  assert.ok(start(3,"도곡","대치").notes.includes("rooms.mapOnly"));
  const gateUnknown=start(8,"잠실","석촌");
  assert.ok(gateUnknown.notes.includes("departure.entryUnknown"));
  assert.ok(!gateUnknown.timeline.steps.some(s=>s.type==="tap"));
  const arrival=buildJourney(trip(leg(8,"석촌","잠실"))).at(-1);
  assert.ok(arrival.notes.includes("arrival.readerSource"));
  assert.ok(arrival.timeline.steps.some(s=>s.type==="tap"));
});

test("missing and inconsistent stop lists do not invent a side, car number or direct transfer",()=>{
  for (const stops of [[],["뚝섬"],["왕십리","성수"],["뚝섬","","성수"]]) {
    const [start,ride,end]=buildJourney(trip({...direct.route.legs[0],stops}));
    assert.equal(start.issue,"journey.sideUnknown");
    assert.equal(end.issue,"journey.sideUnknown");
    assert.equal(ride.complete,false);
    assert.deepEqual(ride.stops,["뚝섬","성수"]);
  }
  const [start,,end]=buildJourney(trip({...leg(4,"한성대입구","동대문"),stops:[]}));
  assert.ok(start.route && !start.route.board.sign);
  assert.ok(end.route && !end.route.lift.sign);
  const change=buildJourney(trip(leg(5,ddp,"청구"),{...leg(6,"청구","신당"),stops:[]}));
  assert.equal(change[2].issue,"journey.sideUnknown");
  assert.deepEqual(buildJourney(trip()),[]);
});

test("outages block every required lift and never silently change a pinned exit",()=>{
  const outside=report("성수","2","외부#2",false);
  const first={...direct,groundData:{성수:{facilities:[outside]}}};
  const alternate=buildJourney(first).at(-1);
  assert.equal(alternate.exit,"1");
  assert.equal(alternate.options.find(o=>o.exit==="4").blocked,true);
  const pinned=buildJourney(first,{arrival:"4"}).at(-1);
  assert.equal(pinned.issue,"journey.outage");
  assert.ok(!pinned.route && !pinned.timeline);
  const inside=report("성수","2","내부#2",false);
  const blocked=buildJourney(direct,{}, {성수:{facilities:[inside]}}).at(-1);
  assert.equal(blocked.issue,"journey.outage");
  assert.ok(blocked.options.every(o=>o.blocked));
  // A conflicting equipment number and direction make both candidates
  // suspect. Neither shaft is an acceptable substitute.
  const ambiguous={...inside,name:"성수 내부#1"};
  assert.equal(buildJourney(direct,{}, {성수:{facilities:[ambiguous]}}).at(-1).issue,"journey.outage");
  const reverse=trip(leg(2,"건대입구","성수"));
  assert.equal(buildJourney(reverse,{}, {성수:{facilities:[ambiguous]}}).at(-1).issue,"journey.outage");
  assert.equal(buildJourney(direct,{}, {성수:{facilities:[report("성수","2","내부#1",false)]}}).at(-1).exit,"4");
  const mapOutage={line:"5",operating:false,location:"통로"};
  assert.equal(buildJourney(change,{}, {[ddp]:{facilities:[mapOutage]}})[2].issue,"journey.outage");
  for (const id of ["1","3","5"]) {
    const reports={청구:{facilities:[report("청구","6",id,false)]}};
    assert.equal(buildJourney(change,{arrival:"1"},reports).at(-1).issue,"journey.outage");
  }
});

test("line and station reports merge without losing outages during a partial refresh",()=>{
  const car=report("성수","2","내부#2",true);
  const street=report("성수","2","외부#2",true);
  const outage={...street,operating:false};
  const withStatus={...direct,groundData:{성수:{facilities:[car,street]}},
    elevatorData:{"성수|2":{facilities:[car]}}};
  assert.equal(stationReports(withStatus,"성수").length,2);
  assert.equal(buildJourney(withStatus).at(-1).confirmed,true);
  const conflict={...withStatus,elevatorData:{"성수|2":{facilities:[outage]}}};
  const blocked=refresh=>buildJourney(conflict,{arrival:"4"},{성수:refresh}).at(-1).issue;
  assert.equal(blocked(),"journey.outage");
  assert.equal(blocked({facilities:[car]}),"journey.outage");
  assert.equal(blocked({facilities:[car,street]}),undefined);
  let refreshed=updateReport(null,{facilities:[outage]});
  refreshed=updateReport(refreshed,null);
  assert.equal(refreshed.unavailable,true);
  assert.equal(buildJourney(withStatus,{arrival:"4"},{성수:refreshed}).at(-1).issue,"journey.outage");
  assert.equal(buildJourney(withStatus,{}, {성수:updateReport(null,null)}).at(-1).confirmed,false);
});

test("a cleared outage from the initial trip cannot resurface during a later data gap",()=>{
  const lift=report("성수","2","외부#2",true);
  const failure={...lift,operating:false};
  const initial={...direct,groundData:{성수:{facilities:[failure]}}};
  const destination=fresh=>buildJourney(initial,{arrival:"4"},{성수:fresh}).at(-1);
  assert.equal(destination(updateReport(null,null)).issue,"journey.outage");
  const restored=updateReport(null,{facilities:[lift]});
  const partial=updateReport(restored,{facilities:[report("성수","2","내부#2",true)]});
  const missing=updateReport(partial,null);
  for (const refresh of [restored,partial,missing]) {
    assert.ok(destination(refresh).route);
    assert.equal(destination(refresh).confirmed,false);
  }
  assert.deepEqual(refreshedTripData(initial,{성수:missing}).groundData.성수.facilities,[]);
  const again=updateReport(missing,{facilities:[failure]});
  assert.equal(destination(updateReport(again,null)).issue,"journey.outage");
});

test("new outages reach the original station cards without leaking into other lines",()=>{
  const other=report("왕십리","2","내부#1",true);
  const car=report("왕십리","5","3",false);
  const original={elevatorData:{"왕십리|2":{paths:["path"]},"왕십리|5":{},"청구|5":{}},groundData:{왕십리:{}}};
  const data=refreshedTripData(original,{왕십리:updateReport(null,{facilities:[other,car]})});
  assert.deepEqual(data.groundData.왕십리.facilities,[other,car]);
  assert.deepEqual(data.elevatorData["왕십리|5"].facilities,[car]);
  assert.deepEqual(data.elevatorData["왕십리|2"].facilities,[other]);
  assert.deepEqual(data.elevatorData["왕십리|2"].paths,["path"]);
  assert.deepEqual(data.elevatorData["청구|5"],{});
  assert.deepEqual(original.groundData.왕십리,{});
});

test("the trip planner can resolve all mapped endpoint walks with a matching direction",()=>{
  const departures=new Set(),arrivals=new Set();
  for (const {path,section} of endpointCases()) {
    assert.ok(section.route && section.timeline && !section.issue,path);
    (section.kind==="departure" ? departures : arrivals).add(path);
  }
  for (const plan of stationPlans) {
    const paths=arrivalPaths[plan.id];
    for(const p of paths) {
      const key=[plan.id,p.line,p.exit,p.id].join("|");
      assert.ok(departures.has(key),"departure "+key);
      assert.ok(arrivals.has(key),"arrival "+key);
    }
  }
  assert.equal(departures.size,94);
  assert.equal(arrivals.size,94);
});

test("the ten mapped transfers all join the correct platform floors without leaving the paid area",()=>{
  const paths=new Set();
  for (const {route,section,path} of transferCases()) {
    assert.ok(section.route && section.timeline && !section.issue,path);
    const {line,toLine,plan}=section;
    const floor=number=>plan.platforms.find(p=>p.line===number).floor;
    assert.equal(section.route.from,floor(line));
    assert.equal(section.route.to,floor(toLine));
    assert.equal(section.route.board.line,toLine);
    assert.equal(section.station,route.legs[1].start.name);
    assert.ok(!section.route.gate && !section.route.reader,path);
    paths.add([plan.id,line,toLine,section.route.lift.id,section.route.transfer?.lift.id].join("|"));
  }
  assert.equal(paths.size,10);
});

test("train doors open only when stopped and every seek follows the provider's stop order",()=>{
  for(const stops of [["뚝섬","성수"],["왕십리","한양대","뚝섬","성수"]]) {
    const {timeline}=buildJourney(trip(leg(2,...stops)))[1];
    const at=ms=>trainPose(roomFrame(timeline,ms),stops.length-1);
    assert.equal(at(0).entering,1);
    assert.equal(at(timeline.duration).leaving,1);
    let before=at(0);
    for(let ms=10;ms<=timeline.duration;ms+=10) {
      const now=at(ms);
      assert.ok(now.distance>=before.distance && now.distance-before.distance<.3);
      if (now.open>.001) assert.equal(now.distance,before.distance);
      if (now.entering || now.leaving) assert.equal(now.open,1);
      before=now;
    }
    for(const [i,step] of timeline.steps.entries()) assert.equal(at(step.start).distance,48*i);
  }
});
