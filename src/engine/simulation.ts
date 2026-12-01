import {
  CAREERS,
  CATALOG_BY_ID,
  FLOOR_CATALOG,
  TRAITS,
  getRotatedFootprint,
} from '../data/catalog';
import {
  BubbleIcon,
  CareerId,
  EmotionType,
  FloorType,
  GameState,
  NeedKey,
  NotificationToast,
  PlacedObject,
  QueuedAction,
  Rotation,
  Sim,
  SimWant,
  SkillKey,
  WallSide,
} from '../types/game';
import {
  canPlaceCatalogItem,
  findApproachPathToObject,
  findPath,
  hasWallEdge,
  isInsideLot,
} from './pathfinding';

let uidCounter = 1000;
export function nextId(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${uidCounter}_${Math.floor(Math.random() * 9999)}`;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export interface ClockInfo {
  day: number;
  hour: number;
  minute: number;
  formattedTime: string;
  phase: 'morning' | 'afternoon' | 'evening' | 'night';
  daylightFactor: number; // 0.25 (midnight) .. 1.0 (midday)
}

export function getClockInfo(totalMinutes: number): ClockInfo {
  const whole = Math.floor(totalMinutes);
  const day = Math.floor(whole / 1440) + 1;
  const inDay = ((whole % 1440) + 1440) % 1440;
  const hour = Math.floor(inDay / 60);
  const minute = inDay % 60;

  const ampm = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  const minStr = minute < 10 ? `0${minute}` : `${minute}`;
  const formattedTime = `${hour12}:${minStr} ${ampm}`;

  let phase: ClockInfo['phase'] = 'afternoon';
  if (hour >= 6 && hour < 12) phase = 'morning';
  else if (hour >= 12 && hour < 17) phase = 'afternoon';
  else if (hour >= 17 && hour < 21) phase = 'evening';
  else phase = 'night';

  // Smooth daylight curve
  const hourFloat = inDay / 60;
  let daylightFactor = 1.0;
  if (hourFloat >= 6 && hourFloat < 9) {
    daylightFactor = 0.45 + ((hourFloat - 6) / 3) * 0.55;
  } else if (hourFloat >= 9 && hourFloat < 17.5) {
    daylightFactor = 1.0;
  } else if (hourFloat >= 17.5 && hourFloat < 21) {
    daylightFactor = 1.0 - ((hourFloat - 17.5) / 3.5) * 0.68;
  } else {
    daylightFactor = 0.32;
  }

  return { day, hour, minute, formattedTime, phase, daylightFactor };
}

export function computeSimMoodAndEmotion(sim: Sim): {
  moodScore: number;
  emotion: EmotionType;
  plumbobColor: string;
} {
  const { hunger, energy, bladder, hygiene, social, fun } = sim.needs;
  const avgNeed = (hunger * 1.15 + energy * 1.15 + bladder * 1.1 + hygiene * 0.9 + social * 0.85 + fun * 0.85) / 6;
  const traitBonus = sim.traits.includes('cheerful') ? 8 : 0;
  const moodletSum = sim.moodlets.reduce((acc, m) => acc + m.bonus, 0);

  const moodScore = clamp(Math.round(avgNeed + traitBonus + moodletSum * 0.45), 0, 100);

  let plumbobColor = '#10b981';
  if (moodScore < 30) plumbobColor = '#ef4444';
  else if (moodScore < 52) plumbobColor = '#f59e0b';
  else if (moodScore < 72) plumbobColor = '#84cc16';

  let emotion: EmotionType = 'Fine';
  if (energy < 18) {
    emotion = 'Exhausted';
  } else if (bladder < 18 || hunger < 18 || hygiene < 15) {
    emotion = 'Uncomfortable';
  } else if (fun < 20 || social < 18) {
    emotion = 'Tense';
  } else {
    const bestPositive = [...sim.moodlets]
      .filter((m) => m.bonus > 0)
      .sort((a, b) => b.bonus - a.bonus)[0];
    if (bestPositive && moodScore >= 58) {
      emotion = bestPositive.emotion;
    } else if (moodScore >= 68) {
      emotion = 'Happy';
    }
  }

  return { moodScore, emotion, plumbobColor };
}

export function isCarpoolAvailableForSim(state: GameState, sim: Sim): boolean {
  const clock = getClockInfo(state.totalMinutes);
  if (sim.career.lastWorkedDay >= clock.day) return false;
  const career = CAREERS[sim.career.id];
  return clock.hour >= career.startHour - 1 && clock.hour < career.endHour;
}

function addNotification(
  state: GameState,
  title: string,
  message: string,
  tone: NotificationToast['tone'] = 'info'
): NotificationToast[] {
  const toast: NotificationToast = {
    id: nextId('toast'),
    title,
    message,
    tone,
    createdAtMinute: state.totalMinutes,
  };
  return [toast, ...state.notifications].slice(0, 6);
}

function generateReplacementWant(sim: Sim): SimWant {
  const pool: SimWant[] = [
    {
      id: nextId('want'),
      title: 'Cook a Hot Meal',
      description: 'Prepare something delicious on the stove.',
      rewardSimoleons: 80,
      rewardSparks: 30,
      kind: 'eat_meal',
    },
    {
      id: nextId('want'),
      title: 'Paint on the Easel',
      description: 'Express creativity on a fresh canvas.',
      rewardSimoleons: 95,
      rewardSparks: 35,
      kind: 'paint_art',
    },
    {
      id: nextId('want'),
      title: 'Friendly Conversation',
      description: 'Chat warmly with another Sim.',
      rewardSimoleons: 65,
      rewardSparks: 25,
      kind: 'social_chat',
    },
    {
      id: nextId('want'),
      title: 'Crack a Joke',
      description: 'Tell a funny joke to boost everyone’s mood.',
      rewardSimoleons: 70,
      rewardSparks: 25,
      kind: 'social_joke',
    },
    {
      id: nextId('want'),
      title: 'Cardio Run',
      description: 'Jog on the treadmill for Fitness XP.',
      rewardSimoleons: 85,
      rewardSparks: 30,
      kind: 'workout',
    },
    {
      id: nextId('want'),
      title: 'Play Chess or Code',
      description: 'Build Logic at the chess table or PC.',
      rewardSimoleons: 85,
      rewardSparks: 30,
      kind: 'play_chess',
    },
    {
      id: nextId('want'),
      title: 'Strum the Guitar',
      description: 'Play cozy acoustic music.',
      rewardSimoleons: 80,
      rewardSparks: 30,
      kind: 'play_guitar',
    },
    {
      id: nextId('want'),
      title: 'Read a Good Book',
      description: 'Relax with a book from the bookshelf.',
      rewardSimoleons: 70,
      rewardSparks: 25,
      kind: 'read_book',
    },
    {
      id: nextId('want'),
      title: 'Complete a Work Shift',
      description: 'Head to work and earn your career paycheck.',
      rewardSimoleons: 120,
      rewardSparks: 45,
      kind: 'work_shift',
    },
  ];

  const existingKinds = new Set(sim.wants.map((w) => w.kind));
  const candidates = pool.filter((p) => !existingKinds.has(p.kind));
  const list = candidates.length > 0 ? candidates : pool;
  return list[Math.floor(Math.random() * list.length)];
}

export function completeWantKind(
  state: GameState,
  simId: string,
  kind: SimWant['kind']
): GameState {
  let bonusMoney = 0;
  let completedTitle = '';
  let simName = '';

  const nextSims = state.sims.map((s) => {
    if (s.id !== simId) return s;
    const matchIdx = s.wants.findIndex((w) => w.kind === kind);
    if (matchIdx === -1) return s;
    const matched = s.wants[matchIdx];
    bonusMoney = matched.rewardSimoleons;
    completedTitle = matched.title;
    simName = s.name;
    const remaining = s.wants.filter((_, i) => i !== matchIdx);
    const updatedSim: Sim = {
      ...s,
      satisfactionSparks: s.satisfactionSparks + matched.rewardSparks,
      wants: remaining,
    };
    updatedSim.wants = [...remaining, generateReplacementWant(updatedSim)];
    return updatedSim;
  });

  if (!completedTitle) return state;

  return {
    ...state,
    simoleons: state.simoleons + bonusMoney,
    sims: nextSims,
    stats: {
      ...state.stats,
      wantsCompleted: state.stats.wantsCompleted + 1,
    },
    notifications: addNotification(
      state,
      `Whim Fulfilled! (+§${bonusMoney})`,
      `${simName} completed "${completedTitle}"!`,
      'positive'
    ),
  };
}

export function enqueueWalkToTile(
  state: GameState,
  simId: string,
  x: number,
  y: number
): GameState {
  const sim = state.sims.find((s) => s.id === simId);
  if (!sim || sim.pose === 'at_work') return state;
  const path = findPath(state, sim.x, sim.y, x, y);
  if (!path) return state;

  const action: QueuedAction = {
    id: nextId('act'),
    label: 'Walk Here',
    interactionId: 'walk_here',
    targetTile: { x, y },
    started: false,
    progress: 0,
    durationMinutes: 4,
  };

  return {
    ...state,
    sims: state.sims.map((s) =>
      s.id === simId
        ? { ...s, actionQueue: [...s.actionQueue.slice(0, 3), action] }
        : s
    ),
  };
}

export function enqueueObjectInteraction(
  state: GameState,
  simId: string,
  objectId: string,
  interactionId: string,
  freeBuild = false
): GameState {
  const sim = state.sims.find((s) => s.id === simId);
  const obj = state.objects.find((o) => o.id === objectId);
  if (!sim || !obj || sim.pose === 'at_work') return state;

  if (interactionId === 'sell_painting' && obj.catalogId === 'easel_art' && (obj.artProgress ?? 0) >= 100) {
    const creativityLvl = Math.floor(sim.skills.creativity);
    const creativeBonus = sim.traits.includes('creative') ? 1.3 : 1.0;
    const payout = Math.round((85 + creativityLvl * 42) * creativeBonus);
    const updatedObjects = state.objects.map((o) =>
      o.id === obj.id ? { ...o, artProgress: 0 } : o
    );
    return {
      ...state,
      simoleons: state.simoleons + payout,
      objects: updatedObjects,
      stats: { ...state.stats, paintingsSold: state.stats.paintingsSold + 1 },
      notifications: addNotification(
        state,
        `Artwork Sold! (+§${payout})`,
        `${sim.name} sold a finished canvas to a local collector.`,
        'positive'
      ),
    };
  }

  const def = CATALOG_BY_ID[obj.catalogId];
  const inter = def?.interactions.find((i) => i.id === interactionId);
  if (!def || !inter) return state;

  const cost = freeBuild ? 0 : inter.cost ?? 0;
  if (state.simoleons < cost) {
    return {
      ...state,
      notifications: addNotification(
        state,
        'Not Enough Simoleons',
        `${inter.label} costs §${cost}.`,
        'warning'
      ),
    };
  }

  const action: QueuedAction = {
    id: nextId('act'),
    label: inter.label.replace(/\s*\(§\d+\)/, ''),
    interactionId: inter.id,
    targetObjectId: obj.id,
    started: false,
    progress: 0,
    durationMinutes: inter.durationMinutes,
  };

  return {
    ...state,
    simoleons: state.simoleons - cost,
    sims: state.sims.map((s) =>
      s.id === simId
        ? { ...s, actionQueue: [...s.actionQueue.slice(0, 3), action] }
        : s
    ),
  };
}

export interface SocialOptionDef {
  id: string;
  label: string;
  friendshipDelta: number;
  romanceDelta: number;
  socialDelta: number;
  funDelta: number;
  bubble: BubbleIcon;
  minFriendship?: number;
}

export const SOCIAL_OPTIONS: SocialOptionDef[] = [
  {
    id: 'social_chat',
    label: 'Friendly Chat',
    friendshipDelta: 9,
    romanceDelta: 0,
    socialDelta: 28,
    funDelta: 12,
    bubble: 'chat',
  },
  {
    id: 'social_joke',
    label: 'Tell Funny Joke',
    friendshipDelta: 12,
    romanceDelta: 0,
    socialDelta: 24,
    funDelta: 24,
    bubble: 'joke',
  },
  {
    id: 'social_deep',
    label: 'Deep Conversation',
    friendshipDelta: 15,
    romanceDelta: 0,
    socialDelta: 34,
    funDelta: 10,
    bubble: 'idea',
  },
  {
    id: 'social_hug',
    label: 'Give Warm Hug',
    friendshipDelta: 16,
    romanceDelta: 4,
    socialDelta: 38,
    funDelta: 18,
    bubble: 'heart',
    minFriendship: 30,
  },
  {
    id: 'social_flirt',
    label: 'Sweet Compliment',
    friendshipDelta: 8,
    romanceDelta: 16,
    socialDelta: 26,
    funDelta: 20,
    bubble: 'heart',
    minFriendship: 25,
  },
];

export function enqueueSocialInteraction(
  state: GameState,
  simId: string,
  targetSimId: string,
  socialId: string
): GameState {
  if (simId === targetSimId) return state;
  const sim = state.sims.find((s) => s.id === simId);
  const target = state.sims.find((s) => s.id === targetSimId);
  const opt = SOCIAL_OPTIONS.find((o) => o.id === socialId);
  if (!sim || !target || !opt || sim.pose === 'at_work' || target.pose === 'at_work') {
    return state;
  }

  const action: QueuedAction = {
    id: nextId('act'),
    label: `${opt.label} with ${target.name.split(' ')[0]}`,
    interactionId: opt.id,
    targetSimId: target.id,
    started: false,
    progress: 0,
    durationMinutes: 28,
  };

  return {
    ...state,
    sims: state.sims.map((s) =>
      s.id === simId
        ? { ...s, actionQueue: [...s.actionQueue.slice(0, 3), action] }
        : s
    ),
  };
}

export function enqueueWorkShift(state: GameState, simId: string): GameState {
  const sim = state.sims.find((s) => s.id === simId);
  if (!sim || sim.pose === 'at_work') return state;

  const action: QueuedAction = {
    id: nextId('act'),
    label: `Go to Work (${CAREERS[sim.career.id].name})`,
    interactionId: 'work_shift',
    targetTile: { x: 5, y: 13 }, // Sidewalk carpool stop
    started: false,
    progress: 0,
    durationMinutes: 140,
  };

  return {
    ...state,
    sims: state.sims.map((s) =>
      s.id === simId ? { ...s, actionQueue: [action] } : s
    ),
  };
}

export function cancelQueuedAction(
  state: GameState,
  simId: string,
  actionId: string
): GameState {
  return {
    ...state,
    sims: state.sims.map((s) => {
      if (s.id !== simId) return s;
      const isCurrent = s.actionQueue[0]?.id === actionId;
      return {
        ...s,
        path: isCurrent ? [] : s.path,
        pose: isCurrent ? 'idle' : s.pose,
        actionQueue: s.actionQueue.filter((a) => a.id !== actionId),
      };
    }),
  };
}

export function changeSimCareer(
  state: GameState,
  simId: string,
  careerId: CareerId
): GameState {
  const career = CAREERS[careerId];
  return {
    ...state,
    sims: state.sims.map((s) =>
      s.id === simId
        ? {
            ...s,
            career: {
              id: careerId,
              level: s.career.id === careerId ? s.career.level : 1,
              performance: s.career.id === careerId ? s.career.performance : 25,
              lastWorkedDay: s.career.lastWorkedDay,
            },
          }
        : s
    ),
    notifications: addNotification(
      state,
      `Joined ${career.name}!`,
      `Starting rank: ${career.levels[0].title} (§${career.levels[0].dailyPay}/shift).`,
      'positive'
    ),
  };
}

function directionFromDelta(dx: number, dy: number): Rotation {
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? 0 : 2;
  }
  return dy >= 0 ? 1 : 3;
}

function gainSkillXP(
  sim: Sim,
  skill: SkillKey,
  baseAmount: number
): { nextSkillVal: number; leveledUpTo: number | null } {
  const prevLevel = Math.floor(sim.skills[skill]);
  if (prevLevel >= 10) return { nextSkillVal: 10, leveledUpTo: null };

  let mult = 1.0;
  for (const tid of sim.traits) {
    if (TRAITS[tid]?.skillBonus === skill) mult += 0.35;
  }
  if (sim.traits.includes('bookworm') && (skill === 'logic' || skill === 'cooking')) {
    mult += 0.15;
  }
  const { emotion } = computeSimMoodAndEmotion(sim);
  if (emotion === 'Inspired' && (skill === 'creativity' || skill === 'cooking')) mult += 0.2;
  if (emotion === 'Energized' && skill === 'fitness') mult += 0.2;
  if (emotion === 'Confident' && skill === 'charisma') mult += 0.2;

  // Higher levels take slightly more effort
  const difficultyScale = 1 / (1 + (prevLevel - 1) * 0.16);
  const nextVal = clamp(sim.skills[skill] + baseAmount * mult * difficultyScale, 1, 10);
  const newLevel = Math.floor(nextVal);
  return {
    nextSkillVal: nextVal,
    leveledUpTo: newLevel > prevLevel ? newLevel : null,
  };
}

function chooseAutonomousAction(state: GameState, sim: Sim): GameState {
  // Check urgent Needs first
  const findBestObjectByCatalogIds = (ids: string[]): PlacedObject | undefined => {
    const matches = state.objects.filter((o) => ids.includes(o.catalogId));
    let bestObj: PlacedObject | undefined;
    let bestDist = Infinity;
    for (const m of matches) {
      const dist = Math.abs(m.x - sim.x) + Math.abs(m.y - sim.y);
      if (dist < bestDist) {
        const approach = findApproachPathToObject(state, sim.x, sim.y, m);
        if (approach) {
          bestDist = dist;
          bestObj = m;
        }
      }
    }
    return bestObj;
  };

  if (sim.needs.bladder < 30) {
    const toilet = findBestObjectByCatalogIds(['toilet_porcelain']);
    if (toilet) return enqueueObjectInteraction(state, sim.id, toilet.id, 'use_toilet');
  }
  if (sim.needs.energy < 28) {
    const bed = findBestObjectByCatalogIds(['bed_royal', 'bed_single', 'sofa_plush']);
    if (bed) {
      const interId = bed.catalogId === 'sofa_plush' ? 'sofa_nap' : 'sleep';
      return enqueueObjectInteraction(state, sim.id, bed.id, interId);
    }
  }
  if (sim.needs.hunger < 38) {
    const stove = state.simoleons >= 12 ? findBestObjectByCatalogIds(['stove_chef']) : undefined;
    if (stove) return enqueueObjectInteraction(state, sim.id, stove.id, 'cook_meal');
    const fridge = findBestObjectByCatalogIds(['fridge_retro']);
    if (fridge) return enqueueObjectInteraction(state, sim.id, fridge.id, 'quick_snack');
  }
  if (sim.needs.hygiene < 34) {
    const bath = findBestObjectByCatalogIds(['tub_bubble', 'shower_glass']);
    if (bath) {
      const interId = bath.catalogId === 'tub_bubble' ? 'bubble_bath' : 'take_shower';
      return enqueueObjectInteraction(state, sim.id, bath.id, interId);
    }
  }
  if (sim.needs.social < 46) {
    const other = state.sims.find((o) => o.id !== sim.id && o.pose !== 'at_work' && o.pose !== 'sleeping');
    if (other) {
      return enqueueSocialInteraction(state, sim.id, other.id, 'social_chat');
    }
  }

  // Trait & hobby driven leisure when basic needs are comfortable
  if (sim.traits.includes('creative')) {
    const easel = findBestObjectByCatalogIds(['easel_art', 'guitar_stand']);
    if (easel && state.simoleons >= 15) {
      const interId = easel.catalogId === 'easel_art' ? 'paint_canvas' : 'strum_guitar';
      return enqueueObjectInteraction(state, sim.id, easel.id, interId);
    }
  }
  if (sim.traits.includes('genius')) {
    const logicObj = findBestObjectByCatalogIds(['chess_table', 'pc_desk']);
    if (logicObj) {
      const interId = logicObj.catalogId === 'chess_table' ? 'play_chess' : 'practice_coding';
      return enqueueObjectInteraction(state, sim.id, logicObj.id, interId);
    }
  }
  if (sim.traits.includes('active')) {
    const tread = findBestObjectByCatalogIds(['treadmill_pro']);
    if (tread && sim.needs.energy > 50) {
      return enqueueObjectInteraction(state, sim.id, tread.id, 'workout_run');
    }
  }

  const funObj = findBestObjectByCatalogIds(['tv_wide', 'bookshelf_oak', 'guitar_stand', 'sofa_plush']);
  if (funObj) {
    const map: Record<string, string> = {
      tv_wide: 'watch_comedy',
      bookshelf_oak: 'read_novel',
      guitar_stand: 'strum_guitar',
      sofa_plush: 'lounge',
    };
    return enqueueObjectInteraction(state, sim.id, funObj.id, map[funObj.catalogId] ?? 'lounge');
  }

  return state;
}

export function stepSimulation(
  prevState: GameState,
  deltaGameMinutes: number,
  autonomyEnabled: boolean
): GameState {
  if (prevState.speed === 0 || prevState.mode !== 'live' || deltaGameMinutes <= 0) {
    return prevState;
  }

  let state: GameState = {
    ...prevState,
    totalMinutes: prevState.totalMinutes + deltaGameMinutes,
    sims: prevState.sims.map((s) => ({
      ...s,
      needs: { ...s.needs },
      skills: { ...s.skills },
      career: { ...s.career },
      moodlets: s.moodlets.filter((m) => m.expiresAtMinute > prevState.totalMinutes + deltaGameMinutes),
      relationships: { ...s.relationships },
      path: [...s.path],
      actionQueue: s.actionQueue.map((a) => ({ ...a })),
    })),
    objects: prevState.objects.map((o) => ({ ...o })),
    notifications: prevState.notifications.filter(
      (n) => prevState.totalMinutes - n.createdAtMinute < 240
    ),
    stats: { ...prevState.stats },
  };

  // Daily morning household bill generation at 08:30 AM
  const prevDay = Math.floor(prevState.totalMinutes / 1440);
  const currDay = Math.floor(state.totalMinutes / 1440);
  if (currDay > prevDay) {
    const billAmount = Math.max(45, Math.round(state.objects.length * 3));
    state.unpaidBills += billAmount;
    state.notifications = addNotification(
      state,
      `Morning Mail & Bills (§${state.unpaidBills})`,
      'Tap the front Mailbox anytime to pay household utility bills.',
      'info'
    );
  }

  // Passive Need decay per game minute
  const baseDecayPerMin: Record<NeedKey, number> = {
    hunger: 0.068,
    energy: 0.055,
    bladder: 0.072,
    hygiene: 0.048,
    social: 0.052,
    fun: 0.058,
  };

  const wantCompletions: Array<{ simId: string; kind: SimWant['kind'] }> = [];

  for (let i = 0; i < state.sims.length; i++) {
    const sim = state.sims[i];

    // Passive decay (reduced for Needs currently being restored)
    const activeAction = sim.actionQueue[0];
    const isSleeping = sim.pose === 'sleeping';

    for (const k of Object.keys(baseDecayPerMin) as NeedKey[]) {
      if (isSleeping && k === 'energy') continue;
      let rate = baseDecayPerMin[k];
      if (k === 'hygiene' && sim.traits.includes('neat')) rate *= 0.72;
      if (isSleeping && k !== 'energy') rate *= 0.45;
      sim.needs[k] = clamp(sim.needs[k] - rate * deltaGameMinutes, 0, 100);
    }

    // Clear expired thought bubble, or show low-need warning bubble
    if (sim.thoughtBubble && sim.thoughtBubble.expiresAtMinute <= state.totalMinutes) {
      sim.thoughtBubble = undefined;
    }
    if (!sim.thoughtBubble && sim.pose !== 'at_work') {
      if (sim.needs.bladder < 20) {
        sim.thoughtBubble = { icon: 'bladder', expiresAtMinute: state.totalMinutes + 25 };
      } else if (sim.needs.hunger < 22) {
        sim.thoughtBubble = { icon: 'hunger', expiresAtMinute: state.totalMinutes + 25 };
      } else if (sim.needs.energy < 20) {
        sim.thoughtBubble = { icon: 'energy', expiresAtMinute: state.totalMinutes + 25 };
      }
    }

    // Process Action Queue & Movement
    if (!activeAction) {
      sim.pose = 'idle';
      continue;
    }

    // Step 1: If not started yet, resolve route to destination
    if (!activeAction.started) {
      if (activeAction.interactionId === 'walk_here' && activeAction.targetTile) {
        const p = findPath(state, sim.x, sim.y, activeAction.targetTile.x, activeAction.targetTile.y);
        if (!p) {
          sim.actionQueue.shift();
          sim.pose = 'idle';
          continue;
        }
        sim.path = p;
        activeAction.started = true;
      } else if (activeAction.interactionId === 'work_shift' && activeAction.targetTile) {
        const p = findPath(state, sim.x, sim.y, activeAction.targetTile.x, activeAction.targetTile.y);
        sim.path = p ?? [];
        activeAction.started = true;
      } else if (activeAction.targetObjectId) {
        const obj = state.objects.find((o) => o.id === activeAction.targetObjectId);
        if (!obj) {
          sim.actionQueue.shift();
          sim.pose = 'idle';
          continue;
        }
        const approach = findApproachPathToObject(state, sim.x, sim.y, obj);
        if (!approach) {
          sim.actionQueue.shift();
          sim.pose = 'idle';
          state.notifications = addNotification(
            state,
            'Path Blocked!',
            `${sim.name} couldn't reach that object. Make sure rooms have doors and clear walkways!`,
            'warning'
          );
          continue;
        }
        sim.path = approach.path;
        activeAction.started = true;
      } else if (activeAction.targetSimId) {
        const targetSim = state.sims.find((ts) => ts.id === activeAction.targetSimId);
        if (!targetSim || targetSim.pose === 'at_work') {
          sim.actionQueue.shift();
          sim.pose = 'idle';
          continue;
        }
        const tx = Math.round(targetSim.x);
        const ty = Math.round(targetSim.y);
        const adjCandidates = [
          { x: tx + 1, y: ty },
          { x: tx - 1, y: ty },
          { x: tx, y: ty + 1 },
          { x: tx, y: ty - 1 },
        ];
        let bestPath: Array<{ x: number; y: number }> | null = null;
        for (const c of adjCandidates) {
          const p = findPath(state, sim.x, sim.y, c.x, c.y);
          if (p && (!bestPath || p.length < bestPath.length)) {
            bestPath = p;
          }
        }
        sim.path = bestPath ?? [];
        activeAction.started = true;
      }
    }

    // Step 2: Walk along path if path remaining
    if (sim.path.length > 0) {
      sim.pose = 'walking';
      const walkTilesPerMinute = 0.55; // Smooth brisk Sims walking speed
      let moveBudget = walkTilesPerMinute * deltaGameMinutes;

      while (moveBudget > 0 && sim.path.length > 0) {
        const nextNode = sim.path[0];
        const dx = nextNode.x - sim.x;
        const dy = nextNode.y - sim.y;
        const dist = Math.hypot(dx, dy);
        sim.facing = directionFromDelta(dx, dy);

        if (dist <= moveBudget || dist < 0.02) {
          sim.x = nextNode.x;
          sim.y = nextNode.y;
          moveBudget -= dist;
          sim.path.shift();
        } else {
          sim.x += (dx / dist) * moveBudget;
          sim.y += (dy / dist) * moveBudget;
          moveBudget = 0;
        }
      }
      continue;
    }

    // Step 3: Arrived! Execute the interaction over durationMinutes
    if (activeAction.interactionId === 'walk_here') {
      sim.actionQueue.shift();
      sim.pose = 'idle';
      continue;
    }

    const fracDelta = deltaGameMinutes / Math.max(1, activeAction.durationMinutes);
    activeAction.progress = clamp(activeAction.progress + fracDelta * 100, 0, 100);

    // Handle Work Shift
    if (activeAction.interactionId === 'work_shift') {
      sim.pose = 'at_work';
      sim.needs.energy = clamp(sim.needs.energy - 0.08 * deltaGameMinutes, 10, 100);
      sim.needs.hunger = clamp(sim.needs.hunger - 0.05 * deltaGameMinutes, 15, 100);

      if (activeAction.progress >= 100) {
        const careerDef = CAREERS[sim.career.id];
        const rankDef = careerDef.levels[sim.career.level - 1];
        const { moodScore } = computeSimMoodAndEmotion(sim);
        const clock = getClockInfo(state.totalMinutes);

        sim.career.lastWorkedDay = clock.day;
        const perfGain = 34 + Math.round((moodScore - 50) * 0.35);
        sim.career.performance = clamp(sim.career.performance + perfGain, 0, 100);

        let totalEarned = rankDef.dailyPay;
        let promotedTitle = '';

        // Check promotion eligibility
        const nextRank = careerDef.levels[sim.career.level];
        if (
          nextRank &&
          sim.career.performance >= 95 &&
          Math.floor(sim.skills[nextRank.requiredSkill]) >= nextRank.requiredSkillLevel
        ) {
          sim.career.level += 1;
          sim.career.performance = 30;
          const bonus = nextRank.dailyPay;
          totalEarned += bonus;
          promotedTitle = nextRank.title;
          state.stats.promotionsEarned += 1;
        }

        state.simoleons += totalEarned;
        sim.pose = 'idle';
        sim.thoughtBubble = { icon: 'simoleon', expiresAtMinute: state.totalMinutes + 35 };
        sim.actionQueue.shift();
        wantCompletions.push({ simId: sim.id, kind: 'work_shift' });

        if (promotedTitle) {
          sim.moodlets.push({
            id: nextId('mood'),
            title: `Promoted to ${promotedTitle}!`,
            emotion: 'Confident',
            bonus: 22,
            expiresAtMinute: state.totalMinutes + 360,
          });
          state.notifications = addNotification(
            state,
            `PROMOTED! ${sim.name} is now ${promotedTitle}!`,
            `Earned §${totalEarned} including promotion bonus!`,
            'positive'
          );
        } else {
          state.notifications = addNotification(
            state,
            `${sim.name} Finished Work (+§${totalEarned})`,
            `Role: ${rankDef.title} • Career Performance: ${sim.career.performance}%`,
            'positive'
          );
        }
      }
      continue;
    }

    // Handle Social Interaction
    if (activeAction.targetSimId) {
      const targetSim = state.sims.find((ts) => ts.id === activeAction.targetSimId);
      const opt = SOCIAL_OPTIONS.find((o) => o.id === activeAction.interactionId);
      if (!targetSim || !opt) {
        sim.actionQueue.shift();
        sim.pose = 'idle';
        continue;
      }

      sim.pose = 'chatting';
      sim.facing = directionFromDelta(targetSim.x - sim.x, targetSim.y - sim.y);
      sim.thoughtBubble = { icon: opt.bubble, expiresAtMinute: state.totalMinutes + 18 };
      targetSim.thoughtBubble = { icon: opt.bubble, expiresAtMinute: state.totalMinutes + 18 };

      const outMult = sim.traits.includes('outgoing') ? 1.25 : 1.0;
      sim.needs.social = clamp(sim.needs.social + opt.socialDelta * fracDelta * outMult, 0, 100);
      sim.needs.fun = clamp(sim.needs.fun + opt.funDelta * fracDelta, 0, 100);
      targetSim.needs.social = clamp(targetSim.needs.social + opt.socialDelta * 0.85 * fracDelta, 0, 100);
      targetSim.needs.fun = clamp(targetSim.needs.fun + opt.funDelta * 0.85 * fracDelta, 0, 100);

      if (activeAction.progress >= 100) {
        const prevRel = sim.relationships[targetSim.id] ?? { friendship: 25, romance: 0 };
        const nextRel = {
          friendship: clamp(Math.round(prevRel.friendship + opt.friendshipDelta * outMult), -20, 100),
          romance: clamp(Math.round(prevRel.romance + opt.romanceDelta), 0, 100),
        };
        sim.relationships[targetSim.id] = nextRel;
        targetSim.relationships[sim.id] = { ...nextRel };

        const xp = gainSkillXP(sim, 'charisma', 0.3);
        sim.skills.charisma = xp.nextSkillVal;
        if (xp.leveledUpTo) {
          state.notifications = addNotification(
            state,
            `Charisma Level ${xp.leveledUpTo}!`,
            `${sim.name} reached Charisma Lv. ${xp.leveledUpTo}!`,
            'positive'
          );
        }

        if (opt.id === 'social_joke') {
          sim.moodlets.push({
            id: nextId('mood'),
            title: 'Shared a Good Laugh',
            emotion: 'Playful',
            bonus: 12,
            expiresAtMinute: state.totalMinutes + 180,
          });
          wantCompletions.push({ simId: sim.id, kind: 'social_joke' });
        } else {
          wantCompletions.push({ simId: sim.id, kind: 'social_chat' });
        }

        sim.actionQueue.shift();
        sim.pose = 'idle';
      }
      continue;
    }

    // Handle Object Interaction
    if (activeAction.targetObjectId) {
      const obj = state.objects.find((o) => o.id === activeAction.targetObjectId);
      const def = obj ? CATALOG_BY_ID[obj.catalogId] : undefined;
      const inter = def?.interactions.find((it) => it.id === activeAction.interactionId);
      if (!obj || !def || !inter) {
        sim.actionQueue.shift();
        sim.pose = 'idle';
        continue;
      }

      sim.pose = inter.pose;
      sim.facing = directionFromDelta(obj.x - sim.x, obj.y - sim.y);
      if (inter.bubble) {
        sim.thoughtBubble = { icon: inter.bubble, expiresAtMinute: state.totalMinutes + 16 };
      }

      if (inter.needDeltas) {
        for (const [nk, delta] of Object.entries(inter.needDeltas) as Array<[NeedKey, number]>) {
          let scaled = delta * fracDelta;
          if (nk === 'hunger' && delta > 0 && sim.traits.includes('foodie')) scaled *= 1.18;
          if (nk === 'fun' && delta > 0 && sim.traits.includes('cheerful')) scaled *= 1.15;
          if (nk === 'energy' && delta < 0 && sim.traits.includes('active')) scaled *= 0.65;
          sim.needs[nk] = clamp(sim.needs[nk] + scaled, 0, 100);
        }
      }

      // Easel art progression
      if (obj.catalogId === 'easel_art' && inter.id === 'paint_canvas') {
        obj.artProgress = clamp((obj.artProgress ?? 0) + fracDelta * 100, 0, 100);
      }

      // Sleep auto-finishes early if Energy hits 99.5%
      const earlyWake = inter.id === 'sleep' && sim.needs.energy >= 99.5;

      if (activeAction.progress >= 100 || earlyWake) {
        if (inter.skillGain) {
          const xp = gainSkillXP(sim, inter.skillGain.skill, inter.skillGain.amount);
          sim.skills[inter.skillGain.skill] = xp.nextSkillVal;
          if (xp.leveledUpTo) {
            state.notifications = addNotification(
              state,
              `Skill Up! ${sim.name} reached ${inter.skillGain.skill.toUpperCase()} Lv. ${xp.leveledUpTo}`,
              'Higher skills unlock career promotions and richer rewards!',
              'positive'
            );
          }
        }

        if (inter.moodlet) {
          const withoutDup = sim.moodlets.filter((m) => m.title !== inter.moodlet!.title);
          sim.moodlets = [
            ...withoutDup,
            {
              id: nextId('mood'),
              title: inter.moodlet.title,
              emotion: inter.moodlet.emotion,
              bonus: inter.moodlet.bonus,
              expiresAtMinute: state.totalMinutes + inter.moodlet.durationMinutes,
            },
          ];
        }

        // Special object payoffs
        if (inter.id === 'practice_coding') {
          const codePay = 45 + Math.floor(sim.skills.logic) * 14;
          state.simoleons += codePay;
          state.notifications = addNotification(
            state,
            `Freelance App Payout (+§${codePay})`,
            `${sim.name} shipped clean code at the computer desk.`,
            'positive'
          );
          wantCompletions.push({ simId: sim.id, kind: 'play_chess' });
        } else if (inter.id === 'play_tips') {
          const tipPay = 28 + Math.floor(sim.skills.creativity) * 12;
          state.simoleons += tipPay;
          wantCompletions.push({ simId: sim.id, kind: 'play_guitar' });
        } else if (inter.id === 'check_mail') {
          if (state.unpaidBills > 0 && state.simoleons >= state.unpaidBills) {
            const paid = state.unpaidBills;
            state.simoleons -= paid;
            state.unpaidBills = 0;
            state.notifications = addNotification(
              state,
              `Bills Paid (§${paid})`,
              'All household utilities are up to date!',
              'positive'
            );
          } else if (state.unpaidBills === 0) {
            state.notifications = addNotification(
              state,
              'Mailbox Checked',
              'No unpaid bills right now — everything is paid up!',
              'info'
            );
          }
        }

        // Trigger Want checks
        if (inter.id === 'cook_meal' || inter.id === 'cook_gourmet') {
          state.stats.mealsCooked += 1;
          wantCompletions.push({ simId: sim.id, kind: 'eat_meal' });
        } else if (inter.id === 'paint_canvas') {
          wantCompletions.push({ simId: sim.id, kind: 'paint_art' });
        } else if (inter.id === 'strum_guitar') {
          wantCompletions.push({ simId: sim.id, kind: 'play_guitar' });
        } else if (inter.id === 'workout_run') {
          wantCompletions.push({ simId: sim.id, kind: 'workout' });
        } else if (inter.id === 'play_chess') {
          wantCompletions.push({ simId: sim.id, kind: 'play_chess' });
        } else if (inter.id.startsWith('read_') || inter.id.startsWith('study_')) {
          wantCompletions.push({ simId: sim.id, kind: 'read_book' });
        } else if (inter.id === 'sleep') {
          wantCompletions.push({ simId: sim.id, kind: 'sleep_well' });
        } else if (inter.id.includes('shower') || inter.id === 'bubble_bath') {
          wantCompletions.push({ simId: sim.id, kind: 'take_shower' });
        }

        sim.actionQueue.shift();
        sim.pose = 'idle';
      }
    }
  }

  for (const wc of wantCompletions) {
    state = completeWantKind(state, wc.simId, wc.kind);
  }

  // Autonomous decision pass for idle Sims
  if (autonomyEnabled) {
    for (const sim of state.sims) {
      if (sim.pose === 'idle' && sim.actionQueue.length === 0) {
        // Trigger occasionally or immediately when urgent need < 32
        const hasUrgent =
          sim.needs.bladder < 32 ||
          sim.needs.hunger < 36 ||
          sim.needs.energy < 28 ||
          sim.needs.hygiene < 32;
        if (hasUrgent || Math.random() < 0.08 * deltaGameMinutes) {
          state = chooseAutonomousAction(state, sim);
        }
      }
    }
  }

  return state;
}

