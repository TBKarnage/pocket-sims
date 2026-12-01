import React, { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { BottomHud, LivePanelTab } from './components/BottomHud';
import { CreateASimModal } from './components/CreateASimModal';
import {
  CenterTargetIcon,
  CloseIcon,
  GearIcon,
  WallCutawayIcon,
} from './components/Icons';
import { HubButton } from './components/HubButton';
import { PieMenu, PieMenuAction } from './components/PieMenu';
import { SettingsModal } from './components/SettingsModal';
import { AppSettings } from './config/appDefaults';
import { CAREERS, CATALOG_BY_ID } from './data/catalog';
import { createStarterGameState } from './data/starterHome';
import {
  CameraState,
  isoToScreen,
  pickSceneAtScreenPoint,
  renderIsoWorld,
  screenToIso,
} from './engine/isoRenderer';
import { canPlaceCatalogItem, isTileWalkable } from './engine/pathfinding';
import {
  SOCIAL_OPTIONS,
  cancelQueuedAction,
  changeSimCareer,
  enqueueObjectInteraction,
  enqueueSocialInteraction,
  enqueueWalkToTile,
  enqueueWorkShift,
  movePlacedObject,
  paintFloorTile,
  placeCatalogObject,
  sellPlacedObject,
  stepSimulation,
  toggleWallAtEdge,
} from './engine/simulation';
import {
  BuildTool,
  CareerId,
  GameMode,
  GameSpeed,
  GameState,
  Rotation,
  Sim,
} from './types/game';
import {
  clearGameState,
  loadGameState,
  loadSettings,
  saveGameState,
  saveSettings,
} from './utils/storage';

interface ActivePieState {
  title: string;
  subtitle?: string;
  screenX: number;
  screenY: number;
  actions: PieMenuAction[];
}

export const App: React.FC = () => {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [gameState, setGameState] = useState<GameState>(
    () => loadGameState() ?? createStarterGameState()
  );

  const [livePanel, setLivePanel] = useState<LivePanelTab>('needs');
  const [showSettings, setShowSettings] = useState(false);
  const [showCAS, setShowCAS] = useState(false);
  const [pieMenu, setPieMenu] = useState<ActivePieState | null>(null);

  // Buy & Build state
  const [selectedCatalogId, setSelectedCatalogId] = useState<string | null>('plant_monstera');
  const [buyRotation, setBuyRotation] = useState<Rotation>(0);
  const [selectedPlacedId, setSelectedPlacedId] = useState<string | null>(null);
  const [buildTool, setBuildTool] = useState<BuildTool>({
    kind: 'floor',
    floorType: 'wood',
  });
  const [hoveredTile, setHoveredTile] = useState<{ x: number; y: number } | null>(null);

  // Camera state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cameraRef = useRef<CameraState>({
    offsetX: 480,
    offsetY: 85,
    zoom: 1.0,
  });
  const initializedCamRef = useRef(false);

  // Pointer & pinch tracking
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragStartRef = useRef<{
    x: number;
    y: number;
    camX: number;
    camY: number;
    moved: boolean;
  } | null>(null);
  const pinchDistRef = useRef<number | null>(null);

  // Sync sound setting
  useEffect(() => {
    soundEngine.setEnabled(settings.soundEnabled);
  }, [settings.soundEnabled]);

  const handleUpdateSettings = useCallback((next: AppSettings) => {
    setSettings(next);
    saveSettings(next);
    soundEngine.setEnabled(next.soundEnabled);
  }, []);

  // Periodic autosave
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveGameState(gameState);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [gameState]);

  const centerCameraOnSim = useCallback(
    (simToFocus?: Sim) => {
      const canvas = canvasRef.current;
      const target =
        simToFocus ??
        gameState.sims.find((s) => s.id === gameState.activeSimId) ??
        gameState.sims[0];
      if (!canvas || !target) return;
      const rect = canvas.getBoundingClientRect();
      const zoom = rect.width < 520 ? 0.82 : 1.02;
      cameraRef.current.zoom = zoom;
      const zeroOffsetPos = isoToScreen(target.x + 0.5, target.y + 0.5, {
        offsetX: 0,
        offsetY: 0,
        zoom,
      });
      cameraRef.current.offsetX = rect.width * 0.5 - zeroOffsetPos.x;
      cameraRef.current.offsetY = rect.height * 0.43 - zeroOffsetPos.y;
    },
    [gameState.activeSimId, gameState.sims]
  );

  // Simulation loop (ticks cleanly based on speed 1x / 2x / 3x)
  useEffect(() => {
    if (gameState.speed === 0 || gameState.mode !== 'live') return;
    const speedMultiplier = gameState.speed === 1 ? 1.15 : gameState.speed === 2 ? 2.8 : 5.6;
    const intervalMs = 150;
    const id = window.setInterval(() => {
      setGameState((prev) =>
        stepSimulation(prev, speedMultiplier * (intervalMs / 150), settings.autonomyEnabled)
      );
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [gameState.speed, gameState.mode, settings.autonomyEnabled]);

  // Canvas Resize + 60fps Render Loop
  const latestStateRef = useRef(gameState);
  latestStateRef.current = gameState;
  const latestOptsRef = useRef({
    wallMode: settings.wallMode,
    hoveredTile,
    selectedCatalogId,
    buyRotation,
    selectedPlacedId,
  });
  latestOptsRef.current = {
    wallMode: settings.wallMode,
    hoveredTile,
    selectedCatalogId,
    buyRotation,
    selectedPlacedId,
  };

  useEffect(() => {
    let rafId = 0;
    const draw = (timeMs: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          if (!initializedCamRef.current) {
            initializedCamRef.current = true;
            const active =
              latestStateRef.current.sims.find(
                (s) => s.id === latestStateRef.current.activeSimId
              ) ?? latestStateRef.current.sims[0];
            const z = rect.width < 520 ? 0.8 : 1.02;
            const rel = isoToScreen(active.x + 0.5, active.y + 0.5, {
              offsetX: 0,
              offsetY: 0,
              zoom: z,
            });
            cameraRef.current = {
              offsetX: rect.width * 0.5 - rel.x,
              offsetY: rect.height * 0.42 - rel.y,
              zoom: z,
            };
          }

          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const targetW = Math.round(rect.width * dpr);
          const targetH = Math.round(rect.height * dpr);
          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }

          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.save();
            ctx.scale(dpr, dpr);
            const curState = latestStateRef.current;
            const curOpts = latestOptsRef.current;

            let ghostPreview = null;
            if (curState.mode === 'buy' && curOpts.hoveredTile) {
              if (curOpts.selectedCatalogId) {
                ghostPreview = {
                  catalogId: curOpts.selectedCatalogId,
                  x: curOpts.hoveredTile.x,
                  y: curOpts.hoveredTile.y,
                  rotation: curOpts.buyRotation,
                };
              } else if (curOpts.selectedPlacedId) {
                const movingObj = curState.objects.find(
                  (o) => o.id === curOpts.selectedPlacedId
                );
                if (movingObj) {
                  ghostPreview = {
                    catalogId: movingObj.catalogId,
                    x: curOpts.hoveredTile.x,
                    y: curOpts.hoveredTile.y,
                    rotation: curOpts.buyRotation,
                    ignoreObjectId: movingObj.id,
                  };
                }
              }
            }

            renderIsoWorld(ctx, rect.width, rect.height, curState, cameraRef.current, {
              wallMode: curOpts.wallMode,
              hoveredTile: curOpts.hoveredTile,
              ghostPreview,
              selectedObjectId: curOpts.selectedPlacedId,
              animTimeSec: timeMs / 1000,
            });
            ctx.restore();
          }
        }
      }
      rafId = requestAnimationFrame(draw);
    };
    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Keyboard shortcuts for Desktop & iPad Keyboards
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      const panStep = 28;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        cameraRef.current.offsetX += panStep;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        cameraRef.current.offsetX -= panStep;
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        cameraRef.current.offsetY += panStep;
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        cameraRef.current.offsetY -= panStep;
      } else if (e.key === 'r' || e.key === 'R') {
        setBuyRotation((prev) => ((prev + 1) % 4) as Rotation);
      } else if (e.key === ' ') {
        e.preventDefault();
        setGameState((prev) => ({ ...prev, speed: prev.speed === 0 ? 1 : 0 }));
      } else if (e.key === '1' || e.key === '2' || e.key === '3') {
        setGameState((prev) => ({ ...prev, speed: Number(e.key) as GameSpeed }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const zoomByFactor = (factor: number, focalX?: number, focalY?: number) => {
    const canvas = canvasRef.current;
    const rect = canvas?.getBoundingClientRect();
    const cx = focalX ?? (rect ? rect.width * 0.5 : 480);
    const cy = focalY ?? (rect ? rect.height * 0.45 : 320);

    const oldZoom = cameraRef.current.zoom;
    const nextZoom = Math.max(0.55, Math.min(1.85, oldZoom * factor));
    const scaleRatio = nextZoom / oldZoom;

    cameraRef.current.offsetX = cx - (cx - cameraRef.current.offsetX) * scaleRatio;
    cameraRef.current.offsetY = cy - (cy - cameraRef.current.offsetY) * scaleRatio;
    cameraRef.current.zoom = nextZoom;
  };

  const handleCanvasTap = (localX: number, localY: number, clientX: number, clientY: number) => {
    soundEngine.unlock();
    const activeSim =
      gameState.sims.find((s) => s.id === gameState.activeSimId) ?? gameState.sims[0];
    const picked = pickSceneAtScreenPoint(gameState, localX, localY, cameraRef.current);

    if (gameState.mode === 'buy') {
      if (selectedCatalogId) {
        const res = placeCatalogObject(
          gameState,
          selectedCatalogId,
          picked.tileX,
          picked.tileY,
          buyRotation,
          settings.freeBuildMode
        );
        setGameState(res.nextState);
        if (res.placed) {
          soundEngine.playPlaceObject();
        } else {
          soundEngine.playWarning();
        }
        return;
      }

      // Select or Move existing placed item
      if (picked.object) {
        soundEngine.playPop();
        setSelectedPlacedId(picked.object.id);
        setBuyRotation(picked.object.rotation);
        return;
      }

      if (selectedPlacedId) {
        if (
          movePlacedObject(
            gameState,
            selectedPlacedId,
            picked.tileX,
            picked.tileY,
            buyRotation
          )
        ) {
          soundEngine.playPlaceObject();
          setGameState((prev) => ({
            ...prev,
            objects: prev.objects.map((o) =>
              o.id === selectedPlacedId
                ? { ...o, x: picked.tileX, y: picked.tileY, rotation: buyRotation }
                : o
            ),
          }));
          setSelectedPlacedId(null);
        } else {
          soundEngine.playWarning();
        }
      }
      return;
    }

    if (gameState.mode === 'build') {
      if (buildTool.kind === 'floor') {
        soundEngine.playPlaceObject();
        setGameState((prev) =>
          paintFloorTile(
            prev,
            picked.tileX,
            picked.tileY,
            buildTool.floorType,
            settings.freeBuildMode
          )
        );
      } else if (buildTool.kind === 'wall') {
        soundEngine.playPlaceObject();
        setGameState((prev) =>
          toggleWallAtEdge(
            prev,
            picked.wallX,
            picked.wallY,
            picked.nearestSide,
            'add',
            buildTool.wallColor,
            settings.freeBuildMode
          )
        );
      } else {
        soundEngine.playPop();
        setGameState((prev) =>
          toggleWallAtEdge(
            prev,
            picked.wallX,
            picked.wallY,
            picked.nearestSide,
            'remove',
            '#f5efe6',
            settings.freeBuildMode
          )
        );
      }
      return;
    }

    // LIVE MODE INTERACTIONS
    if (picked.carpoolClicked) {
      soundEngine.playPop();
      const cName = CAREERS[activeSim.career.id].name;
      setPieMenu({
        title: 'Career Carpool',
        subtitle: `${cName} Shift Ready`,
        screenX: clientX,
        screenY: clientY,
        actions: [
          {
            id: 'carpool_go',
            label: 'Hop In & Work Shift',
            badge: `+§${CAREERS[activeSim.career.id].levels[activeSim.career.level - 1].dailyPay}`,
            onSelect: () => {
              soundEngine.playCash();
              setGameState((prev) => enqueueWorkShift(prev, activeSim.id));
            },
          },
        ],
      });
      return;
    }

    if (picked.sim) {
      soundEngine.playSimlishChat(picked.sim.voicePitch);
      const targetSim = picked.sim;
      if (targetSim.id === activeSim.id) {
        setPieMenu({
          title: targetSim.name,
          subtitle: 'Active Sim',
          screenX: clientX,
          screenY: clientY,
          actions: [
            {
              id: 'self_work',
              label: `Head to Work (${CAREERS[targetSim.career.id].name})`,
              badge: `+§${CAREERS[targetSim.career.id].levels[targetSim.career.level - 1].dailyPay}`,
              onSelect: () => {
                soundEngine.playPop();
                setGameState((prev) => enqueueWorkShift(prev, targetSim.id));
              },
            },
            {
              id: 'self_cas',
              label: 'Customize Outfit & Traits',
              onSelect: () => setShowCAS(true),
            },
          ],
        });
      } else {
        const rel = activeSim.relationships[targetSim.id]?.friendship ?? 25;
        const socialActions: PieMenuAction[] = SOCIAL_OPTIONS.filter(
          (so) => !so.minFriendship || rel >= so.minFriendship
        ).map((so) => ({
          id: so.id,
          label: so.label,
          badge: `+Social`,
          onSelect: () => {
            soundEngine.playSimlishChat(activeSim.voicePitch);
            setGameState((prev) =>
              enqueueSocialInteraction(prev, activeSim.id, targetSim.id, so.id)
            );
          },
        }));

        socialActions.push({
          id: 'switch_to_sim',
          label: `Switch Control to ${targetSim.name.split(' ')[0]}`,
          onSelect: () => {
            soundEngine.playSelectSim();
            setGameState((prev) => ({ ...prev, activeSimId: targetSim.id }));
          },
        });

        setPieMenu({
          title: targetSim.name,
          subtitle: `Friendship ${rel}%`,
          screenX: clientX,
          screenY: clientY,
          actions: socialActions,
        });
      }
      return;
    }

    if (picked.object) {
      const obj = picked.object;
      const def = CATALOG_BY_ID[obj.catalogId];
      if (def && (def.interactions.length > 0 || obj.catalogId === 'easel_art')) {
        soundEngine.playPop();
        const actions: PieMenuAction[] = [];

        if (obj.catalogId === 'easel_art' && (obj.artProgress ?? 0) >= 100) {
          actions.push({
            id: 'sell_painting',
            label: 'Sell Finished Artwork',
            badge: '+§ Simoleons',
            onSelect: () => {
              soundEngine.playCash();
              setGameState((prev) =>
                enqueueObjectInteraction(prev, activeSim.id, obj.id, 'sell_painting')
              );
            },
          });
        }

        for (const inter of def.interactions) {
          actions.push({
            id: inter.id,
            label: inter.label,
            badge: inter.skillGain ? `+${inter.skillGain.skill}` : undefined,
            onSelect: () => {
              soundEngine.playPop();
              setGameState((prev) =>
                enqueueObjectInteraction(
                  prev,
                  activeSim.id,
                  obj.id,
                  inter.id,
                  settings.freeBuildMode
                )
              );
            },
          });
        }

        if (obj.catalogId === 'pc_desk') {
          actions.push({
            id: 'pc_work_shift',
            label: `Go to ${CAREERS[activeSim.career.id].name} Shift`,
            badge: `+§${CAREERS[activeSim.career.id].levels[activeSim.career.level - 1].dailyPay}`,
            onSelect: () => {
              soundEngine.playPop();
              setGameState((prev) => enqueueWorkShift(prev, activeSim.id));
            },
          });
        }

        setPieMenu({
          title: def.name,
          subtitle:
            obj.catalogId === 'easel_art'
              ? `Canvas Progress: ${Math.round(obj.artProgress ?? 0)}%`
              : def.statBadges.join(' • '),
          screenX: clientX,
          screenY: clientY,
          actions,
        });
        return;
      }
    }

    // Ground Tile Tap
    if (isTileWalkable(gameState, picked.tileX, picked.tileY)) {
      soundEngine.playPop();
      setPieMenu({
        title: 'Ground',
        subtitle: `Tile (${picked.tileX}, ${picked.tileY})`,
        screenX: clientX,
        screenY: clientY,
        actions: [
          {
            id: 'walk_here',
            label: 'Walk Here',
            onSelect: () => {
              soundEngine.playPop();
              setGameState((prev) =>
                enqueueWalkToTile(prev, activeSim.id, picked.tileX, picked.tileY)
              );
            },
          },
        ],
      });
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    soundEngine.unlock();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      pinchDistRef.current = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      dragStartRef.current = null;
      return;
    }

    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      camX: cameraRef.current.offsetX,
      camY: cameraRef.current.offsetY,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;
    const iso = screenToIso(localX, localY, cameraRef.current);

    if (
      iso.tileX >= 0 &&
      iso.tileX < gameState.lotWidth &&
      iso.tileY >= 0 &&
      iso.tileY < gameState.lotHeight
    ) {
      setHoveredTile((prev) =>
        prev?.x === iso.tileX && prev?.y === iso.tileY
          ? prev
          : { x: iso.tileX, y: iso.tileY }
      );
    } else {
      setHoveredTile(null);
    }

    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (pinchDistRef.current && pinchDistRef.current > 10) {
        const midX = (pts[0].x + pts[1].x) * 0.5 - rect.left;
        const midY = (pts[0].y + pts[1].y) * 0.5 - rect.top;
        zoomByFactor(dist / pinchDistRef.current, midX, midY);
      }
      pinchDistRef.current = dist;
      return;
    }

    if (dragStartRef.current) {
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      if (Math.hypot(dx, dy) > 8) {
        dragStartRef.current.moved = true;
      }

      if (dragStartRef.current.moved) {
        if (gameState.mode === 'build' && buildTool.kind === 'floor') {
          setGameState((prev) =>
            paintFloorTile(
              prev,
              iso.tileX,
              iso.tileY,
              buildTool.floorType,
              settings.freeBuildMode
            )
          );
        } else {
          cameraRef.current.offsetX = dragStartRef.current.camX + dx;
          cameraRef.current.offsetY = dragStartRef.current.camY + dy;
        }
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchDistRef.current = null;
    }

    if (dragStartRef.current && !dragStartRef.current.moved) {
      const rect = e.currentTarget.getBoundingClientRect();
      handleCanvasTap(
        e.clientX - rect.left,
        e.clientY - rect.top,
        e.clientX,
        e.clientY
      );
    }
    dragStartRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    zoomByFactor(factor, e.clientX - rect.left, e.clientY - rect.top);
  };

  const activeSim =
    gameState.sims.find((s) => s.id === gameState.activeSimId) ?? gameState.sims[0];

  const handleSetMode = (mode: GameMode) => {
    soundEngine.playPop();
    setPieMenu(null);
    setSelectedPlacedId(null);
    setGameState((prev) => ({ ...prev, mode }));
  };

  const handleRotateBuy = () => {
    soundEngine.playPop();
    const nextRot = ((buyRotation + 1) % 4) as Rotation;
    setBuyRotation(nextRot);
    if (selectedPlacedId) {
      const obj = gameState.objects.find((o) => o.id === selectedPlacedId);
      if (
        obj &&
        canPlaceCatalogItem(
          gameState,
          obj.catalogId,
          obj.x,
          obj.y,
          nextRot,
          obj.id
        )
      ) {
        setGameState((prev) => ({
          ...prev,
          objects: prev.objects.map((o) =>
            o.id === selectedPlacedId ? { ...o, rotation: nextRot } : o
          ),
        }));
      }
    }
  };

  const cycleWallMode = () => {
    soundEngine.playPop();
    const order: Array<AppSettings['wallMode']> = ['cutaway', 'down', 'full'];
    const next = order[(order.indexOf(settings.wallMode) + 1) % order.length];
    handleUpdateSettings({ ...settings, wallMode: next });
  };

  const handleSaveSimFromCAS = (savedSim: Sim, isNew: boolean) => {
    soundEngine.playFanfare();
    setGameState((prev) => {
      if (isNew) {
        const updatedExisting = prev.sims.map((s) => ({
          ...s,
          relationships: {
            ...s.relationships,
            [savedSim.id]: { friendship: 40, romance: 0 },
          },
        }));
        return {
          ...prev,
          sims: [...updatedExisting, savedSim],
          activeSimId: savedSim.id,
        };
      }
      return {
        ...prev,
        sims: prev.sims.map((s) => (s.id === savedSim.id ? savedSim : s)),
      };
    });
  };

  return (
    <main className="app-shell" id="pocket-sims-app">
      <h1 className="sr-only">Pocket Sims — Cozy Isometric Life Simulator</h1>

      {/* FULL-VIEWPORT ISOMETRIC CANVAS */}
      <canvas
        ref={canvasRef}
        id="iso-game-canvas"
        className="iso-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
      />

      {/* TOP HUD BAR */}
      <header className="top-hud-bar">
        <div className="top-hud-left">
          <HubButton />

          {/* Action Queue Strip */}
          {gameState.mode === 'live' && activeSim.actionQueue.length > 0 && (
            <div className="action-queue-strip" aria-label="Queued Sim Actions">
              {activeSim.actionQueue.map((act, idx) => (
                <button
                  key={act.id}
                  type="button"
                  className={`queue-chip ${idx === 0 ? 'current' : ''}`}
                  onClick={() => {
                    soundEngine.playPop();
                    setGameState((prev) => cancelQueuedAction(prev, activeSim.id, act.id));
                  }}
                  title="Tap to cancel action"
                >
                  <span className="queue-chip-label">{act.label}</span>
                  <CloseIcon size={12} />
                  {idx === 0 && act.progress > 0 && (
                    <span
                      className="queue-progress-bar"
                      style={{ width: `${act.progress}%` }}
                    />
                  )}
                </button>
              ))}
            </div>
          )}

          {gameState.mode !== 'live' && (
            <div className="mode-banner-pill">
              {gameState.mode === 'buy'
                ? selectedCatalogId
                  ? `Tap lot to place ${CATALOG_BY_ID[selectedCatalogId]?.name ?? 'item'}`
                  : selectedPlacedId
                  ? 'Tap new spot to move, Rotate, or Sell'
                  : 'Tap any furniture to move or sell'
                : buildTool.kind === 'floor'
                ? 'Tap or drag tiles to lay flooring'
                : buildTool.kind === 'wall'
                ? 'Tap tile edges to build walls'
                : 'Tap walls to demolish (+§25)'}
            </div>
          )}
        </div>

        {/* Floating Toast Notification */}
        {gameState.notifications.length > 0 && (
          <div
            className={`floating-toast ${gameState.notifications[0].tone}`}
            id="latest-toast"
            onClick={() =>
              setGameState((prev) => ({
                ...prev,
                notifications: prev.notifications.slice(1),
              }))
            }
            role="status"
          >
            <strong>{gameState.notifications[0].title}</strong>
            <span>{gameState.notifications[0].message}</span>
          </div>
        )}

        <div className="top-hud-right">
          <button
            type="button"
            id="wall-mode-btn"
            className="hud-pill-btn"
            onClick={cycleWallMode}
            title={`Walls: ${settings.wallMode}`}
            aria-label="Cycle Wall Cutaway View"
          >
            <WallCutawayIcon size={16} />
            <span className="hide-xs">
              {settings.wallMode === 'cutaway'
                ? 'Cutaway'
                : settings.wallMode === 'down'
                ? 'Walls Down'
                : 'Full Walls'}
            </span>
          </button>

          <button
            type="button"
            id="center-sim-btn"
            className="hud-icon-btn"
            onClick={() => {
              soundEngine.playSelectSim();
              centerCameraOnSim(activeSim);
            }}
            title="Center Camera on Active Sim"
            aria-label="Center Camera on Active Sim"
          >
            <CenterTargetIcon size={16} />
          </button>

          <div className="zoom-pill-group">
            <button
              type="button"
              id="zoom-out-btn"
              className="zoom-step-btn"
              onClick={() => zoomByFactor(0.84)}
              aria-label="Zoom out"
            >
              −
            </button>
            <button
              type="button"
              id="zoom-in-btn"
              className="zoom-step-btn"
              onClick={() => zoomByFactor(1.18)}
              aria-label="Zoom in"
            >
              +
            </button>
          </div>

          <button
            type="button"
            id="open-settings-btn"
            className="hud-icon-btn settings-gear-btn"
            onClick={() => {
              soundEngine.playPop();
              setShowSettings(true);
            }}
            title="Settings, Guide & Feedback"
            aria-label="Open Settings"
          >
            <GearIcon size={18} />
          </button>
        </div>
      </header>

      {/* PIE MENU */}
      {pieMenu && (
        <PieMenu
          title={pieMenu.title}
          subtitle={pieMenu.subtitle}
          screenX={pieMenu.screenX}
          screenY={pieMenu.screenY}
          actions={pieMenu.actions}
          onClose={() => setPieMenu(null)}
        />
      )}

      {/* BOTTOM SIMS HUD DOCK & DRAWERS */}
      <BottomHud
        gameState={gameState}
        freeBuildMode={settings.freeBuildMode}
        livePanel={livePanel}
        onSetLivePanel={(p) => {
          soundEngine.playPop();
          setLivePanel(p);
        }}
        onSelectSim={(simId) => {
          soundEngine.playSelectSim();
          const chosen = gameState.sims.find((s) => s.id === simId);
          if (simId === gameState.activeSimId && chosen) {
            centerCameraOnSim(chosen);
          } else {
            setGameState((prev) => ({ ...prev, activeSimId: simId }));
          }
        }}
        onSetSpeed={(speed) => {
          soundEngine.playPop();
          setGameState((prev) => ({ ...prev, speed }));
        }}
        onSetMode={handleSetMode}
        onOpenCAS={() => {
          soundEngine.playPop();
          setShowCAS(true);
        }}
        selectedCatalogId={selectedCatalogId}
        onSelectCatalogItem={(cid) => {
          soundEngine.playPop();
          setSelectedCatalogId(cid);
          if (cid) setSelectedPlacedId(null);
        }}
        buyRotation={buyRotation}
        onRotateBuy={handleRotateBuy}
        selectedPlacedId={selectedPlacedId}
        onSellSelectedPlaced={() => {
          if (!selectedPlacedId) return;
          soundEngine.playCash();
          setGameState((prev) =>
            sellPlacedObject(prev, selectedPlacedId, settings.freeBuildMode)
          );
          setSelectedPlacedId(null);
        }}
        buildTool={buildTool}
        onSetBuildTool={(t) => {
          soundEngine.playPop();
          setBuildTool(t);
        }}
        onChangeCareer={(cid: CareerId) => {
          soundEngine.playFanfare();
          setGameState((prev) => changeSimCareer(prev, activeSim.id, cid));
        }}
        onStartWorkShift={() => {
          soundEngine.playCash();
          setGameState((prev) => enqueueWorkShift(prev, activeSim.id));
        }}
        onInteractWithSim={(targetId, socialId) => {
          soundEngine.playSimlishChat(activeSim.voicePitch);
          setGameState((prev) =>
            enqueueSocialInteraction(prev, activeSim.id, targetId, socialId)
          );
        }}
      />

      {/* CREATE-A-SIM MODAL */}
      {showCAS && (
        <CreateASimModal
          sims={gameState.sims}
          activeSimId={gameState.activeSimId}
          onSaveSim={handleSaveSimFromCAS}
          onClose={() => setShowCAS(false)}
        />
      )}

      {/* SETTINGS, GUIDE, BUGS & IDEAS, PARENT PIN MODAL */}
      {showSettings && (
        <SettingsModal
          settings={settings}
          gameState={gameState}
          onUpdateSettings={handleUpdateSettings}
          onImportState={(imported) => {
            soundEngine.playFanfare();
            setGameState(imported);
            saveGameState(imported);
          }}
          onResetGame={() => {
            clearGameState();
            const fresh = createStarterGameState();
            setGameState(fresh);
            saveGameState(fresh);
          }}
          onGrantStarterCash={() => {
            soundEngine.playCash();
            setGameState((prev) => ({
              ...prev,
              simoleons: prev.simoleons + 2500,
            }));
          }}
          onClose={() => setShowSettings(false)}
        />
      )}
    </main>
  );
};
export default App;
