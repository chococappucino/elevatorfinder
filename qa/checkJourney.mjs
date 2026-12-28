// Optional browser check. See docs/journey-guide.md for the command.
// It serves a local production build and never calls external route APIs.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { preview } from "vite";
import en from "../src/i18n/en.js";
import ko from "../src/i18n/ko.js";
import { endpointCases, transferCases } from "./journeyCases.js";
import { travelerTypes } from "../src/travelerChoice.js";

const {chromium,webkit,firefox}=createRequire(import.meta.url)("playwright");
const channel=process.env.JOURNEY_BROWSER || "chrome";
const engine=channel==="webkit" ? webkit : channel==="firefox" ? firefox : chromium;
const walks=[...endpointCases(),...transferCases()];
const languages={en,ko};

// A WebKit canvas could turn transparent after the gate instruction wrapped.
// Sample the rendered scene below the 2F badge, away from the green controls.
// A DOM check alone still sees the gate label and a healthy WebGL context.
async function checkGateFrame(stage,label) {
  const png=await stage.screenshot();
  const routeVisible=await stage.evaluate(async (_,data)=>{
    const img=new Image();
    img.src="data:image/png;base64,"+data;
    await img.decode();
    const sample=document.createElement("canvas");
    sample.width=sample.height=128;
    const ctx=sample.getContext("2d");
    ctx.drawImage(img,0,60,img.width,img.height-60,0,0,128,128);
    const rgba=ctx.getImageData(0,0,128,128).data;
    let green=0;
    for (let i=0;i<rgba.length;i+=4) {
      if (rgba[i]<68 && rgba[i+1]>80 && rgba[i+1]>rgba[i+2]+12) green++;
    }
    return green>32;
  },png.toString("base64"));
  assert.ok(routeVisible,label+" missing 3D route through the Seongsu gates");
}

