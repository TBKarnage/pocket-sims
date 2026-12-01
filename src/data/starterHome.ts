import { APP_VERSION } from '../config/appDefaults';
import {
  FloorType,
  GameState,
  PlacedObject,
  Sim,
  SimWant,
  WallSegment,
} from '../types/game';

export const LOT_SIZE = 16;

export function createInitialWantsForSim(simName: string, primaryHobby: 'art' | 'tech' | 'food'): SimWant[] {
  if (primaryHobby === 'art') {
    return [
      {
        id: 'want_init_paint',
        title: 'Paint a Canvas',
        description: `Have ${simName} paint artwork on the studio easel.`,
        rewardSimoleons: 95,
        rewardSparks: 35,
        kind: 'paint_art',
      },
      {
        id: 'want_init_meal',
        title: 'Enjoy a Cooked Meal',
        description: 'Cook a fresh meal on the stove.',
        rewardSimoleons: 75,
        rewardSparks: 25,
        kind: 'eat_meal',
      },
      {
        id: 'want_init_chat',
        title: 'Friendly Chat',
        description: 'Have a warm conversation with a housemate.',
        rewardSimoleons: 65,
        rewardSparks: 25,
        kind: 'social_chat',
      },
    ];
  }

  return [
    {
      id: 'want_init_chess',
      title: 'Practice Strategy',
      description: `Sharpen ${simName}'s Logic at the chess table or PC.`,
      rewardSimoleons: 85,
      rewardSparks: 30,
      kind: 'play_chess',
    },
    {
      id: 'want_init_workout',
      title: 'Cardio Session',
      description: 'Go for an energizing jog on the patio treadmill.',
      rewardSimoleons: 80,
      rewardSparks: 30,
      kind: 'workout',
    },
    {
      id: 'want_init_joke',
      title: 'Tell a Funny Joke',
      description: 'Make another Sim laugh with a joke.',
      rewardSimoleons: 65,
      rewardSparks: 25,
      kind: 'social_joke',
    },
  ];
}

