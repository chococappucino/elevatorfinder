# Elego design review — next stream brief

Saved 2026-12-24. This is a product review and design proposal, not an implemented redesign.

## Resume here

1. Open this page and the two concepts below.
2. Decide the wording and placement of the route-confidence summary. This is the first design change to build.
3. Redesign the station-to-station result around the current step: entrance, ride, transfer, exit.
4. Separate elevator operating status from door/location confidence and continuous step-free access.
5. Review PR #2 before merging it. PRs #6 and #7 remain drafts with conflicts.

## What was reviewed

The live GitHub Pages app was inspected at a 390 px phone width. The checks covered the Hyehwa → Seongsu station journey, a Seongsu station-elevator search, and the Seongsu 3D model. Relevant React and server code was read. Elevator positions, actual service status, step-free corridors, screen-reader behavior, and a physical phone experience were not independently verified. No new screenshots were attached to the review request.

## Candid assessment

The interface looks like a complete exit-to-exit guide before it has confirmed a continuous step-free route. The long safety qualification appears after the journey. On a phone, the rider has to read several cards and reveal hidden entrance options to find the action that matters now. A detailed 3D model can look more authoritative than the underlying station data.

Preserve the calm color palette, bilingual search, saved stations and recent trips, original station-map links, and the rule that conflicting door records must not produce a guessed recommendation.

## Highest-impact changes

| Order | Problem seen in the current app | Proposed fix |
| --- | --- | --- |
| 1 | “Exit to exit guide” and a time estimate appear before the step-free limitation. | Put a short route-confidence summary under the trip title. State each uncertain connection at its own step. |
| 2 | A train-door label can be mistaken for the boarding station's elevator. | Say “For the elevator at your next stop,” name that stop and line, and show a position only when direction and sources agree. |
| 3 | Street elevators at the start are collapsed; transfer instructions are mostly generic sign cues. | Show entrance options immediately. Make the transfer a short sequence with connection confidence. |
| 4 | “All in service” can coexist with conflicting door records. | Show separate fields for equipment operation, location confidence, and step-free continuity. Add source and checked time when available. |
| 5 | The 3D view says “Not to scale” below the model and does not confirm the complete route. | Put “Illustrative model — path not verified” above it. Use distinct visual treatment for sourced equipment and unconfirmed walking links. |

## Screen direction

- **Home:** One prominent station-to-station planner. Saved stations, recent trips, and a station-elevator lookup are secondary. Use “Plan trip”; do not promise a guaranteed elevator route.
- **Station result:** Lead with station, line, platform/street choice, direction, elevator position, status, and source. Do not leave the search form above the result. Keep 3D as an optional “Explore layout” action.
- **Journey:** Show a route-confidence summary before the steps. Focus on the current action and preview the next. Compare route alternatives by accessible-connection confidence as well as travel time. Name a next stop as a *next stop*, not as a platform headsign.
- **3D:** Show a clearly visible person pushing a stroller for orientation, a text equivalent for every action, large touch targets, and the original operator map. A solid path should mean verified; a dashed path should mean illustrative; an unknown connection should not be drawn as a navigable path.
- **Korean and English:** Use short primary instructions, official station names, line badges, and labels next to icons. Avoid ambiguous “Car 7 · Door 1” wording; name the arrival station and say “Train door 7-1” when verified.

## Design concepts

These are conceptual mockups. Example copy, station detail, service status, and model geometry are **not field-verified** and should not be treated as directions.

![Home and station-result concepts](review-concepts/home-and-station.png)

![Journey and 3D concepts](review-concepts/journey-and-3d.png)

## Pull requests checked on 2026-12-24

- [#2 — fix: abort old searches](https://github.com/chococappucino/elevatorfinder/pull/2): open, not a draft, and GitHub reports it as mergeable. It changes `src/navigationMain.jsx` with a substantial route-search refactor. The original PR merged locally, passed 137 existing tests, and built. A focused UI test then found that the submit button stayed disabled during an unfinished search, so the replacement search could not be started. A corrected version, with the regression test included in the regular suite, is saved on the [tested fix branch](https://github.com/chococappucino/elevatorfinder/tree/review/pr2-tested-fix); 138 tests and the build pass there. **Neither version has been merged into the live app.**
- [#6 — interactive 3D elevator guide for Hyehwa](https://github.com/chococappucino/elevatorfinder/pull/6): open draft; GitHub reports merge conflicts. Its branch is older than the current 3D work. Do not merge without reconciling it with `main`.
- [#7 — station guidance and amenities](https://github.com/chococappucino/elevatorfinder/pull/7): open draft; GitHub reports merge conflicts. Its description says live amenity data still needs verification. Do not merge without reviewing current overlap and validating its data.

PR #8 was already merged into `main` before this review.

## Next stream's first build task

Implement a trip-level evidence card before the route steps with four rows: entrance, boarding position at the next stop, transfer connection, and exit. Each row should say **Confirmed**, **Operator-reported**, or **Not confirmed**. Do not use “confirmed” for a continuous step-free path unless that exact connection has been verified. Then test the Hyehwa → Seongsu trip and one route with a conflicting elevator position on a phone-sized viewport.
