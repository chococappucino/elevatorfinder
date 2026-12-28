# Continuous departures and transfers

The guide uses the [Seoul Metro station diagrams](https://www.data.go.kr/data/15004974/fileData.do) stored in this project. Routes are schematic. They show the order of the walks, elevators and landings. A preview cannot confirm live service, exact walking distances or accessibility on site.

## Departures

Open **Explore in 3D**, choose the entrance by its exit number, then select **Exit … to platform**. A station-to-station trip uses the next stop to choose the platform. In a standalone preview, check the platform selector. **Show platform** jumps to the final landing. Playback includes the walk to the train, with the car and door when known.

The [arrival coverage table](continuous-arrivals.md#coverage-by-platform-line) lists the same 94 physical paths at 25 stations. The [departure builder](../src/boardingRoutes.js) reverses the order of the walk segments and elevator rides. Each cabin retains its own door orientation. Outages on any required lift block the preview. The model never uses a lift on the opposite platform as a substitute.

- The 88 paths with a gate show the crossing in the entry direction. At Seongsu the rider goes from 1F to 2F, through the entry gates, then to the 3F platform.
- Six paths leave the entry point unspecified. The platform readers at Jamsil Line 8 and Taereung Line 7 were identified for exiting. Wangsimni Line 5 has no located B4 fare point. Follow local entry signs on these paths.
- At [Gangbyeon](../public/station-maps/gangbyeon-line2.jpg) start inside the 1F exit approach. At [Sangwangsimni](../public/station-maps/sangwangsimni-line2.jpg) start at the street lift on the Exits 2–3 side. The map only indicates the direction to Exit 1-1.
- At [Dogok](../public/station-maps/dogok-line3.jpg) the street elevator serves the Ogeum-bound side in this model. The next stop is Daechi. At [Hanyang University](../public/station-maps/hanyang-line2.jpg) only the Wangsimni-bound departure is modeled.

## Transfers

In the transfer card, open **Explore in 3D** and choose the transfer for the displayed lines. In a standalone station preview, choose the starting platform first. **Reverse transfer** changes the starting line. Check the direction selector for side platforms. Both original maps are linked during playback. Transfers never include an exit reader or a street walk.

| Station | Lines and floors | Directional paths | What the maps establish |
| --- | --- | ---: | --- |
| Dongdaemun History & Culture Park | [4](../public/station-maps/ddp-line4.jpg) B3 ↔ [5](../public/station-maps/ddp-line5.jpg) B5 | 2 | The transfer shaft joins the two islands directly. Its service status is unconfirmed. This does not establish a connection to Line 2. |
| Cheonggu | [5](../public/station-maps/cheonggu-line5.jpg) B4 ↔ B3 ↔ [6](../public/station-maps/cheonggu-line6.jpg) B2 | 4 | Change on B3 between the island elevator and the car for the correct Line 6 side. Both cars have a B2 landing. The Line 5 island lift is registered under Line 6. |
| Wangsimni | [5](../public/station-maps/wangsimni-line5.jpg) B5 ↔ B4 ↔ [2](../public/station-maps/wangsimni-line2.jpg) B2 | 4 | Change on B4 and use the B2 stop of the shaft near Exit 4. Only the Sangwangsimni-bound side of Line 2 is modeled. Confirm the B2 stop on the panel. |

The count includes each direction and distinct elevator path once. At Wangsimni an arrival from Hanyang University is on the Sangwangsimni-bound side. A departure toward Hanyang University uses the other side and is excluded.

### Remaining map gaps

On 2026-12-26 we reviewed the ten outstanding line pairs and the opposite Line 2 platform at Wangsimni. **No additional continuous elevator path could be confirmed.** This describes the map evidence. It does not rule out an on-site alternative or a staff-assisted transfer.

We traced each platform to its elevator, checked the intervening walks and gate banks, and looked for a landing at the destination platform. A dotted transfer arrow also covers stairs and escalators. The wheelchair lift symbol is distinct from the passenger elevator symbol. A shared floor label alone does not establish a level walk. The trip overview now explains each gap in English and Korean and links both diagrams where separate sheets exist.

The diagrams linked below are the primary references. We checked the geometry against Seoul Metro’s December [2D floor plans](https://www.data.go.kr/data/15179304/fileData.do) and [3D floor models](https://www.data.go.kr/data/15179308/fileData.do) where available. The codes identify the station files to inspect in the [2D viewer](https://api.seoulmetro.co.kr:21000/viewer/public/flrpln/2d) and [3D viewer](https://api.seoulmetro.co.kr:21000/viewer/public/flrpln/3d). We excluded the inconsistent Line 4 file labeled 0422 from the Dongdaemun and DDP decisions.

| Station and map | Floor plans checked | Where the trace stops |
| --- | --- | --- |
| [Seoul 1 ↔ 4](../public/station-maps/seoul-line1.jpg) | 0150, 0426 B1 | Steps interrupt the passage. The sheet marks wheelchair lifts and an escalator toward Line 4. |
| [City Hall 1 ↔ 2](../public/station-maps/cityhall-line2.jpg) | 0151, 0201 B1 | Steps separate the B1 approaches. The lower transfer passage does not show an elevator connection from the Line 1 platforms to the Line 2 concourse. |
| [Dongdaemun 1 ↔ 4](../public/station-maps/dongdaemun-line1.jpg) | 0155 B1 and shared diagram | The shared sheet shows steps at the Line 4 end near Exit 9. It does not show a level bypass to the B4 elevator. |
| DDP [2](../public/station-maps/ddp-line2.jpg) ↔ [4](../public/station-maps/ddp-line4.jpg) | 0205 B1 and B2 | Stairs lead from the Line 2 platforms toward B3. The B1 detour via the platform elevators crosses the Line 2 fare boundary. |
| DDP [2](../public/station-maps/ddp-line2.jpg) ↔ [5](../public/station-maps/ddp-line5.jpg) | 0205 and 2537 | The B3–B5 shaft has no Line 2 platform landing. Reaching its B3 door would require the unresolved Line 2–4 connection. |
| Jamsil [2](../public/station-maps/jamsil-line2.jpg) ↔ [8](../public/station-maps/jamsil-line8.jpg) | 0216 B2, 2815 B2 and B3 | One corridor has a ramp. At the Line 8 end the diagrams mark wheelchair lifts by stairs. The B2 landing of a platform elevator alone does not establish a walk from the ramp to that elevator inside the gates. |
| [Sindang 2 ↔ 6](../public/station-maps/sindang-line2.jpg) | 0206 B1 and shared diagram | Stairs and escalators connect the passage near Exits 6–7 to the Line 6 B2 concourse. No elevator bypass is identified. |
| Taereung [6](../public/station-maps/taereung-line6.jpg) ↔ [7](../public/station-maps/taereung-line7.jpg) | 2719 B1, B3 and B4 | Escalators connect B3 to the Line 6 platforms on B2. The B1 halls do not establish an alternative inside the gates. |
| Bulgwang [3](../public/station-maps/bulgwang-line3.jpg) ↔ [6](../public/station-maps/bulgwang-line6.jpg) | 0312 B1 and B2 | The Line 3 approaches show escalators and wheelchair lifts. The upper passage near Exits 6–7 also changes level. |
| Express Bus Terminal [3](../public/station-maps/express-line3.jpg) ↔ [7](../public/station-maps/express-line7.jpg) | 0329 and 2736 B2 | Stairs and escalators span the connection between the two B2 halls. |
| Wangsimni [2](../public/station-maps/wangsimni-line2.jpg) ↔ [5](../public/station-maps/wangsimni-line5.jpg), Hanyang University side | 0208 B1 and B2, 2541 B2 | The B4 shaft reaches one side of the tracks. The B1 gate layout does not confirm an inside-the-gates connection between the opposite platform elevator and that shaft. |

## Verification

Run `node --test src/*.test.js server/*.test.js` and `npm run build`. The [walk tests](../src/roomRoutes.test.js) check all 198 station paths for floor support, obstructions, camera visibility, continuous positions at each step, and the expected gate crossings. Additional tests cover direction filters, entry versus exit instructions, closure restrictions and simulated outages.

Chrome completed all 94 departures, 10 transfers and 94 arrivals in English at 390 × 844 and Korean at 360 × 740. These sweeps used reduced motion and empty service reports. A 320 × 568 trip-planner check used fixture itineraries for Hyehwa, Dongdaemun History & Culture Park, Cheonggu and Wangsimni. It covered direction matching, transfer playback, replay and the unsupported Line 2 side.

The production build and all 101 automated tests passed. The line-pair tests cover all 13 pairs in both orders and check the Wangsimni restriction separately. At 320 × 568, Chrome also checked the 11 gaps in both directions and both languages (44 fixture cases), including the explanations, map destinations and absence of a continuous transfer button. The floor and gate audits reported no issues.

Desktop Chrome at 1280 × 800 also completed the Seongsu Exit 4 departure at normal playback speed, replayed the guide and switched the direction of the Cheonggu transfer.
