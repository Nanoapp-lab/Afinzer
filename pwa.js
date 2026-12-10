(() => {
  let pendingInstall;
  let installed = false;
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  function update() {
    const button = document.getElementById('pwa-install-button');
    const note = document.getElementById('pwa-install-status');
    if (!button || !note) return;
    if (installed || standalone()) {
      button.hidden = true;
      note.textContent = 'Você já está usando o Afinzer instalado. Aproveite!';
    } else if (pendingInstall) {
      button.hidden = false;
      button.disabled = false;
      note.textContent = 'A instalação pode ser feita diretamente pelo botão abaixo.';
    } else {
      button.hidden = true;
      note.textContent = 'Use as instruções de instalação para seu navegador. Você pode continuar acessando normalmente sem instalar.';
    }
  }
  window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); pendingInstall = event; update(); });
  window.addEventListener('appinstalled', () => { pendingInstall = null; installed = true; update(); });
  function init() {
    update();
    const button = document.getElementById('pwa-install-button');
    button?.addEventListener('click', async () => {
      if (!pendingInstall) return update();
      const prompt = pendingInstall;
      pendingInstall = null;
      button.disabled = true;
      try { await prompt.prompt(); const choice = await prompt.userChoice; if (choice?.outcome === 'accepted') { installed = true; } }
      catch { /* As instruções manuais permanecem disponíveis. */ }
      finally { update(); }
    });
    if (window.isSecureContext && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/service-worker.js', {scope:'/',updateViaCache:'none'}).catch(() => {
        // A falha de instalação não impede o uso normal do site.
      });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true});
  else init();
})();
