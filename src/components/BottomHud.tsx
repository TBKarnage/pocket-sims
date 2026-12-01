import React, { useState } from 'react';
import {
  CAREERS,
  CATALOG,
  FLOOR_CATALOG,
  NEED_META,
  SKILL_META,
  TRAITS,
  WALL_SWATCHES,
} from '../data/catalog';
import {
  computeSimMoodAndEmotion,
  getClockInfo,
} from '../engine/simulation';
import {
  BuildTool,
  CareerId,
  GameMode,
  GameSpeed,
  GameState,
  ObjectCategory,
  Rotation,
} from '../types/game';
import {
  BriefcaseIcon,
  FastForwardIcon,
  HeartIcon,
  HomeBuildIcon,
  PauseIcon,
  PlayIcon,
  PlumbobIcon,
  RotateIcon,
  SofaBuyIcon,
  SparkleIcon,
  UsersSimIcon,
} from './Icons';

export type LivePanelTab = 'none' | 'needs' | 'career' | 'social';

interface BottomHudProps {
  gameState: GameState;
  freeBuildMode: boolean;
  livePanel: LivePanelTab;
  onSetLivePanel: (panel: LivePanelTab) => void;
  onSelectSim: (simId: string) => void;
  onSetSpeed: (speed: GameSpeed) => void;
  onSetMode: (mode: GameMode) => void;
  onOpenCAS: () => void;
  // Buy Mode props
  selectedCatalogId: string | null;
  onSelectCatalogItem: (catalogId: string | null) => void;
  buyRotation: Rotation;
  onRotateBuy: () => void;
  selectedPlacedId: string | null;
  onSellSelectedPlaced: () => void;
  // Build Mode props
  buildTool: BuildTool;
  onSetBuildTool: (tool: BuildTool) => void;
  // Career & Work actions
  onChangeCareer: (careerId: CareerId) => void;
  onStartWorkShift: () => void;
  onInteractWithSim: (targetSimId: string, socialId: string) => void;
}

const BUY_CATEGORIES: Array<{ id: ObjectCategory; label: string }> = [
  { id: 'comfort', label: 'Comfort' },
  { id: 'kitchen', label: 'Kitchen' },
  { id: 'plumbing', label: 'Bath' },
  { id: 'activities', label: 'Fun & Skills' },
  { id: 'decor', label: 'Decor' },
  { id: 'build', label: 'Doors' },
];

function needBarColor(val: number): string {
  if (val >= 65) return '#10b981';
  if (val >= 35) return '#f59e0b';
  return '#ef4444';
}

function relationshipLabel(friendship: number, romance: number): string {
  if (romance >= 50) return 'Sweetheart';
  if (romance >= 20) return 'Crush';
  if (friendship >= 75) return 'Best Friend';
  if (friendship >= 45) return 'Good Friend';
  if (friendship >= 20) return 'Buddy';
  return 'Acquaintance';
}

