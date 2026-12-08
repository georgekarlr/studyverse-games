import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
test('Boss Arena declares all seven item types, entry and Completion-first requirements',async()=>{
  const m=JSON.parse(await readFile(new URL('../studyverse.game.json',import.meta.url),'utf8'));
  assert.equal(m.game_type,'study_session');assert.equal(m.framework,'vanilla');assert.equal(m.entry_file,'src/main.js');
  assert.deepEqual(m.supported_types,['flashcard','multiple_choice','multiple_select','fill_blank','short_answer','matching','ordering']);
  assert.deepEqual(m.session_requirements,{progressionPolicy:'continuous_only',allowedEncounterModes:['completion','mastery'],defaultEncounterMode:'completion',requiredCheckMode:'after_answering'});
  assert.match(await readFile(new URL('../'+m.entry_file,import.meta.url),'utf8'),/export function renderSession\(/);
  const questions=await readFile(new URL('../src/questions.js',import.meta.url),'utf8');
  assert.doesNotMatch(questions,/el\(['"]form|\.type\s*=\s*['"]submit|addEventListener\(['"]submit/);
});
