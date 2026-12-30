import test from 'node:test';
import assert from 'node:assert/strict';
import {course,chapters,pathway,nextLesson,progress} from '../dist/course.mjs';
import {activities,extensions,rooms} from '../dist/course-links.mjs';
import {patterns} from '../dist/rhythm.mjs';
import {lessons as changes} from '../dist/changes.mjs';
import {riffs} from '../dist/riffs.mjs';
import {techniques} from '../dist/techniques.mjs';
import {lessons as phrases} from '../dist/phrases.mjs';
import {levels} from '../dist/jam.mjs';

test('existing course bookmarks survive and continue into the new practice rooms',()=>{
  const done=course.map(l=>l.id);
  assert.deepEqual(progress({current:'invent',done},pathway),{index:11,done});
  assert.equal(nextLesson(11,done,pathway),12);
  assert.equal(progress({current:'piece',done:['piece','open','old']},pathway).index,26);
  assert.deepEqual(progress({current:'piece',done:['piece','open','old']},pathway).done,['open','piece']);
  assert.equal(nextLesson(26,['piece','open'],pathway),1);
});

test('each chapter has three distinct activities and each room exists in the catalog',()=>{
  assert.equal(chapters.length,9);
  assert.equal(pathway.length,chapters.length*3);
  assert.equal(new Set(pathway.map(l=>l.id)).size,pathway.length);
  assert.deepEqual([...new Set(activities.map(l=>l.task.page))],Object.keys(rooms));
  assert.equal(extensions.invent.page,'jam');
  assert.equal(levels[extensions.invent.choice],'五声即兴');
});

test('course presets target the matching exercise in each live room',()=>{
  const picks=page=>activities.filter(l=>l.task.page===page).map(l=>l.task.choice);
  assert.deepEqual(picks('rhythm').map(id=>patterns.find(p=>p.id===id).name),['八分音符','休止符','重音']);
  assert.deepEqual(picks('changes').map(i=>changes[i].name),['加减一指','保留手指','强力和弦']);
  assert.deepEqual(picks('riffs').map(i=>riffs[i].pieces[0].name),['第一脚油门','三弦齐响','松紧交替']);
  assert.deepEqual(picks('techniques').map(i=>techniques.filter(t=>t.group===0)[i].name),['击弦','勾弦','滑音']);
  assert.deepEqual(picks('phrases').map(i=>phrases[i].pieces[0].name),['一问一答']);
  assert.deepEqual(picks('jam').map(i=>levels[i]),['两音对答']);
});