export function createStarterGameState(): GameState {
  const floors: FloorType[][] = Array.from({ length: LOT_SIZE }, (_, y) =>
    Array.from({ length: LOT_SIZE }, (__, x) => {
      if (y >= 14) return 'road';
      if (y === 13) return 'sidewalk';
      // Kitchen (x: 2..7, y: 2..5)
      if (x >= 2 && x <= 7 && y >= 2 && y <= 5) return 'kitchenTile';
      // Living Room (x: 2..7, y: 6..10)
      if (x >= 2 && x <= 7 && y >= 6 && y <= 10) return 'wood';
      // Bedroom / Study (x: 8..12, y: 2..6)
      if (x >= 8 && x <= 12 && y >= 2 && y <= 6) return 'carpet';
      // Bathroom (x: 8..12, y: 7..10)
      if (x >= 8 && x <= 12 && y >= 7 && y <= 10) return 'bathTile';
      // Front Porch Walkway (x: 4..6, y: 11..12)
      if (x >= 4 && x <= 6 && y >= 11 && y <= 12) return 'patioStone';
      // Side Fitness Patio (x: 13..14, y: 7..10)
      if (x >= 13 && x <= 14 && y >= 7 && y <= 10) return 'patioStone';
      return 'grass';
    })
  );

  const walls: WallSegment[] = [];

  // Exterior North Wall (y = 2, x = 2..12)
  for (let x = 2; x <= 12; x++) {
    walls.push({ x, y: 2, side: 'n', color: x <= 7 ? '#f5efe6' : '#d8e6f3' });
  }
  // Exterior West Wall (x = 2, y = 2..10)
  for (let y = 2; y <= 10; y++) {
    walls.push({ x: 2, y, side: 'w', color: '#f5efe6' });
  }
  // Exterior South Wall (y = 11, x = 2..12)
  for (let x = 2; x <= 12; x++) {
    walls.push({ x, y: 11, side: 'n', color: '#f5efe6' });
  }
  // Exterior East Wall (x = 13, y = 2..10)
  for (let y = 2; y <= 10; y++) {
    walls.push({ x: 13, y, side: 'w', color: y <= 6 ? '#d8e6f3' : '#dbe7dc' });
  }

  // Interior Divider Wall between West Wing (Kitchen/Living) and East Wing (Bedroom/Bath): x = 8, y = 2..10
  for (let y = 2; y <= 10; y++) {
    walls.push({ x: 8, y, side: 'w', color: y <= 6 ? '#d8e6f3' : '#dbe7dc' });
  }
  // Interior Divider Wall between Bedroom and Bathroom: y = 7, x = 8..12
  for (let x = 8; x <= 12; x++) {
    walls.push({ x, y: 7, side: 'n', color: '#dbe7dc' });
  }

  const objects: PlacedObject[] = [
    // Doors (passable through walls)
    { id: 'obj_door_front', catalogId: 'door_front', x: 5, y: 11, rotation: 0 },
    { id: 'obj_door_bedroom', catalogId: 'door_front', x: 8, y: 4, rotation: 1 },
    { id: 'obj_door_bath', catalogId: 'door_front', x: 8, y: 8, rotation: 1 },
    { id: 'obj_door_patio', catalogId: 'door_front', x: 13, y: 9, rotation: 1 },

    // Kitchen
    { id: 'obj_fridge', catalogId: 'fridge_retro', x: 2, y: 2, rotation: 0 },
    { id: 'obj_stove', catalogId: 'stove_chef', x: 3, y: 2, rotation: 0 },
    { id: 'obj_sink', catalogId: 'counter_sink', x: 4, y: 2, rotation: 0 },
    { id: 'obj_coffee', catalogId: 'coffee_bar', x: 5, y: 2, rotation: 0 },
    { id: 'obj_table', catalogId: 'table_dining', x: 4, y: 4, rotation: 0 },
    { id: 'obj_chair_1', catalogId: 'chair_dining', x: 4, y: 5, rotation: 2 },
    { id: 'obj_chair_2', catalogId: 'chair_dining', x: 5, y: 5, rotation: 2 },

    // Living & Creative Area
    { id: 'obj_rug', catalogId: 'rug_cozy', x: 4, y: 7, rotation: 0 },
    { id: 'obj_tv', catalogId: 'tv_wide', x: 4, y: 6, rotation: 0 },
    { id: 'obj_sofa', catalogId: 'sofa_plush', x: 4, y: 8, rotation: 2 },
    { id: 'obj_bookshelf', catalogId: 'bookshelf_oak', x: 2, y: 7, rotation: 1 },
    { id: 'obj_easel', catalogId: 'easel_art', x: 2, y: 9, rotation: 1, artProgress: 25 },
    { id: 'obj_guitar', catalogId: 'guitar_stand', x: 6, y: 9, rotation: 0 },
    { id: 'obj_lamp_living', catalogId: 'lamp_floor', x: 7, y: 6, rotation: 0 },
    { id: 'obj_plant_living', catalogId: 'plant_monstera', x: 2, y: 5, rotation: 0 },

    // Bedroom & Study
    { id: 'obj_bed_double', catalogId: 'bed_royal', x: 10, y: 2, rotation: 0 },
    { id: 'obj_pc', catalogId: 'pc_desk', x: 8, y: 2, rotation: 0 },
    { id: 'obj_chess', catalogId: 'chess_table', x: 10, y: 5, rotation: 0 },
    { id: 'obj_lamp_bed', catalogId: 'lamp_floor', x: 12, y: 2, rotation: 0 },

    // Bathroom
    { id: 'obj_shower', catalogId: 'shower_glass', x: 11, y: 7, rotation: 0 },
    { id: 'obj_toilet', catalogId: 'toilet_porcelain', x: 12, y: 9, rotation: 3 },
    { id: 'obj_vanity', catalogId: 'vanity_mirror', x: 9, y: 7, rotation: 0 },

    // Patio & Front Yard
    { id: 'obj_treadmill', catalogId: 'treadmill_pro', x: 14, y: 7, rotation: 0 },
    { id: 'obj_plant_porch', catalogId: 'plant_monstera', x: 6, y: 11, rotation: 0 },
    { id: 'obj_mailbox', catalogId: 'mailbox_lot', x: 4, y: 12, rotation: 0 },
  ];

  const maya: Sim = {
    id: 'sim_maya',
    name: 'Maya Lin',
    appearance: {
      skinTone: '#f3c6a5',
      hairStyle: 'wavy',
      hairColor: '#221c1a',
      topColor: '#10b981',
      bottomColor: '#334155',
    },
    traits: ['creative', 'foodie'],
    needs: {
      hunger: 76,
      energy: 84,
      bladder: 82,
      hygiene: 88,
      social: 74,
      fun: 78,
    },
    skills: {
      cooking: 1.4,
      logic: 1.1,
      creativity: 2.1,
      charisma: 1.3,
      fitness: 1.0,
    },
    career: {
      id: 'artist',
      level: 1,
      performance: 45,
      lastWorkedDay: 0,
    },
    satisfactionSparks: 50,
    moodlets: [
      {
        id: 'new_home',
        title: 'Cozy New Home',
        emotion: 'Happy',
        bonus: 15,
        expiresAtMinute: 8 * 60 + 360,
      },
    ],
    wants: createInitialWantsForSim('Maya', 'art'),
    relationships: {
      sim_leo: { friendship: 55, romance: 15 },
    },
    x: 5,
    y: 7,
    facing: 0,
    path: [],
    pose: 'idle',
    actionQueue: [],
    voicePitch: 1.16,
  };

  const leo: Sim = {
    id: 'sim_leo',
    name: 'Leo Vance',
    appearance: {
      skinTone: '#c68652',
      hairStyle: 'spiky',
      hairColor: '#5a3825',
      topColor: '#2563eb',
      bottomColor: '#1e293b',
    },
    traits: ['genius', 'outgoing'],
    needs: {
      hunger: 72,
      energy: 86,
      bladder: 79,
      hygiene: 85,
      social: 76,
      fun: 75,
    },
    skills: {
      cooking: 1.1,
      logic: 2.2,
      creativity: 1.0,
      charisma: 1.6,
      fitness: 1.5,
    },
    career: {
      id: 'tech',
      level: 1,
      performance: 50,
      lastWorkedDay: 0,
    },
    satisfactionSparks: 50,
    moodlets: [
      {
        id: 'new_home',
        title: 'Cozy New Home',
        emotion: 'Happy',
        bonus: 15,
        expiresAtMinute: 8 * 60 + 360,
      },
    ],
    wants: createInitialWantsForSim('Leo', 'tech'),
    relationships: {
      sim_maya: { friendship: 55, romance: 15 },
    },
    x: 9,
    y: 4,
    facing: 1,
    path: [],
    pose: 'idle',
    actionQueue: [],
    voicePitch: 0.92,
  };

  return {
    version: APP_VERSION,
    lotWidth: LOT_SIZE,
    lotHeight: LOT_SIZE,
    simoleons: 3250,
    totalMinutes: 8 * 60, // Day 1, 08:00 AM
    speed: 1,
    mode: 'live',
    floors,
    walls,
    objects,
    sims: [maya, leo],
    activeSimId: maya.id,
    unpaidBills: 0,
    notifications: [
      {
        id: 'welcome_toast',
        title: 'Welcome to Pocket Sims!',
        message: 'Tap any furniture, Sim, or ground tile to interact — or enter Build & Buy to customize your home.',
        tone: 'positive',
        createdAtMinute: 8 * 60,
      },
    ],
    stats: {
      mealsCooked: 0,
      paintingsSold: 0,
      promotionsEarned: 0,
      wantsCompleted: 0,
    },
  };
}
