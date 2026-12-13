# India Gate: 5 s 3D drone shot (2026-12-13)
- Request: "Ek 5 sec ki 3d real india gate ka animation drone shot banao"
- Engine: Remotion + three.js (src/Gate.tsx). 1440x2560, 30 fps, 150 frames. Render: `bash tools/render.sh` (3 chunks, concurrency 2: 4 workers ran out of memory).
- Model: piers with side arches, main arch (9.1 m), red sandstone plinth, attic with "INDIA / MCMXIV / MCMXIX", stepped top and a shallow bowl, approx. 42 m tall. Canopy (chhatri) 150 m east. Kartavya Path with lawns, canals and tree rows, hexagon road with cars, about 520 people.
- Look: golden-hour Sky shader, sun from the front-left with soft shadows, haze fog, slight grade and vignette.
- Gotcha: logarithmicDepthBuffer switches off directional shadows. Use near 3 / far 12000 and polygonOffset on ground strips instead.
- Drone move: starts low over Kartavya Path, then rises, pushes in and orbits about 37° to a 3/4 hero frame. Tag "INDIA GATE" from 0.4 to 4.2 s. Handle bottom right. Audio track is silent.
