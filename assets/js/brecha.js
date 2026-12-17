/* Sirius 8135 · La brecha (Nosotros)
   Esquema ilustrativo: la velocidad del cambio tecnológico crece exponencialmente,
   la capacidad de adopción de las empresas crece lento. La brecha entre ambas es la razón de ser de Sirius.
   Se dibuja con el scroll (variable --p) y el cursor mide la brecha en cualquier punto. */
(() => {
  const figura = document.querySelector('[data-brecha]');
  if (!figura) return;
  const W = 1000, H = 440, X0 = 40, X1 = 960, YB = 390, YT = 40;
  const tec = (u) => YB - (YB - YT) * (0.25 * u + 0.75 * ((Math.exp(3.4 * u) - 1) / (Math.exp(3.4) - 1)));
  const ado = (u) => YB - 85 * Math.pow(u, 1.05);
  const N = 80;
  const px = (u) => X0 + (X1 - X0) * u;
  const ruta = (f) => Array.from({ length: N + 1 }, (_, i) => `${i ? 'L' : 'M'}${px(i / N).toFixed(1)} ${f(i / N).toFixed(1)}`).join(' ');
  const area = ruta(tec) + ' ' + Array.from({ length: N + 1 }, (_, i) => { const u = 1 - i / N; return `L${px(u).toFixed(1)} ${ado(u).toFixed(1)}`; }).join(' ') + ' Z';

  figura.insertAdjacentHTML('afterbegin', `
    <svg class="brecha__svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="brecha-desc">
      <desc id="brecha-desc">Esquema: la velocidad del cambio tecnológico crece mucho más rápido que la capacidad de adopción de las empresas. El espacio entre ambas curvas es la brecha.</desc>
      <defs>
        <linearGradient id="brecha-relleno" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#05c3dd" stop-opacity="0"/><stop offset="1" stop-color="#05c3dd" stop-opacity=".22"/>
        </linearGradient>
        <pattern id="brecha-trama" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(5,195,221,.18)" stroke-width="1"/>
        </pattern>
      </defs>
      <g class="brecha__ejes">
        <line x1="${X0}" y1="${YB}" x2="${X1 + 20}" y2="${YB}"/>
        <line x1="${X0}" y1="${YB}" x2="${X0}" y2="${YT - 10}"/>
        <text x="${X1 + 20}" y="${YB + 28}" text-anchor="end">Tiempo</text>
      </g>
      <path class="brecha__area" d="${area}" fill="url(#brecha-relleno)"/>
      <path class="brecha__area" d="${area}" fill="url(#brecha-trama)"/>
      <path class="brecha__curva brecha__curva--tec" d="${ruta(tec)}" pathLength="1"/>
      <path class="brecha__curva brecha__curva--ado" d="${ruta(ado)}" pathLength="1"/>
      <text class="brecha__rotulo brecha__rotulo--tec" x="${X1 - 10}" y="${YT + 4}" text-anchor="end">Velocidad del cambio tecnológico</text>
      <text class="brecha__rotulo brecha__rotulo--ado" x="${X1 - 10}" y="${ado(1) + 52}" text-anchor="end">Capacidad de adopción de las empresas</text>
      <text class="brecha__nombre" x="${px(0.83)}" y="${(tec(0.83) + ado(0.83)) / 2 + 40}" text-anchor="middle">La brecha</text>
      <g class="brecha__medida">
        <line class="brecha__guia" y1="${YT - 10}" y2="${YB}"/>
        <line class="brecha__tramo"/>
        <circle class="brecha__punto brecha__punto--tec" r="5"/>
        <circle class="brecha__punto brecha__punto--ado" r="5"/>
      </g>
    </svg>`);

  const svg = figura.querySelector('svg');
  const medida = svg.querySelector('.brecha__medida');
  const guia = medida.querySelector('.brecha__guia');
  const tramo = medida.querySelector('.brecha__tramo');
  const pt = medida.querySelector('.brecha__punto--tec');
  const pa = medida.querySelector('.brecha__punto--ado');
  function medir(u) {
    const x = px(u), yt = tec(u), ya = ado(u);
    guia.setAttribute('x1', x); guia.setAttribute('x2', x);
    tramo.setAttribute('x1', x); tramo.setAttribute('x2', x);
    tramo.setAttribute('y1', yt); tramo.setAttribute('y2', ya);
    pt.setAttribute('cx', x); pt.setAttribute('cy', yt);
    pa.setAttribute('cx', x); pa.setAttribute('cy', ya);
  }
  medir(0.83);
  svg.addEventListener('pointermove', (e) => {
    const b = svg.getBoundingClientRect();
    const u = Math.min(1, Math.max(0, (((e.clientX - b.left) / b.width) * W - X0) / (X1 - X0)));
    medir(u);
    figura.classList.add('is-midiendo');
  });
  svg.addEventListener('pointerleave', () => { medir(0.83); figura.classList.remove('is-midiendo'); });
})();
