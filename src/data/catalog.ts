import {
  CareerId,
  CatalogItem,
  FloorType,
  NeedKey,
  SkillKey,
  TraitId,
} from '../types/game';

export interface TraitDef {
  id: TraitId;
  name: string;
  summary: string;
  skillBonus?: SkillKey;
}

export const TRAITS: Record<TraitId, TraitDef> = {
  cheerful: {
    id: 'cheerful',
    name: 'Cheerful',
    summary: 'Naturally upbeat (+8 base mood) and recovers Fun faster.',
  },
  foodie: {
    id: 'foodie',
    name: 'Foodie',
    summary: 'Learns Cooking 35% faster and gets bigger boosts from cooked meals.',
    skillBonus: 'cooking',
  },
  genius: {
    id: 'genius',
    name: 'Genius',
    summary: 'Masters Logic 35% faster and loves chess and coding.',
    skillBonus: 'logic',
  },
  creative: {
    id: 'creative',
    name: 'Creative',
    summary: 'Builds Creativity 35% faster and paints higher-value artwork.',
    skillBonus: 'creativity',
  },
  active: {
    id: 'active',
    name: 'Active',
    summary: 'Builds Fitness 35% faster and loses Energy slower during workouts.',
    skillBonus: 'fitness',
  },
  neat: {
    id: 'neat',
    name: 'Neat',
    summary: 'Keeps Hygiene longer and feels extra Happy after showers.',
  },
  bookworm: {
    id: 'bookworm',
    name: 'Bookworm',
    summary: 'Gains extra Fun and faster skill XP when reading at bookshelves.',
  },
  outgoing: {
    id: 'outgoing',
    name: 'Outgoing',
    summary: 'Builds Charisma 35% faster and makes friends quickly.',
    skillBonus: 'charisma',
  },
};

export interface CareerLevelDef {
  title: string;
  dailyPay: number;
  requiredSkill: SkillKey;
  requiredSkillLevel: number;
}

export interface CareerDef {
  id: CareerId;
  name: string;
  summary: string;
  startHour: number;
  endHour: number;
  primarySkill: SkillKey;
  levels: CareerLevelDef[];
}

