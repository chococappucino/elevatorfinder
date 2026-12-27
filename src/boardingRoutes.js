import { arrivalRoute, reportedLifts, serves, roomRideBlocked } from "./roomRoutes.js";
import { guideStation, guideChoices } from "./stationGuides.js";

// Reverse the walks and the order of the cabins, keeping each door on its
// original side. Playback still boards, turns and alights going forward.
function reverseRide(route) {
  const links=[route.via,route.transfer].filter(Boolean);
  const cars=[{lift:route.lift,angle:route.angle},...links];
  const changes=links.map(({floor,points,gate},i)=>({
    floor,points:points.slice().reverse(),gate,lift:cars[i].lift,angle:cars[i].angle,
  })).reverse();
  return {plan:route.plan,from:route.to,to:route.from,angle:cars.at(-1).angle,lift:cars.at(-1).lift,
    platform:route.approach.slice().reverse(),approach:route.platform.slice().reverse(),
    via:changes.length===2 ? changes[0] : undefined,transfer:changes.at(-1)};
}

export function departureStart(plan,lifts,target,journey,key) {
  const next=journey?.nextStation && guideStation(journey.nextStation);
  const choices=guideChoices(lifts).flatMap(c=>{
    const side=plan.id==="cheonggu" && c.line==="6" ? (c.id==="3" ? "신당" : "약수") : undefined;
    // Dogok's direct street shaft serves only the Ogeum-bound platform.
    const toward=side || (c.path.direction==="오금" ? "대치" : c.sign?.direction);
    const island=plan.platforms.some(p=>p.line===c.line && p.shape==="island");
    if (next && guideStation(toward)!==next) {
      // A shared island still works in either direction. Never carry an
      // opposite-direction boarding sign into that preview.
      if (!island || c.signs.length>1) return [];
      return [{...c,sign:undefined,side:next,sideLine:c.line}];
    }
    return [side ? {...c,side,sideLine:c.line} : c];
  });
  const preferred=key ? choices.find(c=>c.key===key) : choices.find(c=>c.line===target?.line &&
    c.id===target.id && c.sign?.door===target.door) || (choices.length===1 ? choices[0] : undefined);
  return {choices,preferred};
}

export function departureRoute(plan,place,choice) {
  const arrival=arrivalRoute(plan,place,choice);
  if (!arrival) return;
  // Exit readers do not establish where to tap in.
  return {...reverseRide(arrival),exit:arrival.exit,gate:arrival.gate,directionOnly:arrival.directionOnly,
    board:{line:choice.line,sign:choice.sign,direction:choice.path.direction || choice.side},
    entryUnknown:!!arrival.reader || !arrival.gate,mapOnly:choice.mapOnly || choice.transfer?.lift.mapOnly};
}

// Only these platform pairs have an uninterrupted elevator connection on
// the reviewed sheets. No implicit edges between halls with the same name.
const interchanges={
  ddp:["4","5"],
  cheonggu:["5","6"],
  wangsimni:["5","2"],
};

export function transferLines(plan,line) {
  const pair=interchanges[plan.id];
  return pair?.includes(line) ? pair.find(l=>l!==line) : undefined;
}

// See docs/continuous-departures-transfers.md for the reviewed drawings.
// A gap describes map evidence only. A failed lift report or a direction
// we don't recognize must never be presented as a physical barrier.
const transferGaps={
  seoul:["1","4"],cityhall:["1","2"],dongdaemun:["1","4"],
  jamsil:["2","8"],sindang:["2","6"],taereung:["6","7"],
  bulgwang:["3","6"],express:["3","7"],
};

export function transferGap(plan,from,to,journey) {
  if (!from || !to || from===to) return;
  const pair=transferGaps[plan.id];
  if (pair?.includes(from) && pair.includes(to)) return "transferGap."+plan.id;
  if (plan.id==="ddp" && (from==="2" || to==="2")) {
    const other=from==="2" ? to : from;
    if (other==="4" || other==="5") return "transferGap.ddp"+other;
  }
  if (plan.id==="wangsimni" && transferLines(plan,from)===to &&
    (from==="2" ? guideStation(journey?.previousStation)==="상왕십리" :
      guideStation(journey?.nextStation)==="한양대")) return "transferGap.wangsimni";
}

