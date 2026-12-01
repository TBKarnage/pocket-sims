import {
  CATALOG_BY_ID,
  FLOOR_CATALOG,
  getRotatedFootprint,
} from '../data/catalog';
import {
  BubbleIcon,
  FloorType,
  GameState,
  PlacedObject,
  Rotation,
  Sim,
  WallSegment,
  WallSide,
} from '../types/game';
import { canPlaceCatalogItem, hasDoorForWallEdge } from './pathfinding';
import {
  computeSimMoodAndEmotion,
  getClockInfo,
  isCarpoolAvailableForSim,
} from './simulation';

export const TILE_W = 64;
export const TILE_H = 32;

export interface CameraState {
  offsetX: number;
  offsetY: number;
  zoom: number;
}

export interface GhostPreview {
  catalogId: string;
  x: number;
  y: number;
  rotation: Rotation;
  ignoreObjectId?: string;
}

export interface RenderOptions {
  wallMode: 'cutaway' | 'down' | 'full';
  hoveredTile: { x: number; y: number } | null;
  ghostPreview: GhostPreview | null;
  selectedObjectId: string | null;
  animTimeSec: number;
}

export function isoToScreen(
  gx: number,
  gy: number,
  cam: CameraState
): { x: number; y: number } {
  return {
    x: cam.offsetX + (gx - gy) * (TILE_W * 0.5) * cam.zoom,
    y: cam.offsetY + (gx + gy) * (TILE_H * 0.5) * cam.zoom,
  };
}

export function screenToIso(
  sx: number,
  sy: number,
  cam: CameraState
): { gx: number; gy: number; tileX: number; tileY: number; nearestSide: WallSide; wallX: number; wallY: number } {
  const halfW = TILE_W * 0.5 * cam.zoom;
  const halfH = TILE_H * 0.5 * cam.zoom;
  const dx = (sx - cam.offsetX) / halfW;
  const dy = (sy - cam.offsetY) / halfH;
  const gx = (dx + dy) * 0.5;
  const gy = (dy - dx) * 0.5;
  const tileX = Math.floor(gx);
  const tileY = Math.floor(gy);

  // Determine closest wall edge for intuitive wall painting
  const fracX = gx - tileX;
  const fracY = gy - tileY;
  const distN = fracY;
  const distS = 1 - fracY;
  const distW = fracX;
  const distE = 1 - fracX;
  const minDist = Math.min(distN, distS, distW, distE);

  if (minDist === distN) {
    return { gx, gy, tileX, tileY, nearestSide: 'n', wallX: tileX, wallY: tileY };
  }
  if (minDist === distS) {
    return { gx, gy, tileX, tileY, nearestSide: 'n', wallX: tileX, wallY: tileY + 1 };
  }
  if (minDist === distW) {
    return { gx, gy, tileX, tileY, nearestSide: 'w', wallX: tileX, wallY: tileY };
  }
  return { gx, gy, tileX, tileY, nearestSide: 'w', wallX: tileX + 1, wallY: tileY };
}

export interface PickResult {
  sim?: Sim;
  object?: PlacedObject;
  carpoolClicked?: boolean;
  tileX: number;
  tileY: number;
  wallX: number;
  wallY: number;
  nearestSide: WallSide;
}

export function pickSceneAtScreenPoint(
  state: GameState,
  sx: number,
  sy: number,
  cam: CameraState
): PickResult {
  const iso = screenToIso(sx, sy, cam);

  // 1. Check Sims front-to-back when in Live mode
  if (state.mode === 'live') {
    const visibleSims = state.sims
      .filter((s) => s.pose !== 'at_work')
      .sort((a, b) => b.x + b.y - (a.x + a.y));

    for (const sim of visibleSims) {
      const foot = isoToScreen(sim.x + 0.5, sim.y + 0.5, cam);
      const halfW = 19 * cam.zoom;
      const topH = (sim.pose === 'sleeping' ? 28 : 58) * cam.zoom;
      if (
        sx >= foot.x - halfW &&
        sx <= foot.x + halfW &&
        sy >= foot.y - topH &&
        sy <= foot.y + 10 * cam.zoom
      ) {
        return {
          sim,
          tileX: iso.tileX,
          tileY: iso.tileY,
          wallX: iso.wallX,
          wallY: iso.wallY,
          nearestSide: iso.nearestSide,
        };
      }
    }

    // Check Carpool vehicle on road (around x=5.5, y=14.4)
    const activeSim = state.sims.find((s) => s.id === state.activeSimId);
    if (activeSim && isCarpoolAvailableForSim(state, activeSim)) {
      const carCenter = isoToScreen(5.8, 14.5, cam);
      if (
        Math.abs(sx - carCenter.x) <= 48 * cam.zoom &&
        Math.abs(sy - (carCenter.y - 14 * cam.zoom)) <= 28 * cam.zoom
      ) {
        return {
          carpoolClicked: true,
          tileX: iso.tileX,
          tileY: iso.tileY,
          wallX: iso.wallX,
          wallY: iso.wallY,
          nearestSide: iso.nearestSide,
        };
      }
    }
  }

  // 2. Check 3D Objects front-to-back (skipping walkable rugs unless in Buy mode)
  const sortedObjects = [...state.objects].sort((a, b) => b.x + b.y - (a.x + a.y));
  for (const obj of sortedObjects) {
    const def = CATALOG_BY_ID[obj.catalogId];
    if (!def) continue;
    if (state.mode === 'live' && def.walkable) continue;

    const { w, d } = getRotatedFootprint(def, obj.rotation);
    // Check floor footprint first
    if (
      iso.tileX >= obj.x &&
      iso.tileX < obj.x + w &&
      iso.tileY >= obj.y &&
      iso.tileY < obj.y + d
    ) {
      return {
        object: obj,
        tileX: iso.tileX,
        tileY: iso.tileY,
        wallX: iso.wallX,
        wallY: iso.wallY,
        nearestSide: iso.nearestSide,
      };
    }

    // Check elevated 3D body bounds
    const centerFoot = isoToScreen(obj.x + w * 0.5, obj.y + d * 0.5, cam);
    const objHeightPx = (def.walkable ? 6 : 36) * cam.zoom;
    const objHalfWidthPx = Math.max(w, d) * 24 * cam.zoom;
    if (
      sx >= centerFoot.x - objHalfWidthPx &&
      sx <= centerFoot.x + objHalfWidthPx &&
      sy >= centerFoot.y - objHeightPx &&
      sy <= centerFoot.y + 8 * cam.zoom
    ) {
      return {
        object: obj,
        tileX: obj.x,
        tileY: obj.y,
        wallX: iso.wallX,
        wallY: iso.wallY,
        nearestSide: iso.nearestSide,
      };
    }
  }

  return {
    tileX: iso.tileX,
    tileY: iso.tileY,
    wallX: iso.wallX,
    wallY: iso.wallY,
    nearestSide: iso.nearestSide,
  };
}

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

