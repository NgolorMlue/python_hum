import assert from 'node:assert/strict';
import test from 'node:test';
import { FarmRenderer3D } from '../game/farmRenderer3D.js';

test('print scene shows only farmer and merchant, then restores the farm', () => {
  const merchant = { position: { x: 0 }, scale: { setScalar() {} }, visible: true };
  const stall = { visible: true };
  const groups = Array.from({ length: 7 }, () => ({ visible: true }));
  const view = Object.create(FarmRenderer3D.prototype);
  [view.worldGroup, view.tilesGroup, view.campGroup, view.megaGroup,
    view.particleGroup, view.rippleGroup, view.cloudsGroup] = groups;
  view.marketGroup = { children: [stall, merchant] };
  view.merchantNpc = merchant;
  view.farmerMesh = { position: { x: 0 } };
  view.hoverMesh = { visible: true };
  view.controls = {
    enabled: true, minDistance: 6,
    target: { set() {} }, update() {},
  };
  view.camera = { position: { set() {} } };
  view.scene = { background: { set() {} } };
  view.tileToWorld = () => ({ wx: 0, wz: 0 });
  view.setAvatar = (avatar) => { view.avatar = avatar; };
  view.resetCamera = () => { view.cameraReset = true; };
  view.conversationMode = false;

  view.setConversationMode(true);
  assert.equal(view.avatar, 'human');
  assert.ok(groups.every((group) => !group.visible));
  assert.equal(stall.visible, false);
  assert.equal(merchant.visible, true);
  assert.equal(view.controls.enabled, false);
  assert.equal(view.hoverMesh.visible, false);

  view.setConversationMode(false);
  assert.equal(view.avatar, 'ai_farmer');
  assert.ok(groups.every((group) => group.visible));
  assert.equal(stall.visible, true);
  assert.equal(view.controls.enabled, true);
  assert.equal(view.cameraReset, true);
});
