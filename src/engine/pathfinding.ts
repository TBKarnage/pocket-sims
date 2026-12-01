import { CATALOG_BY_ID, getRotatedFootprint } from '../data/catalog';
import { GameState, PlacedObject, WallSide } from '../types/game';

export interface TileCoord {
  x: number;
  y: number;
}

export function isInsideLot(state: GameState, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < state.lotWidth && y < state.lotHeight;
}

export function hasWallEdge(
  state: GameState,
  wx: number,
  wy: number,
  side: WallSide
): boolean {
  return state.walls.some((w) => w.x === wx && w.y === wy && w.side === side);
}

export function hasDoorForWallEdge(
  state: GameState,
  wx: number,
  wy: number,
  side: WallSide
): boolean {
  return state.objects.some((obj) => {
    const def = CATALOG_BY_ID[obj.catalogId];
    if (!def?.isDoor) return false;
    if (obj.x === wx && obj.y === wy) return true;
    if (side === 'n' && obj.x === wx && obj.y === wy - 1) return true;
    if (side === 'w' && obj.x === wx - 1 && obj.y === wy) return true;
    return false;
  });
}

export function isWallBlockingStep(
  state: GameState,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number
): boolean {
  const dx = toX - fromX;
  const dy = toY - fromY;

  if (dx === 0 && dy === -1) {
    return hasWallEdge(state, fromX, fromY, 'n') && !hasDoorForWallEdge(state, fromX, fromY, 'n');
  }
  if (dx === 0 && dy === 1) {
    return hasWallEdge(state, fromX, fromY + 1, 'n') && !hasDoorForWallEdge(state, fromX, fromY + 1, 'n');
  }
  if (dx === -1 && dy === 0) {
    return hasWallEdge(state, fromX, fromY, 'w') && !hasDoorForWallEdge(state, fromX, fromY, 'w');
  }
  if (dx === 1 && dy === 0) {
    return hasWallEdge(state, fromX + 1, fromY, 'w') && !hasDoorForWallEdge(state, fromX + 1, fromY, 'w');
  }
  return true;
}

export function isTileWalkable(
  state: GameState,
  x: number,
  y: number,
  ignoreObjectId?: string
): boolean {
  if (!isInsideLot(state, x, y)) return false;

  for (const obj of state.objects) {
    if (obj.id === ignoreObjectId) continue;
    const def = CATALOG_BY_ID[obj.catalogId];
    if (!def || def.walkable) continue;
    const { w, d } = getRotatedFootprint(def, obj.rotation);
    if (x >= obj.x && x < obj.x + w && y >= obj.y && y < obj.y + d) {
      return false;
    }
  }
  return true;
}

export function canPlaceCatalogItem(
  state: GameState,
  catalogId: string,
  x: number,
  y: number,
  rotation: 0 | 1 | 2 | 3,
  ignoreObjectId?: string
): boolean {
  const def = CATALOG_BY_ID[catalogId];
  if (!def) return false;
  const { w, d } = getRotatedFootprint(def, rotation);

  for (let tx = x; tx < x + w; tx++) {
    for (let ty = y; ty < y + d; ty++) {
      if (!isInsideLot(state, tx, ty)) return false;
      // Don't allow placing household items on the street road
      if (state.floors[ty]?.[tx] === 'road') return false;
    }
  }

  for (const existing of state.objects) {
    if (existing.id === ignoreObjectId) continue;
    const existingDef = CATALOG_BY_ID[existing.catalogId];
    if (!existingDef) continue;

    // Rugs can sit beneath regular furniture (just not another rug on exact same spot)
    const isPlacingRug = Boolean(def.walkable && !def.isDoor);
    const isExistingRug = Boolean(existingDef.walkable && !existingDef.isDoor);
    if (isPlacingRug !== isExistingRug) {
      // Allow furniture over rugs unless it's a door collision
      if (!def.isDoor && !existingDef.isDoor) continue;
    }

    const ef = getRotatedFootprint(existingDef, existing.rotation);
    const overlaps =
      x < existing.x + ef.w &&
      x + w > existing.x &&
      y < existing.y + ef.d &&
      y + d > existing.y;
    if (overlaps) return false;
  }

  return true;
}

