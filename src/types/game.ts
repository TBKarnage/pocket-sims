export type NeedKey = 'hunger' | 'energy' | 'bladder' | 'hygiene' | 'social' | 'fun';

export type SkillKey = 'cooking' | 'logic' | 'creativity' | 'charisma' | 'fitness';

export type TraitId =
  | 'cheerful'
  | 'foodie'
  | 'genius'
  | 'creative'
  | 'active'
  | 'neat'
  | 'bookworm'
  | 'outgoing';

export type CareerId = 'culinary' | 'tech' | 'artist' | 'athlete' | 'entertainer';

export type EmotionType =
  | 'Inspired'
  | 'Energized'
  | 'Playful'
  | 'Confident'
  | 'Happy'
  | 'Fine'
  | 'Uncomfortable'
  | 'Tense'
  | 'Exhausted';

export type FloorType =
  | 'grass'
  | 'sidewalk'
  | 'road'
  | 'wood'
  | 'kitchenTile'
  | 'bathTile'
  | 'carpet'
  | 'patioStone';

export type WallSide = 'n' | 'w';

export type Rotation = 0 | 1 | 2 | 3;

export type ObjectCategory = 'comfort' | 'kitchen' | 'plumbing' | 'activities' | 'decor' | 'build';

export interface SimAppearance {
  skinTone: string;
  hairStyle: 'short' | 'bob' | 'spiky' | 'bun' | 'wavy' | 'curly';
  hairColor: string;
  topColor: string;
  bottomColor: string;
}

export interface Moodlet {
  id: string;
  title: string;
  emotion: EmotionType;
  bonus: number; // positive or negative mood modifier
  expiresAtMinute: number; // absolute game minutes
}

export interface SimWant {
  id: string;
  title: string;
  description: string;
  rewardSimoleons: number;
  rewardSparks: number;
  kind:
    | 'eat_meal'
    | 'sleep_well'
    | 'take_shower'
    | 'social_chat'
    | 'social_joke'
    | 'paint_art'
    | 'play_guitar'
    | 'workout'
    | 'play_chess'
    | 'read_book'
    | 'level_skill'
    | 'work_shift'
    | 'buy_item';
  targetSkill?: SkillKey;
}

export interface QueuedAction {
  id: string;
  label: string;
  interactionId: string;
  targetObjectId?: string;
  targetSimId?: string;
  targetTile?: { x: number; y: number };
  started: boolean;
  progress: number; // 0..100
  durationMinutes: number; // in-game minutes required once arrived
}

export type SimPose =
  | 'idle'
  | 'walking'
  | 'sitting'
  | 'sleeping'
  | 'cooking'
  | 'eating'
  | 'showering'
  | 'using_toilet'
  | 'working_out'
  | 'painting'
  | 'playing_guitar'
  | 'typing'
  | 'chatting'
  | 'at_work';

export type BubbleIcon =
  | 'hunger'
  | 'energy'
  | 'bladder'
  | 'hygiene'
  | 'social'
  | 'fun'
  | 'heart'
  | 'music'
  | 'idea'
  | 'simoleon'
  | 'star'
  | 'chat'
  | 'joke'
  | 'paint'
  | 'work';

export interface Sim {
  id: string;
  name: string;
  appearance: SimAppearance;
  traits: [TraitId, TraitId];
  needs: Record<NeedKey, number>; // 0..100
  skills: Record<SkillKey, number>; // 1.00 .. 10.00 (integer part = level, fractional = progress)
  career: {
    id: CareerId;
    level: number; // 1..5
    performance: number; // 0..100
    lastWorkedDay: number;
  };
  satisfactionSparks: number;
  moodlets: Moodlet[];
  wants: SimWant[];
  relationships: Record<
    string,
    {
      friendship: number; // -20..100
      romance: number; // 0..100
    }
  >;
  // Spatial & animation state
  x: number; // fractional tile coordinate
  y: number;
  facing: Rotation; // 0=SE, 1=SW, 2=NW, 3=NE
  path: Array<{ x: number; y: number }>;
  pose: SimPose;
  actionQueue: QueuedAction[];
  thoughtBubble?: {
    icon: BubbleIcon;
    expiresAtMinute: number;
  };
  voicePitch: number; // 0.85 .. 1.35 for melodic Simlish
}

export interface ObjectInteractionDef {
  id: string;
  label: string;
  durationMinutes: number;
  pose: SimPose;
  cost?: number;
  needDeltas?: Partial<Record<NeedKey, number>>;
  skillGain?: { skill: SkillKey; amount: number };
  moodlet?: {
    id: string;
    title: string;
    emotion: EmotionType;
    bonus: number;
    durationMinutes: number;
  };
  bubble?: BubbleIcon;
}

export interface CatalogItem {
  id: string;
  name: string;
  category: ObjectCategory;
  price: number;
  width: number; // tiles along X at rotation 0
  depth: number; // tiles along Y at rotation 0
  walkable?: boolean; // true for rugs, doors
  isWallAttachment?: boolean; // doors, windows
  isDoor?: boolean;
  isWindow?: boolean;
  lightRadius?: number; // casts warm glow at night
  summary: string;
  statBadges: string[];
  interactions: ObjectInteractionDef[];
}

export interface PlacedObject {
  id: string;
  catalogId: string;
  x: number;
  y: number;
  rotation: Rotation;
  // Optional dynamic state (e.g. easel canvas progress 0..100, dirty state)
  artProgress?: number;
}

export interface WallSegment {
  x: number;
  y: number;
  side: WallSide; // 'n' = top-right iso edge (y=const), 'w' = top-left iso edge (x=const)
  color: string;
}

export type GameSpeed = 0 | 1 | 2 | 3;

export type GameMode = 'live' | 'buy' | 'build';

export type BuildTool =
  | { kind: 'floor'; floorType: FloorType }
  | { kind: 'wall'; wallColor: string }
  | { kind: 'demolish_wall' };

export interface NotificationToast {
  id: string;
  title: string;
  message: string;
  tone: 'positive' | 'info' | 'warning';
  createdAtMinute: number;
}

export interface GameState {
  version: string;
  lotWidth: number;
  lotHeight: number;
  simoleons: number;
  totalMinutes: number; // starts Day 1 08:00 -> 8 * 60 = 480
  speed: GameSpeed;
  mode: GameMode;
  floors: FloorType[][]; // [y][x]
  walls: WallSegment[];
  objects: PlacedObject[];
  sims: Sim[];
  activeSimId: string;
  unpaidBills: number;
  notifications: NotificationToast[];
  stats: {
    mealsCooked: number;
    paintingsSold: number;
    promotionsEarned: number;
    wantsCompleted: number;
  };
}

export interface FeedbackReport {
  id: string;
  kind: 'bug' | 'idea';
  category?: string;
  activity?: string;
  note: string;
  createdAt: string;
  appVersion: string;
}