// BUILD & BUY MUTATIONS

export function placeCatalogObject(
  state: GameState,
  catalogId: string,
  x: number,
  y: number,
  rotation: Rotation,
  freeBuild = false
): { nextState: GameState; placed: boolean } {
  const def = CATALOG_BY_ID[catalogId];
  if (!def) return { nextState: state, placed: false };

  // Auto-orient doors to match any wall on the tile for effortless touch placement
  let finalRot = rotation;
  if (def.isDoor) {
    const hasNorth = hasWallEdge(state, x, y, 'n');
    const hasWest = hasWallEdge(state, x, y, 'w');
    if (hasNorth && !hasWest) finalRot = 0;
    else if (hasWest && !hasNorth) finalRot = 1;
  }

  if (!canPlaceCatalogItem(state, catalogId, x, y, finalRot)) {
    return { nextState: state, placed: false };
  }

  const cost = freeBuild ? 0 : def.price;
  if (state.simoleons < cost) {
    return {
      nextState: {
        ...state,
        notifications: addNotification(
          state,
          'Insufficient Simoleons',
          `${def.name} costs §${def.price}.`,
          'warning'
        ),
      },
      placed: false,
    };
  }

  const newObj: PlacedObject = {
    id: nextId('obj'),
    catalogId,
    x,
    y,
    rotation: finalRot,
    artProgress: catalogId === 'easel_art' ? 0 : undefined,
  };

  let nextState: GameState = {
    ...state,
    simoleons: state.simoleons - cost,
    objects: [...state.objects, newObj],
  };

  nextState = completeWantKind(nextState, state.activeSimId, 'buy_item');
  return { nextState, placed: true };
}

