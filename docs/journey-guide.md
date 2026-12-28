# 3D journey guide

## Preview a trip

Open **Station routes** (역간 길찾기), search for your stations and choose **Show station guide**. The result immediately shows the complete route steps in one vertical page, including reported street-level elevator exits at the departure and arrival stations. **Preview journey in 3D** opens a moving example using one mapped entrance and exit.

The route page shows the original start, ride, transfer and arrival cards in one vertical scroll, including the recorded arrival elevator position, signs, street elevators and map links. **Route checks** opens the separate data-confidence overlay; it does not certify a continuous step-free trip.

Select the traveler portrait in the 3D viewer. The default traveler pushes a stroller. Choose **Wheelchair**, **Suitcase** or **Walking** to change the figure. The preview pauses at the same step. Press **Play** to continue. The choice applies to all 3D guides and is stored on this device when local storage is available. It does not change the route, check clearances or certify accessibility.

- On a direct trip, the guide connects the departure walk, the train ride and the arrival walk. Each additional subway leg adds a transfer section and another ride.
- On the boarding platform, **Here** marks the elevator near the departure train. A second cue identifies the elevator near the arrival platform. It only shows a car and door when the direction, open lift report and inventory agree. Train layouts may vary. At Cheonggu, two Line 5 directions are recorded under Line 6, so the walk omits those door numbers.
- The section selector jumps directly to any walk or ride. The segmented strip shows overall progress. A striped segment marks a section the player cannot trace. Previous and next move one instruction at a time, including across section boundaries. A manual jump pauses playback.
- Choose 0.5×, 1×, 2× or 4×. The circular arrow restarts the whole trip. **Replay** is available at the end. On devices requesting reduced motion, playback starts paused. Switching to another tab pauses playback.
- In station views, drag to rotate, pinch to zoom, or focus the canvas and use the arrow and +/− keys. Use the reset button to follow the passenger again. Escape closes the guide.

## What the preview can establish

The station walks use the [mapped arrivals](continuous-arrivals.md) and [departures and transfers](continuous-departures-transfers.md). Check the original station maps linked in each station section. Floor sequences, gates and specific lift changes are part of the route. Distances, train models, track geometry, door animations and playback times are illustrative. The stop order comes from the selected itinerary. The preview does not track the rider or the actual train.

On a side platform, a missing or unmatched adjacent stop can prevent a verified walk. A shared island may still be usable without a directional door hint. A missing map, unknown change, unsupported direction or reported outage stops automatic playback. **Preview next section** lets the rider inspect the rest of the itinerary without asserting a connection across the gap. Check station signs and ask staff before proceeding.

Gangbyeon and Sangwangsimni have street-level limits. The guide flags them before playback and when getting off the train. At Gangbyeon the modeled path ends inside the exit steps. At Sangwangsimni it ends at the street lift on the Exits 2–3 side. The onward path to Exit 1-1 is unverified. Departures begin at those same limits.

The guide refreshes station-wide elevator reports on opening, on returning to the tab, and every five minutes while visible. Tap the status control to check again. The Seoul data service is cached for up to five minutes by the server. A matching outage on any required elevator blocks the walk. If another mapped entrance or exit serves the same platform, the rider can select it. The player does not silently switch a pinned exit, use the opposite platform, or reroute the train itinerary.

An open preview stays in memory during connection loss. Live facility cards are hidden offline. Previously reported outages survive missing reports. Reconnecting requests new reports for an open preview. An unavailable report does not establish that a lift is running. If 3D rendering fails, the controls still step through the written directions and train stops. Viewing a map or opening a new trip can require a connection.

## Reference trips

| Search | What to check |
| --- | --- |
| Ttukseom → Seongsu, Line 2 | Start at Exit 3 or 6. The Ttukseom sign for Seongsu is 7–1. At Seongsu the elevator is near 4–4. The Exit 4 walk goes from 3F to the 2F gates and down to 1F. |
| Hyehwa → Cheonggu via Dongdaemun History & Culture Park | Check the Line 4 boarding cue, the map-only transfer shaft between B3 and B5 and the three elevator rides from Cheonggu Line 5. Confirm the transfer elevator with staff. |
| Hyehwa → Taereung via Dongdaemun History & Culture Park and Cheonggu | A seven-section test itinerary checks the B3 change at Cheonggu and the Line 6 side toward Sindang. |
| Hyehwa → Seongsu via Dongdaemun History & Culture Park | The transfer between Lines 4 and 2 pauses with the map explanation and both source sheets. The following Line 2 ride requires an explicit preview action. |

The route provider can return a different itinerary. Verify the selected line sequence before comparing a live search with these cases.

## Maintenance

The [itinerary builder](../src/journeyModel.js) selects the station paths, merges operating reports and creates a stop timeline. The [player](../src/JourneyPlayer.jsx) uses [one clock](../src/useJourneyPlayback.js) and mounts the current [station or train scene](../src/JourneyScene.jsx) on demand. The 3D train uses a repeatable [schematic scene](../src/journeyTrainScene.js). A section with a map gap has no walk timeline.

Run `pnpm test` and `pnpm run build`. The [journey tests](../src/journeyModel.test.js) exercise all 94 mapped departures, 10 transfers and 94 arrivals, train motion, direction, missing stops, map limits, report conflicts and outages. The [route checks](../src/roomRoutes.test.js) cover station walk geometry and each modeled line pair.

For the GitHub Pages build, use the environment settings in [the publishing workflow](../.github/workflows/pages.yml) and keep `GITHUB_PAGES=true` set for the browser check. This tests the `/elevatorfinder/` path. The published API restricts browser requests to the published origin.

### Repeat the browser checks

With Chrome and the optional Playwright package available, run `node qa/checkJourney.mjs` after building. The [browser check](../qa/checkJourney.mjs) serves `dist` on a local port. Pass a different production build directory as the first argument if needed. For an external Playwright installation, point `NODE_PATH` to its parent `node_modules` directory.

Chrome is the default. Set `JOURNEY_BROWSER` to `msedge` to test Microsoft Edge. To test the other engines, install the matching Playwright browser with `playwright install webkit` or `playwright install firefox`, then set `JOURNEY_BROWSER` to `webkit` or `firefox`. The walk checks require WebGL. The Firefox check uses a touch-enabled browser window at phone dimensions.

The [trip fixtures](../qa/journeyCases.js) cover each mapped platform elevator and exit pair once per direction, plus each supported transfer. They use empty service reports. The browser check opens the guide in English and Korean, changes travelers, reloads the preference, checks focus after closing each dialog and steps through each walk. It verifies the displayed floors, map links, mobile layout, next ride and final replay action.

For the Seongsu Exit 4 walk, the test also samples the rendered route at the 2F gates. A label alone could remain visible when the scene disappeared after an instruction wrapped. For every transfer, the test checks that the full section name fits at 320 pixels. To reproduce these checks manually, pause at the gates, rotate the device, change the traveler and continue to 1F. On a Korean DDP transfer, confirm that both line numbers are readable.

### QA results

The release checks cover 25 modeled stations and 198 station walks per language. The default stroller and other characters use the same ground coordinates through animated cabins, transfers and train doors. The browser suite checks English at 320 × 568 and Korean at 360 × 740. The Cheonggu check also opens the standalone guide, changes the traveler and tests both **Show exit** and **Back to station map**.

The reference checks include a seven-section wheelchair trip, a stop at an unsupported transfer, the Seongsu 2F gate connection, an unavailable street lift, restoration of service, connection loss, reduced motion and WebGL failure. Test service reports are examples. Check posted signs and current elevator service before traveling.
