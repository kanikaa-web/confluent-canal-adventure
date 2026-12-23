// G0789: Hydra Thermopile — Braided Delta Aqueduct 2D Canvas Renderer

function tracePolyline(ctx, pts) {
  if (!pts.length) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const mx = (prev[0] + curr[0]) * 0.5;
    const my = (prev[1] + curr[1]) * 0.5;
    ctx.quadraticCurveTo(prev[0], prev[1], mx, my);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last[0], last[1]);
}

function drawRoundedRect(ctx, x, y, w, h, r, fill, stroke, lineWidth = 2) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawDeckBackground(ctx, t) {
  // Base stone deck gradient
  const grad = ctx.createLinearGradient(0, 0, WORLD_W, WORLD_H);
  grad.addColorStop(0, '#102830');
  grad.addColorStop(0.5, '#13313a');
  grad.addColorStop(1, '#0d232b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // Subtle cut-stone masonry tiles
  const tile = 48;
  ctx.strokeStyle = 'rgba(130, 195, 196, 0.055)';
  ctx.lineWidth = 1;
  for (let y = 0; y < WORLD_H; y += tile) {
    const offset = ((y / tile) % 2) * (tile / 2);
    for (let x = -tile; x < WORLD_W + tile; x += tile) {
      ctx.strokeRect(x + offset, y, tile, tile);
    }
  }

  // Outer carved masonry parapet
  ctx.strokeStyle = '#335d67';
  ctx.lineWidth = 48;
  ctx.strokeRect(0, 0, WORLD_W, WORLD_H);
  ctx.strokeStyle = '#5d8b91';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, WORLD_W - 48, WORLD_H - 48);

  // Faint ambient water shimmer tint in center delta basin
  const pulse = 0.04 + Math.sin(t * 1.1) * 0.015;
  ctx.fillStyle = `rgba(94, 226, 213, ${pulse})`;
  ctx.beginPath();
  ctx.ellipse(540, 325, 320, 210, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawBraidedCanals(ctx, state) {
  const t = state.worldTime;

  // Cold delta aqueduct channels first
  for (const c of state.def.canals) {
    if (c.type !== 'cold') continue;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Stone bank lip
    tracePolyline(ctx, c.pts);
    ctx.strokeStyle = '#25454e';
    ctx.lineWidth = c.width + 12;
    ctx.stroke();

    // Deep cold water bed
    tracePolyline(ctx, c.pts);
    ctx.strokeStyle = '#0d5169';
    ctx.lineWidth = c.width;
    ctx.stroke();

    // Inner bright current ribbon
    tracePolyline(ctx, c.pts);
    ctx.strokeStyle = 'rgba(84, 198, 219, 0.34)';
    ctx.lineWidth = c.width * 0.55;
    ctx.setLineDash([28, 34]);
    ctx.lineDashOffset = -t * 58;
    ctx.stroke();

    // Specular foam streak
    tracePolyline(ctx, c.pts);
    ctx.strokeStyle = 'rgba(182, 248, 255, 0.25)';
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 52]);
    ctx.lineDashOffset = -t * 82;
    ctx.stroke();
    ctx.restore();
  }

  // Hot ember runoff conduits controlled by switches
  for (const c of state.def.canals) {
    if (c.type !== 'hot') continue;
    const sw = state.switches.find(s => s.id === c.switchId);
    const flow = sw ? sw.flowStrength : 0;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Recessed copper trough
    tracePolyline(ctx, c.pts);
    ctx.strokeStyle = '#272a2e';
    ctx.lineWidth = c.width + 8;
    ctx.stroke();

    // Unlit or warm glowing channel interior
    tracePolyline(ctx, c.pts);
    ctx.strokeStyle = flow > 0.05
      ? `rgba(214, 82, 34, ${0.35 + flow * 0.65})`
      : '#2e2b2b';
    ctx.lineWidth = c.width;
    ctx.stroke();

    if (flow > 0.06) {
      tracePolyline(ctx, c.pts);
      ctx.strokeStyle = `rgba(255, 198, 92, ${0.4 + flow * 0.6})`;
      ctx.lineWidth = Math.max(4, c.width * 0.45);
      ctx.setLineDash([18, 24]);
      ctx.lineDashOffset = -t * (70 + flow * 95);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawBridges(ctx, bridges) {
  for (const b of bridges) {
    drawRoundedRect(ctx, b.x, b.y, b.w, b.h, 6, '#3e4e52', '#7c9a9b', 2);
    // Steel grate slats
    ctx.strokeStyle = 'rgba(18, 36, 42, 0.55)';
    ctx.lineWidth = 3;
    const horizontal = b.w > b.h;
    if (horizontal) {
      for (let x = b.x + 12; x < b.x + b.w - 6; x += 14) {
        ctx.beginPath();
        ctx.moveTo(x, b.y + 5);
        ctx.lineTo(x, b.y + b.h - 5);
        ctx.stroke();
      }
    } else {
      for (let y = b.y + 12; y < b.y + b.h - 6; y += 14) {
        ctx.beginPath();
        ctx.moveTo(b.x + 5, y);
        ctx.lineTo(b.x + b.w - 5, y);
        ctx.stroke();
      }
    }
  }
}

function drawWalls(ctx, walls) {
  for (const w of walls) {
    // Drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(w.x + 4, w.y + 5, w.w, w.h);

    // Stone pier body
    const g = ctx.createLinearGradient(w.x, w.y, w.x + w.w, w.y + w.h);
    g.addColorStop(0, '#5a6f70');
    g.addColorStop(1, '#314548');
    drawRoundedRect(ctx, w.x, w.y, w.w, w.h, 5, g, '#8ea6a2', 2);

    // Top bevel seam
    ctx.fillStyle = 'rgba(220, 240, 236, 0.14)';
    ctx.fillRect(w.x + 3, w.y + 3, w.w - 6, 4);
  }
}

function drawEmbers(ctx, state) {
  const t = state.worldTime;
  for (const e of state.embers) {
    const heatNorm = e.heat / 100;
    const isHovered = state.hover && state.hover.type === 'ember' && state.hover.id === e.id;
    const flicker = 0.92 + Math.sin(t * 7 + e.y) * 0.08;

    ctx.save();
    ctx.translate(e.x, e.y);

    // Outer ambient ember glow
    if (heatNorm > 0.05) {
      const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, e.r * 2.25 * flicker);
      glow.addColorStop(0, `rgba(255, 138, 56, ${0.42 * heatNorm})`);
      glow.addColorStop(1, 'rgba(255, 90, 30, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, e.r * 2.25 * flicker, 0, Math.PI * 2);
      ctx.fill();
    }

    // Iron brazier rim
    ctx.beginPath();
    ctx.arc(0, 0, e.r + 5, 0, Math.PI * 2);
    ctx.fillStyle = '#252d30';
    ctx.fill();
    ctx.strokeStyle = isHovered ? '#ffe29d' : '#6c6861';
    ctx.lineWidth = isHovered ? 3.5 : 2.5;
    ctx.stroke();

    // Glowing coal bed
    const bed = ctx.createRadialGradient(0, 0, 2, 0, 0, e.r);
    if (heatNorm > 0.35) {
      bed.addColorStop(0, `rgba(255, 240, 160, ${0.45 + 0.55 * heatNorm})`);
      bed.addColorStop(0.55, `rgba(255, 118, 42, ${0.5 + 0.5 * heatNorm})`);
      bed.addColorStop(1, '#4b1f14');
    } else if (heatNorm > 0.05) {
      bed.addColorStop(0, '#c8502e');
      bed.addColorStop(1, '#2d1a19');
    } else {
      bed.addColorStop(0, '#3a3434');
      bed.addColorStop(1, '#1d1c1d');
    }
    ctx.beginPath();
    ctx.arc(0, 0, e.r, 0, Math.PI * 2);
    ctx.fillStyle = bed;
    ctx.fill();

    // Circular heat gauge ring
    ctx.beginPath();
    ctx.arc(0, 0, e.r + 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * heatNorm);
    ctx.strokeStyle = heatNorm < 0.25 ? '#ff5561' : '#ffb85c';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Stoke flash ring
    if (e.stokeFlash > 0) {
      ctx.beginPath();
      ctx.arc(0, 0, e.r + 12 + (1 - e.stokeFlash) * 20, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 224, 130, ${e.stokeFlash})`;
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Label & percentage
    ctx.fillStyle = '#fff5e6';
    ctx.font = 'bold 11px "Segoe UI", Arial';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(e.heat)}%`, 0, 4);

    ctx.fillStyle = heatNorm < 0.25 ? '#ff8b94' : '#ffd5a3';
    ctx.font = 'bold 10px "Segoe UI", Arial';
    ctx.fillText(e.label, 0, e.r + 24);
    ctx.restore();
  }
}

function drawThermopiles(ctx, state) {
  const t = state.worldTime;
  for (const p of state.thermopiles) {
    ctx.save();
    ctx.translate(p.x, p.y);

    // Glow halo when harvesting gradient
    if (p.active) {
      const intensity = Math.min(1, p.deltaT / 110);
      const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, p.r * 2.1);
      glow.addColorStop(0, p.silted
        ? `rgba(197, 155, 79, ${0.35 * intensity})`
        : `rgba(94, 240, 198, ${0.42 * intensity})`);
      glow.addColorStop(1, 'rgba(94, 240, 198, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, p.r * 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Copper housing
    ctx.beginPath();
    ctx.arc(0, 0, p.r, 0, Math.PI * 2);
    ctx.fillStyle = '#1c3239';
    ctx.fill();
    ctx.strokeStyle = p.silted ? '#c59b4f' : p.active ? '#66f2be' : '#9b7148';
    ctx.lineWidth = 5;
    ctx.stroke();

    // Spinning bimetallic thermopile rotor blades
    const spinSpeed = p.active ? (2.2 + (p.deltaT / 50) * 2.5) : 0.35;
    ctx.save();
    ctx.rotate(t * spinSpeed);
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.fillStyle = i % 2 === 0 ? '#e59452' : '#53d1de';
      ctx.fillRect(-3, -p.r + 7, 6, p.r * 0.52);
    }
    ctx.restore();

    // Core cap
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fillStyle = p.active ? '#d8fff0' : '#415b62';
    ctx.fill();

    // Labels
    ctx.fillStyle = '#eafaf5';
    ctx.font = 'bold 10px "Segoe UI", Arial';
    ctx.textAlign = 'center';
    ctx.fillText(p.label, 0, -p.r - 10);

    ctx.fillStyle = p.silted ? '#f0c470' : p.active ? '#83ffd0' : '#97b2b5';
    ctx.font = 'bold 10.5px "Segoe UI", Arial';
    const readout = p.silted ? 'SILTED!' : `ΔT ${Math.round(p.deltaT)}°`;
    ctx.fillText(readout, 0, p.r + 17);
    ctx.restore();
  }
}

function drawSwitches(ctx, state) {
  const t = state.worldTime;
  for (const s of state.switches) {
    const locked = s.lockTimer > 0;
    const isLast = state.lastUsedSwitchId === s.id;
    const isHovered = state.hover && state.hover.type === 'switch' && state.hover.id === s.id;

    ctx.save();
    ctx.translate(s.x, s.y);

    // Subtle warning ring indicating EMP will target this switch next
    if (isLast && !locked) {
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.rotate(t * 0.8);
      ctx.beginPath();
      ctx.arc(0, 0, s.r + 9, 0, Math.PI * 2);
      ctx.strokeStyle = state.emp.warning ? '#e396ff' : 'rgba(183, 124, 255, 0.55)';
      ctx.lineWidth = state.emp.warning ? 3 : 2;
      ctx.stroke();
      ctx.restore();
    }

    // Switch base
    ctx.beginPath();
    ctx.arc(0, 0, s.r, 0, Math.PI * 2);
    ctx.fillStyle = locked ? '#2d1c44' : s.on ? '#3c2918' : '#182f37';
    ctx.fill();
    ctx.strokeStyle = locked
      ? '#d28aff'
      : isHovered
      ? '#ffffff'
      : s.on
      ? '#ffb358'
      : '#5a9ea7';
    ctx.lineWidth = isHovered ? 4 : 3;
    ctx.stroke();

    // Mechanical lever handle
    ctx.save();
    ctx.rotate(s.on ? 0.55 : -0.55);
    drawRoundedRect(ctx, -5, -s.r + 5, 10, s.r * 1.45, 4, locked ? '#9d72c9' : s.on ? '#ffba63' : '#7ac2c9', '#112228', 1.5);
    ctx.restore();

    // Keycap badge
    drawRoundedRect(ctx, s.r - 8, -s.r - 6, 17, 17, 4, '#081b23', '#71adb5', 1.2);
    ctx.fillStyle = '#eaffff';
    ctx.font = 'bold 10px "Segoe UI", Arial';
    ctx.textAlign = 'center';
    ctx.fillText(s.key, s.r + 0.5, -s.r + 6);

    // Label below
    ctx.fillStyle = locked ? '#eabaff' : s.on ? '#ffd998' : '#b8d7d8';
    ctx.font = 'bold 10px "Segoe UI", Arial';
    ctx.fillText(`${s.label} ${s.on ? 'ON' : 'OFF'}`, 0, s.r + 18);
    ctx.restore();
  }
}

function drawDoorsAndExit(ctx, state) {
  const t = state.worldTime;
  const allOpen = state.doors.every(d => d.open);

  // Exit sluice portal
  const ex = state.def.exit;
  ctx.save();
  ctx.translate(ex.x, ex.y);
  if (allOpen) {
    const pulse = 1 + Math.sin(t * 5) * 0.12;
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, ex.r * 1.7 * pulse);
    g.addColorStop(0, 'rgba(91, 240, 172, 0.72)');
    g.addColorStop(1, 'rgba(91, 240, 172, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, ex.r * 1.7 * pulse, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.beginPath();
  ctx.arc(0, 0, ex.r, 0, Math.PI * 2);
  ctx.fillStyle = allOpen ? '#1f7f5e' : '#24353a';
  ctx.fill();
  ctx.strokeStyle = allOpen ? '#8fffca' : '#587075';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.fillStyle = allOpen ? '#ecfff5' : '#94abae';
  ctx.font = 'bold 10px "Segoe UI", Arial';
  ctx.textAlign = 'center';
  ctx.fillText(allOpen ? 'EXIT' : 'LOCKED', 0, 4);
  ctx.fillText(ex.label, 0, ex.r + 16);
  ctx.restore();

  // Auxiliary blast doors embedded in bulkhead
  for (const d of state.doors) {
    ctx.save();
    // Recessed channel frame
    ctx.fillStyle = '#0e2228';
    ctx.fillRect(d.x - 2, d.y, d.w + 4, d.h);

    const panelH = (d.h / 2) * (1 - d.openAnim);
    if (panelH > 1) {
      // Upper & lower sliding door leaves
      drawRoundedRect(ctx, d.x, d.y, d.w, panelH, 3, d.open ? '#2d8b6a' : '#6b4738', '#e2bc84', 2);
      drawRoundedRect(ctx, d.x, d.y + d.h - panelH, d.w, panelH, 3, d.open ? '#2d8b6a' : '#6b4738', '#e2bc84', 2);

      // Vertical glowing charge bar inside closed door
      const fillH = Math.max(0, (d.h - 10) * (d.charge / 100));
      ctx.fillStyle = d.charge >= 100 ? '#74ffbe' : '#4ee5c4';
      ctx.fillRect(d.x + d.w / 2 - 4, d.y + d.h - 5 - fillH, 8, fillH);
    } else {
      // Open doorway guide chevrons
      ctx.strokeStyle = 'rgba(108, 255, 190, 0.65)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(d.x + 6, d.y + d.h * 0.35);
      ctx.lineTo(d.x + d.w - 6, d.y + d.h * 0.5);
      ctx.lineTo(d.x + 6, d.y + d.h * 0.65);
      ctx.stroke();
    }

    ctx.fillStyle = d.open ? '#9affcb' : '#ffe1a9';
    ctx.font = 'bold 10px "Segoe UI", Arial';
    ctx.textAlign = 'center';
    ctx.fillText(d.open ? 'OPEN' : `${Math.round(d.charge)}%`, d.x + d.w / 2, d.y - 8);
    ctx.fillText(d.short, d.x + d.w / 2, d.y + d.h + 15);
    ctx.restore();
  }
}

function drawPlayer(ctx, state) {
  const p = state.player;
  if (state.invulnTimer > 0 && Math.floor(state.worldTime * 16) % 2 === 0) {
    return; // brief hit invulnerability blink
  }

  ctx.save();
  ctx.translate(p.x, p.y);

  // Ground shadow
  ctx.fillStyle = 'rgba(4, 15, 20, 0.5)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 15, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle headlamp cone
  const angle = Math.atan2(p.facingY, p.facingX);
  ctx.save();
  ctx.rotate(angle);
  const cone = ctx.createRadialGradient(8, 0, 2, 26, 0, 62);
  cone.addColorStop(0, 'rgba(255, 240, 190, 0.28)');
  cone.addColorStop(1, 'rgba(255, 240, 190, 0)');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(4, -5);
  ctx.lineTo(74, -26);
  ctx.lineTo(74, 26);
  ctx.lineTo(4, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Animated legs
  const swing = Math.sin(p.stepPhase) * 4;
  ctx.fillStyle = '#2a5870';
  ctx.fillRect(-8, 5 + swing * 0.4, 6, 10);
  ctx.fillRect(2, 5 - swing * 0.4, 6, 10);

  // Engineer torso suit
  drawRoundedRect(ctx, -11, -7, 22, 16, 6, '#e3efe9', '#25444d', 2);

  // Copper shoulder pack
  ctx.fillStyle = '#e58e49';
  ctx.fillRect(-8, -5, 16, 5);

  // Helmet
  ctx.beginPath();
  ctx.arc(0, -10, 10, 0, Math.PI * 2);
  ctx.fillStyle = '#f2be63';
  ctx.fill();
  ctx.strokeStyle = '#5c3c14';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Visor
  drawRoundedRect(ctx, -6, -13, 12, 6, 3, '#1e4252', '#95f2ec', 1);
  ctx.restore();
}

function renderGame(ctx, state) {
  ctx.save();
  if (state.screenShake > 0.2) {
    const sx = (Math.random() - 0.5) * state.screenShake;
    const sy = (Math.random() - 0.5) * state.screenShake;
    ctx.translate(sx, sy);
  }

  drawDeckBackground(ctx, state.worldTime);
  drawBraidedCanals(ctx, state);
  drawBridges(ctx, state.def.bridges);
  drawWalls(ctx, state.def.walls);
  if (typeof drawConduits === 'function') drawConduits(ctx, state);
  if (typeof drawFloodgates === 'function') drawFloodgates(ctx, state);
  drawDoorsAndExit(ctx, state);
  drawEmbers(ctx, state);
  drawThermopiles(ctx, state);
  drawSwitches(ctx, state);
  drawPlayer(ctx, state);
  if (typeof drawVfxOverlay === 'function') drawVfxOverlay(ctx, state);

  ctx.restore();
}