export const CAREERS: Record<CareerId, CareerDef> = {
  culinary: {
    id: 'culinary',
    name: 'Culinary Arts',
    summary: 'Turn delicious recipes into restaurant stardom.',
    startHour: 9,
    endHour: 15,
    primarySkill: 'cooking',
    levels: [
      { title: 'Prep Kitchen Helper', dailyPay: 140, requiredSkill: 'cooking', requiredSkillLevel: 1 },
      { title: 'Pastry Baker', dailyPay: 220, requiredSkill: 'cooking', requiredSkillLevel: 2 },
      { title: 'Bistro Line Chef', dailyPay: 330, requiredSkill: 'cooking', requiredSkillLevel: 4 },
      { title: 'Executive Sous Chef', dailyPay: 480, requiredSkill: 'cooking', requiredSkillLevel: 6 },
      { title: 'Celebrity Master Chef', dailyPay: 680, requiredSkill: 'cooking', requiredSkillLevel: 8 },
    ],
  },
  tech: {
    id: 'tech',
    name: 'Tech Innovator',
    summary: 'Debug games, architect systems, and lead futuristic labs.',
    startHour: 9,
    endHour: 16,
    primarySkill: 'logic',
    levels: [
      { title: 'Playtest Intern', dailyPay: 155, requiredSkill: 'logic', requiredSkillLevel: 1 },
      { title: 'Indie App Coder', dailyPay: 245, requiredSkill: 'logic', requiredSkillLevel: 2 },
      { title: 'Systems Engineer', dailyPay: 365, requiredSkill: 'logic', requiredSkillLevel: 4 },
      { title: 'Studio Tech Lead', dailyPay: 520, requiredSkill: 'logic', requiredSkillLevel: 6 },
      { title: 'Quantum Visionary', dailyPay: 740, requiredSkill: 'logic', requiredSkillLevel: 8 },
    ],
  },
  artist: {
    id: 'artist',
    name: 'Fine Artist',
    summary: 'Bring vibrant canvases and galleries to life.',
    startHour: 10,
    endHour: 16,
    primarySkill: 'creativity',
    levels: [
      { title: 'Studio Sketcher', dailyPay: 135, requiredSkill: 'creativity', requiredSkillLevel: 1 },
      { title: 'Storybook Illustrator', dailyPay: 225, requiredSkill: 'creativity', requiredSkillLevel: 2 },
      { title: 'Gallery Painter', dailyPay: 345, requiredSkill: 'creativity', requiredSkillLevel: 4 },
      { title: 'Museum Art Director', dailyPay: 495, requiredSkill: 'creativity', requiredSkillLevel: 6 },
      { title: 'World-Renowned Creator', dailyPay: 700, requiredSkill: 'creativity', requiredSkillLevel: 8 },
    ],
  },
  athlete: {
    id: 'athlete',
    name: 'Pro Athlete',
    summary: 'Train hard, inspire fans, and win championships.',
    startHour: 8,
    endHour: 14,
    primarySkill: 'fitness',
    levels: [
      { title: 'Team Water Runner', dailyPay: 140, requiredSkill: 'fitness', requiredSkillLevel: 1 },
      { title: 'Rookie Starter', dailyPay: 230, requiredSkill: 'fitness', requiredSkillLevel: 2 },
      { title: 'All-Star Captain', dailyPay: 350, requiredSkill: 'fitness', requiredSkillLevel: 4 },
      { title: 'League MVP', dailyPay: 500, requiredSkill: 'fitness', requiredSkillLevel: 6 },
      { title: 'Hall of Fame Legend', dailyPay: 690, requiredSkill: 'fitness', requiredSkillLevel: 8 },
    ],
  },
  entertainer: {
    id: 'entertainer',
    name: 'Stage Entertainer',
    summary: 'Charm crowds with music, wit, and charisma.',
    startHour: 11,
    endHour: 17,
    primarySkill: 'charisma',
    levels: [
      { title: 'Cafe Open-Mic Host', dailyPay: 145, requiredSkill: 'charisma', requiredSkillLevel: 1 },
      { title: 'Local Radio Voice', dailyPay: 235, requiredSkill: 'charisma', requiredSkillLevel: 2 },
      { title: 'Theater Headliner', dailyPay: 355, requiredSkill: 'charisma', requiredSkillLevel: 4 },
      { title: 'Spotlight Superstar', dailyPay: 510, requiredSkill: 'charisma', requiredSkillLevel: 6 },
      { title: 'Icon of the Stage', dailyPay: 710, requiredSkill: 'charisma', requiredSkillLevel: 8 },
    ],
  },
};

export const NEED_META: Array<{ key: NeedKey; label: string }> = [
  { key: 'hunger', label: 'Hunger' },
  { key: 'energy', label: 'Energy' },
  { key: 'bladder', label: 'Bladder' },
  { key: 'hygiene', label: 'Hygiene' },
  { key: 'social', label: 'Social' },
  { key: 'fun', label: 'Fun' },
];

export const SKILL_META: Array<{ key: SkillKey; label: string }> = [
  { key: 'cooking', label: 'Cooking' },
  { key: 'logic', label: 'Logic' },
  { key: 'creativity', label: 'Creativity' },
  { key: 'charisma', label: 'Charisma' },
  { key: 'fitness', label: 'Fitness' },
];

export const SKIN_TONES = [
  '#f9dcc4',
  '#f3c6a5',
  '#e0a378',
  '#c68652',
  '#8d5524',
  '#5c3818',
];

export const HAIR_COLORS = [
  '#221c1a',
  '#5a3825',
  '#9c5a2b',
  '#d8a24a',
  '#b83b2a',
  '#38bdf8',
];

export const OUTFIT_COLORS = [
  '#2563eb',
  '#10b981',
  '#e11d48',
  '#d97706',
  '#0891b2',
  '#475569',
  '#65a30d',
  '#f43f5e',
];

export const WALL_SWATCHES = [
  { id: '#f5efe6', name: 'Warm Cream' },
  { id: '#dbe7dc', name: 'Sage Plaster' },
  { id: '#d8e6f3', name: 'Sky Wainscot' },
  { id: '#ead3c1', name: 'Terracotta' },
  { id: '#e2e8f0', name: 'Modern Slate' },
  { id: '#f3dce0', name: 'Rose Clay' },
];

