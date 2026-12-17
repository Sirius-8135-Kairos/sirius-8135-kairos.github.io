/* Sirius 8135 · Constelación para los héroes interiores
   Un campo de estrellas en tres profundidades. Sirius brilla a la derecha y,
   cerca del cursor, las estrellas se conectan como una red de nodos (el motivo de la marca). */
(() => {
  document.querySelectorAll('canvas[data-constelacion]').forEach((lienzo) => {
    const ctx = lienzo.getContext('2d');
    const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let semilla = Number(lienzo.dataset.constelacion) || 8135;
    const r = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
    const estrellas = Array.from({ length: 190 }, () => ({
      x: r(), y: r(), capa: r() < 0.55 ? 0 : r() < 0.7 ? 1 : 2, brillo: 0.3 + r() * 0.7, fase: r() * 6.28
    }));
    let W = 0, H = 0, dpr = 1;
    const medir = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = lienzo.clientWidth; H = lienzo.clientHeight;
      lienzo.width = Math.round(W * dpr); lienzo.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    medir();
    addEventListener('resize', medir);
    const raton = { x: -1, y: -1, sx: 0.5, sy: 0.5, dentro: false };
    const seccion = lienzo.closest('section') || lienzo.parentElement;
    seccion.addEventListener('pointermove', (e) => {
      const b = lienzo.getBoundingClientRect();
      raton.x = e.clientX - b.left; raton.y = e.clientY - b.top; raton.dentro = true;
    }, { passive: true });
    seccion.addEventListener('pointerleave', () => { raton.dentro = false; });

    function cuadro(t) {
      ctx.clearRect(0, 0, W, H);
      const nx = raton.dentro ? raton.x / W : 0.5, ny = raton.dentro ? raton.y / H : 0.5;
      raton.sx += (nx - raton.sx) * 0.05; raton.sy += (ny - raton.sy) * 0.05;
      const pos = estrellas.map((s) => {
        const par = [6, 16, 34][s.capa];
        const deriva = reducido ? 0 : t * [0.002, 0.004, 0.007][s.capa];
        const x = (((s.x + deriva) % 1) * W) - (raton.sx - 0.5) * par;
        const y = s.y * H - (raton.sy - 0.5) * par;
        return [x, y];
      });
      // conexiones cerca del cursor
      if (raton.dentro) {
        const cerca = [];
        pos.forEach(([x, y], i) => { const d = Math.hypot(x - raton.x, y - raton.y); if (d < 190) cerca.push([i, d]); });
        cerca.forEach(([i, di]) => {
          cerca.forEach(([j]) => {
            if (j <= i) return;
            const [x1, y1] = pos[i], [x2, y2] = pos[j];
            const d = Math.hypot(x1 - x2, y1 - y2);
            if (d > 110) return;
            ctx.strokeStyle = `rgba(5, 195, 221, ${(1 - d / 110) * (1 - di / 190) * 0.55})`;
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          });
        });
      }
      estrellas.forEach((s, i) => {
        const [x, y] = pos[i];
        const tw = reducido ? 1 : 0.7 + 0.3 * Math.sin(t * 1.5 + s.fase);
        const tam = [0.7, 1.1, 1.6][s.capa];
        ctx.fillStyle = s.capa === 2 && s.brillo > 0.8 ? `rgba(5, 195, 221, ${0.8 * tw})` : `rgba(233, 238, 242, ${s.brillo * tw * [0.45, 0.65, 0.9][s.capa]})`;
        ctx.beginPath(); ctx.arc(x, y, tam, 0, Math.PI * 2); ctx.fill();
      });
      // Sirius
      const sx = W * (W > 860 ? 0.78 : 0.82) - (raton.sx - 0.5) * 40, sy = H * 0.3 - (raton.sy - 0.5) * 40;
      const pul = reducido ? 1 : 0.85 + 0.15 * Math.sin(t * 1.1);
      const halo = ctx.createRadialGradient(sx, sy, 0, sx, sy, 120 * pul);
      halo.addColorStop(0, 'rgba(210, 245, 255, .55)'); halo.addColorStop(0.08, 'rgba(5, 195, 221, .3)'); halo.addColorStop(1, 'rgba(5, 195, 221, 0)');
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(sx, sy, 120 * pul, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(220, 248, 255, .5)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(sx - 70 * pul, sy); ctx.lineTo(sx + 70 * pul, sy); ctx.moveTo(sx, sy - 70 * pul); ctx.lineTo(sx, sy + 70 * pul); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(sx, sy, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    let visible = true, corriendo = false;
    const inicio = performance.now();
    const bucle = (a) => { if (!visible) { corriendo = false; return; } cuadro((a - inicio) / 1000); requestAnimationFrame(bucle); };
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !corriendo) { corriendo = true; requestAnimationFrame(bucle); } }).observe(lienzo);
  });
})();
