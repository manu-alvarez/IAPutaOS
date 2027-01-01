import {test} from 'node:test';import assert from 'node:assert/strict';
import {isOwnKey,readTextAttachment,attachToDraft,fitPublicDraft} from './resource-connections.mjs';
const file=(name,text)=>{const a=new TextEncoder().encode(text);return {name,size:a.byteLength,arrayBuffer:async()=>a.buffer}};
test('clave propia sólo formato; no red ni persistencia',()=>{assert.equal(isOwnKey('sk-or-v1-'+ 'a'.repeat(30)),true);assert.equal(isOwnKey('other'),false)});
test('adjunto UTF8 local y revisión explícita',async()=>{const a=await readTextAttachment(file('datos.csv','producto,precio\nA,10'));assert.equal(a.name,'datos.csv');assert.match(attachToDraft('Revisa',a),/A,10/);});
test('rechaza binarios, PDF y exceso de presupuesto',async()=>{await assert.rejects(readTextAttachment(file('file.pdf','pdf')));await assert.rejects(readTextAttachment(file('file.txt','\x00')));await assert.rejects(readTextAttachment(file('file.txt','a'.repeat(6001))));assert.throws(()=>attachToDraft('a'.repeat(5999),{name:'a.txt',text:'Hola'}));});
test('preserva borrador íntegro, descarta historial si no cabe',()=>{const p='é'.repeat(3000);assert.equal(fitPublicDraft(p,'a'),p);assert.match(fitPublicDraft('hola','anterior'),/anterior/);assert.throws(()=>fitPublicDraft('é'.repeat(3001),'a'));});

import {chooseAutomaticRoute} from './resource-connections.mjs';
test('single pre-dispatch route: strict Gateway, public Free, own Free, unavailable',()=>{const key='sk-or-v1-'+ 'a'.repeat(30);assert.equal(chooseAutomaticRoute({ownerAvailable:true,publicAvailable:true,ownKey:key}),'owner');assert.equal(chooseAutomaticRoute({publicAvailable:true,ownKey:key}),'public');assert.equal(chooseAutomaticRoute({ownKey:key}),'none');assert.equal(chooseAutomaticRoute({ownKey:key,preferOwn:true}),'own');assert.equal(chooseAutomaticRoute({ownKey:'invalid'}),'none');});