export function findPath(
  state: GameState,
  startX: number,
  startY: number,
  goalX: number,
  goalY: number
): TileCoord[] | null {
  const sx = Math.max(0, Math.min(state.lotWidth - 1, Math.round(startX)));
  const sy = Math.max(0, Math.min(state.lotHeight - 1, Math.round(startY)));
  const gx = Math.round(goalX);
  const gy = Math.round(goalY);

  if (!isInsideLot(state, gx, gy)) return null;
  if (sx === gx && sy === gy) return [];
  if (!isTileWalkable(state, gx, gy)) return null;

  const key = (x: number, y: number) => `${x},${y}`;
  const open: Array<{ x: number; y: number; g: number; f: number }> = [
    { x: sx, y: sy, g: 0, f: Math.abs(gx - sx) + Math.abs(gy - sy) },
  ];
  const cameFrom = new Map<string, TileCoord>();
  const gScore = new Map<string, number>([[key(sx, sy), 0]]);
  const closed = new Set<string>();

  const dirs = [
    { dx: 0, dy: -1 },
    { dx: 1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: -1, dy: 0 },
  ];

  while (open.length > 0) {
    open.sort((a, b) => a.f - b.f);
    const current = open.shift()!;
    const ck = key(current.x, current.y);

    if (current.x === gx && current.y === gy) {
      const path: TileCoord[] = [];
      let cur: TileCoord | undefined = { x: gx, y: gy };
      while (cur && !(cur.x === sx && cur.y === sy)) {
        path.unshift(cur);
        cur = cameFrom.get(key(cur.x, cur.y));
      }
      return path;
    }

    if (closed.has(ck)) continue;
    closed.add(ck);

    for (const { dx, dy } of dirs) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      const nk = key(nx, ny);
      if (closed.has(nk)) continue;
      if (!isTileWalkable(state, nx, ny)) continue;
      if (isWallBlockingStep(state, current.x, current.y, nx, ny)) continue;

      const tentativeG = current.g + 1;
      const prevG = gScore.get(nk);
      if (prevG === undefined || tentativeG < prevG) {
        cameFrom.set(nk, { x: current.x, y: current.y });
        gScore.set(nk, tentativeG);
        open.push({
          x: nx,
          y: ny,
          g: tentativeG,
          f: tentativeG + Math.abs(gx - nx) + Math.abs(gy - ny),
        });
      }
    }
  }

  return null;
}

export function findApproachPathToObject(
  state: GameState,
  fromX: number,
  fromY: number,
  obj: PlacedObject
): { tile: TileCoord; path: TileCoord[] } | null {
  const def = CATALOG_BY_ID[obj.catalogId];
  if (!def) return null;
  const { w, d } = getRotatedFootprint(def, obj.rotation);

  const candidates: TileCoord[] = [];
  for (let tx = obj.x; tx < obj.x + w; tx++) {
    for (let ty = obj.y; ty < obj.y + d; ty++) {
      const neighbors = [
        { x: tx, y: ty + 1 },
        { x: tx + 1, y: ty },
        { x: tx, y: ty - 1 },
        { x: tx - 1, y: ty },
      ];
      for (const n of neighbors) {
        const insideFootprint =
          n.x >= obj.x && n.x < obj.x + w && n.y >= obj.y && n.y < obj.y + d;
        if (insideFootprint) continue;
        if (!isTileWalkable(state, n.x, n.y)) continue;
        if (isWallBlockingStep(state, tx, ty, n.x, n.y)) continue;
        if (!candidates.some((c) => c.x === n.x && c.y === n.y)) {
          candidates.push(n);
        }
      }
    }
  }

  let best: { tile: TileCoord; path: TileCoord[] } | null = null;
  for (const cand of candidates) {
    const p = findPath(state, fromX, fromY, cand.x, cand.y);
    if (p && (!best || p.length < best.path.length)) {
      best = { tile: cand, path: p };
    }
  }
  return best;
}
