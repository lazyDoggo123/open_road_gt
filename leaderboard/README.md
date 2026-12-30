# Open Road GT leaderboard

The GitHub Pages game at https://lazydoggo123.github.io/open_road_gt/ uses
https://open-road-gt-times.indigoolm2048.chatgpt.site/times for new race results.
The Cloudflare Worker and D1 database are hosted separately through Sites.
Publishing the game on GitHub Pages does not redeploy the Worker.

The Worker source is `worker.mjs`. The deployed Sites project is
`appgprj_6b345c4950b48191b13351b09c3538f8` with the database bound as `DB`.
For server changes, update the existing Sites project and append schema changes
under `drizzle/`. Keep course lengths, obstacle counts and vehicle speeds in sync
with the game when adding or changing maps and cars.

Run `node leaderboard/test.mjs` from the repository root with Node 24.
Tests use in-memory SQLite and simulated browser sessions. They never submit
scores to the live board.

## Results

The game sends new finishes with a public nickname, map, car, paint, elapsed
milliseconds and obstacles dodged. A private per-finish key allows retries and
tag edits. Public reads return at most five finishes for the selected map and
optional car, sorted by time and then submission order. A player can hold more
than one place. The server checks the submitted values and rejects impossible
times but does not replay races or verify driver identities.

The browser keeps its own personal records, garage, ghosts and race checkpoints.
Older records are never imported into the public leaderboard. Pending results
retry on reconnect or when the game reopens. Local file copies and development
origins use personal records only.

## Developer gifts

Players open **Car Shop → Special** on the published game and select a locked
car to see their 16-character Garage ID. This random ID belongs to the current
browser profile. It is separate from the public driver tag.

The Sites project owner can grant a car by setting a Worker environment variable
named `GIFT_` followed by that uppercase Garage ID. Set the value to a
comma-separated list of car keys, retaining any previous grants for the garage.
Use the Sites environment variable settings on the leaderboard project. Apply
the configuration to the live deployment and have the player click **Check gifts**
in the same browser. Never put player IDs or admin credentials in this repository.

| Key | Car | Alternative unlock |
| --- | --- | --- |
| `tempest` | Tempest R | Win a Rivals race at any difficulty |
| `ion` | Ion LM | Win Rivals on three different maps at Pro difficulty |
| `eclipse` | Eclipse | Developer gift only |

The service only returns gifts for the submitted ID. There is no public grant
endpoint. Claimed cars stay in the browser save, even if a grant is later removed.
Clearing site data removes the Garage ID and garage. Local ownership is not
tamper-proof.
