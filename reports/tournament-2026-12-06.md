# Solver tournament, 6 December 2026

Twelve solvers over forty 16x16 boards: twenty with four robots, twenty with five, half of
them mirrored, at depths four to ten. Fewer moves wins; time only separates solvers that
found equally short answers.

| | |
| --- | --- |
| Run | `results/tournament-2026-12-06.json`, created 2026-12-06T22:36:02Z |
| Limits | 10 s per call, 3 repeats |
| Machine | Intel Core i7-14700, 28 cores, Node v22.23.5 |
| Answers | 480 - 180 legal, 16 suboptimal, 34 unverified, 20 declined, 230 out of scope |

The harvest ran on the `asp-pddl` worktree. Raw results are ignored by git, so this page is
the record; every table below is `rrb report` output and can be rendered again from the same
file:

```sh
rrb report --from results/tournament-2026-12-06.json --view pivot,leaderboard,best,scenarios
```

## Leaderboard

```text
solver                 legal  optimal  excess  wins  ties    geomean     setup
------                 -----  -------  ------  ----  ----    -------     -----
naive-bfs              40/40    40/40       0    10     0   464.5 ms    0.0 ms
kevincox-wasm          20/20    20/20       0    17     0     5.4 ms   98.8 ms
driftingdroids         20/20    20/20       0     0     0    57.5 ms  121.9 ms
johnnoel               20/20    20/20       0     0     0   212.6 ms    0.0 ms
srd                    18/20    15/20       3     0     0    31.8 ms    0.0 ms
srd-fast               18/20    13/20       7     1     1     9.3 ms    0.0 ms
subgoal-decomposition  12/20     4/20      21     3     1     2.0 ms    0.0 ms
kwazinator             10/10    10/10       0     2     4     3.3 ms   83.4 ms
fogleman               10/10    10/10       0     2     4     3.4 ms   84.6 ms
lireer                 10/10    10/10       0     0     1     7.5 ms   87.1 ms
pddl-fd                10/20    10/20       0     0     0  2647.6 ms    0.0 ms
clingo-asp              8/20     8/20       0     0     0  2395.3 ms    0.0 ms
```

## Winners

```text
puzzle                    best
------                    ----
mirror-pair-south-1-4-r4  naive-bfs
mirror-pair-south-1-4-r5  kevincox-wasm
stock-78be7d-1-8-r4       naive-bfs
stock-78be7d-1-8-r5       kevincox-wasm
open-south-1-4-r4         kwazinator, lireer, srd-fast
open-south-1-4-r5         srd-fast
open-twin-1-2-r4          kwazinator
open-twin-1-2-r5          kevincox-wasm
mirror-pair-south-1-5-r5  kevincox-wasm
open-twin-1-10-r4         fogleman, subgoal-decomposition
open-twin-1-10-r5         subgoal-decomposition
open-east-1-5-r4          kwazinator
open-twin-1-3-r5          kevincox-wasm
stock-894320-1-7-r5       kevincox-wasm
mirror-pair-south-1-5-r4  naive-bfs
open-east-1-5-r5          kevincox-wasm
open-north-1-8-r4         subgoal-decomposition
open-north-1-8-r5         subgoal-decomposition
open-south-1-9-r5         kevincox-wasm
open-twin-1-3-r4          fogleman, kwazinator
open-twin-1-6-r4          fogleman, kwazinator
open-twin-1-6-r5          kevincox-wasm
stock-894320-1-7-r4       naive-bfs
stock-f72863-1-6-r4       naive-bfs
stock-f72863-1-6-r5       kevincox-wasm
mirror-pair-north-1-1-r4  naive-bfs
mirror-pair-north-1-1-r5  kevincox-wasm
mirror-scatter-1-10-r4    naive-bfs
mirror-scatter-1-10-r5    kevincox-wasm
mirror-tangle-1-9-r4      naive-bfs
mirror-tangle-1-9-r5      kevincox-wasm
open-north-1-7-r4         fogleman
open-north-1-7-r5         kevincox-wasm
stock-aa8a24-1-3-r4       naive-bfs
stock-aa8a24-1-3-r5       kevincox-wasm
mirror-pair-north-1-2-r4  naive-bfs
mirror-pair-north-1-2-r5  kevincox-wasm
open-south-1-1-r4         fogleman
open-south-1-1-r5         kevincox-wasm
open-south-1-9-r4         fogleman, kwazinator
```

