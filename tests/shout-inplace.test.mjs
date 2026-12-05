import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { BehaviorEngine } = require('../src/behavior-engine.js');
const configBase = JSON.parse(fs.readFileSync(path.join(root, 'src/config/pet.config.json'), 'utf8'));
const behaviorsBase = JSON.parse(fs.readFileSync(path.join(root, 'src/config/behaviors.json'), 'utf8'));
const manifestBase = JSON.parse(fs.readFileSync(path.join(root, 'src/assets/sprites/manifest.json'), 'utf8'));

function studioFixture(count = 3, { selfId = null, stayInPlace = behaviorsBase.groupShout.stayInPlace } = {}) {
  const config = structuredClone(configBase);
  const manifest = structuredClone(manifestBase);
  const behaviors = structuredClone(behaviorsBase);
  config.characters = Array.from({ length: count }, (_, index) => ({ id: `person-${index + 1}`, displayName: `P${index + 1}`, hueRotate: 0 }));
  manifest.characters = config.characters.map((character) => ({ ...structuredClone(manifestBase.characters[0]), id: character.id }));
  config.selection.userCharacterId = selfId;
  config.selection.prankExcludedCharacterIds = [];
  behaviors.randomDad.enabled = false;
  behaviors.groupShout.stayInPlace = stayInPlace;
  return new BehaviorEngine({
    config,
    behaviors,
    manifest,
    displays: [{ id: 'p', workArea: { x: 0, y: 0, width: 1920, height: 1080 } }],
    random: () => 0.37
  });
}

function roam(engine, seconds = 3) {
  for (let elapsed = 0; elapsed < seconds; elapsed += 1 / 30) engine.update(1 / 30, { x: 960, y: 540 });
}

function playUntilShoutEnds(engine, seconds = 12) {
  for (let elapsed = 0; elapsed < seconds; elapsed += 1 / 30) {
    if (engine.mode !== 'shout') return elapsed;
    engine.update(1 / 30, { x: 960, y: 540 });
  }
  return Number.POSITIVE_INFINITY;
}

test('groupShout ships with in-place shouting enabled by default', () => {
  assert.equal(behaviorsBase.groupShout.stayInPlace, true);
});

for (const [label, trigger, phrase] of [
  ['dad', (engine) => engine.callDad(), behaviorsBase.phrases.dad],
  ['grandpa', (engine) => engine.callGrandpa(), behaviorsBase.phrases.grandpa]
]) {
  test(`${label} shout plays exactly where every character already stands`, () => {
    const engine = studioFixture(3);
    roam(engine);
    const before = engine.pets.map((pet) => ({ id: pet.id, x: pet.x, y: pet.y, direction: pet.direction }));

    const result = trigger(engine);
    assert.equal(result.started, true);
    assert.equal(engine.mode, 'shout');
    assert.equal(engine.snapshot().shoutPhase, 'shouting', 'in-place shouting must skip the gather formation');
    assert.equal(engine.shoutSequence.stayInPlace, true);

    let maxDrift = 0;
    const frames = new Set();
    let phraseSeen = false;
    for (let elapsed = 0; engine.mode === 'shout' && elapsed < 12; elapsed += 1 / 30) {
      const snapshot = engine.update(1 / 30, { x: 960, y: 540 });
      for (const pet of snapshot.pets) {
        const start = before.find((item) => item.id === pet.id);
        maxDrift = Math.max(maxDrift, Math.hypot(pet.x - start.x, pet.y - start.y));
        if (engine.mode === 'shout') {
          assert.equal(pet.action, 'shout');
          assert.equal(pet.direction, start.direction, 'in-place shouting must not turn anybody around');
        }
        if (pet.phrase === phrase) {
          phraseSeen = true;
          frames.add(Math.floor(pet.frame));
        }
      }
    }

    assert.ok(phraseSeen, 'the configured phrase must be shown');
    assert.deepEqual([...frames].sort(), [0, 1, 2], 'all three shout frames must play');
    assert.ok(maxDrift < 0.001, `characters must not move while shouting (drift ${maxDrift})`);
    assert.equal(engine.mode, 'free', 'the shout must release back to free roam');
    assert.equal(engine.snapshot().shoutPhase, null);
    assert.ok(engine.pets.every((pet) => pet.phrase === ''), 'phrases must clear when the shout ends');
  });

  test(`${label} shout keeps the selected user character standing in place too`, () => {
    const engine = studioFixture(3, { selfId: 'person-2' });
    roam(engine);
    const recipient = engine.pets.find((pet) => pet.id === 'person-2');
    const start = { x: recipient.x, y: recipient.y };
    trigger(engine);
    playUntilShoutEnds(engine);
    assert.ok(Math.hypot(recipient.x - start.x, recipient.y - start.y) < 0.001, 'the user character must not be teleported for the shout');
    assert.ok(!recipient.shoutRecipient, 'in-place shouting must not mark a standing recipient');
    assert.notEqual(recipient.action, 'shout', 'the user character is not part of the prank');
  });
}

test('characters walk on naturally after an in-place shout instead of moonwalking frozen', () => {
  const engine = studioFixture(1);
  roam(engine);
  engine.callDad();
  playUntilShoutEnds(engine);
  assert.equal(engine.mode, 'free');
  assert.ok(engine.pets.every((pet) => Math.abs(pet.vx) > 0.5), 'a slow wander speed must resume');
  const before = engine.pets.map((pet) => pet.x);
  roam(engine, 2);
  assert.ok(engine.pets.some((pet, index) => Math.abs(pet.x - before[index]) > 0.5), 'free roam must actually move them');
});

test('re-triggering a shout while one is playing restarts it cleanly and still ends', () => {
  const engine = studioFixture(2);
  engine.callDad();
  roam(engine, 0.4);
  const second = engine.callGrandpa();
  assert.equal(second.started, true);
  assert.equal(engine.mode, 'shout');
  assert.equal(engine.snapshot().shoutPhase, 'shouting');
  assert.ok(Number.isFinite(playUntilShoutEnds(engine)), 'the restarted shout must still finish');
  assert.equal(engine.mode, 'free');
});

test('legacy gathering shout is still available when stayInPlace is switched off', () => {
  const engine = studioFixture(3, { stayInPlace: false });
  const starts = engine.pets.map((pet) => ({ id: pet.id, x: pet.x, y: pet.y }));
  const result = engine.callDad();
  assert.equal(result.started, true);
  assert.equal(engine.snapshot().shoutPhase, 'forming');
  playUntilShoutEnds(engine, 30);
  const moved = engine.pets.map((pet, index) => Math.hypot(pet.x - starts[index].x, pet.y - starts[index].y));
  assert.ok(moved.every((value) => value > 100), 'the legacy mode must still walk everybody into the kneeling row');
});
