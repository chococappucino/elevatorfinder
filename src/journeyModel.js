import { normalizeStationName, stopKey, subwayLine } from "./routeModel.js";
import { boardingPosition } from "./boardingPosition.js";
import { arrivalChoice, guideChoices, guideStation, tripLift } from "./stationGuides.js";
import { planFor, planImage } from "./stationPlans.js";
import { waypointsFor } from "./stationWaypoints.js";
import { arrivalExits, arrivalLifts, arrivalRoute, roomRideBlocked, roomTimeline } from "./roomRoutes.js";
import { departureRoute, departureStart, transferChoices, transferGap } from "./boardingRoutes.js";

// The route provider supplies ordered stop names. A leg endpoint alone is
// not evidence of the adjacent stop needed to choose a side platform.
function railSection(leg) {
  const from=normalizeStationName(leg.start?.name),to=normalizeStationName(leg.end?.name);
  const names=(leg.stops || []).map(normalizeStationName);
  const complete=names.length>=2 && names.every(Boolean) && names[0]===from && names.at(-1)===to;
  const stops=complete ? names : [from,to];
  let duration=0;
  const steps=stops.slice(1).map((end,i)=>{
    const start=duration;
    const ms=3200+(i===0 ? 2300 : 0)+(i===stops.length-2 ? 2300 : 0);
    duration+=ms;
    return {type:"rail",start,ms,from:stops[i],to:end};
  });
  steps.push({type:"alight",start:duration,ms:0,to});
  return {kind:"ride",line:subwayLine(leg),service:leg.route,from,to,stops,complete,
    nextStation:complete ? stops[1] : undefined,previousStation:complete ? stops.at(-2) : undefined,
    timeline:{steps,duration}};
}

// Line and station requests often return the same elevator. Collapse exact
// duplicates before matching to the directory. Preserve conflicting outages
// until a more recent report for that facility confirms it is operating.
function reportKey(f) {
  return [f.line,f.name,f.location,f.section].join("|");
}

export function stationReports(trip,station,refresh) {
  const data=new Map();
  const add=f=>{
    const key=reportKey(f),old=data.get(key);
    if (!old || f.operating===false || old.operating==null) data.set(key,f);
  };
  const name=normalizeStationName(station);
  for (const f of trip.groundData?.[name]?.facilities || []) add(f);
  for (const [key,result] of Object.entries(trip.elevatorData || {})) {
    if (key.startsWith(stopKey(name,""))) for (const f of result?.facilities || []) add(f);
  }
  if (refresh) {
    // A failed or partial refresh must not clear a previously known outage.
    for (const [key,f] of data) {
      if (f.operating!==false || refresh.superseded?.has(key)) data.delete(key);
    }
    const fresh=refresh.facilities || [];
    for (const f of fresh) if (f.operating===true) data.delete(reportKey(f));
    for (const f of fresh) add(f);
  }
  return [...data.values()];
}

export function updateReport(previous,result) {
  const facilities=result?.facilities || [];
  const outages=previous?.facilities.filter(f=>f.operating===false) || [];
  const missing=outages.filter(f=>!facilities.some(r=>reportKey(f)===reportKey(r) && r.operating!=null));
  // Retire the original trip's status permanently once a newer reading
  // exists. Losing coverage later means unknown, not a return to the old
  // outage. Keep unresolved failures in the facility list above.
  const superseded=new Set(previous?.superseded);
  for (const f of facilities) if (f.operating!=null) superseded.add(reportKey(f));
  return {facilities:[...facilities,...missing],superseded,unavailable:!facilities.length};
}

// Keep the station cards consistent with the open guide. The all-lines
// response may cover elevators registered under a connecting line. Filter
// it back to each card's scope without replacing its written directions.
export function refreshedTripData(trip,reports) {
  const elevatorData={...trip.elevatorData},groundData={...trip.groundData};
  for (const [station,result] of Object.entries(reports)) {
    const facilities=stationReports(trip,station,result);
    const update=(old,rows)=>({...old,facilities:rows,
      status:result.unavailable ? "unavailable" : rows.length ? "available" : old.status});
    if (groundData[station]) groundData[station]=update(groundData[station],facilities);
    for (const [key,old] of Object.entries(elevatorData)) {
      const [name,line]=key.split("|");
      if (station===name) elevatorData[key]=update(old,facilities.filter(f=>!f.line || String(f.line)===line));
    }
  }
  return {groundData,elevatorData};
}

