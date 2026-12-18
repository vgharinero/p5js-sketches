# A* Pathfinding Visualizer

**[▶ Run it](https://vgharinero.github.io/p5js-sketches/sketches/a-star/)**

![A maze with explored cells and the shortest path](preview.png)

Watch a search algorithm explore a maze one node at a time, then edit the maze and see the path re-route live.

## Controls

| Input | Action |
|---|---|
| Click / drag on the grid | Draw walls (or erase them, if you start on a wall) |
| Drag the green / red square | Move the start / goal |
| <kbd>Space</kbd> or **Run** | Run / pause the animated search |
| **Step** | Expand a single node |
| <kbd>M</kbd> or **New maze** | Generate a new maze |
| **Speed** slider | Nodes expanded per frame (1 to ~200) |

**Light blue** cells are the open set (discovered, waiting to be expanded), **dark blue** the closed set (already expanded), and the **yellow** line is the path.

## How it works

- **[`scripts/pathfinding.js`](scripts/pathfinding.js)**: one `Search` class runs all three algorithms. They only differ in how they rank open nodes (`g` = cost so far, `h` = Manhattan distance to the goal):

  | Algorithm | Priority | Result |
  |---|---|---|
  | A\* | `g + h` | Shortest path, visits few nodes |
  | Dijkstra | `g` | Shortest path, visits everything nearby |
  | Greedy best-first | `h` | Fast, but the path is not always the shortest |

  The open set is a binary min-heap. A node gets pushed again whenever a cheaper route to it turns up, and stale entries are skipped when popped. `step()` expands one node, which is what makes the animation possible.
- **[`scripts/maze.js`](scripts/maze.js)**: a randomized depth-first ("recursive backtracker") maze generator. Optional *braiding* knocks out some extra walls so the maze has loops, which is where A\*, Dijkstra and greedy search visibly disagree.
- Both modules are plain UMD scripts, so the same code runs in the browser and in Node for the [unit tests](../../tests/a-star.test.js). The tests check A\* and Dijkstra against a breadth-first search on 300 random grids, among other things.

## The 2019 version

The original sorted the open list by `h` only, so it was really greedy best-first search and not A\*. Its bounds checks also used `> 0` instead of `>= 0`, so a path could never enter the first row or column. Both bugs have regression tests, one of which uses the original hand-drawn map.