async function checkLanguage(browser,origin,language) {
  const words=languages[language];
  const page=await browser.newPage({
    viewport:language==="en" ? {width:320,height:568} : {width:360,height:740},
    isMobile:engine!==firefox,hasTouch:true,reducedMotion:"reduce",serviceWorkers:"block",
  });
  const errors=[];
  let currentRoute;
  page.on("pageerror",error=>errors.push(error.message));
  await page.route("**/api/**",request=>{
    const endpoint=new URL(request.request().url()).pathname.split("/").at(-1);
    const fixtures={
      suggestions:{suggestions:[]},
      place:{name:"station",lat:37.5,lng:127},
      routes:{itineraries:[{...currentRoute,totalTime:480}]},
      transfer:{paths:[]},
      elevators:{facilities:[],paths:[]},
    };
    if (!fixtures[endpoint]) {
      errors.push("Unexpected API "+endpoint);
      return request.abort();
    }
    return request.fulfill({json:fixtures[endpoint]});
  });
  const dialog=page.locator(".journey-viewer[open]");
  const button=(key,root=page)=>root.getByRole("button",{name:words[key],exact:true});
  const launcher=page.locator(".journey-open");
  const totals={departure:0,arrival:0,transfer:0};
  let currentTraveler="stroller";
  const chooser=page.locator(".traveler-choices[open]");
  async function pick(root,traveler) {
    const trigger=root.locator(".traveler-picker");
    await trigger.tap();
    await chooser.waitFor();
    assert.equal(await chooser.locator("button[aria-pressed=true] img").getAttribute("src").then(s=>s.split("/").at(-1)),
      currentTraveler+".webp");
    assert.equal(await chooser.locator(".traveler-options button").count(),travelerTypes.length);
    assert.ok(await chooser.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    if (traveler) {
      await button("traveler."+traveler,chooser).tap();
      currentTraveler=traveler;
    } else await page.keyboard.press("Escape");
    await chooser.waitFor({state:"detached"});
    assert.ok(await trigger.evaluate(el=>el===document.activeElement));
  }
  const ready=async()=>{
    await dialog.locator(".guide-loading").waitFor({state:"detached"});
    await dialog.locator("canvas:not([hidden])").waitFor();
    assert.equal(await dialog.locator("canvas").getAttribute("data-traveler"),currentTraveler);
    assert.equal(await dialog.locator(".journey-gap,.plan-fallback").count(),0);
  };
  try {
    await page.goto(origin);
    await page.locator(".language-select").selectOption(language);
    await pick(page.locator(".header-tools"),"wheelchair");
    await page.reload();
    await pick(page.locator(".header-tools"),"stroller");
    await button("stationTrip.tab").tap();
    for (const {route,part,section,path} of walks) {
      const {kind,exit,maps,timeline,streetNotice}=section;
      const label=[language,kind,path].join(" ");
      assert.ok(!section.issue && timeline,label);
      if (currentRoute!==route) {
        if (currentRoute) await page.locator(".trip-back").tap();
        currentRoute=route;
        await page.locator("#trip-from").fill(route.legs[0].start.name+"역");
        await page.locator("#trip-to").fill(route.legs.at(-1).end.name+"역");
        await button("stationTrip.search").tap();
        await launcher.waitFor();
      }
      if (exit) {
        const endpoint=page.locator(".journey-endpoint").nth(kind==="departure" ? 0 : 1);
        await endpoint.locator("select").selectOption(exit);
      }
      if (streetNotice) assert.ok((await page.locator(".journey-warnings").innerText()).includes(words[streetNotice]),label);
      const n=totals[kind];
      if (n%6===1) await pick(page.locator(".journey-launch"),travelerTypes[(1+Math.floor(n/6))%4]);
      await launcher.tap();
      await dialog.locator(".journey-transport").waitFor();
      if (part) await dialog.locator(".journey-navigation select").selectOption(String(part));
      await ready();
      if (kind==="transfer") {
        // Long station names must leave both lines visible, even on a small phone.
        const viewport=page.viewportSize();
        await page.setViewportSize({width:320,height:568});
        assert.ok(await dialog.evaluate(el=>{
          const name=el.querySelector(".journey-section span");
          const selected=el.querySelector(".journey-section select").selectedOptions[0];
          return name.textContent===selected.textContent && name.scrollWidth<=name.clientWidth+1 &&
            name.scrollHeight<=name.clientHeight+1 && el.scrollWidth<=el.clientWidth+1;
        }),label+" transfer label");
        await page.setViewportSize(viewport);
      }
      assert.ok(await button("guide.play",dialog).isVisible(),label);
      const links=await dialog.locator(".journey-meta a").evaluateAll(nodes=>nodes.map(a=>a.href));
      assert.ok(maps.length && maps.every(map=>links.some(link=>link.endsWith(map))),label);
      for (const [index,step] of timeline.steps.entries()) {
        if (index) await button("guide.next",dialog).tap();
        const cue=await dialog.locator(".journey-cue").innerText();
        if (index===1 && n===0) {
          await pick(dialog);
          await pick(dialog,kind==="departure" ? "wheelchair" : kind==="transfer" ? "suitcase" : "walking");
          await ready();
          assert.equal(await dialog.locator(".journey-navigation select").inputValue(),String(part));
          assert.equal(await dialog.locator(".journey-cue").innerText(),cue);
          assert.ok(await button("guide.play",dialog).isVisible());
        }
        const expected=kind==="arrival" && step.type==="arrived" ? words["journey.final"] :
          words["journey.step"].replace("{n}",index+1).replace("{total}",timeline.steps.length);
        assert.ok(cue.includes(expected),label+" "+cue);
        assert.doesNotMatch(cue,/undefined|\{|journey\./,label);
        if (kind==="transfer") assert.doesNotMatch(cue,/tap out|fare gate|개찰구|하차 태그/i,label);
        const floor=step.type==="lift" ? step.floor+" → "+step.to : step.floor;
        assert.equal(await dialog.locator(".journey-floor").innerText(),floor,label);
        if (kind==="arrival" && section.station==="성수" && exit==="4" && step.type==="transfer") {
          await checkGateFrame(dialog.locator(".guide-stage"),label);
        }
      }
      assert.ok(await dialog.evaluate(el=>[el,el.querySelector(".journey-details")]
        .every(node=>node.scrollWidth<=node.clientWidth+1)),label);
      assert.equal(await dialog.locator(".plan-fallback").count(),0,label);
      if (kind==="arrival") {
        assert.ok(await button("guide.replay",dialog).isVisible(),label);
      } else {
        await button("guide.next",dialog).tap();
        await ready();
        assert.ok(await dialog.locator(".journey-rail").isVisible(),label);
      }
      await page.keyboard.press("Escape");
      await dialog.waitFor({state:"detached"});
      assert.ok(await launcher.evaluate(node=>node===document.activeElement),label);
      assert.deepEqual(errors,[],label);
      totals[kind]++;
      const count=Object.values(totals).reduce((a,b)=>a+b);
      if (count%25===0) console.log(language,count,"of",walks.length);
    }
    assert.deepEqual(totals,{departure:94,arrival:94,transfer:10});
    // A long unverified direction used to widen the mobile page behind
    // the standalone dialog and shift the tap targets into the canvas.
    await button("station.searchMode").tap();
    const field=page.locator("#station-name");
    await field.fill("청구역");
    await field.press("Enter");
    const explore=button("guide.open").first();
    await explore.waitFor();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1));
    await explore.tap();
    const plan=page.locator(".plan-viewer[open]");
    await plan.locator(".plan-choice select").selectOption("exit-1");
    const title=words["arrival.start"].replace("{destination}",words["guide.exit"].replace("{exit}","1"));
    await plan.getByRole("button",{name:title}).tap();
    await plan.locator(".walk-direction").selectOption({index:1});
    await button("arrival.skip",plan).waitFor();
    await pick(plan,"stroller");
    await button("arrival.skip",plan).tap();
    await button("guide.replay",plan).waitFor();
    await button("plan.back",plan).tap();
    await page.keyboard.press("Escape");
    await plan.waitFor({state:"detached"});
    assert.deepEqual(errors,[],language);
    console.log(language,totals);
  } finally {
    await page.close();
  }
}

const server=await preview({
  build:{outDir:process.argv[2] || "dist"},
  preview:{host:"127.0.0.1",port:0,open:false},
});
let browser;
try {
  browser=await engine.launch(engine===chromium ? {channel,args:["--enable-unsafe-swiftshader"]} : {});
  const address=server.httpServer.address();
  const origin="http://127.0.0.1:"+address.port+server.config.base;
  const results=await Promise.allSettled(Object.keys(languages).map(lang=>checkLanguage(browser,origin,lang)));
  const failures=results.filter(r=>r.status==="rejected");
  if (failures.length) throw new AggregateError(failures.map(f=>f.reason),"Journey browser checks failed");
} finally {
  await browser?.close();
  await server.close();
}