function arrivalSide(plan,line,lifts,previousStation) {
  const previous=guideStation(previousStation);
  // Ignore a single sign on an island when it does not identify the
  // train we arrived on. The shared elevator can still be used.
  const signed=tripLift(guideChoices(lifts),line,{fromLine:line,previousStation:previous});
  if (signed) return signed;
  if (lifts.length===1 && plan.platforms.some(p=>p.line===line && p.shape==="island")) return lifts[0];
  if (!previous) return;
  if (plan.id==="cheonggu" && line==="6") {
    const id=previous==="약수" ? "3" : previous==="신당" ? "2" : undefined;
    return lifts.find(l=>l.id===id);
  }
  if (plan.id==="hanyang" && previous==="뚝섬") return lifts.find(l=>l.id==="내부#1");
  return lifts.find(l=>l.path.arrivingFrom===previous);
}

function departureSide(plan,line,lifts,nextStation) {
  if (nextStation) return departureStart(plan,lifts,null,{nextStation}).preferred;
  if (lifts.length===1 && plan.platforms.some(p=>p.line===line && p.shape==="island")) return lifts[0];
}

function endpointOptions(stage,facilities) {
  const {plan,line,kind,nextStation,previousStation}=stage;
  const places=waypointsFor(plan);
  return arrivalExits(plan,line,previousStation).flatMap(exit=>{
    const place=places.find(p=>p.exit===exit && !p.closureOnMap);
    const lifts=arrivalLifts(plan,place,facilities,line,previousStation);
    const lift=kind==="departure" ? departureSide(plan,line,lifts,nextStation) :
      arrivalSide(plan,line,lifts,previousStation);
    if (!lift) return [];
    const blocked=roomRideBlocked(lift);
    const route=kind==="departure" ? departureRoute(plan,place,lift) : arrivalRoute(plan,place,lift);
    return [{exit,place,blocked,route}];
  });
}

function transferPath(stage,facilities) {
  const {plan,line,toLine,previousStation,nextStation}=stage;
  const gap=transferGap(plan,line,toLine,stage);
  if (gap) return {issue:gap};
  if (!line || !toLine || line===toLine) return {issue:"journey.changeUnknown"};
  const needsSide=l=>plan.platforms.some(p=>p.line===l && p.shape!=="island");
  if ((!previousStation && needsSide(line)) || (!nextStation && needsSide(toLine)))
    return {issue:"journey.sideUnknown"};
  const choices=transferChoices(plan,line,toLine,facilities,stage);
  if (choices.length!==1) return {issue:"journey.sideUnknown"};
  if (roomRideBlocked(choices[0])) return {issue:"journey.outage"};
  const route=choices[0].route;
  const place=waypointsFor(plan).find(p=>p.type==="platform" && p.line===line);
  // Only use signs on the actual platform elevator. The map-only DDP
  // shaft and the Wangsimni interchange shaft have no matching door sign.
  const car=route.transfer?.lift || route.lift;
  const sign=car.signs?.find(s=>guideStation(s.direction)===guideStation(nextStation));
  const signs=route.lift.signs || [];
  const alightSign=signs.find(s=>s.direction===route.origin.direction) ||
    arrivalChoice(signs.map(sign=>({sign})),guideStation(previousStation))?.sign;
  return {place,alightSign,route:sign ? {...route,board:{...route.board,sign}} : route};
}