// Helper to draw an extruded 3D isometric box on [gx..gx+gw, gy..gy+gd] from elevation z0 to z1 (in unzoomed px)
function drawIsoBox(
  ctx: CanvasRenderingContext2D,
  cam: CameraState,
  gx: number,
  gy: number,
  gw: number,
  gd: number,
  z0: number,
  z1: number,
  baseColor: string,
  strokeAlpha = 0.16
): void {
  const zLow = z0 * cam.zoom;
  const zHigh = z1 * cam.zoom;

  const pTop = isoToScreen(gx, gy, cam);
  const pRight = isoToScreen(gx + gw, gy, cam);
  const pBottom = isoToScreen(gx + gw, gy + gd, cam);
  const pLeft = isoToScreen(gx, gy + gd, cam);

  // Left-front face (pLeft -> pBottom)
  ctx.beginPath();
  ctx.moveTo(pLeft.x, pLeft.y - zLow);
  ctx.lineTo(pBottom.x, pBottom.y - zLow);
  ctx.lineTo(pBottom.x, pBottom.y - zHigh);
  ctx.lineTo(pLeft.x, pLeft.y - zHigh);
  ctx.closePath();
  ctx.fillStyle = shadeHex(baseColor, 0.84);
  ctx.fill();

  // Right-front face (pBottom -> pRight)
  ctx.beginPath();
  ctx.moveTo(pBottom.x, pBottom.y - zLow);
  ctx.lineTo(pRight.x, pRight.y - zLow);
  ctx.lineTo(pRight.x, pRight.y - zHigh);
  ctx.lineTo(pBottom.x, pBottom.y - zHigh);
  ctx.closePath();
  ctx.fillStyle = shadeHex(baseColor, 0.68);
  ctx.fill();

  // Top face
  ctx.beginPath();
  ctx.moveTo(pTop.x, pTop.y - zHigh);
  ctx.lineTo(pRight.x, pRight.y - zHigh);
  ctx.lineTo(pBottom.x, pBottom.y - zHigh);
  ctx.lineTo(pLeft.x, pLeft.y - zHigh);
  ctx.closePath();
  ctx.fillStyle = baseColor;
  ctx.fill();

  if (strokeAlpha > 0) {
    ctx.strokeStyle = `rgba(15, 23, 42, ${strokeAlpha})`;
    ctx.lineWidth = Math.max(0.75, cam.zoom * 0.9);
    ctx.stroke();
  }
}

const FLOOR_COLORS: Record<FloorType, { base: string; alt: string }> = Object.fromEntries(
  FLOOR_CATALOG.map((f) => [f.type, { base: f.topColor, alt: f.accentColor }])
) as Record<FloorType, { base: string; alt: string }>;

