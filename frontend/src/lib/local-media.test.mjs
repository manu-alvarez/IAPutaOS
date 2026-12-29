import test from 'node:test';
import assert from 'node:assert/strict';
import {fitImage,localVoice,safeOwnerBase,supportedImage,modeSwitchAllowed} from './local-media.mjs';
test('image size constrained and invalid types rejected',()=>{assert.deepEqual(fitImage(2048,1024),[1024,512]);assert.deepEqual(fitImage(40,20),[40,20]);assert.throws(()=>fitImage(0,20));assert(supportedImage('image/png'));assert(!supportedImage('image/svg+xml'));});
test('local voice selected only when available',()=>{assert.equal(localVoice([{lang:'es-ES',localService:false},{lang:'en-US',localService:true}]).lang,'en-US');assert.equal(localVoice([{lang:'es-ES',localService:false}]),null);});
test('owner endpoint accepts only same-origin path',()=>{assert.throws(()=>safeOwnerBase('https://host/api'));assert.throws(()=>safeOwnerBase('//host/api'));assert.equal(safeOwnerBase('/private/api/'),'/private/api');});

test('session mode changes allowed only in idle or error states',()=>{for(const state of ['processing','listening','speaking','unknown',null])assert.equal(modeSwitchAllowed(state),false);assert.equal(modeSwitchAllowed('ready'),true);assert.equal(modeSwitchAllowed('error'),true);});
