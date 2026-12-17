/* Sirius 8135 · Formulario de contacto (Web3Forms) */
(() => {
  // Clave pública de Web3Forms asociada a contacto@sirius8135.com (la misma del sitio anterior).
  const ACCESS_KEY = '94df515b-9c88-4d38-9bc6-b7f914b58dc4';
  const form = document.getElementById('form-contacto');
  if (!form) return;
  const estado = document.getElementById('form-estado');
  const gracias = document.getElementById('form-gracias');
  const boton = form.querySelector('button[type="submit"]');

  const avisar = (texto) => { estado.textContent = texto; estado.hidden = !texto; };
  form.addEventListener('input', (e) => { if (e.target.getAttribute('aria-invalid') === 'true' && e.target.checkValidity()) e.target.removeAttribute('aria-invalid'); });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const invalidos = [...form.elements].filter((c) => c.willValidate && !c.checkValidity());
    form.querySelectorAll('[aria-invalid]').forEach((c) => c.removeAttribute('aria-invalid'));
    if (invalidos.length) {
      invalidos.forEach((c) => c.setAttribute('aria-invalid', 'true'));
      const correo = form.elements.correo;
      avisar(invalidos.includes(correo) && correo.value
        ? 'Revisa el correo: debe tener el formato nombre@empresa.com.'
        : 'Completa los campos marcados con * para poder enviar tu mensaje.');
      invalidos[0].focus();
      return;
    }
    avisar('');
    boton.disabled = true;
    boton.textContent = 'Enviando…';
    const f = Object.fromEntries(new FormData(form));
    try {
      const res = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          access_key: ACCESS_KEY,
          subject: 'Nuevo contacto desde sirius8135.com',
          from_name: 'Sitio web Sirius 8135',
          replyto: f.correo,
          'Correo empresa': f.correo, 'Nombre': f.nombre, 'Apellidos': f.apellidos, 'Empresa': f.empresa,
          'Industria': f.industria, 'País': f.pais, 'Ciudad': f.ciudad, 'Línea de interés': f.interes, 'Mensaje': f.mensaje
        })
      });
      const datos = await res.json();
      if (!datos.success) throw new Error(datos.message || 'Error');
      form.hidden = true;
      gracias.hidden = false;
      gracias.focus();
    } catch (err) {
      avisar('No pudimos enviar tu mensaje. Revisa tu conexión e inténtalo de nuevo, o escríbenos a contacto@sirius8135.com o por WhatsApp.');
      boton.disabled = false;
      boton.textContent = 'Enviar mensaje';
    }
  });
})();
