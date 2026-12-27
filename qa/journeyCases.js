import { arrivalPaths } from "../src/arrivalPaths.js";
import { buildJourney } from "../src/journeyModel.js";
import { stationElevators } from "../src/stationGuides.js";
import { stationPlans } from "../src/stationPlans.js";

const ddp="동대문역사문화공원";
const leg=(line,from,to)=>({
  mode:"SUBWAY",route:line+"호선",start:{name:from},end:{name:to},stops:[from,to],sectionTime:90,
});

// Include the neighbors of platforms without a complete set of door signs.
function neighbors(plan,line) {
  const records=stationElevators(plan.station).records.filter(r=>r.line===line);
  const stops=new Set(records.flatMap(r=>r.signs.map(sign=>sign.direction)));
  if (plan.id==="cheonggu") for (const name of line==="5" ? [ddp,"신금호"] : ["신당","약수"]) stops.add(name);
  if (plan.id==="hanyang") stops.add("뚝섬");
  if (plan.id==="dogok") { stops.add("매봉"); stops.add("대치"); }
  if (plan.id==="bulgwang" && line==="6") stops.add("독바위");
  return stops;
}

// Count the physical platform elevator and exit pair once per direction.
// Two signs at one elevator on a shared island are the same walk.
export function* endpointCases() {
  const seen=new Set();
  for (const plan of stationPlans) {
    const lines=new Set(arrivalPaths[plan.id].map(p=>p.line));
    for (const line of lines) for (const adjacent of neighbors(plan,line)) {
      for (const part of [0,2]) {
        const train=part===0 ? leg(line,plan.station,adjacent) : leg(line,adjacent,plan.station);
        const route={legs:[train]};
        const {kind,options}=buildJourney({route})[part];
        for (const option of options) {
          if (!option.route) continue;
          const {lift,transfer}=option.route;
          const platformCar=part===0 && transfer ? transfer.lift : lift;
          const path=[plan.id,line,option.exit,platformCar.id].join("|");
          const key=kind+"|"+path;
          if (seen.has(key)) continue;
          seen.add(key);
          const section=buildJourney({route},{[kind]:option.exit})[part];
          yield {route,part,section,path};
        }
      }
    }
  }
}

// Platform pairs are explicit to avoid deriving coverage from the code
// under test. This also covers both sides of the Cheonggu Line 6 platform.
export function* transferCases() {
  const pairs=[
    [4,"동대문",ddp,5,"청구"],[5,"청구",ddp,4,"동대문"],
    [5,ddp,"청구",6,"약수"],[5,ddp,"청구",6,"신당"],
    [6,"약수","청구",5,ddp],[6,"신당","청구",5,ddp],
    [5,"행당","왕십리",2,"상왕십리"],[5,"마장","왕십리",2,"상왕십리"],
    [2,"한양대","왕십리",5,"행당"],[2,"한양대","왕십리",5,"마장"],
  ];
  for (const [line,prev,station,toLine,next] of pairs) {
    const route={legs:[leg(line,prev,station),leg(toLine,station,next)]};
    const path=[station,line,prev,toLine,next].join("|");
    yield {route,part:2,section:buildJourney({route})[2],path};
  }
}
