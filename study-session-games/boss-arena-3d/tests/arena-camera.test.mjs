import test from 'node:test';
import assert from 'node:assert/strict';
import {createArenaCamera,cameraRelativeMovement,cameraPlacement} from '../src/arena-camera.js';
test('camera settings clamp invalid values, normalize yaw, keep session state',()=>{
 const c=createArenaCamera();c.set({yaw:450,angle:100,distance:10,sensitivity:500,mode:'frame'});
 assert.equal(c.view().yaw,90);assert.equal(c.view().angle,65);assert.equal(c.view().distance,75);assert.equal(c.view().sensitivity,175);assert.equal(c.view().mode,'frame');
 c.set({angle:NaN,distance:Infinity,mode:'invalid'});assert.equal(c.view().angle,65);assert.equal(c.view().distance,75);assert.equal(c.view().mode,'frame');
 const copy=c.view();copy.yaw=0;assert.equal(c.view().yaw,90);
 c.set({yaw:0,sensitivity:50});c.rotate(90);assert.equal(c.view().yaw,45);
});
test('movement uses rendered yaw and camera frames both characters independently of orientation',()=>{
 const c=createArenaCamera();c.set({yaw:90,mode:'frame'});const v=cameraRelativeMovement(0,-1,c.view().orbit);
 assert.ok(Math.abs(v.x+1)<1e-8&&Math.abs(v.z)<1e-8);
 const a={x:0,z:0},b={x:8,z:4};const landscape=cameraPlacement(c.view(),a,b,false),portrait=cameraPlacement(c.view(),a,b,true);
 assert.deepEqual(landscape.target,{x:4,z:2});assert.deepEqual(portrait.target,landscape.target);assert.ok(portrait.eye[0]>landscape.eye[0]);
 c.set({mode:'free'});assert.deepEqual(cameraPlacement(c.view(),a,b,false).target,a);assert.equal(c.view().yaw,90);
});