function drawFloorTile(
  ctx: CanvasRenderingContext2D,
  cam: CameraState,
  x: number,
  y: number,
  floorType: FloorType,
  isHovered: boolean,
  buildModeGrid: boolean
): void {
  const pTop = isoToScreen(x, y, cam);
  const pRight = isoToScreen(x + 1, y, cam);
  const pBottom = isoToScreen(x + 1, y + 1, cam);
  const pLeft = isoToScreen(x, y + 1, cam);

  const palette = FLOOR_COLORS[floorType] ?? FLOOR_COLORS.grass;
  const isChecker = floorType === 'kitchenTile' || floorType === 'bathTile';
  const fill =
    isChecker && (x + y) % 2 === 1
      ? palette.alt
      : (x * 7 + y * 13) % 3 === 0 && floorType === 'grass'
      ? shadeHex(palette.base, 0.96)
      : palette.base;

  ctx.beginPath();
  ctx.moveTo(pTop.x, pTop.y);
  ctx.lineTo(pRight.x, pRight.y);
  ctx.lineTo(pBottom.x, pBottom.y);
  ctx.lineTo(pLeft.x, pLeft.y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();

  // Subtle tile seam or wood plank lines
  ctx.strokeStyle = buildModeGrid
    ? 'rgba(255, 255, 255, 0.28)'
    : floorType === 'grass'
    ? 'rgba(34, 84, 45, 0.14)'
    : 'rgba(15, 23, 42, 0.12)';
  ctx.lineWidth = buildModeGrid ? 1.1 : 0.7;
  ctx.stroke();

  // Road center dashes
  if (floorType === 'road' && y === 14 && x % 2 === 0) {
    const m1 = isoToScreen(x + 0.2, y + 0.85, cam);
    const m2 = isoToScreen(x + 0.8, y + 0.85, cam);
    ctx.beginPath();
    ctx.moveTo(m1.x, m1.y);
    ctx.lineTo(m2.x, m2.y);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = Math.max(1.5, 2.4 * cam.zoom);
    ctx.stroke();
  }

  if (isHovered) {
    ctx.beginPath();
    ctx.moveTo(pTop.x, pTop.y);
    ctx.lineTo(pRight.x, pRight.y);
    ctx.lineTo(pBottom.x, pBottom.y);
    ctx.lineTo(pLeft.x, pLeft.y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
}

function drawWallSegment(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  cam: CameraState,
  wall: WallSegment,
  wallMode: RenderOptions['wallMode']
): void {
  const isDoor = hasDoorForWallEdge(state, wall.x, wall.y, wall.side);
  const isBackExterior =
    (wall.side === 'n' && wall.y <= 2) || (wall.side === 'w' && wall.x <= 2);

  let height = 56;
  if (wallMode === 'down') {
    height = 9;
  } else if (wallMode === 'cutaway' && !isBackExterior) {
    height = 14;
  }

  const p1 = isoToScreen(wall.x, wall.y, cam);
  const p2 =
    wall.side === 'n'
      ? isoToScreen(wall.x + 1, wall.y, cam)
      : isoToScreen(wall.x, wall.y + 1, cam);

  const hPx = height * cam.zoom;
  const faceShade = wall.side === 'n' ? 0.92 : 0.82;

  if (isDoor && height > 20) {
    // Draw left/right door jambs + header lintel so open doorway is crystal clear
    const pMid1 = { x: p1.x + (p2.x - p1.x) * 0.2, y: p1.y + (p2.y - p1.y) * 0.2 };
    const pMid2 = { x: p1.x + (p2.x - p1.x) * 0.8, y: p1.y + (p2.y - p1.y) * 0.8 };
    const lintelLow = 38 * cam.zoom;

    ctx.fillStyle = shadeHex(wall.color, faceShade);
    // Pillar 1
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(pMid1.x, pMid1.y);
    ctx.lineTo(pMid1.x, pMid1.y - hPx);
    ctx.lineTo(p1.x, p1.y - hPx);
    ctx.closePath();
    ctx.fill();
    // Pillar 2
    ctx.beginPath();
    ctx.moveTo(pMid2.x, pMid2.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p2.x, p2.y - hPx);
    ctx.lineTo(pMid2.x, pMid2.y - hPx);
    ctx.closePath();
    ctx.fill();
    // Header lintel
    ctx.beginPath();
    ctx.moveTo(pMid1.x, pMid1.y - lintelLow);
    ctx.lineTo(pMid2.x, pMid2.y - lintelLow);
    ctx.lineTo(pMid2.x, pMid2.y - hPx);
    ctx.lineTo(pMid1.x, pMid1.y - hPx);
    ctx.closePath();
    ctx.fill();

    // Wooden doorframe trim
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = Math.max(1.5, 2.2 * cam.zoom);
    ctx.beginPath();
    ctx.moveTo(pMid1.x, pMid1.y);
    ctx.lineTo(pMid1.x, pMid1.y - lintelLow);
    ctx.lineTo(pMid2.x, pMid2.y - lintelLow);
    ctx.lineTo(pMid2.x, pMid2.y);
    ctx.stroke();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.lineTo(p2.x, p2.y - hPx);
  ctx.lineTo(p1.x, p1.y - hPx);
  ctx.closePath();
  ctx.fillStyle = shadeHex(wall.color, faceShade);
  ctx.fill();

  // Top cap trim
  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y - hPx);
  ctx.lineTo(p2.x, p2.y - hPx);
  ctx.strokeStyle = isDoor ? '#b45309' : shadeHex(wall.color, 1.08);
  ctx.lineWidth = Math.max(2, 3.2 * cam.zoom);
  ctx.stroke();

  // Baseboard trim
  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y - 1.5 * cam.zoom);
  ctx.lineTo(p2.x, p2.y - 1.5 * cam.zoom);
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.35)';
  ctx.lineWidth = Math.max(1, 2 * cam.zoom);
  ctx.stroke();

  // Cozy sunlit windows along full-height back walls (every 3rd tile where no tall furniture blocks)
  if (height > 40 && isBackExterior && (wall.x + wall.y) % 3 === 0) {
    const w1 = { x: p1.x + (p2.x - p1.x) * 0.24, y: p1.y + (p2.y - p1.y) * 0.24 };
    const w2 = { x: p1.x + (p2.x - p1.x) * 0.76, y: p1.y + (p2.y - p1.y) * 0.76 };
    const winBot = 18 * cam.zoom;
    const winTop = 44 * cam.zoom;

    ctx.beginPath();
    ctx.moveTo(w1.x, w1.y - winBot);
    ctx.lineTo(w2.x, w2.y - winBot);
    ctx.lineTo(w2.x, w2.y - winTop);
    ctx.lineTo(w1.x, w1.y - winTop);
    ctx.closePath();
    const clock = getClockInfo(state.totalMinutes);
    ctx.fillStyle = clock.phase === 'night' ? '#fde68a' : '#bae6fd';
    ctx.fill();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = Math.max(1.2, 2 * cam.zoom);
    ctx.stroke();
  }
}

function drawPlacedObject(
  ctx: CanvasRenderingContext2D,
  cam: CameraState,
  obj: PlacedObject,
  isSelected: boolean,
  animTimeSec: number,
  alpha = 1
): void {
  const def = CATALOG_BY_ID[obj.catalogId];
  if (!def) return;
  const { w, d } = getRotatedFootprint(def, obj.rotation);
  const { x, y } = obj;

  ctx.save();
  ctx.globalAlpha = alpha;

  if (isSelected) {
    const pTop = isoToScreen(x, y, cam);
    const pRight = isoToScreen(x + w, y, cam);
    const pBottom = isoToScreen(x + w, y + d, cam);
    const pLeft = isoToScreen(x, y + d, cam);
    ctx.beginPath();
    ctx.moveTo(pTop.x, pTop.y);
    ctx.lineTo(pRight.x, pRight.y);
    ctx.lineTo(pBottom.x, pBottom.y);
    ctx.lineTo(pLeft.x, pLeft.y);
    ctx.closePath();
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }

  switch (obj.catalogId) {
    case 'rug_cozy': {
      drawIsoBox(ctx, cam, x + 0.06, y + 0.06, w - 0.12, d - 0.12, 0, 1.5, '#e07a5f', 0.1);
      drawIsoBox(ctx, cam, x + 0.32, y + 0.32, w - 0.64, d - 0.64, 1.5, 2.2, '#f2cc8f', 0.05);
      break;
    }
    case 'door_front': {
      // Threshold mat & door post indicator
      const isWest = obj.rotation % 2 === 1;
      if (isWest) {
        drawIsoBox(ctx, cam, x + 0.02, y + 0.18, 0.14, 0.64, 0, 28, '#92400e', 0.25);
      } else {
        drawIsoBox(ctx, cam, x + 0.18, y + 0.02, 0.64, 0.14, 0, 28, '#92400e', 0.25);
      }
      break;
    }
    case 'bed_single': {
      drawIsoBox(ctx, cam, x + 0.08, y + 0.06, w - 0.16, d - 0.12, 0, 11, '#8b5a2b');
      drawIsoBox(ctx, cam, x + 0.1, y + 0.1, w - 0.2, d - 0.2, 11, 17, '#60a5fa');
      // Pillow & headboard
      drawIsoBox(ctx, cam, x + 0.08, y + 0.06, Math.min(w - 0.16, 0.84), Math.min(d - 0.12, 0.45), 11, 25, '#6b4226');
      drawIsoBox(ctx, cam, x + 0.16, y + 0.16, Math.min(w - 0.32, 0.68), 0.36, 17, 20, '#f8fafc');
      break;
    }
    case 'bed_royal': {
      drawIsoBox(ctx, cam, x + 0.06, y + 0.06, w - 0.12, d - 0.12, 0, 12, '#5c3a21');
      drawIsoBox(ctx, cam, x + 0.1, y + 0.12, w - 0.2, d - 0.2, 12, 19, '#3b82f6');
      drawIsoBox(ctx, cam, x + 0.1, y + 0.45, w - 0.2, d - 0.55, 19, 20.5, '#1d4ed8');
      // Headboard & twin pillows
      drawIsoBox(ctx, cam, x + 0.06, y + 0.06, w - 0.12, 0.22, 12, 30, '#4a2e19');
      drawIsoBox(ctx, cam, x + 0.22, y + 0.24, 0.65, 0.34, 19, 22, '#f8fafc');
      drawIsoBox(ctx, cam, x + 1.12, y + 0.24, 0.65, 0.34, 19, 22, '#f8fafc');
      break;
    }
    case 'sofa_plush': {
      drawIsoBox(ctx, cam, x + 0.08, y + 0.1, w - 0.16, d - 0.2, 0, 12, '#0284c7');
      // Backrest
      if (w >= d) {
        drawIsoBox(ctx, cam, x + 0.08, y + 0.08, w - 0.16, 0.26, 12, 23, '#0369a1');
      } else {
        drawIsoBox(ctx, cam, x + 0.08, y + 0.08, 0.26, d - 0.16, 12, 23, '#0369a1');
      }
      break;
    }
    case 'armchair_mod': {
      drawIsoBox(ctx, cam, x + 0.12, y + 0.12, 0.76, 0.76, 0, 12, '#f59e0b');
      drawIsoBox(ctx, cam, x + 0.12, y + 0.12, 0.76, 0.25, 12, 23, '#d97706');
      break;
    }
    case 'chair_dining': {
      drawIsoBox(ctx, cam, x + 0.2, y + 0.2, 0.6, 0.6, 0, 10, '#a16207');
      drawIsoBox(ctx, cam, x + 0.2, y + 0.2, 0.6, 0.16, 10, 21, '#854d0e');
      break;
    }
    case 'fridge_retro': {
      drawIsoBox(ctx, cam, x + 0.12, y + 0.12, 0.76, 0.76, 0, 42, '#6ee7b7');
      drawIsoBox(ctx, cam, x + 0.14, y + 0.14, 0.72, 0.72, 28, 29.5, '#f8fafc');
      break;
    }
    case 'stove_chef': {
      drawIsoBox(ctx, cam, x + 0.1, y + 0.1, 0.8, 0.8, 0, 23, '#334155');
      drawIsoBox(ctx, cam, x + 0.12, y + 0.12, 0.76, 0.76, 23, 25, '#94a3b8');
      // Copper pot on burner
      drawIsoBox(ctx, cam, x + 0.28, y + 0.28, 0.36, 0.36, 25, 31, '#d97706');
      break;
    }
    case 'coffee_bar': {
      drawIsoBox(ctx, cam, x + 0.1, y + 0.1, 0.8, 0.8, 0, 22, '#92400e');
      drawIsoBox(ctx, cam, x + 0.28, y + 0.24, 0.42, 0.42, 22, 34, '#dc2626');
      break;
    }
    case 'table_dining': {
      drawIsoBox(ctx, cam, x + 0.14, y + 0.18, 0.16, 0.16, 0, 16, '#78350f');
      drawIsoBox(ctx, cam, x + w - 0.3, y + d - 0.34, 0.16, 0.16, 0, 16, '#78350f');
      drawIsoBox(ctx, cam, x + 0.06, y + 0.08, w - 0.12, d - 0.16, 16, 19.5, '#b45309');
      break;
    }
    case 'counter_sink': {
      drawIsoBox(ctx, cam, x + 0.08, y + 0.08, 0.84, 0.84, 0, 22, '#e2e8f0');
      drawIsoBox(ctx, cam, x + 0.22, y + 0.22, 0.56, 0.56, 22, 24, '#bae6fd');
      break;
    }
    case 'toilet_porcelain': {
      drawIsoBox(ctx, cam, x + 0.24, y + 0.24, 0.52, 0.52, 0, 12, '#f8fafc');
      drawIsoBox(ctx, cam, x + 0.22, y + 0.14, 0.56, 0.24, 12, 26, '#e2e8f0');
      break;
    }
    case 'shower_glass': {
      drawIsoBox(ctx, cam, x + 0.08, y + 0.08, 0.84, 0.84, 0, 4, '#f1f5f9');
      drawIsoBox(ctx, cam, x + 0.1, y + 0.1, 0.8, 0.8, 4, 44, '#7dd3fc', 0.22);
      break;
    }
    case 'tub_bubble': {
      drawIsoBox(ctx, cam, x + 0.08, y + 0.1, w - 0.16, d - 0.2, 0, 16, '#f8fafc');
      drawIsoBox(ctx, cam, x + 0.16, y + 0.18, w - 0.32, d - 0.36, 15, 17.5, '#93c5fd');
      break;
    }
    case 'vanity_mirror': {
      drawIsoBox(ctx, cam, x + 0.12, y + 0.12, 0.76, 0.76, 0, 20, '#d6d3d1');
      drawIsoBox(ctx, cam, x + 0.18, y + 0.12, 0.64, 0.12, 20, 40, '#bae6fd');
      break;
    }
    case 'tv_wide': {
      drawIsoBox(ctx, cam, x + 0.1, y + 0.18, w - 0.2, d - 0.36, 0, 12, '#334155');
      const pulse = Math.sin(animTimeSec * 4) * 0.08 + 0.92;
      drawIsoBox(
        ctx,
        cam,
        x + 0.14,
        y + 0.38,
        w - 0.28,
        0.14,
        12,
        34,
        shadeHex('#38bdf8', pulse)
      );
      break;
    }
    case 'pc_desk': {
      drawIsoBox(ctx, cam, x + 0.08, y + 0.1, 0.84, 0.8, 0, 18, '#92400e');
      drawIsoBox(ctx, cam, x + 0.24, y + 0.22, 0.5, 0.14, 18, 32, '#38bdf8');
      break;
    }
    case 'bookshelf_oak': {
      drawIsoBox(ctx, cam, x + 0.12, y + 0.12, 0.76, 0.76, 0, 44, '#854d0e');
      drawIsoBox(ctx, cam, x + 0.18, y + 0.2, 0.64, 0.64, 14, 20, '#ef4444');
      drawIsoBox(ctx, cam, x + 0.18, y + 0.2, 0.64, 0.64, 26, 32, '#3b82f6');
      break;
    }
    case 'easel_art': {
      drawIsoBox(ctx, cam, x + 0.3, y + 0.3, 0.4, 0.4, 0, 18, '#a16207');
      const artPct = obj.artProgress ?? 0;
      const canvasCol = artPct >= 100 ? '#f59e0b' : artPct > 30 ? '#34d399' : '#fefce8';
      drawIsoBox(ctx, cam, x + 0.22, y + 0.26, 0.56, 0.14, 16, 38, canvasCol);
      break;
    }
    case 'guitar_stand': {
      drawIsoBox(ctx, cam, x + 0.28, y + 0.28, 0.44, 0.44, 0, 4, '#334155');
      drawIsoBox(ctx, cam, x + 0.34, y + 0.34, 0.32, 0.2, 4, 22, '#d97706');
      drawIsoBox(ctx, cam, x + 0.43, y + 0.38, 0.14, 0.12, 22, 36, '#78350f');
      break;
    }
    case 'chess_table': {
      drawIsoBox(ctx, cam, x + 0.18, y + 0.18, 0.64, 0.64, 0, 17, '#475569');
      drawIsoBox(ctx, cam, x + 0.12, y + 0.12, 0.76, 0.76, 17, 20, '#f8fafc');
      drawIsoBox(ctx, cam, x + 0.28, y + 0.28, 0.44, 0.44, 20, 21, '#1e293b');
      break;
    }
    case 'treadmill_pro': {
      drawIsoBox(ctx, cam, x + 0.12, y + 0.08, w - 0.24, d - 0.16, 0, 6, '#334155');
      drawIsoBox(ctx, cam, x + 0.16, y + 0.12, 0.68, 0.2, 6, 30, '#64748b');
      break;
    }
    case 'lamp_floor': {
      drawIsoBox(ctx, cam, x + 0.34, y + 0.34, 0.32, 0.32, 0, 3, '#78350f');
      drawIsoBox(ctx, cam, x + 0.45, y + 0.45, 0.1, 0.1, 3, 28, '#a16207');
      drawIsoBox(ctx, cam, x + 0.26, y + 0.26, 0.48, 0.48, 28, 39, '#fde047');
      break;
    }
    case 'plant_monstera': {
      drawIsoBox(ctx, cam, x + 0.28, y + 0.28, 0.44, 0.44, 0, 13, '#c2410c');
      const pLeaf = isoToScreen(x + 0.5, y + 0.5, cam);
      ctx.fillStyle = '#15803d';
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(
          pLeaf.x + Math.cos(ang) * 9 * cam.zoom,
          pLeaf.y - 20 * cam.zoom + Math.sin(ang) * 5 * cam.zoom,
          7 * cam.zoom,
          4.5 * cam.zoom,
          ang,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      break;
    }
    case 'mailbox_lot': {
      drawIsoBox(ctx, cam, x + 0.42, y + 0.42, 0.16, 0.16, 0, 20, '#78350f');
      drawIsoBox(ctx, cam, x + 0.28, y + 0.3, 0.44, 0.36, 20, 29, '#2563eb');
      drawIsoBox(ctx, cam, x + 0.68, y + 0.34, 0.08, 0.08, 25, 33, '#ef4444');
      break;
    }
    default: {
      drawIsoBox(ctx, cam, x + 0.1, y + 0.1, w - 0.2, d - 0.2, 0, 22, '#94a3b8');
    }
  }

  ctx.restore();
}

function drawBubbleGlyph(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  icon: BubbleIcon
): void {
  ctx.save();
  ctx.lineWidth = Math.max(1.5, r * 0.18);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (icon) {
    case 'heart': {
      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.moveTo(cx, cy + r * 0.45);
      ctx.bezierCurveTo(cx - r * 0.7, cy, cx - r * 0.65, cy - r * 0.55, cx, cy - r * 0.18);
      ctx.bezierCurveTo(cx + r * 0.65, cy - r * 0.55, cx + r * 0.7, cy, cx, cy + r * 0.45);
      ctx.fill();
      break;
    }
    case 'simoleon': {
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.35);
      ctx.lineTo(cx, cy + r * 0.35);
      ctx.stroke();
      break;
    }
    case 'energy': {
      ctx.strokeStyle = '#2563eb';
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.35, cy - r * 0.25);
      ctx.lineTo(cx + r * 0.35, cy - r * 0.25);
      ctx.lineTo(cx - r * 0.35, cy + r * 0.25);
      ctx.lineTo(cx + r * 0.35, cy + r * 0.25);
      ctx.stroke();
      break;
    }
    case 'hunger': {
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.08, r * 0.48, 0, Math.PI);
      ctx.fill();
      ctx.strokeStyle = '#ea580c';
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.2, cy - r * 0.15);
      ctx.lineTo(cx - r * 0.2, cy - r * 0.42);
      ctx.moveTo(cx + r * 0.2, cy - r * 0.15);
      ctx.lineTo(cx + r * 0.2, cy - r * 0.42);
      ctx.stroke();
      break;
    }
    case 'bladder':
    case 'hygiene': {
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.52);
      ctx.quadraticCurveTo(cx + r * 0.5, cy + r * 0.1, cx, cy + r * 0.52);
      ctx.quadraticCurveTo(cx - r * 0.5, cy + r * 0.1, cx, cy - r * 0.52);
      ctx.fill();
      break;
    }
    case 'music': {
      ctx.strokeStyle = '#9333ea';
      ctx.fillStyle = '#9333ea';
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.15, cy + r * 0.3);
      ctx.lineTo(cx - r * 0.15, cy - r * 0.4);
      ctx.lineTo(cx + r * 0.35, cy - r * 0.28);
      ctx.lineTo(cx + r * 0.35, cy + r * 0.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx - r * 0.26, cy + r * 0.32, r * 0.16, 0, Math.PI * 2);
      ctx.arc(cx + r * 0.24, cy + r * 0.22, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default: {
      // Star / Chat / Idea sparkle
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const rad = i % 2 === 0 ? r * 0.52 : r * 0.22;
        const ang = (i * Math.PI) / 4;
        const px = cx + Math.cos(ang) * rad;
        const py = cy + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawPlumbob(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  color: string,
  animTimeSec: number
): void {
  const bobY = cy + Math.sin(animTimeSec * 3.2) * 3.5 * scale;
  const h = 11.5 * scale;
  const w = 6.5 * scale;
  const spin = (animTimeSec * 1.6) % 1;
  const midX = cx + (spin - 0.5) * w * 1.1;

  // Soft outer glow
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, bobY, h * 0.95, 0, Math.PI * 2);
  ctx.fillStyle = shadeHex(color, 1.15).replace('rgb(', 'rgba(').replace(')', ', 0.24)');
  ctx.fill();

  // Top-left facet
  ctx.beginPath();
  ctx.moveTo(cx, bobY - h);
  ctx.lineTo(cx - w, bobY);
  ctx.lineTo(midX, bobY);
  ctx.closePath();
  ctx.fillStyle = shadeHex(color, 1.32);
  ctx.fill();

  // Top-right facet
  ctx.beginPath();
  ctx.moveTo(cx, bobY - h);
  ctx.lineTo(midX, bobY);
  ctx.lineTo(cx + w, bobY);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();

  // Bottom-left facet
  ctx.beginPath();
  ctx.moveTo(cx, bobY + h);
  ctx.lineTo(cx - w, bobY);
  ctx.lineTo(midX, bobY);
  ctx.closePath();
  ctx.fillStyle = shadeHex(color, 0.88);
  ctx.fill();

  // Bottom-right facet
  ctx.beginPath();
  ctx.moveTo(cx, bobY + h);
  ctx.lineTo(midX, bobY);
  ctx.lineTo(cx + w, bobY);
  ctx.closePath();
  ctx.fillStyle = shadeHex(color, 0.68);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = Math.max(0.8, 1.1 * scale);
  ctx.beginPath();
  ctx.moveTo(cx, bobY - h);
  ctx.lineTo(cx + w, bobY);
  ctx.lineTo(cx, bobY + h);
  ctx.lineTo(cx - w, bobY);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

export function drawSimFigure(
  ctx: CanvasRenderingContext2D,
  sim: Sim,
  footX: number,
  footY: number,
  scale: number,
  isActive: boolean,
  animTimeSec: number
): void {
  if (sim.pose === 'at_work') return;

  ctx.save();

  // Ground shadow
  ctx.beginPath();
  ctx.ellipse(footX, footY, 11 * scale, 5.5 * scale, 0, 0, Math.PI * 2);
  ctx.fillStyle = isActive ? 'rgba(16, 185, 129, 0.38)' : 'rgba(15, 23, 42, 0.28)';
  ctx.fill();

  if (isActive) {
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = Math.max(1.2, 1.8 * scale);
    ctx.stroke();
  }

  const isWalking = sim.pose === 'walking';
  const isWorkingOut = sim.pose === 'working_out';
  const isSleeping = sim.pose === 'sleeping';
  const isSitting = sim.pose === 'sitting' || sim.pose === 'using_toilet' || sim.pose === 'typing';
  const isShowering = sim.pose === 'showering';

  const walkSwing = isWalking
    ? Math.sin(animTimeSec * 10) * 4.5 * scale
    : isWorkingOut
    ? Math.sin(animTimeSec * 13) * 5 * scale
    : 0;
  const bounce =
    isWalking || isWorkingOut ? Math.abs(Math.cos(animTimeSec * 10)) * 2.2 * scale : 0;

  const poseDrop = isSleeping ? 14 * scale : isSitting ? 6 * scale : 0;
  const baseY = footY - bounce + poseDrop * 0.25;

  // Legs
  if (!isSleeping) {
    ctx.strokeStyle = sim.appearance.bottomColor;
    ctx.lineWidth = Math.max(2.5, 4.4 * scale);
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(footX - 3.5 * scale, baseY - 14 * scale);
    ctx.lineTo(footX - 3.5 * scale + walkSwing * 0.5, baseY - (isSitting ? 4 * scale : 0));
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(footX + 3.5 * scale, baseY - 14 * scale);
    ctx.lineTo(footX + 3.5 * scale - walkSwing * 0.5, baseY - (isSitting ? 4 * scale : 0));
    ctx.stroke();
  }

  // Torso / Outfit
  const torsoBot = baseY - (isSleeping ? 8 * scale : 13 * scale);
  const torsoTop = torsoBot - (isSleeping ? 11 * scale : 16 * scale);
  ctx.fillStyle = isShowering ? '#bae6fd' : sim.appearance.topColor;
  ctx.beginPath();
  ctx.roundRect(
    footX - 7.5 * scale,
    torsoTop,
    15 * scale,
    torsoBot - torsoTop,
    4 * scale
  );
  ctx.fill();

  // Arms (animated when cooking, painting, chatting, playing guitar, walking)
  const armWave =
    sim.pose === 'chatting' || sim.pose === 'painting' || sim.pose === 'cooking' || sim.pose === 'playing_guitar'
      ? Math.sin(animTimeSec * 8) * 4.5 * scale
      : -walkSwing * 0.7;

  ctx.strokeStyle = sim.appearance.skinTone;
  ctx.lineWidth = Math.max(2, 3.3 * scale);
  ctx.beginPath();
  ctx.moveTo(footX - 7.5 * scale, torsoTop + 3 * scale);
  ctx.lineTo(footX - 11 * scale, torsoTop + 11 * scale + armWave);
  ctx.moveTo(footX + 7.5 * scale, torsoTop + 3 * scale);
  ctx.lineTo(footX + 11 * scale, torsoTop + 11 * scale - armWave);
  ctx.stroke();

  // Head
  const headY = torsoTop - 7.5 * scale;
  ctx.beginPath();
  ctx.arc(footX, headY, 7.6 * scale, 0, Math.PI * 2);
  ctx.fillStyle = sim.appearance.skinTone;
  ctx.fill();

  // Eyes (facing sensitive)
  const eyeOffsetX = sim.facing === 0 || sim.facing === 3 ? 2.2 * scale : -2.2 * scale;
  if (!isSleeping) {
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(footX + eyeOffsetX - 1.8 * scale, headY + 0.5 * scale, 1.1 * scale, 0, Math.PI * 2);
    ctx.arc(footX + eyeOffsetX + 1.8 * scale, headY + 0.5 * scale, 1.1 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hair styles
  ctx.fillStyle = sim.appearance.hairColor;
  ctx.beginPath();
  switch (sim.appearance.hairStyle) {
    case 'bun':
      ctx.arc(footX, headY - 2.2 * scale, 7.8 * scale, Math.PI, Math.PI * 2);
      ctx.arc(footX, headY - 10 * scale, 3.8 * scale, 0, Math.PI * 2);
      break;
    case 'wavy':
      ctx.arc(footX, headY - 1.8 * scale, 8.2 * scale, Math.PI * 0.85, Math.PI * 2.15);
      ctx.rect(footX - 8.2 * scale, headY - 2 * scale, 3.4 * scale, 9 * scale);
      ctx.rect(footX + 4.8 * scale, headY - 2 * scale, 3.4 * scale, 9 * scale);
      break;
    case 'bob':
      ctx.arc(footX, headY - 1.8 * scale, 8.2 * scale, Math.PI * 0.8, Math.PI * 2.2);
      break;
    case 'spiky':
      ctx.moveTo(footX - 8 * scale, headY - 2 * scale);
      ctx.lineTo(footX - 5 * scale, headY - 11.5 * scale);
      ctx.lineTo(footX - 1 * scale, headY - 8 * scale);
      ctx.lineTo(footX + 2 * scale, headY - 12 * scale);
      ctx.lineTo(footX + 6 * scale, headY - 9 * scale);
      ctx.lineTo(footX + 8 * scale, headY - 2 * scale);
      ctx.closePath();
      break;
    case 'curly':
      ctx.arc(footX - 5 * scale, headY - 5 * scale, 4.2 * scale, 0, Math.PI * 2);
      ctx.arc(footX, headY - 7.5 * scale, 4.6 * scale, 0, Math.PI * 2);
      ctx.arc(footX + 5 * scale, headY - 5 * scale, 4.2 * scale, 0, Math.PI * 2);
      break;
    default:
      ctx.arc(footX, headY - 2.4 * scale, 7.9 * scale, Math.PI * 0.92, Math.PI * 2.08);
  }
  ctx.fill();

  // Shower steam puff effect
  if (isShowering) {
    for (let s = 0; s < 3; s++) {
      const sy = headY - ((animTimeSec * 16 + s * 9) % 24) * scale;
      ctx.beginPath();
      ctx.arc(footX + (s - 1) * 6 * scale, sy, 4.5 * scale, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(241, 245, 249, 0.65)';
      ctx.fill();
    }
  }

  // Thought / Speech Bubble
  if (sim.thoughtBubble) {
    const bx = footX + 18 * scale;
    const by = headY - 20 * scale;
    const br = 10.5 * scale;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.25)';
    ctx.lineWidth = 1.2 * scale;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(footX + 9 * scale, headY - 11 * scale, 2.5 * scale, 0, Math.PI * 2);
    ctx.fill();

    drawBubbleGlyph(ctx, bx, by, br, sim.thoughtBubble.icon);
  }

  // Active Sim Plumbob
  if (isActive) {
    const { plumbobColor } = computeSimMoodAndEmotion(sim);
    drawPlumbob(ctx, footX, headY - 25 * scale, scale, plumbobColor, animTimeSec);
  }

  // Subtle name tag on active or zoomed-in view
  if (scale >= 0.72) {
    ctx.font = `600 ${Math.round(10.5 * Math.min(scale, 1.15))}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    const firstName = sim.name.split(' ')[0];
    ctx.fillStyle = 'rgba(15, 23, 42, 0.62)';
    const tw = ctx.measureText(firstName).width + 10;
    ctx.beginPath();
    ctx.roundRect(footX - tw * 0.5, footY + 4 * scale, tw, 15, 7);
    ctx.fill();
    ctx.fillStyle = isActive ? '#86efac' : '#f8fafc';
    ctx.fillText(firstName, footX, footY + 14.5 * scale);
  }

  ctx.restore();
}

function drawCarpoolCar(
  ctx: CanvasRenderingContext2D,
  cam: CameraState,
  animTimeSec: number
): void {
  const bounce = Math.sin(animTimeSec * 9) * 0.5;
  // Sleek yellow & navy taxi/carpool sedan on the road at (4.8..6.8, 14.1..15.0)
  drawIsoBox(ctx, cam, 4.7, 14.15, 2.1, 0.85, 2 + bounce, 12 + bounce, '#eab308');
  drawIsoBox(ctx, cam, 5.15, 14.22, 1.15, 0.7, 12 + bounce, 20 + bounce, '#fef08a');
  const labelPos = isoToScreen(5.75, 14.55, cam);
  ctx.save();
  ctx.font = `700 ${Math.max(10, Math.round(11 * cam.zoom))}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0f172a';
  const pillW = 98 * cam.zoom;
  ctx.beginPath();
  ctx.roundRect(labelPos.x - pillW * 0.5, labelPos.y - 38 * cam.zoom, pillW, 18 * cam.zoom, 9 * cam.zoom);
  ctx.fillStyle = '#fef08a';
  ctx.fill();
  ctx.strokeStyle = '#ca8a04';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#1e293b';
  ctx.fillText('CARPOOL READY', labelPos.x, labelPos.y - 25.5 * cam.zoom);
  ctx.restore();
}

export function renderIsoWorld(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  state: GameState,
  cam: CameraState,
  opts: RenderOptions
): void {
  const clock = getClockInfo(state.totalMinutes);

  // 1. Dynamic Sky Gradient based on time of day
  const skyGrad = ctx.createLinearGradient(0, 0, 0, canvasHeight);
  if (clock.phase === 'morning') {
    skyGrad.addColorStop(0, '#38bdf8');
    skyGrad.addColorStop(1, '#bae6fd');
  } else if (clock.phase === 'afternoon') {
    skyGrad.addColorStop(0, '#2563eb');
    skyGrad.addColorStop(1, '#7dd3fc');
  } else if (clock.phase === 'evening') {
    skyGrad.addColorStop(0, '#312e81');
    skyGrad.addColorStop(0.55, '#c2410c');
    skyGrad.addColorStop(1, '#fdba74');
  } else {
    skyGrad.addColorStop(0, '#091526');
    skyGrad.addColorStop(1, '#172e4d');
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  // Subtle stars at night
  if (clock.phase === 'night') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    for (let i = 0; i < 28; i++) {
      const sx = ((i * 137) % 997) / 997 * canvasWidth;
      const sy = ((i * 293) % 991) / 991 * (canvasHeight * 0.45);
      ctx.fillRect(sx, sy, 2, 2);
    }
  }

  // 2. Lot Ground Slab Rim (gives cozy tabletop diorama depth!)
  const lotLeft = isoToScreen(0, state.lotHeight, cam);
  const lotBottom = isoToScreen(state.lotWidth, state.lotHeight, cam);
  const lotRight = isoToScreen(state.lotWidth, 0, cam);
  const slabThickness = 14 * cam.zoom;

  ctx.beginPath();
  ctx.moveTo(lotLeft.x, lotLeft.y);
  ctx.lineTo(lotBottom.x, lotBottom.y);
  ctx.lineTo(lotBottom.x, lotBottom.y + slabThickness);
  ctx.lineTo(lotLeft.x, lotLeft.y + slabThickness);
  ctx.closePath();
  ctx.fillStyle = '#5c4033';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(lotBottom.x, lotBottom.y);
  ctx.lineTo(lotRight.x, lotRight.y);
  ctx.lineTo(lotRight.x, lotRight.y + slabThickness);
  ctx.lineTo(lotBottom.x, lotBottom.y + slabThickness);
  ctx.closePath();
  ctx.fillStyle = '#432e24';
  ctx.fill();

  // 3. Floor Tiles
  const showBuildGrid = state.mode !== 'live';
  for (let y = 0; y < state.lotHeight; y++) {
    for (let x = 0; x < state.lotWidth; x++) {
      const floorType = state.floors[y]?.[x] ?? 'grass';
      const isHovered =
        opts.hoveredTile !== null &&
        opts.hoveredTile.x === x &&
        opts.hoveredTile.y === y;
      drawFloorTile(ctx, cam, x, y, floorType, isHovered, showBuildGrid);
    }
  }

  // 4. Depth-Sorted Drawables (Walls, Rugs, 3D Furniture, Sims, Carpool)
  type DrawCmd = { depth: number; draw: () => void };
  const drawList: DrawCmd[] = [];

  for (const wall of state.walls) {
    const depth =
      wall.side === 'n'
        ? wall.x + 0.5 + wall.y - 0.04
        : wall.x + wall.y + 0.5 - 0.04;
    drawList.push({
      depth,
      draw: () => drawWallSegment(ctx, state, cam, wall, opts.wallMode),
    });
  }

  for (const obj of state.objects) {
    const def = CATALOG_BY_ID[obj.catalogId];
    if (!def) continue;
    const { w, d } = getRotatedFootprint(def, obj.rotation);
    const depth = def.walkable && !def.isDoor
      ? obj.x + obj.y - 0.8
      : obj.x + w * 0.5 + obj.y + d * 0.5;
    const isSel = opts.selectedObjectId === obj.id;
    drawList.push({
      depth,
      draw: () => drawPlacedObject(ctx, cam, obj, isSel, opts.animTimeSec),
    });
  }

  // Ghost Preview in Buy Mode
  if (opts.ghostPreview && state.mode === 'buy') {
    const gp = opts.ghostPreview;
    const def = CATALOG_BY_ID[gp.catalogId];
    if (def) {
      const valid = canPlaceCatalogItem(
        state,
        gp.catalogId,
        gp.x,
        gp.y,
        gp.rotation,
        gp.ignoreObjectId
      );
      const { w, d } = getRotatedFootprint(def, gp.rotation);
      drawList.push({
        depth: gp.x + w * 0.5 + gp.y + d * 0.5 + 0.05,
        draw: () => {
          const pTop = isoToScreen(gp.x, gp.y, cam);
          const pRight = isoToScreen(gp.x + w, gp.y, cam);
          const pBottom = isoToScreen(gp.x + w, gp.y + d, cam);
          const pLeft = isoToScreen(gp.x, gp.y + d, cam);
          ctx.beginPath();
          ctx.moveTo(pTop.x, pTop.y);
          ctx.lineTo(pRight.x, pRight.y);
          ctx.lineTo(pBottom.x, pBottom.y);
          ctx.lineTo(pLeft.x, pLeft.y);
          ctx.closePath();
          ctx.fillStyle = valid
            ? 'rgba(34, 197, 94, 0.35)'
            : 'rgba(239, 68, 68, 0.42)';
          ctx.fill();
          ctx.strokeStyle = valid ? '#22c55e' : '#ef4444';
          ctx.lineWidth = 2.2;
          ctx.stroke();

          drawPlacedObject(
            ctx,
            cam,
            { id: 'ghost', catalogId: gp.catalogId, x: gp.x, y: gp.y, rotation: gp.rotation },
            false,
            opts.animTimeSec,
            0.72
          );
        },
      });
    }
  }

  // Sims
  for (const sim of state.sims) {
    if (sim.pose === 'at_work') continue;
    const foot = isoToScreen(sim.x + 0.5, sim.y + 0.5, cam);
    const isActive = sim.id === state.activeSimId;
    drawList.push({
      depth: sim.x + sim.y + 0.55,
      draw: () => drawSimFigure(ctx, sim, foot.x, foot.y, cam.zoom, isActive, opts.animTimeSec),
    });
  }

  // Carpool car when active Sim can head to work
  const activeSim = state.sims.find((s) => s.id === state.activeSimId);
  if (activeSim && isCarpoolAvailableForSim(state, activeSim)) {
    drawList.push({
      depth: 5.8 + 14.6,
      draw: () => drawCarpoolCar(ctx, cam, opts.animTimeSec),
    });
  }

  drawList.sort((a, b) => a.depth - b.depth);
  for (const cmd of drawList) {
    cmd.draw();
  }

  // 5. Evening/Night Ambient Tint + Warm Lamp Glow Pools
  if (clock.daylightFactor < 0.92 && state.mode === 'live') {
    const darkness = (1 - clock.daylightFactor) * 0.48;
    ctx.fillStyle = `rgba(11, 22, 44, ${darkness.toFixed(3)})`;
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const obj of state.objects) {
      const def = CATALOG_BY_ID[obj.catalogId];
      if (!def?.lightRadius) continue;
      const center = isoToScreen(obj.x + 0.5, obj.y + 0.5, cam);
      const rad = def.lightRadius * 42 * cam.zoom;
      const glow = ctx.createRadialGradient(
        center.x,
        center.y - 14 * cam.zoom,
        4,
        center.x,
        center.y - 14 * cam.zoom,
        rad
      );
      glow.addColorStop(0, 'rgba(253, 224, 71, 0.28)');
      glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(center.x, center.y - 14 * cam.zoom, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