// One orientation per link. The other direction uses exactly the same
// landings. The intermediate points are on the paid side of the gates.
function connections(plan,facilities) {
  const lifts=reportedLifts(plan,facilities);
  const car=(line,id)=>lifts.find(l=>l.line===line && l.id===id);
  if (plan.id==="ddp") {
    const [lower,upper,x,z]=plan.connections.find(([a,b])=>a==="B5" && b==="B3");
    const lift={lower,upper,x,z,line:"5",id:"map",mapOnly:true,
      possibleOutage:facilities.some(f=>String(f.line)==="5" && f.operating===false)};
    return [{lift,angle:0,platform:[[11,2.15],[18.95,2.26]],approach:[[18.95,2.26],[18.95,9]]}];
  }
  if (plan.id==="cheonggu") {
    // The Line 5 island car is registered on Line 6. The two B3 cars
    // have separate B2 doors on opposite sides of the tracks.
    return ["2","3"].map(id=>{
      const lift=car("6",id), x=lift.x;
      return {lift:car("6","1"),angle:0,platform:[[9,0],[7.8,1.2],[0,1.56]],
        transfer:{lift,angle:-Math.PI,floor:"B3",points:[[0,1.56],[x*.65,1.56],[x*.65,-1.56],[x,-1.56]]},
        approach:[[x,-1.56],[x+1.5,-6.8],[x+1.5,-8.4],[x+.9,-9],[x,-9]],
        toSide:id==="3" ? "신당" : "약수",otherTo:id==="3" ? "약수" : "신당"};
    });
  }
  if (plan.id==="wangsimni") {
    // Only the side of Line 2 served by the B4 shaft is connected.
    return ["2","3"].map(id=>{
      const lift=car("5",id), z=lift.z;
      return {lift,angle:Math.PI/2,platform:[[7,z],[-.44,z]],
        transfer:{lift:car("5","1"),angle:Math.PI/2,floor:"B4",
          points:[[-.44,z],[-.44,5.9],[-3.6,5.9],[-4.44,-5.8]]},
        approach:[[-4.44,-5.8],[.5,-5.3]],fromSide:lift.signs[0].direction,
        otherFrom:car("5",id==="2" ? "3" : "2").signs[0].direction,
        toSide:"상왕십리",otherTo:"한양대"};
    });
  }
  return [];
}

export function transferChoices(plan,line,toLine,facilities=[],journey) {
  if (!toLine || transferLines(plan,line)!==toLine) return [];
  const reverse=interchanges[plan.id][0]!==line;
  const floor=l=>plan.platforms.find(p=>p.line===l).floor;
  const from=floor(line),to=floor(toLine);
  return connections(plan,facilities).flatMap(link=>{
    const previous=reverse ? link.otherTo : link.otherFrom;
    const next=reverse ? link.fromSide : link.toSide;
    if (previous && journey?.previousStation && guideStation(journey.previousStation)!==previous) return [];
    if (next && journey?.nextStation && guideStation(journey.nextStation)!==next) return [];
    const path=reverse ? reverseRide({plan,...link,from:to,to:from}) : link;
    const {lift,transfer}=path;
    if (!serves(lift,from) || !serves(lift,transfer?.floor || to) ||
      (transfer && (!serves(transfer.lift,transfer.floor) || !serves(transfer.lift,to)))) return [];
    const key=[line,toLine,lift.id,transfer?.lift.id].join("|");
    const direction=reverse ? link.toSide : link.fromSide;
    const route={...path,plan,from,to,origin:{line,direction},
      board:{line:toLine,direction:next || journey?.nextStation},mapOnly:lift.mapOnly};
    const chooseTarget=plan.id==="cheonggu" ? !reverse : reverse;
    return [{key,id:lift.id,line,side:chooseTarget ? next : direction,sideLine:chooseTarget ? toLine : line,
      possibleOutage:roomRideBlocked({...lift,transfer}),route}];
  });
}
