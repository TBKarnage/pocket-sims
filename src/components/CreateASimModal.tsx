import React, { useEffect, useRef, useState } from 'react';
import {
  CAREERS,
  HAIR_COLORS,
  OUTFIT_COLORS,
  SKIN_TONES,
  TRAITS,
} from '../data/catalog';
import { createInitialWantsForSim } from '../data/starterHome';
import { drawSimFigure } from '../engine/isoRenderer';
import { nextId } from '../engine/simulation';
import {
  CareerId,
  Sim,
  SimAppearance,
  TraitId,
} from '../types/game';
import { CloseIcon, DiceIcon, UsersSimIcon } from './Icons';

interface CreateASimModalProps {
  sims: Sim[];
  activeSimId: string;
  onSaveSim: (updatedSim: Sim, isNew: boolean) => void;
  onClose: () => void;
}

const HAIR_STYLES: Array<{ id: SimAppearance['hairStyle']; label: string }> = [
  { id: 'short', label: 'Classic' },
  { id: 'wavy', label: 'Wavy' },
  { id: 'spiky', label: 'Spiky' },
  { id: 'bob', label: 'Bob' },
  { id: 'bun', label: 'Top Bun' },
  { id: 'curly', label: 'Curly' },
];

const RANDOM_NAMES = [
  'Riley Park',
  'Samira Sol',
  'Noah Brooks',
  'Zoe Mercer',
  'Kai Bennett',
  'Clara Novak',
  'Miles Chen',
  'Elena Cruz',
];

