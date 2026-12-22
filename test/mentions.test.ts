// Names in the project's own texts (D679): a name as it is spelled links by itself, the longest first, whole words only;
// former names too; and the other way round, the texts a thing is named in, with the sentence.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { gregorian } from '../src/core-time/index.ts';
import * as cmd from '../src/domain/commands.ts';
import { mentionsOf, namedIn, namesLike, sentenceAt } from '../src/domain/mentions.ts';

function project() {
  const world = new World();
  cmd.seedProject(world, 'Names');
  const who = (type_id: string, name: string) => cmd.createEntity(world, { type_id, name }).result;
  const kiev = who('settlement', 'Kiev'), batu = who('character', 'Batu'), khan = who('character', 'Batu Khan'), empire = who('polity', 'Mongol Empire'), rus = who('polity', "Rus' principalities");
  const fall = cmd.createEvent(world, { name: 'The fall of Kiev', type_id: 'conquest', start: gregorian.fromCivil({ year: 1240 }) }).result;
  cmd.updateEvent(world, fall, { description: 'Batu Khan storms the city. Kiev burns for days, and the Rus\' principalities pay tribute to the Mongol Empire. Kievan art is lost; Kiev never recovers.' });
  return { world, kiev, batu, khan, empire, rus, fall };
}
const text = (w: World, id: string) => w.get('event', id)!.description;

test('the things named in a text, each once, in their order: the longest name, whole words, as spelled', () => {
  const { world, fall, kiev, khan, rus, empire } = project();
  assert.deepEqual(namedIn(world, text(world, fall)).map((n) => n.id), [khan, kiev, rus, empire]);
  assert.equal(text(world, fall).slice(namedIn(world, text(world, fall))[1].at).slice(0, 4), 'Kiev');
  assert.deepEqual(namedIn(world, 'kiev, KIEV and Kievan lands'), []);
  assert.deepEqual(namedIn(world, '@Kiev, then (Batu).').map((n) => n.name), ['Kiev', 'Batu']);
  assert.deepEqual(namedIn(world, ''), []);
});

test('a former name links to the thing it was the name of; a thing not named yet links nothing', () => {
  const { world, kiev } = project();
  cmd.createEntity(world, { type_id: 'polity', name: 'New country' });
  assert.deepEqual(namedIn(world, 'Sambatas was taken from the New country.', { key: 'main', of: (id) => (id === kiev ? ['Sambatas'] : []) }).map((n) => n.id), [kiev]);
});

test('where a thing is named: in the name of another, and in its text with the sentence', () => {
  const { world, kiev, khan, fall, empire } = project();
  cmd.updateEntity(world, empire, { notes: 'Its western part went to Batu Khan.' });
  const of = mentionsOf(world, kiev);
  assert.equal(of.length, 1);
  assert.equal(of[0].id, fall);
  const at = of[0].in!;
  assert.equal(at.words.slice(at.at, at.at + at.length), 'Kiev');
  assert.equal(at.words, "Kiev burns for days, and the Rus' principalities pay tribute to the Mongol Empire.");
  assert.deepEqual(mentionsOf(world, khan).map((m) => m.kind), ['event', 'entity']);
  // (In a name alone: no sentence.)
  cmd.updateEvent(world, fall, { description: '' });
  assert.deepEqual(mentionsOf(world, kiev), [{ kind: 'event', id: fall, name: 'The fall of Kiev', in: null }]);
});

test('both ways agree: a text names a thing exactly where the text links to it', () => {
  const { world, batu, khan, kiev, fall } = project();
  // ("Batu Khan" in a text is not Batu; and of two with one name the person takes it, not the chapter.)
  assert.ok(!mentionsOf(world, batu).some((m) => m.id === fall));
  const chapter = cmd.createEventGroup(world, 'Batu Khan').result;
  assert.deepEqual(mentionsOf(world, chapter), []);
  assert.deepEqual(mentionsOf(world, khan).map((m) => m.id), [chapter, fall]);
  // A name changed is a link no longer; the texts stay as they were written.
  cmd.updateEntity(world, kiev, { name: 'Kyiv' });
  assert.deepEqual(namedIn(world, text(world, fall)).map((n) => n.name), ['Batu Khan', "Rus' principalities", 'Mongol Empire']);
  // (The name it bore keeps it linked, where the engine tells of it.)
  assert.ok(namedIn(world, text(world, fall), { key: 'main', of: (id) => (id === kiev ? ['Kiev'] : []) }).some((n) => n.id === kiev));
});

test('a name made, changed or gone is seen in every text that has it', () => {
  const { world, fall, kiev } = project();
  assert.equal(mentionsOf(world, kiev).length, 1);
  const art = cmd.createEntity(world, { type_id: 'polity', name: 'Kievan art' }).result;
  assert.deepEqual(mentionsOf(world, art).map((m) => m.id), [fall]);
  cmd.updateEntity(world, art, { name: 'tribute' });
  assert.equal(mentionsOf(world, art)[0].in!.words.includes('pay tribute'), true);
  cmd.deleteEntities(world, [art]);
  assert.ok(!namedIn(world, text(world, fall)).some((n) => n.id === art));
  assert.deepEqual(mentionsOf(world, art), []);
  assert.equal(mentionsOf(world, kiev).length, 1);
});

test('a long sentence is cut round the name, and says so', () => {
  const words = `${'one two three four five six seven eight nine ten '.repeat(6)}Kiev ${'eleven twelve thirteen '.repeat(8)}`, at = words.indexOf('Kiev'), s = sentenceAt(words, at, 4, 100);
  assert.ok(s.words.length <= 104 && s.words.startsWith('…') && s.words.endsWith('…'), s.words);
  assert.equal(s.words.slice(s.at, s.at + 4), 'Kiev');
});

test('names offered after an @: those that begin with it, then those with a word that does; accents and capitals do not matter', () => {
  const { world } = project();
  cmd.createEntity(world, { type_id: 'character', name: 'Ögedei' });
  assert.deepEqual(namesLike(world, 'ki').map((n) => n.name), ['Kiev', 'The fall of Kiev']);
  assert.deepEqual(namesLike(world, 'oge').map((n) => n.name), ['Ögedei']);
  assert.deepEqual(namesLike(world, 'batu k').map((n) => n.name), ['Batu Khan']);
  assert.equal(namesLike(world, 'xyz').length, 0);
  assert.equal(namesLike(world, '', undefined, 3).length, 3);
});