function stationSection(stage,trip,selection,reports,arrivingLeg) {
  const {kind,station,line,toLine}=stage;
  const plan=planFor(station);
  const maps=[...new Set([line,toLine].filter(Boolean).map(l=>planImage(station,l)).filter(Boolean))];
  const base={...stage,plan,maps};
  if (!plan || !line || !plan.files[line] || (toLine && !plan.files[toLine]))
    return {...base,issue:"journey.unmapped"};
  const facilities=stationReports(trip,station,reports[station]);
  if (kind==="transfer") {
    Object.assign(base,transferPath(base,facilities));
  } else {
    const options=endpointOptions(base,facilities);
    const exit=selection[kind];
    const chosen=exit ? options.find(o=>o.exit===exit) :
      options.find(o=>!o.blocked && plan.id==="seongsu" && o.exit==="4") ||
      options.find(o=>!o.blocked) || options[0];
    base.options=options;
    if (chosen) Object.assign(base,chosen);
    if (kind==="arrival") base.alightSign=chosen?.route?.lift.sign;
    if (chosen?.blocked) base.issue="journey.outage";
    else if (!chosen?.route) base.issue=arrivalExits(plan,line).length ? "journey.sideUnknown" : "journey.unmapped";
  }
  // Match the train card's evidence threshold. A mapped path still works
  // when no live door can be corroborated for that particular arrival.
  if (base.alightSign) {
    const data={[stopKey(station,line)]:{facilities}};
    const position=boardingPosition(arrivingLeg,data,{requireSnapshotAgreement:true});
    if (!stage.previousStation || base.alightSign.conflict || position.status!=="candidate" ||
        position.direction!==base.alightSign.direction || position.doors[0]!==base.alightSign.door) {
      base.alightSign=undefined;
      if (kind==="arrival") base.route={...base.route,lift:{...base.route.lift,sign:undefined}};
    }
  }
  if (base.route) {
    const {route}=base;
    base.timeline=roomTimeline(route);
    const lifts=[route.lift,route.via?.lift,route.transfer?.lift].filter(Boolean);
    base.confirmed=lifts.every(l=>l.facility?.operating===true);
    if (plan.exitApproachOnly) base.streetNotice=kind==="departure" ? "journey.insideStart" : "arrival.steps";
    if (route.directionOnly) base.streetNotice=kind==="departure" ? "journey.liftStart" : "arrival.directionOnly";
    base.notes=stationNotes(base);
  }
  return base;
}

function stationNotes({plan,route,place,streetNotice}) {
  const notes=streetNotice ? [streetNotice] : [];
  if (route.origin && plan.id==="wangsimni") notes.push("boarding.wangsimni");
  if (route.origin && route.mapOnly) notes.push("boarding.mapTransfer");
  if (route.exit && (route.mapOnly || route.lift.mapOnly || route.transfer?.lift.mapOnly)) notes.push("rooms.mapOnly");
  if ((plan.id==="express" && place.exit==="4") || (plan.id==="bulgwang" && place.exit==="3"))
    notes.push("arrival.inventoryLift");
  if (route.entryUnknown) notes.push("departure.entryUnknown");
  if (route.reader) notes.push("arrival.readerSource");
  if (route.exit && !route.board && !route.reader && !route.gate) notes.push("arrival.checkGate");
  return notes;
}

// Every boundary between train legs is represented, including same-line
// changes and lines without a station drawing. Never join across a gap.
export function buildJourney(trip,selection={},reports={}) {
  const legs=trip.route.legs.filter(leg=>leg.mode==="SUBWAY");
  const rides=legs.map(railSection);
  if (!rides.length) return [];
  const sections=[];
  function station(stage,arrivingLeg) {
    sections.push(stationSection(stage,trip,selection,reports,arrivingLeg));
  }
  const first=rides[0],last=rides.at(-1);
  station({kind:"departure",station:first.from,line:first.line,nextStation:first.nextStation});
  for (const [i,ride] of rides.entries()) {
    sections.push(ride);
    const next=rides[i+1];
    if (next) station({kind:"transfer",station:ride.to,line:ride.line,toLine:next.line,
      previousStation:ride.previousStation,nextStation:next.nextStation},legs[i]);
  }
  station({kind:"arrival",station:last.to,line:last.line,previousStation:last.previousStation},legs.at(-1));
  return sections;
}