export const FLOOR_CATALOG: Array<{
  type: FloorType;
  name: string;
  price: number;
  buildable: boolean;
  topColor: string;
  accentColor: string;
}> = [
  { type: 'wood', name: 'Honey Oak Plank', price: 14, buildable: true, topColor: '#c9935b', accentColor: '#b37d46' },
  { type: 'kitchenTile', name: 'Bistro Checker Tile', price: 16, buildable: true, topColor: '#e9ecef', accentColor: '#cbd5e1' },
  { type: 'bathTile', name: 'Seafoam Spa Tile', price: 16, buildable: true, topColor: '#bce3df', accentColor: '#99cfc9' },
  { type: 'carpet', name: 'Cozy Oat Carpet', price: 15, buildable: true, topColor: '#dfd3c3', accentColor: '#d0c2af' },
  { type: 'patioStone', name: 'Sunstone Patio', price: 12, buildable: true, topColor: '#b8afa6', accentColor: '#9e948b' },
  { type: 'grass', name: 'Lush Meadow Lawn', price: 5, buildable: true, topColor: '#5cb85c', accentColor: '#4ea64e' },
  { type: 'sidewalk', name: 'Sidewalk', price: 0, buildable: false, topColor: '#cbd5e1', accentColor: '#b6c2d1' },
  { type: 'road', name: 'Street', price: 0, buildable: false, topColor: '#475569', accentColor: '#334155' },
];