## Scenarios

```text
scenario                                        subgoal-decomposition  kevincox-wasm  naive-bfs  kwazinator  fogleman  lireer  srd-fast  srd  driftingdroids  johnnoel  clingo-asp  pddl-fd
--------                                        ---------------------  -------------  ---------  ----------  --------  ------  --------  ---  --------------  --------  ----------  -------
open · 4 robots · 10 puzzles · 11/12 entered    1.0×                   –              76×        1.2×        1.2×      2.7×    3.2×      11×  19×             36×       916×        1028×
mirrors · 4 robots · 10 puzzles · 1/12 entered  –                      –              1.0×       –           –         –       –         –    –               –         –           –
open · 5 robots · 10 puzzles · 9/12 entered     1.0×                   1.3×           201×       –           –         –       4.8×      12×  17×             120×      1064×       1068×
mirrors · 5 robots · 10 puzzles · 2/12 entered  –                      1.0×           164×       –           –         –       –         –    –               –         –           –
```

## Pivot

```text
puzzle                    robots  opt  naive-bfs       johnnoel        subgoal-decomposition  driftingdroids  fogleman    kevincox-wasm  kwazinator    lireer       srd            srd-fast     clingo-asp      pddl-fd
------                    ------  ---  ---------       --------        ---------------------  --------------  --------    -------------  ----------    ------       ---            --------     ----------      -------
mirror-pair-south-1-4-r4       4    4  ✓ 4.1 ★         –               –                      –               –           –              –             –            –              –            –               –
mirror-pair-south-1-4-r5       5    4  ✓ 8.5 3.0×      –               –                      –               –           ✓ 2.9 ★        –             –            –              –            –               –
stock-78be7d-1-8-r4            4    4  ✓ 11.8 ★        –               –                      –               –           –              –             –            –              –            –               –
stock-78be7d-1-8-r5            5    4  ✓ 21.8 9.0×     –               –                      –               –           ✓ 2.4 ★        –             –            –              –            –               –
open-south-1-4-r4              4    5  ✓ 31.7 14×      ✓ 27.8 12×      +1 1.4                 ✓ 49.0 21×      ✓ 2.7 1.1×  –              ✓ 2.4 ★       ✓ 2.3 ★      ✓ 3.5 1.5×     ✓ 2.4 ★      ✓ 685.4 292×    ✓ 1120.5 478×
open-south-1-4-r5              5    5  ✓ 37.5 19×      ✓ 82.4 42×      +1 1.4                 ✓ 47.0 24×      –           ✓ 2.5 1.3×     –             –            ✓ 4.0 2.0×     ✓ 2.0 ★      ✓ 712.6 360×    ✓ 1468.3 742×
open-twin-1-2-r4               4    5  ✓ 23.3 11×      ✓ 8.4 3.8×      +3 1.3                 ✓ 47.0 21×      ✓ 2.6 1.2×  –              ✓ 2.2 ★       ✓ 4.0 1.8×   ✓ 21.3 9.7×    ✓ 10.2 4.6×  ✓ 2821.8 1282×  ✓ 1496.6 680×
open-twin-1-2-r5               5    5  ✓ 68.7 24×      ✓ 35.1 12×      +3 1.5                 ✓ 48.0 17×      –           ✓ 2.8 ★        –             –            ✓ 24.2 8.6×    ✓ 11.3 4.0×  ✓ 3354.7 1192×  ✓ 3042.2 1081×
mirror-pair-south-1-5-r5       5    6  ✓ 571.4 193×    –               –                      –               –           ✓ 3.0 ★        –             –            –              –            –               –
open-twin-1-10-r4              4    6  ✓ 49.7 23×      ✓ 39.0 18×      ✓ 2.3 1.1× ★           ✓ 47.0 22×      ✓ 2.1 ★     –              ✓ 2.7 1.3×    ✓ 4.7 2.2×   ✓ 27.7 13×     ✓ 19.3 9.1×  ✓ 3347.2 1574×  ✓ 1490.9 701×
open-twin-1-10-r5              5    6  ✓ 209.6 69×     ✓ 122.9 40×     ✓ 3.1 ★                ✓ 56.0 18×      –           ✓ 3.6 1.2×     –             –            ✓ 65.9 22×     ✓ 53.8 18×   ✓ 3398.7 1114×  ✓ 2837.0 930×
open-east-1-5-r4               4    7  ✓ 58.3 27×      ✓ 27.0 13×      +3 2.8                 ✓ 62.0 29×      ✓ 3.7 1.7×  –              ✓ 2.1 ★       ✓ 3.3 1.6×   ✓ 12.4 5.8×    ✓ 3.1 1.5×   ✓ 2535.1 1193×  ✓ 1373.7 646×
open-twin-1-3-r5               5    7  ✓ 452.9 149×    ✓ 551.7 182×    ⏱ 1.4                  ✓ 50.0 16×      –           ✓ 3.0 ★        –             –            ✓ 31.6 10×     ✓ 10.1 3.3×  ✓ 8127.4 2682×  ⏱ 10011.4
stock-894320-1-7-r5            5    7  ✓ 669.0 192×    –               –                      –               –           ✓ 3.5 ★        –             –            –              –            –               –
mirror-pair-south-1-5-r4       4    8  ✓ 1076.9 ★      –               –                      –               –           –              –             –            –              –            –               –
open-east-1-5-r5               5    8  ✓ 632.7 193×    ✓ 713.7 217×    +2 2.0                 ✓ 66.0 20×      –           ✓ 3.3 ★        –             –            ✓ 40.0 12×     ✓ 26.6 8.1×  ⏱ 10012.8       ✓ 5737.2 1747×
open-north-1-8-r4              4    8  ✓ 1149.3 604×   ✓ 306.1 161×    ✓ 1.9 ★                ✓ 53.0 28×      ✓ 5.2 2.7×  –              ✓ 5.8 3.1×    ✓ 17.5 9.2×  ✓ 33.0 17×     ✓ 4.7 2.5×   ⏱ 10006.1       ⏱ 10012.3
open-north-1-8-r5              5    8  ✓ 9254.1 7001×  ✓ 1850.0 1399×  ✓ 1.3 ★                ✓ 105.0 79×     –           ✓ 13.5 10×     –             –            ✓ 69.6 53×     ✓ 8.1 6.1×   ⏱ 10011.2       ⏱ 10011.6
open-south-1-9-r5              5    8  ✓ 2257.3 543×   ✓ 807.3 194×    ⏱ 1.3                  ✓ 52.0 13×      –           ✓ 4.2 ★        –             –            +1 69.6 5.1×   +1 13.7      ⏱ 10010.7       ⏱ 10010.3
open-twin-1-3-r4               4    8  ✓ 410.3 142×    ✓ 168.5 58×     ⏱ 1.4                  ✓ 49.0 17×      ✓ 3.0 ★     –              ✓ 2.9 ★       ✓ 5.6 1.9×   ✓ 44.5 15×     ✓ 7.4 2.5×   ⏱ 10009.6       ✓ 7142.1 2467×
open-twin-1-6-r4               4    8  ✓ 762.5 160×    ✓ 336.8 71×     ⏱ 1.8                  ✓ 57.0 12×      ✓ 4.8 ★     –              ✓ 5.1 1.1× ★  ✓ 13.0 2.7×  ⏱ 196.6        ⏱ 4.3        ⏱ 10007.8       ⏱ 10013.7
open-twin-1-6-r5               5    8  ✓ 2931.1 351×   ✓ 1018.0 122×   ⏱ 2.5                  ✓ 83.0 9.9×     –           ✓ 8.3 ★        –             –            ⏱ 307.4        ⏱ 4.9        ⏱ 10012.4       ⏱ 10010.3
stock-894320-1-7-r4            4    8  ✓ 350.1 ★       –               –                      –               –           –              –             –            –              –            –               –
stock-f72863-1-6-r4            4    8  ✓ 895.3 ★       –               –                      –               –           –              –             –            –              –            –               –
stock-f72863-1-6-r5            5    8  ✓ 3459.9 383×   –               –                      –               –           ✓ 9.0 ★        –             –            –              –            –               –
mirror-pair-north-1-1-r4       4    9  ✓ 1084.5 ★      –               –                      –               –           –              –             –            –              –            –               –
mirror-pair-north-1-1-r5       5    9  ✓ 7912.9 1194×  –               –                      –               –           ✓ 6.6 ★        –             –            –              –            –               –
mirror-scatter-1-10-r4         4    9  ✓ 468.6 ★       –               –                      –               –           –              –             –            –              –            –               –
mirror-scatter-1-10-r5         5    9  ✓ 2431.0 308×   –               –                      –               –           ✓ 7.9 ★        –             –            –              –            –               –
mirror-tangle-1-9-r4           4    9  ✓ 1172.4 ★      –               –                      –               –           –              –             –            –              –            –               –
mirror-tangle-1-9-r5           5    9  ✓ 4213.5 493×   –               –                      –               –           ✓ 8.6 ★        –             –            –              –            –               –
open-north-1-7-r4              4    9  ✓ 446.6 153×    ✓ 226.2 77×     +5 5.9                 ✓ 55.0 19×      ✓ 2.9 ★     –              ✓ 3.3 1.1×    ✓ 12.0 4.1×  ✓ 97.0 33×     +2 18.4      ⏱ 10007.3       ✓ 9488.4 3248×
open-north-1-7-r5              5    9  ✓ 2335.4 232×   ✓ 968.3 96×     +3 2.4                 ✓ 66.0 6.6×     –           ✓ 10.1 ★       –             –            ✓ 179.3 18×    +2 29.2      ⏱ 10012.6       ⏱ 10012.0
stock-aa8a24-1-3-r4            4    9  ✓ 1056.7 ★      –               –                      –               –           –              –             –            –              –            –               –
stock-aa8a24-1-3-r5            5    9  ✓ 7447.1 516×   –               –                      –               –           ✓ 14.4 ★       –             –            –              –            –               –
mirror-pair-north-1-2-r4       4   10  ✓ 723.8 ★       –               –                      –               –           –              –             –            –              –            –               –
mirror-pair-north-1-2-r5       5   10  ✓ 4252.0 407×   –               –                      –               –           ✓ 10.5 ★       –             –            –              –            –               –
open-south-1-1-r4              4   10  ✓ 630.6 148×    ✓ 170.6 40×     ⏱ 1.9                  ✓ 59.0 14×      ✓ 4.3 ★     –              ✓ 4.8 1.1×    ✓ 15.0 3.5×  +1 320.0 16×   +1 19.7      ⏱ 10010.7       ⏱ 10011.3
open-south-1-1-r5              5   10  ✓ 2758.8 376×   ✓ 1778.9 242×   ⏱ 2.2                  ✓ 72.0 9.8×     –           ✓ 7.3 ★        –             –            +1 404.4 9.8×  +1 41.2      ⏱ 10010.9       ⏱ 10010.7
open-south-1-9-r4              4   10  ✓ 780.1 213×    ✓ 587.7 160×    ⏱ 1.7                  ✓ 53.0 14×      ✓ 3.7 ★     –              ✓ 3.7 ★       ✓ 16.9 4.6×  ✓ 92.5 25×     ✓ 30.1 8.2×  ⏱ 10010.5       ⏱ 10010.5
```

