import { describe, expect, it } from 'vitest';
import { createStarterGameState } from '../data/starterHome';
import { findApproachPathToObject, findPath } from '../engine/pathfinding';
import {
  computeSimMoodAndEmotion,
  enqueueObjectInteraction,
  enqueueSocialInteraction,
  enqueueWorkShift,
  paintFloorTile,
  placeCatalogObject,
  sellPlacedObject,
  stepSimulation,
  toggleWallAtEdge,
} from '../engine/simulation';
import { decodeSaveBackup, encodeSaveBackup } from '../utils/storage';

describe('Pocket Sims Engine & Pathfinding', () => {
  it('routes Sims smoothly between every room via doors and out to the street', () => {
    const state = createStarterGameState();
    const maya = state.sims[0]; // (5, 7) in Living Room

    // Living Room -> Bedroom (9, 4) through bedroom door (8, 4)
    const pathToBed = findPath(state, maya.x, maya.y, 9, 4);
    expect(pathToBed).not.toBeNull();
    expect(pathToBed!.length).toBeGreaterThan(2);

    // Living Room -> Bathroom (9, 9) through bathroom door (8, 8)
    const pathToBath = findPath(state, maya.x, maya.y, 9, 9);
    expect(pathToBath).not.toBeNull();

    // Living Room -> Sidewalk Carpool (5, 13) through front door (5, 11)
    const pathToStreet = findPath(state, maya.x, maya.y, 5, 13);
    expect(pathToStreet).not.toBeNull();

    // Every interactive appliance in starter home has a reachable approach tile
    const keyIds = ['obj_stove', 'obj_fridge', 'obj_bed_double', 'obj_shower', 'obj_toilet', 'obj_easel', 'obj_treadmill'];
    for (const id of keyIds) {
      const obj = state.objects.find((o) => o.id === id)!;
      const approach = findApproachPathToObject(state, maya.x, maya.y, obj);
      expect(approach, `Expected ${id} to be reachable`).not.toBeNull();
    }
  });

  it('cooks a meal, restores Hunger, levels Cooking XP, and fulfills Whim', () => {
    let state = createStarterGameState();
    state.sims[0].needs.hunger = 40;
    state = enqueueObjectInteraction(state, 'sim_maya', 'obj_stove', 'cook_meal');

    // Run simulation steps until action completes
    for (let i = 0; i < 30; i++) {
      state = stepSimulation(state, 5, false);
    }

    const maya = state.sims.find((s) => s.id === 'sim_maya')!;
    expect(maya.needs.hunger).toBeGreaterThan(80);
    expect(maya.skills.cooking).toBeGreaterThan(1.4);
    expect(state.stats.mealsCooked).toBe(1);
    expect(state.stats.wantsCompleted).toBeGreaterThanOrEqual(1);
    const moodInfo = computeSimMoodAndEmotion(maya);
    expect(moodInfo.moodScore).toBeGreaterThan(70);
  });

  it('builds friendship and social need during Sim-to-Sim interactions', () => {
    let state = createStarterGameState();
    state.sims[0].needs.social = 45;
    state = enqueueSocialInteraction(state, 'sim_maya', 'sim_leo', 'social_joke');

    for (let i = 0; i < 25; i++) {
      state = stepSimulation(state, 5, false);
    }

    const maya = state.sims.find((s) => s.id === 'sim_maya')!;
    expect(maya.relationships.sim_leo.friendship).toBeGreaterThan(55);
    expect(maya.needs.social).toBeGreaterThan(55);
  });

  it('completes a career shift, pays salary, and promotes eligible Sims', () => {
    let state = createStarterGameState();
    state.sims[0].skills.creativity = 3.2; // Exceeds Lv 2 required for rank 2
    state.sims[0].career.performance = 80;
    const beforeCash = state.simoleons;

    state = enqueueWorkShift(state, 'sim_maya');
    for (let i = 0; i < 45; i++) {
      state = stepSimulation(state, 6, false);
    }

    const maya = state.sims.find((s) => s.id === 'sim_maya')!;
    expect(maya.career.level).toBe(2);
    expect(state.simoleons).toBeGreaterThan(beforeCash + 135);
    expect(state.stats.promotionsEarned).toBe(1);
  });

  it('supports Build & Buy placement, selling, floor painting, and walls', () => {
    let state = createStarterGameState();
    const initialCount = state.objects.length;

    const placedRes = placeCatalogObject(state, 'armchair_mod', 6, 8, 0, false);
    expect(placedRes.placed).toBe(true);
    state = placedRes.nextState;
    expect(state.objects.length).toBe(initialCount + 1);

    const newItem = state.objects[state.objects.length - 1];
    state = sellPlacedObject(state, newItem.id, false);
    expect(state.objects.length).toBe(initialCount);

    state = paintFloorTile(state, 1, 1, 'patioStone', false);
    expect(state.floors[1][1]).toBe('patioStone');

    const wallBefore = state.walls.length;
    state = toggleWallAtEdge(state, 3, 12, 'n', 'add', '#dbe7dc', false);
    expect(state.walls.length).toBe(wallBefore + 1);
    state = toggleWallAtEdge(state, 3, 12, 'n', 'remove', '#dbe7dc', false);
    expect(state.walls.length).toBe(wallBefore);
  });

  it('encodes and decodes UTF-8 Base64 save backups cleanly', () => {
    const state = createStarterGameState();
    const code = encodeSaveBackup(state);
    expect(code.length).toBeGreaterThan(100);
    const decoded = decodeSaveBackup(code);
    expect(decoded).not.toBeNull();
    expect(decoded!.sims[0].name).toBe('Maya Lin');
    expect(decoded!.simoleons).toBe(state.simoleons);
  });
});