export const CATALOG: CatalogItem[] = [
  // COMFORT & SLEEP
  {
    id: 'bed_single',
    name: 'Cozy Pine Single Bed',
    category: 'comfort',
    price: 380,
    width: 1,
    depth: 2,
    summary: 'Dependable wood-frame bed for a restful night.',
    statBadges: ['Energy +++'],
    interactions: [
      {
        id: 'sleep',
        label: 'Sleep Until Rested',
        durationMinutes: 210,
        pose: 'sleeping',
        needDeltas: { energy: 88, fun: 6 },
        moodlet: { id: 'well_rested', title: 'Well Rested', emotion: 'Energized', bonus: 12, durationMinutes: 240 },
        bubble: 'energy',
      },
      {
        id: 'nap',
        label: 'Power Nap',
        durationMinutes: 65,
        pose: 'sleeping',
        needDeltas: { energy: 34 },
        bubble: 'energy',
      },
    ],
  },
  {
    id: 'bed_royal',
    name: 'DreamCloud Double Bed',
    category: 'comfort',
    price: 850,
    width: 2,
    depth: 2,
    summary: 'Luxury quilted mattress that restores Energy rapidly.',
    statBadges: ['Energy ++++', '+Happy'],
    interactions: [
      {
        id: 'sleep',
        label: 'Deep Luxury Sleep',
        durationMinutes: 175,
        pose: 'sleeping',
        needDeltas: { energy: 100, fun: 12 },
        moodlet: { id: 'luxury_sleep', title: 'Cloud Nine Sleep', emotion: 'Happy', bonus: 18, durationMinutes: 300 },
        bubble: 'energy',
      },
      {
        id: 'nap',
        label: 'Cozy Catnap',
        durationMinutes: 55,
        pose: 'sleeping',
        needDeltas: { energy: 42 },
        bubble: 'energy',
      },
    ],
  },
  {
    id: 'sofa_plush',
    name: 'Sunbeam Plush Sofa',
    category: 'comfort',
    price: 420,
    width: 2,
    depth: 1,
    summary: 'Soft cushions ideal for lounging, chatting, or sofa naps.',
    statBadges: ['Energy +', 'Fun +'],
    interactions: [
      {
        id: 'lounge',
        label: 'Lounge & Unwind',
        durationMinutes: 40,
        pose: 'sitting',
        needDeltas: { energy: 14, fun: 18 },
        bubble: 'fun',
      },
      {
        id: 'sofa_nap',
        label: 'Sofa Nap',
        durationMinutes: 65,
        pose: 'sleeping',
        needDeltas: { energy: 30 },
        bubble: 'energy',
      },
    ],
  },
  {
    id: 'armchair_mod',
    name: 'Harbor Accent Armchair',
    category: 'comfort',
    price: 210,
    width: 1,
    depth: 1,
    summary: 'Tailored armchair for reading or relaxing.',
    statBadges: ['Comfort ++'],
    interactions: [
      {
        id: 'sit_relax',
        label: 'Sit & Daydream',
        durationMinutes: 30,
        pose: 'sitting',
        needDeltas: { energy: 10, fun: 12 },
        bubble: 'idea',
      },
    ],
  },
  {
    id: 'chair_dining',
    name: 'Oak Bistro Chair',
    category: 'comfort',
    price: 95,
    width: 1,
    depth: 1,
    summary: 'Classic dining chair that pairs nicely with any table.',
    statBadges: ['Comfort +'],
    interactions: [
      {
        id: 'sit',
        label: 'Take a Seat',
        durationMinutes: 25,
        pose: 'sitting',
        needDeltas: { energy: 8, fun: 6 },
      },
    ],
  },

  // KITCHEN & DINING
  {
    id: 'fridge_retro',
    name: 'MintChiller Retro Fridge',
    category: 'kitchen',
    price: 520,
    width: 1,
    depth: 1,
    summary: 'Stocked with crisp snacks, fruit bowls, and cold drinks.',
    statBadges: ['Hunger ++'],
    interactions: [
      {
        id: 'quick_snack',
        label: 'Have Quick Snack (§5)',
        durationMinutes: 28,
        pose: 'eating',
        cost: 5,
        needDeltas: { hunger: 42, fun: 5 },
        bubble: 'hunger',
      },
      {
        id: 'fresh_salad',
        label: 'Make Garden Salad (§9)',
        durationMinutes: 38,
        pose: 'eating',
        cost: 9,
        needDeltas: { hunger: 62, hygiene: -2 },
        skillGain: { skill: 'cooking', amount: 0.22 },
        bubble: 'hunger',
      },
    ],
  },
  {
    id: 'stove_chef',
    name: 'HearthPro Copper Stove',
    category: 'kitchen',
    price: 640,
    width: 1,
    depth: 1,
    summary: 'Cook hearty hot meals and gourmet feasts while mastering Cooking.',
    statBadges: ['Hunger ++++', '+Cooking'],
    interactions: [
      {
        id: 'cook_meal',
        label: 'Cook Home Meal (§12)',
        durationMinutes: 52,
        pose: 'cooking',
        cost: 12,
        needDeltas: { hunger: 82, fun: 10 },
        skillGain: { skill: 'cooking', amount: 0.42 },
        moodlet: { id: 'tasty_meal', title: 'Home-Cooked Meal', emotion: 'Happy', bonus: 14, durationMinutes: 210 },
        bubble: 'hunger',
      },
      {
        id: 'cook_gourmet',
        label: 'Cook Gourmet Feast (§25)',
        durationMinutes: 68,
        pose: 'cooking',
        cost: 25,
        needDeltas: { hunger: 100, fun: 18 },
        skillGain: { skill: 'cooking', amount: 0.65 },
        moodlet: { id: 'gourmet_feast', title: 'Chef’s Masterpiece', emotion: 'Inspired', bonus: 20, durationMinutes: 260 },
        bubble: 'star',
      },
    ],
  },
  {
    id: 'coffee_bar',
    name: 'SunRoast Espresso Machine',
    category: 'kitchen',
    price: 260,
    width: 1,
    depth: 1,
    summary: 'Brews rich espresso for an instant Energy & Focus lift.',
    statBadges: ['Energy ++', '+Energized'],
    interactions: [
      {
        id: 'drink_espresso',
        label: 'Drink Espresso (§4)',
        durationMinutes: 20,
        pose: 'eating',
        cost: 4,
        needDeltas: { energy: 32, bladder: -14, hunger: 8 },
        moodlet: { id: 'espresso_buzz', title: 'Espresso Boost', emotion: 'Energized', bonus: 14, durationMinutes: 160 },
        bubble: 'energy',
      },
    ],
  },
  {
    id: 'table_dining',
    name: 'Warm Oak Dining Table',
    category: 'kitchen',
    price: 240,
    width: 2,
    depth: 1,
    summary: 'Gather around for meals, homework, or morning coffee.',
    statBadges: ['Room Decor +'],
    interactions: [
      {
        id: 'tidy_table',
        label: 'Wipe Down Table',
        durationMinutes: 18,
        pose: 'cooking',
        needDeltas: { hygiene: 8, fun: 4 },
      },
    ],
  },
  {
    id: 'counter_sink',
    name: ' Farmhouse Kitchen Sink',
    category: 'kitchen',
    price: 220,
    width: 1,
    depth: 1,
    summary: 'Wash hands or rinse dishes to stay neat and fresh.',
    statBadges: ['Hygiene +'],
    interactions: [
      {
        id: 'wash_hands',
        label: 'Wash Hands',
        durationMinutes: 16,
        pose: 'cooking',
        needDeltas: { hygiene: 28 },
        bubble: 'hygiene',
      },
    ],
  },

  // PLUMBING & HYGIENE
  {
    id: 'toilet_porcelain',
    name: 'SparkleFlush Toilet',
    category: 'plumbing',
    price: 300,
    width: 1,
    depth: 1,
    summary: 'Essential bathroom fixture for urgent Bladder relief.',
    statBadges: ['Bladder ++++'],
    interactions: [
      {
        id: 'use_toilet',
        label: 'Use Toilet',
        durationMinutes: 22,
        pose: 'using_toilet',
        needDeltas: { bladder: 100, hygiene: -5 },
        bubble: 'bladder',
      },
    ],
  },
  {
    id: 'shower_glass',
    name: 'RainSpa Glass Shower',
    category: 'plumbing',
    price: 460,
    width: 1,
    depth: 1,
    summary: 'Steamy rainfall shower that restores full Hygiene quickly.',
    statBadges: ['Hygiene ++++', '+Energized'],
    interactions: [
      {
        id: 'take_shower',
        label: 'Take Hot Shower',
        durationMinutes: 35,
        pose: 'showering',
        needDeltas: { hygiene: 95, energy: 6 },
        moodlet: { id: 'squeaky_clean', title: 'Squeaky Clean', emotion: 'Happy', bonus: 12, durationMinutes: 200 },
        bubble: 'hygiene',
      },
      {
        id: 'brisk_shower',
        label: 'Brisk Energizing Shower',
        durationMinutes: 30,
        pose: 'showering',
        needDeltas: { hygiene: 90, energy: 12 },
        moodlet: { id: 'brisk_shower', title: 'Refreshed & Ready', emotion: 'Energized', bonus: 15, durationMinutes: 180 },
        bubble: 'hygiene',
      },
    ],
  },
  {
    id: 'tub_bubble',
    name: 'Clawfoot Bubble Bathtub',
    category: 'plumbing',
    price: 680,
    width: 2,
    depth: 1,
    summary: 'Luxurious tub for relaxing lavender bubble baths.',
    statBadges: ['Hygiene ++++', 'Fun ++'],
    interactions: [
      {
        id: 'bubble_bath',
        label: 'Take Bubble Bath',
        durationMinutes: 52,
        pose: 'showering',
        needDeltas: { hygiene: 100, fun: 32, energy: 14 },
        moodlet: { id: 'bubble_bliss', title: 'Bubble Bath Bliss', emotion: 'Playful', bonus: 16, durationMinutes: 240 },
        bubble: 'hygiene',
      },
    ],
  },
  {
    id: 'vanity_mirror',
    name: 'Spotlight Vanity & Mirror',
    category: 'plumbing',
    price: 290,
    width: 1,
    depth: 1,
    summary: 'Brush teeth, pep-talk yourself, and level up Charisma.',
    statBadges: ['Hygiene ++', '+Charisma'],
    interactions: [
      {
        id: 'practice_speech',
        label: 'Practice Speech',
        durationMinutes: 45,
        pose: 'chatting',
        needDeltas: { fun: 14, social: 10 },
        skillGain: { skill: 'charisma', amount: 0.48 },
        moodlet: { id: 'pep_talk', title: 'Mirror Pep Talk', emotion: 'Confident', bonus: 14, durationMinutes: 180 },
        bubble: 'chat',
      },
      {
        id: 'brush_teeth',
        label: 'Brush Teeth & Freshen Up',
        durationMinutes: 18,
        pose: 'cooking',
        needDeltas: { hygiene: 34 },
        bubble: 'hygiene',
      },
    ],
  },

  // ACTIVITIES & SKILLS
  {
    id: 'tv_wide',
    name: 'CineGlow Widescreen TV',
    category: 'activities',
    price: 590,
    width: 2,
    depth: 1,
    lightRadius: 2.5,
    summary: 'Watch comedy marathons or educational cooking broadcasts.',
    statBadges: ['Fun +++', '+Cooking'],
    interactions: [
      {
        id: 'watch_comedy',
        label: 'Watch Comedy Channel',
        durationMinutes: 42,
        pose: 'sitting',
        needDeltas: { fun: 48, energy: -4 },
        moodlet: { id: 'funny_show', title: 'Hilarious Sitcom', emotion: 'Playful', bonus: 12, durationMinutes: 160 },
        bubble: 'fun',
      },
      {
        id: 'watch_cooking',
        label: 'Watch Gourmet Channel',
        durationMinutes: 45,
        pose: 'sitting',
        needDeltas: { fun: 34 },
        skillGain: { skill: 'cooking', amount: 0.35 },
        bubble: 'star',
      },
    ],
  },
  {
    id: 'pc_desk',
    name: 'PixelStudio Computer Desk',
    category: 'activities',
    price: 720,
    width: 1,
    depth: 1,
    lightRadius: 2.2,
    summary: 'Play games, code apps for Simoleons, or log a remote shift.',
    statBadges: ['Fun +++', '+Logic', '+§'],
    interactions: [
      {
        id: 'play_games',
        label: 'Play Video Games',
        durationMinutes: 45,
        pose: 'typing',
        needDeltas: { fun: 55, energy: -6 },
        bubble: 'fun',
      },
      {
        id: 'practice_coding',
        label: 'Code & Earn Freelance (§55)',
        durationMinutes: 55,
        pose: 'typing',
        needDeltas: { fun: 16, energy: -10 },
        skillGain: { skill: 'logic', amount: 0.52 },
        bubble: 'simoleon',
      },
    ],
  },
  {
    id: 'bookshelf_oak',
    name: 'Heritage Oak Bookshelf',
    category: 'activities',
    price: 340,
    width: 1,
    depth: 1,
    summary: 'Filled with cozy novels, recipe collections, and logic books.',
    statBadges: ['Fun ++', '+Skills'],
    interactions: [
      {
        id: 'read_novel',
        label: 'Read Adventure Novel',
        durationMinutes: 40,
        pose: 'sitting',
        needDeltas: { fun: 40 },
        moodlet: { id: 'great_story', title: 'Lost in a Good Book', emotion: 'Inspired', bonus: 12, durationMinutes: 180 },
        bubble: 'idea',
      },
      {
        id: 'study_logic',
        label: 'Study Logic & Puzzles',
        durationMinutes: 48,
        pose: 'sitting',
        needDeltas: { fun: 18 },
        skillGain: { skill: 'logic', amount: 0.45 },
        bubble: 'idea',
      },
      {
        id: 'study_cooking',
        label: 'Read Chef Recipes',
        durationMinutes: 45,
        pose: 'sitting',
        needDeltas: { fun: 18 },
        skillGain: { skill: 'cooking', amount: 0.42 },
        bubble: 'hunger',
      },
    ],
  },
  {
    id: 'easel_art',
    name: 'Sunlit Studio Art Easel',
    category: 'activities',
    price: 390,
    width: 1,
    depth: 1,
    summary: 'Paint original canvases and sell finished artwork for Simoleons!',
    statBadges: ['+Creativity', 'Sell Art +§'],
    interactions: [
      {
        id: 'paint_canvas',
        label: 'Paint Masterpiece (§15)',
        durationMinutes: 58,
        pose: 'painting',
        cost: 15,
        needDeltas: { fun: 38, energy: -8 },
        skillGain: { skill: 'creativity', amount: 0.58 },
        moodlet: { id: 'creative_spark', title: 'Creative Flow', emotion: 'Inspired', bonus: 16, durationMinutes: 220 },
        bubble: 'paint',
      },
    ],
  },
  {
    id: 'guitar_stand',
    name: 'Golden Maple Acoustic Guitar',
    category: 'activities',
    price: 450,
    width: 1,
    depth: 1,
    summary: 'Strum cozy acoustic melodies and earn performance tips.',
    statBadges: ['Fun +++', '+Creativity'],
    interactions: [
      {
        id: 'strum_guitar',
        label: 'Practice Acoustic Songs',
        durationMinutes: 46,
        pose: 'playing_guitar',
        needDeltas: { fun: 46, social: 8 },
        skillGain: { skill: 'creativity', amount: 0.5 },
        moodlet: { id: 'sweet_melody', title: 'Acoustic Jam', emotion: 'Inspired', bonus: 14, durationMinutes: 180 },
        bubble: 'music',
      },
      {
        id: 'play_tips',
        label: 'Play Song for Tips (+§)',
        durationMinutes: 52,
        pose: 'playing_guitar',
        needDeltas: { fun: 36, energy: -8 },
        skillGain: { skill: 'creativity', amount: 0.45 },
        bubble: 'simoleon',
      },
    ],
  },
  {
    id: 'chess_table',
    name: 'Parkview Chess Table',
    category: 'activities',
    price: 320,
    width: 1,
    depth: 1,
    summary: 'Sharpen tactical Logic while enjoying a timeless board game.',
    statBadges: ['Fun ++', '+Logic'],
    interactions: [
      {
        id: 'play_chess',
        label: 'Practice Chess Tactics',
        durationMinutes: 48,
        pose: 'sitting',
        needDeltas: { fun: 36 },
        skillGain: { skill: 'logic', amount: 0.52 },
        moodlet: { id: 'checkmate', title: 'Sharp Strategist', emotion: 'Confident', bonus: 12, durationMinutes: 180 },
        bubble: 'idea',
      },
    ],
  },
  {
    id: 'treadmill_pro',
    name: 'AeroStride Treadmill',
    category: 'activities',
    price: 620,
    width: 1,
    depth: 2,
    summary: 'Boost Fitness and stamina with cardio runs.',
    statBadges: ['+Fitness', '+Energized'],
    interactions: [
      {
        id: 'workout_run',
        label: 'Cardio Jog',
        durationMinutes: 48,
        pose: 'working_out',
        needDeltas: { fun: 26, energy: -18, hygiene: -20 },
        skillGain: { skill: 'fitness', amount: 0.58 },
        moodlet: { id: 'runners_high', title: 'Runner’s Glow', emotion: 'Energized', bonus: 16, durationMinutes: 220 },
        bubble: 'star',
      },
    ],
  },

  // DECOR, LIGHTING & DOORS
  {
    id: 'lamp_floor',
    name: 'Amber Halo Floor Lamp',
    category: 'decor',
    price: 140,
    width: 1,
    depth: 1,
    lightRadius: 3.6,
    summary: 'Bathes nearby rooms in warm golden light after sunset.',
    statBadges: ['Warm Light'],
    interactions: [
      {
        id: 'enjoy_glow',
        label: 'Bask in Warm Light',
        durationMinutes: 14,
        pose: 'idle',
        needDeltas: { fun: 8 },
      },
    ],
  },
  {
    id: 'plant_monstera',
    name: 'Lush Monstera Planter',
    category: 'decor',
    price: 120,
    width: 1,
    depth: 1,
    summary: 'Brings vibrant botanical life to any corner.',
    statBadges: ['+Happy Decor'],
    interactions: [
      {
        id: 'admire_plant',
        label: 'Water & Admire Plant',
        durationMinutes: 18,
        pose: 'cooking',
        needDeltas: { fun: 14 },
        moodlet: { id: 'green_thumb', title: 'Botanical Calm', emotion: 'Happy', bonus: 10, durationMinutes: 160 },
        bubble: 'heart',
      },
    ],
  },
  {
    id: 'rug_cozy',
    name: 'Sunburst Woven Rug',
    category: 'decor',
    price: 160,
    width: 2,
    depth: 2,
    walkable: true,
    summary: 'Soft woven area rug Sims can walk and place chairs across.',
    statBadges: ['Walkable Rug'],
    interactions: [],
  },
  {
    id: 'door_front',
    name: 'Craftsman Arch Door',
    category: 'build',
    price: 150,
    width: 1,
    depth: 1,
    walkable: true,
    isDoor: true,
    summary: 'Place on a wall tile so Sims pass freely between rooms and outdoors.',
    statBadges: ['Room Passage'],
    interactions: [],
  },
  {
    id: 'mailbox_lot',
    name: 'Neighborhood Mailbox',
    category: 'decor',
    price: 90,
    width: 1,
    depth: 1,
    summary: 'Check household mail and pay daily utility bills.',
    statBadges: ['Household Mail'],
    interactions: [
      {
        id: 'check_mail',
        label: 'Check Mail & Pay Bills',
        durationMinutes: 16,
        pose: 'cooking',
        needDeltas: { fun: 5 },
        bubble: 'simoleon',
      },
    ],
  },
];

export const CATALOG_BY_ID: Record<string, CatalogItem> = Object.fromEntries(
  CATALOG.map((item) => [item.id, item])
);

export function getRotatedFootprint(
  item: CatalogItem,
  rotation: 0 | 1 | 2 | 3
): { w: number; d: number } {
  if (rotation % 2 === 0) {
    return { w: item.width, d: item.depth };
  }
  return { w: item.depth, d: item.width };
}