## Who fell short

`suboptimal` is a legal answer that took more moves than the puzzle needs, `unverified` a
search that stopped before proving anything, `declined` a solver refusing a board it could not
encode, and `out of scope` a board outside the scope the solver declares.

| solver | legal | suboptimal | unverified | declined | out of scope |
| --- | --- | --- | --- | --- | --- |
| naive-bfs | 40 | 0 | 0 | 0 | 0 |
| driftingdroids | 20 | 0 | 0 | 0 | 20 |
| johnnoel | 20 | 0 | 0 | 0 | 20 |
| kevincox-wasm | 20 | 0 | 0 | 20 | 0 |
| srd | 15 | 3 | 2 | 0 | 20 |
| srd-fast | 13 | 5 | 2 | 0 | 20 |
| fogleman | 10 | 0 | 0 | 0 | 30 |
| kwazinator | 10 | 0 | 0 | 0 | 30 |
| lireer | 10 | 0 | 0 | 0 | 30 |
| pddl-fd | 10 | 0 | 10 | 0 | 20 |
| clingo-asp | 8 | 0 | 12 | 0 | 20 |
| subgoal-decomposition | 4 | 8 | 8 | 0 | 20 |

Every one of kevincox-wasm's twenty declines is a four-robot board: its native format takes
exactly five robots and a full 16x16 board has no empty square to park a spare on. It still
tops seventeen of the twenty five-robot boards, while naive-bfs, the only solver that answers
all forty, tops ten of the twenty four-robot boards.
