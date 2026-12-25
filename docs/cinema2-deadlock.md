# Cinema 2.0: DEADLOCK

DEADLOCK is a turbine-lined steel chamber held shut by two diamond truss gates in front of a four-arm energy X, lit from behind. The
chamber, gates and X come from a four-view camera study, and the walls from its later RESONATOR turbine design. It is a separate scene
from CROSSVAULT.

- Preset: `drmvyz.cinema2.deadlock` ([Cinema2DeadlockPreset.ts](../src/components/vyzualz/cinema2/presets/Cinema2DeadlockPreset.ts))
- Module: `deadlock-native` ([Cinema2DeadlockNativeModule.ts](../src/components/vyzualz/cinema2/modules/Cinema2DeadlockNativeModule.ts))
- Code: [modules/deadlock/](../src/components/vyzualz/cinema2/modules/deadlock/)

## Scene

The chamber is 16 m wide, 11 m high and 40 m long, with a tiled floor, side grates, and ceiling beams with two duct runs. The gates
stand at 6 m and 15 m along it, each on a solid footing that sits flush on the floor, and the X sits just in front of the rear wall.

Each side wall has seven bays of turbine machinery: a lower and an upper fan (28 in all), each with a violet LED ring and a domed bulb on its hub, an amber LED
section between them, mounting rails and paired pipes. Between the bays stand columns of square modules with a leaning brace at the foot.

All geometry is built in code. The fans and LED sections reproduce the RESONATOR source triangle for triangle, with these differences,
made to match the owner's reference pictures:

- The square-module columns are added, and the braces stand at the bay edges.
- The chamber's old 3.6 m columns, pilasters and braces are left out, because they ran through the fans.
- The LED rings sit just outside the blade tips; in the source the blades hid most of them.

The X's glowing bars are cut into 20 segments each so that light can travel along them. The roughness and normal grain is generated, so
the scene loads no models or textures.

The room is lit by three rear spotlights: one red-orange behind the X and two violet ones high at the sides. They cast shadows, and their
glow in the haze is computed in the surface shader. The fan blades turn and do not cast shadows.

## Fans and controls

The fans turn with the beat, the two walls opposite ways, faster through builds and drops. They hold still when paused or with no music.
**Fan Speed** sets the rate (0 stops them; the default is about one turn every twelve beats) and **Wall LEDs** sets the brightness of
the rings, bulbs and sections.

The hub bulbs glow in the core light's colour. They swell with the bass, flare on every kick, and answer the rings in each pattern:

| Pattern | Hub bulbs |
| --- | --- |
| Standoff | Breathe opposite the rings. |
| Crossfire | A checkerboard that inverts on the beat. |
| Charge, Breakout | A tighter packet a step behind the rings. |
| Rotor | A spot running front to back along the lit wall and row. |
| Scissor | The bays the rings leave dark. |
| Full Lock | All on, hit by every beat. |

## Camera views

| View | Position → aim (m) | FOV |
| --- | --- | --- |
| Drop (default) | (0, 1.65, -11.9) → (0, 5.2, 18) | 43° |
| Anchor | (-5.45, 0.92, -3.7) → (-0.5, 4.55, 11.5) | 49° |
| Overwatch | (5.65, 8.5, -5.8) → (-0.35, 4.9, 13.4) | 48° |
| Interlock | (-2.9, 3.8, 1.8) → (0.35, 5.3, 19.7) | 53° |

## Light levels

The study paired each view with a light level. In the scene the level follows the music instead, on every view:

| State | Rear lights | X |
| --- | --- | --- |
| No music source | 0.3 | 0.19 |
| Quiet | 1.25 | 0.65 |
| Driving | 2.0 | 1.05 |
| Drop | 4.0 | 2.2 |

The study's drop level was 5.8; with the fan walls that washed them out.

## Patterns

These seven patterns drive the X, the wall LEDs and the three rear lights.

| Pattern | X and rear lights | Walls |
| --- | --- | --- |
| Standoff | The side lights breathe against each other while a slow swell walks out along the X. | The two walls breathe against each other. |
| Crossfire | The X's diagonals and the two side lights trade every beat. | The walls trade, their two rows crossed. |
| Charge | Packets stream from the tips into the core, which flares as each lands. | A packet runs down both walls toward the core. |
| Breakout | The core fires outward each beat and the sides open as the pulse reaches the tips. | The pulse runs back down the walls toward the camera. |
| Rotor | One arm per half beat, clockwise. | The matching wall and row of fans follows. |
| Scissor | The side lights sweep opposite ways, shearing the gates' shadows; the X steps in dashes. | Every third bay, stepping opposite ways on the two rows. |
| Full Lock | Everything on, hit by every beat. | Everything on. |

On top of the pattern:

- **Kicks and downbeats** send a pulse of light down the chamber from the rear wall; a new phrase sends one back.
- **Snares** flash the tips of the bars and the side light, alternating sides.
- **Builds** fill the X from its tips toward the core, and the walls bay by bay from the front.
- **Downbeats** flash the X and every fan ring.
- **Drops** take everything to the drop level. With Auto Performance on, Full Lock holds for four bars.

## Checking it

`npx vitest run src/components/vyzualz/cinema2/__tests__/Cinema2DeadlockPreset.test.ts` covers the manifest, the geometry counts, the
choreography and the fan rotation. [cinema2-deadlock.html](../src/test/browser/cinema2-deadlock.html) runs the preset on the production runtime with a
scripted music source.
