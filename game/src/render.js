// Emberfall Vale's drawing: the world, the night and its firelight, the HUD
// and the title and game-over screens. Everything is hand-drawn on one canvas;
// nothing here loads a file.
import { BUILDINGS, FONT, PALETTE, VIEW, WORLD } from './config.js';
import { BUILD_CAMPFIRE, BUILD_SHELTER, KIND_BUSH, KIND_ROCK, KIND_TREE } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const lightCanvas = document.createElement('canvas');
lightCanvas.width = VIEW.width;
lightCanvas.height = VIEW.height;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, fraction, fill, label, text) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 6);
  ctx.fill();
  ctx.fillStyle = fill;
  const inner = Math.max(0, Math.min(1, fraction)) * w;
  if (inner > 0) {
    roundRect(ctx, x, y, inner, h, 4);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 8, y + h / 2);
}

function drawGround(ctx, world, camera) {
  const state = world.state;
  ctx.fillStyle = PALETTE.grassDay;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Dry patches and pebbles, fixed to the world.
  for (const patch of state.patches) {
    const sx = patch.x - camera.x;
    const sy = patch.y - camera.y;
    if (sx < -60 || sx > VIEW.width + 60 || sy < -60 || sy > VIEW.height + 60) continue;
    ctx.fillStyle = patch.dry ? PALETTE.grassDry : 'rgba(0, 0, 0, 0.08)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, patch.r, patch.r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // World edge: dark pines fence the vale in (screen space: the world rect
  // shifted by the camera).
  ctx.strokeStyle = PALETTE.pineDark;
  ctx.lineWidth = 26;
  ctx.strokeRect(-camera.x - 13, -camera.y - 13, WORLD.width + 26, WORLD.height + 26);
}

function drawNode(ctx, node, camera, time) {
  const shake = node.shake > 0 ? Math.sin(time * 60) * 3 * node.shake : 0;
  const x = node.x - camera.x + shake;
  const y = node.y - camera.y;
  if (x < -80 || x > VIEW.width + 80 || y < -80 || y > VIEW.height + 80) return;
  const sway = Math.sin(time * 0.8 + node.sway) * 2;
  if (node.kind === KIND_TREE) {
    ctx.fillStyle = PALETTE.trunk;
    ctx.fillRect(x - 5, y - 6, 10, 26);
    ctx.fillStyle = PALETTE.pine;
    for (let tier = 0; tier < 3; tier += 1) {
      const w = 52 - tier * 13;
      const ty = y - 14 - tier * 22;
      ctx.beginPath();
      ctx.moveTo(x - w / 2 + sway * (tier + 1) * 0.3, ty + 22);
      ctx.lineTo(x + sway * (tier + 1) * 0.3, ty - 12);
      ctx.lineTo(x + w / 2 + sway * (tier + 1) * 0.3, ty + 22);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.pineDark;
    ctx.beginPath();
    ctx.moveTo(x - 26 + sway, y + 8);
    ctx.lineTo(x + sway, y - 26);
    ctx.lineTo(x + 26 + sway, y + 8);
    ctx.closePath();
    ctx.fill();
  } else if (node.kind === KIND_ROCK) {
    ctx.fillStyle = PALETTE.rockDark;
    ctx.beginPath();
    ctx.moveTo(x - 26, y + 12);
    ctx.lineTo(x - 18, y - 16);
    ctx.lineTo(x + 8, y - 22);
    ctx.lineTo(x + 26, y - 4);
    ctx.lineTo(x + 18, y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.rock;
    ctx.beginPath();
    ctx.moveTo(x - 18, y + 8);
    ctx.lineTo(x - 12, y - 12);
    ctx.lineTo(x + 8, y - 16);
    ctx.lineTo(x + 18, y - 2);
    ctx.lineTo(x + 10, y + 10);
    ctx.closePath();
    ctx.fill();
  } else if (node.kind === KIND_BUSH) {
    ctx.fillStyle = PALETTE.berryBush;
    ctx.beginPath();
    ctx.arc(x - 14, y + 4, 16, 0, Math.PI * 2);
    ctx.arc(x + 12, y + 2, 18, 0, Math.PI * 2);
    ctx.arc(x, y - 12, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.berry;
    const berries = node.hits;
    const spots = [[-14, -2], [10, -8], [2, 8], [-2, -14], [16, 6]];
    for (let i = 0; i < berries; i += 1) {
      ctx.beginPath();
      ctx.arc(x + spots[i][0], y + spots[i][1], 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Hits left, as small pips under the node.
  if (node.hits < node.maxHits) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    for (let i = 0; i < node.maxHits; i += 1) {
      ctx.beginPath();
      ctx.arc(x - 12 + i * 12, y + 26, 4, 0, Math.PI * 2);
      ctx.fillStyle = i < node.hits ? '#ffd23e' : 'rgba(0, 0, 0, 0.5)';
      ctx.fill();
    }
  }
}

function drawCampfire(ctx, building, camera, time) {
  const x = building.x - camera.x;
  const y = building.y - camera.y;
  const flicker = Math.sin(time * 9 + building.x) * 0.5 + Math.sin(time * 23 + building.y) * 0.5;
  ctx.fillStyle = PALETTE.rock;
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 24, y + Math.sin(a) * 10 + 6, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = PALETTE.trunk;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 14, y + 10);
  ctx.lineTo(x + 14, y + 2);
  ctx.moveTo(x + 14, y + 10);
  ctx.lineTo(x - 14, y + 2);
  ctx.stroke();
  const flameH = 34 + flicker * 5;
  ctx.fillStyle = PALETTE.fireEdge;
  ctx.beginPath();
  ctx.moveTo(x - 13, y + 6);
  ctx.quadraticCurveTo(x - 10, y - flameH * 0.6, x + flicker * 2, y - flameH);
  ctx.quadraticCurveTo(x + 10, y - flameH * 0.6, x + 13, y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.fireMid;
  ctx.beginPath();
  ctx.moveTo(x - 8, y + 6);
  ctx.quadraticCurveTo(x - 6, y - flameH * 0.4, x, y - flameH * 0.62);
  ctx.quadraticCurveTo(x + 6, y - flameH * 0.4, x + 8, y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.fireCore;
  ctx.beginPath();
  ctx.ellipse(x, y - 2, 5, 9 + flicker, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawShelter(ctx, building, camera) {
  const x = building.x - camera.x;
  const y = building.y - camera.y;
  ctx.strokeStyle = PALETTE.shelterPole;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 34, y + 18);
  ctx.lineTo(x, y - 30);
  ctx.lineTo(x + 34, y + 18);
  ctx.stroke();
  ctx.fillStyle = PALETTE.shelterCloth;
  ctx.beginPath();
  ctx.moveTo(x - 38, y + 18);
  ctx.lineTo(x, y - 34);
  ctx.lineTo(x + 38, y + 18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2c2114';
  ctx.beginPath();
  ctx.moveTo(x - 14, y + 18);
  ctx.lineTo(x, y - 8);
  ctx.lineTo(x + 14, y + 18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.beginPath();
  ctx.moveTo(x - 38, y + 18);
  ctx.lineTo(x, y - 34);
  ctx.lineTo(x - 12, y - 6);
  ctx.lineTo(x - 26, y + 18);
  ctx.closePath();
  ctx.fill();
}

function drawWolf(ctx, wolf, camera, time, night) {
  const x = wolf.x - camera.x;
  const y = wolf.y - camera.y;
  if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) return;
  const bob = Math.sin(time * 8 + wolf.x) * 2;
  const body = wolf.flash > 0 ? '#e8e8e8' : PALETTE.wolf;
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(x, y + bob, 24, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head, ears and tail.
  const dir = wolf.x >= camera.x + VIEW.width / 2 ? 1 : -1;
  ctx.beginPath();
  ctx.arc(x + dir * 22, y - 6 + bob, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.wolfDark;
  ctx.beginPath();
  ctx.moveTo(x + dir * 16, y - 14 + bob);
  ctx.lineTo(x + dir * 20, y - 24 + bob);
  ctx.lineTo(x + dir * 26, y - 14 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.wolfDark;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 22, y + bob);
  ctx.quadraticCurveTo(x - 34, y - 8 + bob, x - 30, y - 18 + bob);
  ctx.stroke();
  // Eyes glow at night.
  ctx.fillStyle = night ? PALETTE.wolfEye : '#3a2c1c';
  ctx.beginPath();
  ctx.arc(x + dir * 25, y - 8 + bob, 2.5, 0, Math.PI * 2);
  ctx.fill();
  // Health pips above a hurt wolf.
  if (wolf.hp < 50) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(x - 18, y - 34 + bob, 36, 5);
    ctx.fillStyle = PALETTE.danger;
    ctx.fillRect(x - 18, y - 34 + bob, 36 * (wolf.hp / 50), 5);
  }
}

function drawPlayer(ctx, player, camera, time) {
  const x = player.x - camera.x;
  const y = player.y - camera.y;
  const bob = player.moving ? Math.sin(time * 12) * 3 : Math.sin(time * 2) * 1;
  const hurt = player.hurtTimer > 0 && Math.floor(time * 12) % 2 === 0;
  ctx.save();
  if (hurt) ctx.globalAlpha = 0.45;
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 16, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = PALETTE.playerCloak;
  ctx.beginPath();
  ctx.moveTo(x - 14, y + 14);
  ctx.quadraticCurveTo(x - 16, y - 6 + bob, x, y - 12 + bob);
  ctx.quadraticCurveTo(x + 16, y - 6 + bob, x + 14, y + 14);
  ctx.closePath();
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = PALETTE.playerHood;
  ctx.beginPath();
  ctx.arc(x, y - 14 + bob, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.playerSkin;
  ctx.beginPath();
  ctx.arc(x + player.facing * 4, y - 13 + bob, 6, 0, Math.PI * 2);
  ctx.fill();
  // Axe, raised while swinging.
  const swing = player.swingTimer > 0 ? (1 - player.swingTimer / 0.35) * Math.PI * 0.9 : 0;
  ctx.save();
  ctx.translate(x + player.facing * 12, y + 2 + bob);
  ctx.rotate(player.facing * (-0.6 + swing));
  ctx.strokeStyle = '#6e5439';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(player.facing * 4, -20);
  ctx.stroke();
  ctx.fillStyle = '#c8c8d0';
  ctx.beginPath();
  ctx.moveTo(player.facing * 4, -22);
  ctx.lineTo(player.facing * 14, -16);
  ctx.lineTo(player.facing * 4, -12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawRain(ctx, world, camera) {
  const drops = world.state.rain.drops;
  if (drops.length === 0) return;
  ctx.strokeStyle = 'rgba(180, 200, 230, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const drop of drops) {
    const sx = drop.x - camera.x;
    const sy = drop.y - camera.y;
    if (sx < -20 || sx > VIEW.width + 20 || sy < -20 || sy > VIEW.height + 20) continue;
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - 4, sy + 14);
  }
  ctx.stroke();
}

function drawNight(ctx, world, camera) {
  const state = world.state;
  const night = world.isNight();
  let darkness = 0;
  if (night) darkness = 0.62 + 0.18 * (1 - Math.abs(world.daylight() - 0.5) * 2);
  else darkness = Math.max(0, (world.daylight() - 0.85) / 0.15) * 0.25;
  if (darkness <= 0.01) return;
  const light = lightCanvas.getContext('2d');
  light.clearRect(0, 0, VIEW.width, VIEW.height);
  light.globalCompositeOperation = 'source-over';
  light.fillStyle = `rgba(8, 14, 42, ${darkness})`;
  light.fillRect(0, 0, VIEW.width, VIEW.height);
  light.globalCompositeOperation = 'destination-out';
  const punch = (wx, wy, radius) => {
    const sx = wx - camera.x;
    const sy = wy - camera.y;
    const gradient = light.createRadialGradient(sx, sy, radius * 0.15, sx, sy, radius);
    gradient.addColorStop(0, 'rgba(0, 0, 0, 1)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    light.fillStyle = gradient;
    light.beginPath();
    light.arc(sx, sy, radius, 0, Math.PI * 2);
    light.fill();
  };
  for (const b of state.buildings) {
    if (b.kind === BUILD_CAMPFIRE) punch(b.x, b.y, BUILDINGS.campfire.lightRadius + 40);
  }
  punch(state.player.x, state.player.y, 110);
  ctx.drawImage(lightCanvas, 0, 0);
  // Warm glow pools around each fire, on top of the dark.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const b of state.buildings) {
    if (b.kind !== BUILD_CAMPFIRE) continue;
    const sx = b.x - camera.x;
    const sy = b.y - camera.y;
    const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, BUILDINGS.campfire.lightRadius);
    glow.addColorStop(0, 'rgba(255, 160, 60, 0.30)');
    glow.addColorStop(1, 'rgba(255, 160, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, BUILDINGS.campfire.lightRadius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** After the night veil: a red mark over each wolf, so the danger reads before it arrives. */
function drawThreatMarks(ctx, world, camera, time) {
  const bob = Math.sin(time * 4) * 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 24px ${FONT}`;
  for (const wolf of world.state.wolves) {
    const x = wolf.x - camera.x;
    const y = wolf.y - camera.y;
    if (x < -40 || x > VIEW.width + 40 || y < -40 || y > VIEW.height + 40) continue;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.strokeText('!', x, y - 36 + bob);
    ctx.fillStyle = PALETTE.danger;
    ctx.fillText('!', x, y - 36 + bob);
  }
}

function drawBuildGhost(ctx, world, camera, ui) {
  if (ui.buildMode === null) return;
  const spec = BUILDINGS[ui.buildMode];
  const wx = ui.mouseWorld.x;
  const wy = ui.mouseWorld.y;
  const sx = wx - camera.x;
  const sy = wy - camera.y;
  const afford = world.canAfford(ui.buildMode);
  ctx.save();
  ctx.globalAlpha = 0.75;
  ctx.strokeStyle = afford ? '#ffd23e' : PALETTE.danger;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  if (ui.buildMode === BUILD_CAMPFIRE) {
    ctx.beginPath();
    ctx.arc(sx, sy, BUILDINGS.campfire.lightRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(sx, sy, 24, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(sx - 38, sy + 18);
    ctx.lineTo(sx, sy - 34);
    ctx.lineTo(sx + 38, sy + 18);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx, sy, BUILDINGS.shelter.healRadius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = afford ? PALETTE.text : PALETTE.danger;
  ctx.font = `bold 14px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`Click to raise a ${spec.name} — ${spec.cost.wood} wood, ${spec.cost.stone} stone`, VIEW.width / 2, 44);
}

function drawInventoryIcon(ctx, item, x, y) {
  if (item === 'wood') {
    ctx.fillStyle = '#8a5a2e';
    ctx.fillRect(x - 9, y - 4, 18, 8);
    ctx.fillStyle = '#c98a3d';
    ctx.beginPath();
    ctx.arc(x + 9, y, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (item === 'stone') {
    ctx.fillStyle = PALETTE.rock;
    ctx.beginPath();
    ctx.moveTo(x - 8, y + 6);
    ctx.lineTo(x - 5, y - 7);
    ctx.lineTo(x + 6, y - 6);
    ctx.lineTo(x + 9, y + 5);
    ctx.closePath();
    ctx.fill();
  } else if (item === 'berry') {
    ctx.fillStyle = PALETTE.berry;
    ctx.beginPath();
    ctx.arc(x - 4, y + 2, 5, 0, Math.PI * 2);
    ctx.arc(x + 5, y - 2, 5, 0, Math.PI * 2);
    ctx.arc(x + 1, y + 6, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3f7a34';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - 4);
    ctx.lineTo(x + 3, y - 9);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#a8542e';
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 9, 6, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2ecd8';
    ctx.beginPath();
    ctx.arc(x + 8, y - 5, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHud(ctx, world, ui) {
  const state = world.state;
  const player = state.player;
  // Top-left: health and hunger.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 12, 12, 300, 64, 10);
  ctx.fill();
  bar(ctx, 24, 22, 276, 16, player.health / 100, PALETTE.health, '♥ Health', `${Math.ceil(player.health)}`);
  bar(ctx, 24, 46, 276, 16, player.hunger / 100, PALETTE.hunger, '◐ Hunger', `${Math.ceil(player.hunger)}`);

  // Top-centre: day and the sun/moon dial.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, VIEW.width / 2 - 130, 12, 260, 64, 10);
  ctx.fill();
  const night = world.isNight();
  const dialX = VIEW.width / 2 - 96;
  const dialY = 44;
  ctx.strokeStyle = PALETTE.textDim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(dialX, dialY, 20, Math.PI, 0);
  ctx.stroke();
  const arcPos = world.daylight();
  const orbX = dialX - 20 + arcPos * 40;
  const orbY = dialY - Math.sin(arcPos * Math.PI) * 20;
  ctx.fillStyle = night ? '#e8e4c8' : '#ffd23e';
  ctx.beginPath();
  ctx.arc(orbX, orbY, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 18px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`Day ${state.day}`, dialX + 34, 34);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = night ? '#c8b8ff' : PALETTE.textDim;
  ctx.fillText(night ? 'Night — wolves hunt' : 'Daylight — gather & build', dialX + 34, 56);

  // Top-right: score and the threat count.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, VIEW.width - 232, 12, 220, 64, 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 18px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(`Score ${Math.floor(state.score)}`, VIEW.width - 24, 32);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = state.wolves.length > 0 ? PALETTE.danger : PALETTE.textDim;
  ctx.fillText(state.wolves.length > 0 ? `⚠ ${state.wolves.length} wolf${state.wolves.length > 1 ? 'ves' : ''} near` : 'The vale is quiet', VIEW.width - 24, 56);

  // Bottom: inventory and crafting.
  const slots = [
    { item: 'wood', label: 'Wood', count: state.inventory.wood },
    { item: 'stone', label: 'Stone', count: state.inventory.stone },
    { item: 'berry', label: 'Berry  [E]', count: state.inventory.berry },
    { item: 'meat', label: 'Meat  [R]', count: state.inventory.meat },
  ];
  const barW = 560;
  const barX = (VIEW.width - barW) / 2;
  const barY = VIEW.height - 64;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, barX, barY, barW, 52, 10);
  ctx.fill();
  slots.forEach((slot, i) => {
    const sx = barX + 14 + i * 104;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    roundRect(ctx, sx, barY + 8, 92, 36, 6);
    ctx.fill();
    drawInventoryIcon(ctx, slot.item, sx + 16, barY + 26);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`${slot.label}`, sx + 30, barY + 20);
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = PALETTE.textDim;
    ctx.fillText(`× ${slot.count}`, sx + 30, barY + 36);
  });
  // Crafting costs, as a reminder under the inventory bar.
  ctx.font = `13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('[1] Campfire 5 wood · 3 stone    [2] Shelter 8 wood · 4 stone', 16, VIEW.height - 74);
  ctx.fillText('WASD move · Click chop / mine / pick / swing · E eat berry · R eat meat · M mute', 16, VIEW.height - 14);
  ctx.textAlign = 'right';
  ctx.fillStyle = ui.buildMode !== null ? '#ffd23e' : PALETTE.textDim;
  ctx.fillText(ui.buildMode !== null ? `Placing ${BUILDINGS[ui.buildMode].name} — click to build, Esc to cancel` : 'Click a tree, rock or bush to gather', VIEW.width - 16, VIEW.height - 14);

  // Floating message.
  if (state.messageTimer > 0) {
    ctx.fillStyle = PALETTE.panel;
    const tw = ctx.measureText(state.message).width + 32;
    roundRect(ctx, VIEW.width / 2 - tw / 2, 92, tw, 30, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(state.message, VIEW.width / 2, 107);
  }
  // Rain note.
  if (state.rain.active) {
    ctx.fillStyle = 'rgba(180, 200, 230, 0.8)';
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText('Rain is falling', VIEW.width - 16, 96);
  }
}

function drawTitle(ctx, world, best) {
  ctx.fillStyle = 'rgba(8, 14, 10, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText('EMBERFALL VALE', VIEW.width / 2, 190);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `20px ${FONT}`;
  ctx.fillText('A tiny survival tale — gather by day, hold the fire by night.', VIEW.width / 2, 232);
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, VIEW.width / 2 - 330, 270, 660, 210, 12);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `16px ${FONT}`;
  const lines = [
    'WASD / Arrow keys — wander the vale',
    'Click a tree, rock or berry bush — gather wood, stone and berries',
    '[1] Campfire (5 wood · 3 stone) keeps the wolves out of its light',
    '[2] Shelter (8 wood · 4 stone) mends your wounds when you rest beside it',
    'E — eat a berry · R — eat meat · Wolves drop meat when you drive them off',
    'Hunger falls as you work. At zero hunger, your health falls with it.',
    'Survive the nights. Each dawn is another day — and another score.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 304 + i * 24));
  const pulse = 0.75 + 0.25 * Math.sin(world.state.elapsed * 3);
  ctx.fillStyle = `rgba(255, 210, 62, ${pulse})`;
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText('Press Enter or click to begin', VIEW.width / 2, 530);
  if (best > 0) {
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = `15px ${FONT}`;
    ctx.fillText(`Best score so far: ${best}`, VIEW.width / 2, 566);
  }
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = `13px ${FONT}`;
  ctx.fillText('An original game — hand-drawn, hand-scored, no borrowed art or music.', VIEW.width / 2, 640);
}

function drawOver(ctx, world, best) {
  const state = world.state;
  ctx.fillStyle = 'rgba(10, 6, 6, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.danger;
  ctx.font = `bold 52px ${FONT}`;
  ctx.fillText('THE VALE CLAIMS YOU', VIEW.width / 2, 220);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `19px ${FONT}`;
  ctx.fillText(state.overReason, VIEW.width / 2, 262);
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, VIEW.width / 2 - 260, 300, 520, 150, 12);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `18px ${FONT}`;
  const rows = [
    `Days survived: ${state.day}`,
    `Score: ${Math.floor(state.score)}   (best ${Math.max(best, Math.floor(state.score))})`,
    `Gathered: ${state.gathered}   ·   Wolves driven off: ${state.kills}   ·   Built: ${state.built}`,
  ];
  rows.forEach((row, i) => ctx.fillText(row, VIEW.width / 2, 336 + i * 34));
  const pulse = 0.75 + 0.25 * Math.sin(state.elapsed * 3);
  ctx.fillStyle = `rgba(255, 210, 62, ${pulse})`;
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText('Press R to wander again', VIEW.width / 2, 510);
}

/** Camera: follow the wanderer, clamped so the view never leaves the vale. */
export function cameraFor(world) {
  const p = world.state.player;
  return {
    x: clamp(p.x - VIEW.width / 2, 0, WORLD.width - VIEW.width),
    y: clamp(p.y - VIEW.height / 2, 0, WORLD.height - VIEW.height),
  };
}

/** Draw one frame. `ui` carries the build mode, the mouse in world space, the best score and the mute flag. */
export function render(ctx, world, screen, ui) {
  const state = world.state;
  const time = state.elapsed;
  const camera = cameraFor(world);
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawGround(ctx, world, camera);
  for (const node of state.nodes) drawNode(ctx, node, camera, time);
  for (const b of state.buildings) {
    if (b.kind === BUILD_CAMPFIRE) drawCampfire(ctx, b, camera, time);
    else drawShelter(ctx, b, camera);
  }
  // Draw wolves and the wanderer sorted by height so near things overlap far ones.
  const actors = state.wolves.map((w) => ({ y: w.y, draw: () => drawWolf(ctx, w, camera, time, world.isNight()) }));
  actors.push({ y: state.player.y, draw: () => drawPlayer(ctx, state.player, camera, time) });
  actors.sort((a, b) => a.y - b.y);
  for (const actor of actors) actor.draw();
  // Floating pickup text.
  ctx.textAlign = 'center';
  ctx.font = `bold 14px ${FONT}`;
  for (const p of state.particles) {
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x - camera.x, p.y - camera.y);
  }
  ctx.globalAlpha = 1;
  drawRain(ctx, world, camera);
  drawNight(ctx, world, camera);
  if (world.isNight()) drawThreatMarks(ctx, world, camera, time);
  if (screen === SCREEN_PLAY) drawBuildGhost(ctx, world, camera, ui);
  if (screen !== SCREEN_TITLE) drawHud(ctx, world, ui);
  if (screen === SCREEN_TITLE) drawTitle(ctx, world, ui.best);
  if (screen === SCREEN_OVER) drawOver(ctx, world, ui.best);
}
