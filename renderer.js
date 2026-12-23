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

  // Subtle carved floor sector markings
  ctx.save();
  ctx.fillStyle = 'rgba(130, 195, 196, 0.16)';
  ctx.font = 'bold 10px "Segoe UI", Arial';
  ctx.textAlign = 'center';
  ctx.fillText('EMBER BANK', 156, 48);
  ctx.fillText('FLOW SWITCHES', 362, 48);
  ctx.fillText('THERMOPILE CONFLUENCE', 585, 48);
  ctx.fillText('AUX BULKHEAD', 845, 48);

  // Subtle corner rivet plates on parapet
  ctx.fillStyle = '#4e7980';
  [[40, 40], [WORLD_W - 40, 40], [40, WORLD_H - 40], [WORLD_W - 40, WORLD_H - 40]].forEach(([rx, ry]) => {
    ctx.beginPath();
    ctx.arc(rx, ry, 5, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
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

    // Animated water caustic shimmer dots drifting along canal segments
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(202, 252, 255, 0.28)';
    for (let i = 0; i < c.pts.length - 1; i++) {
      const a = c.pts[i];
      const b = c.pts[i + 1];
      const u = (t * 0.28 + i * 0.37) % 1;
      const cx = a[0] + (b[0] - a[0]) * u;
      const cy = a[1] + (b[1] - a[1]) * u + Math.sin(t * 3 + i * 2) * (c.width * 0.16);
      ctx.beginPath();
      ctx.ellipse(cx, cy, 4.5, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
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

    // Live wattage pill below ΔT when actively harvesting
    if (p.output > 0.2) {
      drawRoundedRect(ctx, -26, p.r + 22, 52, 16, 4, 'rgba(6, 28, 28, 0.88)', p.silted ? '#c59b4f' : '#56e8a8', 1.1);
      ctx.fillStyle = p.silted ? '#ffdf9e' : '#b7ffe0';
      ctx.font = 'bold 9.5px "Segoe UI", Arial';
      ctx.fillText(`${p.output.toFixed(1)}W`, 0, p.r + 33);
    }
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

function drawConduits(ctx, state) {
  const t = state.worldTime;
  for (const c of state.def.conduits) {
    const pile = state.thermopiles.find(p => p.id === c.pileId);
    const active = pile && pile.active;
    const silted = pile && pile.silted;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(c.from.x, c.from.y);
    ctx.lineTo(c.to.x, c.to.y);
    ctx.strokeStyle = 'rgba(20, 42, 49, 0.85)';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(c.from.x, c.from.y);
    ctx.lineTo(c.to.x, c.to.y);
    ctx.strokeStyle = !active
      ? '#2d5059'
      : silted
      ? '#c79b4b'
      : '#5be8a6';
    ctx.lineWidth = active ? 5 : 3;
    if (active) {
      ctx.setLineDash([14, 16]);
      ctx.lineDashOffset = -t * 95;
    }
    ctx.stroke();

    // Animated directional chevron pulses travelling from thermopile to auxiliary door
    if (active) {
      const dx = c.to.x - c.from.x;
      const dy = c.to.y - c.from.y;
      const ang = Math.atan2(dy, dx);
      for (let k = 0; k < 2; k++) {
        const u = (t * 0.72 + k * 0.5) % 1;
        const px = c.from.x + dx * u;
        const py = c.from.y + dy * u;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(ang);
        ctx.fillStyle = silted ? '#ffd27a' : '#b9ffe0';
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(-4, -4.5);
        ctx.lineTo(-4, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }
}

function drawFloodgates(ctx, state) {
  const t = state.worldTime;
  for (const fg of state.floodgates) {
    ctx.save();
    if (fg.state === 'idle') {
      // Recessed sluice track on aqueduct floor
      drawRoundedRect(ctx, fg.x, fg.y, fg.w, fg.h, 6, 'rgba(34, 48, 52, 0.45)', 'rgba(130, 118, 86, 0.45)', 1.5);
      if (fg.slickTimer > 0) {
        const a = Math.min(0.65, fg.slickTimer / 3.2);
        drawRoundedRect(ctx, fg.x + 2, fg.y + 4, fg.w - 4, fg.h - 8, 8, `rgba(148, 108, 44, ${a})`, null, 0);
        ctx.fillStyle = `rgba(255, 224, 152, ${a + 0.15})`;
        ctx.font = 'bold 8.5px "Segoe UI", Arial';
        ctx.textAlign = 'center';
        ctx.fillText('SLICK', fg.x + fg.w / 2, fg.y + fg.h / 2 + 3);
      } else {
        ctx.fillStyle = 'rgba(196, 174, 126, 0.45)';
        ctx.font = 'bold 9px "Segoe UI", Arial';
        ctx.textAlign = 'center';
        ctx.fillText(fg.label, fg.x + fg.w / 2, fg.y + fg.h / 2 + 3);
      }
      ctx.restore();
      continue;
    }

    if (fg.state === 'warning') {
      const blink = 0.45 + 0.5 * Math.abs(Math.sin(t * 10));
      drawRoundedRect(ctx, fg.x, fg.y, fg.w, fg.h, 6, `rgba(214, 152, 52, ${0.22 * blink})`, `rgba(255, 200, 92, ${blink})`, 2.5);

      // Hazard diagonal stripes
      ctx.save();
      ctx.beginPath();
      ctx.rect(fg.x, fg.y, fg.w, fg.h);
      ctx.clip();
      ctx.strokeStyle = `rgba(255, 196, 86, ${0.42 * blink})`;
      ctx.lineWidth = 6;
      for (let y = fg.y - fg.w; y < fg.y + fg.h + fg.w; y += 22) {
        ctx.beginPath();
        ctx.moveTo(fg.x - 6, y);
        ctx.lineTo(fg.x + fg.w + 6, y + 18);
        ctx.stroke();
      }
      ctx.restore();

      ctx.fillStyle = '#ffe299';
      ctx.font = 'bold 9.5px "Segoe UI", Arial';
      ctx.textAlign = 'center';
      ctx.fillText('SILT!', fg.x + fg.w / 2, fg.y - 6);

      // Radial telegraph progress arc
      const rx = fg.x + fg.w / 2;
      const ry = fg.y + fg.h / 2;
      ctx.beginPath();
      ctx.arc(rx, ry, 13, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(22, 16, 8, 0.7)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(rx, ry, 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * fg.stateProgress);
      ctx.strokeStyle = '#ffcf70';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
      continue;
    }

    // Active silted floodgate surge
    const g = ctx.createLinearGradient(fg.x, fg.y, fg.x + fg.w, fg.y);
    g.addColorStop(0, '#5e4523');
    g.addColorStop(0.5, '#9e7535');
    g.addColorStop(1, '#5e4523');
    drawRoundedRect(ctx, fg.x, fg.y, fg.w, fg.h, 6, g, '#ffbf5e', 2.8);

    // Churning horizontal silt lock bars
    ctx.fillStyle = 'rgba(42, 28, 12, 0.72)';
    for (let y = fg.y + 10; y < fg.y + fg.h - 10; y += 24) {
      const shift = Math.sin(t * 7 + y) * 3;
      ctx.fillRect(fg.x + 4 + shift, y, fg.w - 8, 7);
    }

    ctx.fillStyle = '#ffdf9a';
    ctx.font = 'bold 9.5px "Segoe UI", Arial';
    ctx.textAlign = 'center';
    ctx.fillText('ACTIVE', fg.x + fg.w / 2, fg.y - 6);
    ctx.restore();
  }
}

function drawGuidedHints(ctx, state) {
  if (!state.def.guided) return;
  const t = state.worldTime;
  const pulse = 1 + Math.sin(t * 5) * 0.14;

  // Step 1: point at S1 until first toggle
  const s1 = state.switches[0];
  const anyOn = state.switches.some(s => s.on);
  const allOpen = state.doors.every(d => d.open);
  const lowEmber = state.embers.find(e => e.heat < 38);

  let target = null;
  let text = '';
  let color = '#ffe082';

  if (allOpen) {
    target = { x: state.def.exit.x, y: state.def.exit.y, r: state.def.exit.r + 12 };
    text = 'WALK TO EXIT!';
    color = '#74ffbe';
  } else if (lowEmber) {
    target = { x: lowEmber.x, y: lowEmber.y, r: lowEmber.r + 16 };
    text = 'STOKE EMBER (E / CLICK)';
    color = '#ffaa62';
  } else if (!anyOn && s1) {
    target = { x: s1.x, y: s1.y, r: s1.r + 14 };
    text = 'STEP 1: CLICK / PRESS 1';
    color = '#ffe082';
  } else if (state.switches.some(s => !s.on && s.lockTimer <= 0)) {
    const offSw = state.switches.find(s => !s.on && s.lockTimer <= 0);
    target = { x: offSw.x, y: offSw.y, r: offSw.r + 14 };
    text = `BOOST: TOGGLE ${offSw.label}`;
    color = '#ffe082';
  }

  if (!target) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(target.x, target.y, target.r * pulse, 0, Math.PI * 2);
  ctx.stroke();

  const bw = 166;
  drawRoundedRect(ctx, target.x - bw / 2, target.y - target.r - 36, bw, 22, 6, 'rgba(6, 20, 27, 0.92)', color, 1.5);
  ctx.fillStyle = color;
  ctx.font = 'bold 10.5px "Segoe UI", Arial';
  ctx.textAlign = 'center';
  ctx.fillText(text, target.x, target.y - target.r - 21);
  ctx.restore();
}

function drawEmpEffects(ctx, state) {
  // Expanding shockwave rings
  for (const w of state.emp.waves) {
    const alpha = Math.max(0, w.life / w.maxLife);
    ctx.save();
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(186, 128, 255, ${alpha * 0.85})`;
    ctx.lineWidth = 7 * alpha + 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(w.x, w.y, Math.max(4, w.r - 12), 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(103, 216, 255, ${alpha * 0.6})`;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  // Screen edge violet wash on pulse fire
  if (state.emp.flash > 0.02) {
    ctx.fillStyle = `rgba(170, 108, 255, ${state.emp.flash * 0.16})`;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  }

  // On-canvas EMP warning banner showing which switch is targeted
  if (state.emp.warning) {
    const pulse = 0.75 + 0.25 * Math.sin(state.worldTime * 14);
    const targetSw = state.lastUsedSwitchId
      ? state.switches.find(sw => sw.id === state.lastUsedSwitchId)
      : null;
    const msg = targetSw
      ? `EMP IN ${state.emp.timer.toFixed(1)}s — ${targetSw.label} WILL LOCK`
      : `EMP PULSE IN ${state.emp.timer.toFixed(1)}s — NO SWITCH TARGETED`;
    const bw = 310;
    ctx.save();
    ctx.globalAlpha = pulse;
    drawRoundedRect(ctx, WORLD_W / 2 - bw / 2, 56, bw, 28, 8, 'rgba(46, 16, 68, 0.94)', '#df98ff', 2);
    ctx.fillStyle = '#f8e6ff';
    ctx.font = 'bold 12px "Segoe UI", Arial';
    ctx.textAlign = 'center';
    ctx.fillText(msg, WORLD_W / 2, 74);
    ctx.restore();
  }

  // Locked switch electric cage & countdown arc
  const t = state.worldTime;
  for (const s of state.switches) {
    if (s.lockTimer <= 0) continue;
    const maxLock = state.def.emp.lockDuration;
    const frac = Math.min(1, s.lockTimer / maxLock);

    ctx.save();
    ctx.translate(s.x, s.y);

    ctx.beginPath();
    ctx.arc(0, 0, s.r + 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
    ctx.strokeStyle = '#df98ff';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Jagged spark lightning arcs around locked switch
    ctx.strokeStyle = '#8ef0ff';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const a0 = t * 8 + i * 2.1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * (s.r - 3), Math.sin(a0) * (s.r - 3));
      ctx.lineTo(Math.cos(a0 + 0.35) * (s.r + 9), Math.sin(a0 + 0.35) * (s.r + 9));
      ctx.lineTo(Math.cos(a0 + 0.7) * (s.r + 2), Math.sin(a0 + 0.7) * (s.r + 2));
      ctx.stroke();
    }

    drawRoundedRect(ctx, -28, -s.r - 28, 56, 17, 4, 'rgba(42, 16, 62, 0.94)', '#d98eff', 1.2);
    ctx.fillStyle = '#f8e6ff';
    ctx.font = 'bold 10px "Segoe UI", Arial';
    ctx.textAlign = 'center';
    ctx.fillText(`🔒 ${s.lockTimer.toFixed(1)}s`, 0, -s.r - 16);
    ctx.restore();
  }
}

function drawSurgeCore(ctx, state) {
  const c = state.surgeCore;
  if (!c) return;
  const t = state.worldTime;
  const bob = Math.sin(t * 4.5) * 4;
  const pulse = 1 + Math.sin(t * 6) * 0.12;

  ctx.save();
  ctx.translate(c.x, c.y + bob);

  // Glow aura
  const g = ctx.createRadialGradient(0, 0, 3, 0, 0, c.r * 2.4 * pulse);
  g.addColorStop(0, 'rgba(100, 255, 224, 0.72)');
  g.addColorStop(1, 'rgba(100, 255, 224, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, c.r * 2.4 * pulse, 0, Math.PI * 2);
  ctx.fill();

  // Life ring
  const frac = Math.max(0, c.life / c.maxLife);
  ctx.beginPath();
  ctx.arc(0, 0, c.r + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
  ctx.strokeStyle = '#7bffdb';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Diamond thermal crystal
  ctx.rotate(t * 1.4);
  ctx.beginPath();
  ctx.moveTo(0, -c.r);
  ctx.lineTo(c.r * 0.78, 0);
  ctx.lineTo(0, c.r);
  ctx.lineTo(-c.r * 0.78, 0);
  ctx.closePath();
  ctx.fillStyle = '#5ef2d1';
  ctx.fill();
  ctx.strokeStyle = '#e8fff9';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.fillStyle = '#b9fff0';
  ctx.font = 'bold 9.5px "Segoe UI", Arial';
  ctx.textAlign = 'center';
  ctx.fillText('SURGE CORE', c.x, c.y + c.r + 22);
  ctx.restore();
}

function drawVfxOverlay(ctx, state) {
  // Particles (ember sparks, steam plumes, silt swirls)
  for (const p of state.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawEmpEffects(ctx, state);
  drawSurgeCore(ctx, state);
  drawGuidedHints(ctx, state);

  // Floating callout popups
  for (const pop of state.popups) {
    const a = Math.min(1, (pop.life / pop.maxLife) * 1.4);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = 'bold 12px "Segoe UI", Arial';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(5, 16, 22, 0.9)';
    ctx.lineWidth = 4;
    ctx.strokeText(pop.text, pop.x, pop.y);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
    ctx.restore();
  }

  // Hover tooltip for mouse players
  if (state.hover) {
    const h = state.hover;
    const w = 136;
    const bx = Math.max(28, Math.min(WORLD_W - w - 28, h.x - w / 2));
    const by = Math.max(46, h.y - 52);
    drawRoundedRect(ctx, bx, by, w, 22, 6, 'rgba(6, 21, 28, 0.92)', '#63dcd1', 1.4);
    ctx.fillStyle = '#eafffc';
    ctx.font = 'bold 10.5px "Segoe UI", Arial';
    ctx.textAlign = 'center';
    ctx.fillText(h.label, bx + w / 2, by + 15);
  }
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