export const BottomHud: React.FC<BottomHudProps> = ({
  gameState,
  freeBuildMode,
  livePanel,
  onSetLivePanel,
  onSelectSim,
  onSetSpeed,
  onSetMode,
  onOpenCAS,
  selectedCatalogId,
  onSelectCatalogItem,
  buyRotation,
  onRotateBuy,
  selectedPlacedId,
  onSellSelectedPlaced,
  buildTool,
  onSetBuildTool,
  onChangeCareer,
  onStartWorkShift,
  onInteractWithSim,
}) => {
  const [buyCat, setBuyCat] = useState<ObjectCategory>('comfort');

  const activeSim =
    gameState.sims.find((s) => s.id === gameState.activeSimId) ?? gameState.sims[0];
  const { moodScore, emotion, plumbobColor } = computeSimMoodAndEmotion(activeSim);
  const clock = getClockInfo(gameState.totalMinutes);
  const careerDef = CAREERS[activeSim.career.id];
  const rankDef = careerDef.levels[activeSim.career.level - 1];
  const nextRankDef = careerDef.levels[activeSim.career.level];

  const toggleLiveDrawer = (tab: Exclude<LivePanelTab, 'none'>) => {
    if (gameState.mode !== 'live') {
      onSetMode('live');
      onSetLivePanel(tab);
      return;
    }
    onSetLivePanel(livePanel === tab ? 'none' : tab);
  };

  return (
    <div className="bottom-hud-root" id="bottom-hud">
      {/* EXPANDABLE DRAWER TRAY ABOVE MAIN BAR */}
      {gameState.mode === 'live' && livePanel !== 'none' && (
        <div className="hud-drawer-sheet" id={`drawer-${livePanel}`}>
          {livePanel === 'needs' && (
            <div className="drawer-needs-layout">
              <div className="needs-bars-grid">
                {NEED_META.map((nm) => {
                  const v = Math.round(activeSim.needs[nm.key]);
                  return (
                    <div key={nm.key} className="need-meter-item">
                      <div className="need-meter-top">
                        <span>{nm.label}</span>
                        <strong>{v}%</strong>
                      </div>
                      <div className="meter-track">
                        <div
                          className="meter-fill"
                          style={{
                            width: `${v}%`,
                            backgroundColor: needBarColor(v),
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="whims-moodlets-col">
                <div className="mini-panel-title">
                  <SparkleIcon size={14} />
                  <span>{activeSim.name.split(' ')[0]}’s Whims (Complete for +§)</span>
                </div>
                <div className="whims-row">
                  {activeSim.wants.map((w) => (
                    <div key={w.id} className="whim-card" title={w.description}>
                      <div className="whim-card-top">
                        <strong>{w.title}</strong>
                        <span className="whim-reward">+§{w.rewardSimoleons}</span>
                      </div>
                      <span>{w.description}</span>
                    </div>
                  ))}
                </div>
                {activeSim.moodlets.length > 0 && (
                  <div className="moodlet-pills-row">
                    {activeSim.moodlets.map((m) => (
                      <span key={m.id} className="moodlet-chip">
                        {m.title} ({m.bonus > 0 ? `+${m.bonus}` : m.bonus})
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {livePanel === 'career' && (
            <div className="drawer-career-layout">
              <div className="career-card-box">
                <div className="career-header-line">
                  <div>
                    <span className="eyebrow-label">{careerDef.name} • Lv. {activeSim.career.level}/5</span>
                    <h4>{rankDef.title} (§{rankDef.dailyPay}/shift)</h4>
                  </div>
                  <button
                    type="button"
                    id="work-shift-now-btn"
                    className="primary-btn compact-btn"
                    disabled={activeSim.pose === 'at_work'}
                    onClick={onStartWorkShift}
                  >
                    {activeSim.pose === 'at_work' ? 'Working Shift...' : 'Go to Work Shift'}
                  </button>
                </div>

                <div className="career-perf-wrap">
                  <div className="need-meter-top">
                    <span>Job Performance</span>
                    <strong>{activeSim.career.performance}%</strong>
                  </div>
                  <div className="meter-track">
                    <div
                      className="meter-fill"
                      style={{ width: `${activeSim.career.performance}%`, backgroundColor: '#38bdf8' }}
                    />
                  </div>
                  {nextRankDef ? (
                    <small className="muted-caption">
                      Next Promotion: <strong>{nextRankDef.title}</strong> (§{nextRankDef.dailyPay}/shift) — Needs{' '}
                      {nextRankDef.requiredSkill.toUpperCase()} Lv. {nextRankDef.requiredSkillLevel} &amp; 95% Perf
                    </small>
                  ) : (
                    <small className="muted-caption">Top of Career Track Reached!</small>
                  )}
                </div>

                <div className="career-switch-row">
                  <label htmlFor="hud-career-switch" className="muted-caption">Switch Career:</label>
                  <select
                    id="hud-career-switch"
                    className="compact-select"
                    value={activeSim.career.id}
                    onChange={(e) => onChangeCareer(e.target.value as CareerId)}
                  >
                    {Object.values(CAREERS).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="skills-list-box">
                <div className="mini-panel-title">Skills (Lv. 1–10)</div>
                <div className="skills-bars-grid">
                  {SKILL_META.map((sk) => {
                    const raw = activeSim.skills[sk.key];
                    const lvl = Math.floor(raw);
                    const pct = lvl >= 10 ? 100 : Math.round((raw - lvl) * 100);
                    return (
                      <div key={sk.key} className="skill-meter-row">
                        <div className="need-meter-top">
                          <span>{sk.label}</span>
                          <strong>Lv. {lvl}</strong>
                        </div>
                        <div className="meter-track">
                          <div
                            className="meter-fill"
                            style={{ width: `${pct}%`, backgroundColor: '#0ea5e9' }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {livePanel === 'social' && (
            <div className="drawer-social-layout">
              <div className="social-traits-box">
                <div className="mini-panel-title">Personality &amp; Stats</div>
                <div className="chip-row">
                  {activeSim.traits.map((tid) => (
                    <span key={tid} className="trait-badge" title={TRAITS[tid].summary}>
                      {TRAITS[tid].name}
                    </span>
                  ))}
                  <span className="spark-badge">
                    {activeSim.satisfactionSparks} Sparks
                  </span>
                </div>
                <p className="muted-caption">
                  Meals Cooked: {gameState.stats.mealsCooked} • Art Sold: {gameState.stats.paintingsSold} • Promotions: {gameState.stats.promotionsEarned}
                </p>
              </div>

              <div className="relationships-list-box">
                <div className="mini-panel-title">Household Relationships</div>
                {gameState.sims.filter((s) => s.id !== activeSim.id).length === 0 ? (
                  <p className="muted-caption">Add another Sim in CAS Studio to build friendships!</p>
                ) : (
                  <div className="rel-cards-row">
                    {gameState.sims
                      .filter((s) => s.id !== activeSim.id)
                      .map((other) => {
                        const rel = activeSim.relationships[other.id] ?? {
                          friendship: 30,
                          romance: 0,
                        };
                        return (
                          <div key={other.id} className="rel-card">
                            <div className="rel-card-head">
                              <strong>{other.name}</strong>
                              <span className="rel-status-pill">
                                {relationshipLabel(rel.friendship, rel.romance)}
                              </span>
                            </div>
                            <div className="rel-meters">
                              <span>Friendship: {rel.friendship}%</span>
                              {rel.romance > 0 && <span> • Romance: {rel.romance}%</span>}
                            </div>
                            <div className="chip-row">
                              <button
                                type="button"
                                className="mini-chip"
                                onClick={() => onInteractWithSim(other.id, 'social_chat')}
                              >
                                Chat
                              </button>
                              <button
                                type="button"
                                className="mini-chip"
                                onClick={() => onInteractWithSim(other.id, 'social_joke')}
                              >
                                Joke
                              </button>
                              {rel.friendship >= 30 && (
                                <button
                                  type="button"
                                  className="mini-chip"
                                  onClick={() => onInteractWithSim(other.id, 'social_hug')}
                                >
                                  Hug
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* BUY CATALOG DRAWER */}
      {gameState.mode === 'buy' && (
        <div className="hud-drawer-sheet" id="drawer-buy">
          <div className="buy-toolbar-row">
            <div className="chip-row scroll-x">
              {BUY_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`mini-chip ${buyCat === cat.id ? 'active' : ''}`}
                  onClick={() => setBuyCat(cat.id)}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="buy-helper-actions">
              <button
                type="button"
                id="buy-rotate-btn"
                className="secondary-btn compact-btn"
                onClick={onRotateBuy}
                title="Rotate item 90 degrees (R)"
              >
                <RotateIcon size={14} />
                <span>Rotate ({buyRotation * 90}°)</span>
              </button>
              {selectedPlacedId && (
                <button
                  type="button"
                  id="buy-sell-selected-btn"
                  className="danger-solid-btn compact-btn"
                  onClick={onSellSelectedPlaced}
                >
                  Sell Selected
                </button>
              )}
              {selectedCatalogId && (
                <button
                  type="button"
                  className="secondary-btn compact-btn"
                  onClick={() => onSelectCatalogItem(null)}
                >
                  Move/Select Tool
                </button>
              )}
            </div>
          </div>

          <div className="catalog-cards-scroll">
            {CATALOG.filter((item) => item.category === buyCat).map((item) => {
              const isSel = selectedCatalogId === item.id;
              const priceLabel = freeBuildMode ? 'FREE' : `§${item.price}`;
              return (
                <button
                  key={item.id}
                  type="button"
                  id={`buy-item-${item.id}`}
                  className={`catalog-item-card ${isSel ? 'selected' : ''}`}
                  onClick={() => onSelectCatalogItem(isSel ? null : item.id)}
                >
                  <div className="catalog-card-top">
                    <strong>{item.name}</strong>
                    <span className="catalog-price">{priceLabel}</span>
                  </div>
                  <p>{item.summary}</p>
                  <div className="catalog-badges">
                    {item.statBadges.map((b) => (
                      <span key={b}>{b}</span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* BUILD TOOLS DRAWER */}
      {gameState.mode === 'build' && (
        <div className="hud-drawer-sheet" id="drawer-build">
          <div className="build-tools-layout">
            <div className="build-group">
              <div className="mini-panel-title">Paint Flooring (Tap or Drag Tiles)</div>
              <div className="chip-row scroll-x">
                {FLOOR_CATALOG.filter((f) => f.buildable).map((f) => {
                  const active = buildTool.kind === 'floor' && buildTool.floorType === f.type;
                  return (
                    <button
                      key={f.type}
                      type="button"
                      className={`floor-swatch-btn ${active ? 'active' : ''}`}
                      onClick={() => onSetBuildTool({ kind: 'floor', floorType: f.type })}
                    >
                      <span
                        className="swatch-dot"
                        style={{ backgroundColor: f.topColor }}
                      />
                      <span>
                        {f.name} ({freeBuildMode ? '§0' : `§${f.price}`})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="build-group">
              <div className="mini-panel-title">Walls (Tap Tile Edges to Build or Demolish)</div>
              <div className="chip-row scroll-x">
                {WALL_SWATCHES.map((ws) => {
                  const active = buildTool.kind === 'wall' && buildTool.wallColor === ws.id;
                  return (
                    <button
                      key={ws.id}
                      type="button"
                      className={`floor-swatch-btn ${active ? 'active' : ''}`}
                      onClick={() => onSetBuildTool({ kind: 'wall', wallColor: ws.id })}
                    >
                      <span className="swatch-dot" style={{ backgroundColor: ws.id }} />
                      <span>{ws.name} ({freeBuildMode ? '§0' : '§40'})</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  id="build-demolish-wall-btn"
                  className={`danger-outline-btn compact-btn ${
                    buildTool.kind === 'demolish_wall' ? 'active-danger' : ''
                  }`}
                  onClick={() => onSetBuildTool({ kind: 'demolish_wall' })}
                >
                  Demolish Wall (+§25)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MAIN BOTTOM DOCK BAR */}
      <div className="hud-main-bar">
        {/* Left: Sim Switcher + Mood + Simoleons */}
        <div className="hud-sim-cluster">
          <div className="sim-avatars-row">
            {gameState.sims.map((s) => {
              const isAct = s.id === activeSim.id;
              const sm = computeSimMoodAndEmotion(s);
              return (
                <button
                  key={s.id}
                  type="button"
                  id={`select-sim-${s.id}`}
                  className={`sim-avatar-pill ${isAct ? 'active' : ''}`}
                  onClick={() => onSelectSim(s.id)}
                  title={`${s.name} (${sm.emotion})`}
                >
                  <PlumbobIcon size={14} color={sm.plumbobColor} />
                  <span>{s.name.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>

          <div className="mood-money-pill">
            <span className="emotion-tag" style={{ borderColor: plumbobColor }}>
              {emotion} ({moodScore}%)
            </span>
            <strong className="simoleon-readout" id="hud-simoleons">
              {freeBuildMode ? '§∞' : `§${gameState.simoleons.toLocaleString()}`}
            </strong>
          </div>
        </div>

        {/* Center: Clock & Speed Controls */}
        <div className="hud-clock-cluster">
          <span className="clock-label" id="hud-clock-text">
            Day {clock.day} • {clock.formattedTime}
          </span>
          <div className="speed-btns" role="group" aria-label="Game speed">
            <button
              type="button"
              id="speed-0-btn"
              className={`speed-btn ${gameState.speed === 0 ? 'active' : ''}`}
              onClick={() => onSetSpeed(0)}
              title="Pause"
              aria-label="Pause"
            >
              <PauseIcon size={13} />
            </button>
            <button
              type="button"
              id="speed-1-btn"
              className={`speed-btn ${gameState.speed === 1 ? 'active' : ''}`}
              onClick={() => onSetSpeed(1)}
              title="Normal Speed (1x)"
            >
              <PlayIcon size={13} />
            </button>
            <button
              type="button"
              id="speed-2-btn"
              className={`speed-btn ${gameState.speed === 2 ? 'active' : ''}`}
              onClick={() => onSetSpeed(2)}
              title="Fast Speed (2x)"
            >
              2x
            </button>
            <button
              type="button"
              id="speed-3-btn"
              className={`speed-btn ${gameState.speed === 3 ? 'active' : ''}`}
              onClick={() => onSetSpeed(3)}
              title="Ultra Speed (3x)"
              aria-label="Ultra Speed 3x"
            >
              <FastForwardIcon size={13} />
            </button>
          </div>
        </div>

        {/* Right: Mode & Panel Switchers */}
        <div className="hud-nav-cluster">
          <button
            type="button"
            id="nav-needs-btn"
            className={`dock-tab-btn ${
              gameState.mode === 'live' && livePanel === 'needs' ? 'active' : ''
            }`}
            onClick={() => toggleLiveDrawer('needs')}
          >
            <PlumbobIcon size={15} color={plumbobColor} />
            <span>Needs</span>
          </button>

          <button
            type="button"
            id="nav-career-btn"
            className={`dock-tab-btn ${
              gameState.mode === 'live' && livePanel === 'career' ? 'active' : ''
            }`}
            onClick={() => toggleLiveDrawer('career')}
          >
            <BriefcaseIcon size={15} />
            <span>Job</span>
          </button>

          <button
            type="button"
            id="nav-social-btn"
            className={`dock-tab-btn ${
              gameState.mode === 'live' && livePanel === 'social' ? 'active' : ''
            }`}
            onClick={() => toggleLiveDrawer('social')}
          >
            <HeartIcon size={15} />
            <span>Social</span>
          </button>

          <button
            type="button"
            id="nav-buy-btn"
            className={`dock-tab-btn ${gameState.mode === 'buy' ? 'active' : ''}`}
            onClick={() => onSetMode(gameState.mode === 'buy' ? 'live' : 'buy')}
          >
            <SofaBuyIcon size={15} />
            <span>Buy</span>
          </button>

          <button
            type="button"
            id="nav-build-btn"
            className={`dock-tab-btn ${gameState.mode === 'build' ? 'active' : ''}`}
            onClick={() => onSetMode(gameState.mode === 'build' ? 'live' : 'build')}
          >
            <HomeBuildIcon size={15} />
            <span>Build</span>
          </button>

          <button
            type="button"
            id="nav-cas-btn"
            className="dock-tab-btn"
            onClick={onOpenCAS}
          >
            <UsersSimIcon size={15} />
            <span>Sims</span>
          </button>
        </div>
      </div>
    </div>
  );
};
