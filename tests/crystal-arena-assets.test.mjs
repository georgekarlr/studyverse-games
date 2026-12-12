import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {readGlb,sourceModules,bake,packAssets} from '../tools/crystal-arena-asset-core.mjs';
import {verifyCrystalAssets} from '../tools/crystal-arena-checks.mjs';
import {OBJECTS,PACKAGES,MAX_WAVE} from '../standard-study-games/crystal-arena-3d/src/rendering/asset-manifest.js';
import {decodeObject} from '../standard-study-games/crystal-arena-3d/src/rendering/composite-format.js';
import {samplePalette,sampleTransfer} from '../standard-study-games/crystal-arena-3d/src/rendering/animation-playback.js';
import {createArenaLayout} from '../standard-study-games/crystal-arena-3d/src/gameplay/arena-layout.js';
import {towerPosition} from '../standard-study-games/crystal-arena-3d/src/gameplay/arena-hazards.js';
import {createTemple,createAssetPresentation} from '../standard-study-games/crystal-arena-3d/src/rendering/asset-scene.js';
import {createCrystalPresentation} from '../standard-study-games/crystal-arena-3d/src/rendering/crystal-visuals.js';
import {interpolateView} from '../standard-study-games/crystal-arena-3d/src/rendering/presentation-clock.js';
const root='standard-study-games/crystal-arena-3d/',source='c50601a68b5f0aca7097e0d9b7fd445b43eca621';
test('complete object packages regenerate exactly and support every question size',()=>{
 const read=p=>execFileSync('git',['show',source+':'+root+p],{maxBuffer:32*1024*1024});
 const regenerated=packAssets(bake({...readGlb(Uint8Array.from(read('assets/crystal-base.glb'))),...readGlb(Uint8Array.from(read('assets/crystal-detail.glb')))},sourceModules(p=>read(p).toString('utf8'))));
 assert.deepEqual(regenerated.manifest,OBJECTS);assert.deepEqual(regenerated.packages,PACKAGES);assert.equal(regenerated.maxWave,MAX_WAVE);
 const pages={};for(const [p,bytes] of Object.entries(regenerated.files)){const stored=readFileSync(root+p);assert.ok(stored.equals(Buffer.from(bytes)));pages[p]=Uint8Array.from(stored);}
 const result=verifyCrystalAssets({objects:OBJECTS,packages:PACKAGES,pages,decodeObject,samplePalette,sampleTransfer,createArenaLayout,towerPosition,createTemple,createAssetPresentation,createCrystalPresentation,interpolateView});
 assert.equal(result.logicalPackages,30);assert.equal(result.variants,66);assert.equal(result.cases,198);assert.equal(result.maxGolems,100);
});