export function sellPlacedObject(
  state: GameState,
  objectId: string,
  freeBuild = false
): GameState {
  const target = state.objects.find((o) => o.id === objectId);
  if (!target) return state;
  // Keep mailbox protected from accidental deletion
  if (target.catalogId === 'mailbox_lot') {
    return {
      ...state,
      notifications: addNotification(
        state,
        'Household Mailbox',
        'The neighborhood mailbox stays on the lot, though you can move it!',
        'info'
      ),
    };
  }
  const def = CATALOG_BY_ID[target.catalogId];
  const refund = freeBuild ? 0 : Math.round((def?.price ?? 100) * 0.8);

  return {
    ...state,
    simoleons: state.simoleons + refund,
    objects: state.objects.filter((o) => o.id !== objectId),
    sims: state.sims.map((s) => ({
      ...s,
      actionQueue: s.actionQueue.filter((a) => a.targetObjectId !== objectId),
    })),
  };
}

export function movePlacedObject(
  state: GameState,
  objectId: string,
  newX: number,
  newY: number,
  newRotation: Rotation
): boolean {
  const target = state.objects.find((o) => o.id === objectId);
  if (!target) return false;
  return canPlaceCatalogItem(state, target.catalogId, newX, newY, newRotation, objectId);
}

export function paintFloorTile(
  state: GameState,
  x: number,
  y: number,
  floorType: FloorType,
  freeBuild = false
): GameState {
  if (!isInsideLot(state, x, y)) return state;
  const current = state.floors[y]?.[x];
  if (!current || current === 'road' || current === 'sidewalk' || current === floorType) {
    return state;
  }
  const floorDef = FLOOR_CATALOG.find((f) => f.type === floorType);
  if (!floorDef || !floorDef.buildable) return state;
  const cost = freeBuild ? 0 : floorDef.price;
  if (state.simoleons < cost) return state;

  const nextFloors = state.floors.map((row, ry) =>
    ry === y ? row.map((cell, rx) => (rx === x ? floorType : cell)) : row
  );

  return {
    ...state,
    simoleons: state.simoleons - cost,
    floors: nextFloors,
  };
}