export const CreateASimModal: React.FC<CreateASimModalProps> = ({
  sims,
  activeSimId,
  onSaveSim,
  onClose,
}) => {
  const initialSim = sims.find((s) => s.id === activeSimId) ?? sims[0];
  const [editingSimId, setEditingSimId] = useState<string>(initialSim.id);
  const [isCreatingNew, setIsCreatingNew] = useState(false);

  const [name, setName] = useState(initialSim.name);
  const [appearance, setAppearance] = useState<SimAppearance>({ ...initialSim.appearance });
  const [traits, setTraits] = useState<[TraitId, TraitId]>([...initialSim.traits]);
  const [careerId, setCareerId] = useState<CareerId>(initialSim.career.id);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const loadFromSim = (sim: Sim) => {
    setIsCreatingNew(false);
    setEditingSimId(sim.id);
    setName(sim.name);
    setAppearance({ ...sim.appearance });
    setTraits([...sim.traits]);
    setCareerId(sim.career.id);
  };

  const handleStartNewSim = () => {
    if (sims.length >= 4) return;
    setIsCreatingNew(true);
    setEditingSimId('new');
    setName(RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)]);
    setAppearance({
      skinTone: SKIN_TONES[Math.floor(Math.random() * SKIN_TONES.length)],
      hairStyle: HAIR_STYLES[Math.floor(Math.random() * HAIR_STYLES.length)].id,
      hairColor: HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)],
      topColor: OUTFIT_COLORS[Math.floor(Math.random() * OUTFIT_COLORS.length)],
      bottomColor: '#334155',
    });
    setTraits(['cheerful', 'creative']);
    setCareerId('culinary');
  };

  const handleRandomize = () => {
    const allTraits = Object.keys(TRAITS) as TraitId[];
    const t1 = allTraits[Math.floor(Math.random() * allTraits.length)];
    const others = allTraits.filter((t) => t !== t1);
    const t2 = others[Math.floor(Math.random() * others.length)];
    if (isCreatingNew) {
      setName(RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)]);
    }
    setAppearance({
      skinTone: SKIN_TONES[Math.floor(Math.random() * SKIN_TONES.length)],
      hairStyle: HAIR_STYLES[Math.floor(Math.random() * HAIR_STYLES.length)].id,
      hairColor: HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)],
      topColor: OUTFIT_COLORS[Math.floor(Math.random() * OUTFIT_COLORS.length)],
      bottomColor: OUTFIT_COLORS[Math.floor(Math.random() * OUTFIT_COLORS.length)],
    });
    setTraits([t1, t2]);
  };

  const handleToggleTrait = (tid: TraitId) => {
    if (traits.includes(tid)) return;
    setTraits([traits[1], tid]);
  };

  useEffect(() => {
    let raf = 0;
    const renderPreview = (now: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          const grad = ctx.createRadialGradient(90, 95, 10, 90, 95, 95);
          grad.addColorStop(0, '#dbeafe');
          grad.addColorStop(1, '#93c5fd');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          const dummySim: Sim = {
            ...(initialSim),
            name: name || 'Sim',
            appearance,
            traits,
            pose: 'idle',
            facing: 0,
            thoughtBubble: undefined,
          };
          drawSimFigure(ctx, dummySim, 90, 134, 1.8, true, now / 1000);
        }
      }
      raf = requestAnimationFrame(renderPreview);
    };
    raf = requestAnimationFrame(renderPreview);
    return () => cancelAnimationFrame(raf);
  }, [appearance, initialSim, name, traits]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim() || 'Alex Sim';

    if (isCreatingNew) {
      const spawnPositions = [
        { x: 6, y: 7 },
        { x: 5, y: 10 },
        { x: 9, y: 5 },
        { x: 6, y: 11 },
      ];
      const spot = spawnPositions[sims.length % spawnPositions.length];
      const newSim: Sim = {
        id: nextId('sim'),
        name: cleanName,
        appearance,
        traits,
        needs: {
          hunger: 85,
          energy: 90,
          bladder: 85,
          hygiene: 90,
          social: 80,
          fun: 82,
        },
        skills: {
          cooking: 1,
          logic: 1,
          creativity: 1,
          charisma: 1,
          fitness: 1,
        },
        career: {
          id: careerId,
          level: 1,
          performance: 35,
          lastWorkedDay: 0,
        },
        satisfactionSparks: 40,
        moodlets: [
          {
            id: nextId('mood'),
            title: 'Fresh Move-In!',
            emotion: 'Happy',
            bonus: 16,
            expiresAtMinute: 999999,
          },
        ],
        wants: createInitialWantsForSim(cleanName.split(' ')[0], 'art'),
        relationships: Object.fromEntries(
          sims.map((s) => [s.id, { friendship: 40, romance: 0 }])
        ),
        x: spot.x,
        y: spot.y,
        facing: 0,
        path: [],
        pose: 'idle',
        actionQueue: [],
        voicePitch: 0.9 + Math.random() * 0.35,
      };
      onSaveSim(newSim, true);
    } else {
      const target = sims.find((s) => s.id === editingSimId) ?? initialSim;
      const updated: Sim = {
        ...target,
        name: cleanName,
        appearance,
        traits,
        career:
          target.career.id === careerId
            ? target.career
            : { id: careerId, level: 1, performance: 25, lastWorkedDay: target.career.lastWorkedDay },
      };
      onSaveSim(updated, false);
    }
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        id="cas-studio-modal"
        className="modal-card cas-modal-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Create-A-Sim Studio"
      >
        <div className="modal-header">
          <div className="modal-title-group">
            <UsersSimIcon size={20} />
            <h2>Create-A-Sim Studio</h2>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Close Create-A-Sim"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="cas-sim-tabs">
          {sims.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`tab-chip ${!isCreatingNew && editingSimId === s.id ? 'active' : ''}`}
              onClick={() => loadFromSim(s)}
            >
              {s.name.split(' ')[0]}
            </button>
          ))}
          {sims.length < 4 && (
            <button
              type="button"
              id="cas-add-sim-btn"
              className={`tab-chip add-sim-chip ${isCreatingNew ? 'active' : ''}`}
              onClick={handleStartNewSim}
            >
              + Add Sim ({sims.length}/4)
            </button>
          )}
        </div>

        <form onSubmit={handleSave} className="cas-body">
          <div className="cas-preview-col">
            <canvas
              ref={canvasRef}
              width={180}
              height={180}
              className="cas-preview-canvas"
            />
            <button
              type="button"
              className="secondary-btn full-width"
              onClick={handleRandomize}
            >
              <DiceIcon size={16} />
              <span>Randomize Look</span>
            </button>
          </div>

          <div className="cas-controls-col">
            <label className="field-label" htmlFor="cas-sim-name-input">
              Sim Name
              <input
                id="cas-sim-name-input"
                type="text"
                maxLength={24}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="text-input"
                required
              />
            </label>

            <div className="swatch-section">
              <span className="field-caption">Skin Tone</span>
              <div className="swatch-row">
                {SKIN_TONES.map((col) => (
                  <button
                    key={col}
                    type="button"
                    className={`color-swatch ${appearance.skinTone === col ? 'selected' : ''}`}
                    style={{ backgroundColor: col }}
                    onClick={() => setAppearance({ ...appearance, skinTone: col })}
                    aria-label={`Skin tone ${col}`}
                  />
                ))}
              </div>
            </div>

            <div className="swatch-section">
              <span className="field-caption">Hairstyle & Color</span>
              <div className="chip-row">
                {HAIR_STYLES.map((hs) => (
                  <button
                    key={hs.id}
                    type="button"
                    className={`mini-chip ${appearance.hairStyle === hs.id ? 'active' : ''}`}
                    onClick={() => setAppearance({ ...appearance, hairStyle: hs.id })}
                  >
                    {hs.label}
                  </button>
                ))}
              </div>
              <div className="swatch-row">
                {HAIR_COLORS.map((col) => (
                  <button
                    key={col}
                    type="button"
                    className={`color-swatch ${appearance.hairColor === col ? 'selected' : ''}`}
                    style={{ backgroundColor: col }}
                    onClick={() => setAppearance({ ...appearance, hairColor: col })}
                    aria-label={`Hair color ${col}`}
                  />
                ))}
              </div>
            </div>

            <div className="swatch-section">
              <span className="field-caption">Outfit Color</span>
              <div className="swatch-row">
                {OUTFIT_COLORS.map((col) => (
                  <button
                    key={col}
                    type="button"
                    className={`color-swatch ${appearance.topColor === col ? 'selected' : ''}`}
                    style={{ backgroundColor: col }}
                    onClick={() => setAppearance({ ...appearance, topColor: col })}
                    aria-label={`Outfit color ${col}`}
                  />
                ))}
              </div>
            </div>

            <div className="swatch-section">
              <span className="field-caption">Personality Traits (Pick 2)</span>
              <div className="trait-grid">
                {(Object.keys(TRAITS) as TraitId[]).map((tid) => {
                  const t = TRAITS[tid];
                  const active = traits.includes(tid);
                  return (
                    <button
                      key={tid}
                      type="button"
                      className={`trait-btn ${active ? 'active' : ''}`}
                      onClick={() => handleToggleTrait(tid)}
                      title={t.summary}
                    >
                      <strong>{t.name}</strong>
                      <span>{t.summary}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="field-label" htmlFor="cas-career-select">
              Career Path
              <select
                id="cas-career-select"
                className="text-input"
                value={careerId}
                onChange={(e) => setCareerId(e.target.value as CareerId)}
              >
                {Object.values(CAREERS).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (§{c.levels[0].dailyPay}/day start)
                  </option>
                ))}
              </select>
            </label>

            <div className="cas-footer-actions">
              <button type="button" className="secondary-btn" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" id="cas-save-sim-btn" className="primary-btn">
                {isCreatingNew ? 'Move Into Household' : 'Save Sim Changes'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
