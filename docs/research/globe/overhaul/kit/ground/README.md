# Photographs of the ground's light in the app itself (step 9, D1220 to D1227)

`photographer.mjs` opens the built app in the test browser with one world and waits for jobs, so that a second look costs no second opening:

    KEEP=<folder of projects> RELIEF=1 STAY=<job folder> node photographer.mjs <built copy of the app> <pictures> <port> <world>
    sh job.sh <job folder> '{"shots":"<shots.mjs>","only":"<name>","size":"1916x1118","out":"<folder, whole path>"}'

- **World**: `earth`; `solar` (the real solar system); `sim:-` (an invented planet with its relief made; the first opening makes it, minutes; `KEEP` keeps it);
  `quick:<preset>`; `system:home`, `three`, `giant`, `forge` (systems of `../suns/systems.mjs`).
- **A shot**: `to: [lon, lat]` the place looked at, `sun` how high its star stands there (degrees), `side` evening or morning, `km` the eye's height, `far` its distance over the ground,
  `turn` 0 toward the star, 90 with it on the left, 180 away, `down: true` straight down, `whole: [phase, radii, fov, lift]` the ball from afar, `set` the look, `time` (always give it to compare two copies:
  each page has its own clock).
- **Jobs**: `swap: true` takes a new build without opening anew; `times: {rounds, n}` times the shots (on the move, at rest); `screen` photographs the whole page, at rest and on the move; `quit`.

Before and now: a copy of the app as it was (`git archive <commit>`, built) on another port. The same dot for dot: `../air/same.py`. At most three copies at once (2.6 GB each).

`earth-in-system.mjs` (D1230), a job for `../system/app/app.mjs`: when a planet that is the real Earth is seen, in a system of one's own opened as the first globe, by which drawing, and when its pictures are
there. On Windows, now beside an earlier state: `[globe: first <commit>]` in the last commit's message, then the check `globe`.