export function toggleWallAtEdge(
  state: GameState,
  x: number,
  y: number,
  side: WallSide,
  mode: 'add' | 'remove',
  color = '#f5efe6',
  freeBuild = false
): GameState {
  if (x < 1 || y < 1 || x >= state.lotWidth || y >= state.lotHeight - 2) return state;
  const existingIdx = state.walls.findIndex(
    (w) => w.x === x && w.y === y && w.side === side
  );

  if (mode === 'remove') {
    if (existingIdx === -1) return state;
    const refund = freeBuild ? 0 : 25;
    return {
      ...state,
      simoleons: state.simoleons + refund,
      walls: state.walls.filter((_, idx) => idx !== existingIdx),
    };
  }

  if (existingIdx !== -1) {
    // Recolor existing wall for free
    const nextWalls = state.walls.map((w, idx) =>
      idx === existingIdx ? { ...w, color } : w
    );
    return { ...state, walls: nextWalls };
  }

  const wallCost = freeBuild ? 0 : 40;
  if (state.simoleons < wallCost) return state;

  return {
    ...state,
    simoleons: state.simoleons - wallCost,
    walls: [...state.walls, { x, y, side, color }],
  };
}

export function findObjectAtTile(
  state: GameState,
  tx: number,
  ty: number
): PlacedObject | undefined {
  // Prefer non-walkable furniture over rugs when tapping a shared tile
  const matches = state.objects.filter((obj) => {
    const def = CATALOG_BY_ID[obj.catalogId];
    if (!def) return false;
    const { w, d } = getRotatedFootprint(def, obj.rotation);
    return tx >= obj.x && tx < obj.x + w && ty >= obj.y && ty < obj.y + d;
  });

  if (matches.length <= 1) return matches[0];
  return (
    matches.find((m) => !CATALOG_BY_ID[m.catalogId]?.walkable) ?? matches[0]
  );
}
