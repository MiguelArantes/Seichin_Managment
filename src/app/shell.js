let installPrompt = null;

export function renderShell(root) {
  if (!root) return;
  root.innerHTML = `
    <main class="setup-page">
      <header class="app-header">
        <span class="brand">SEICHIN DOJO</span>
        <span class="header-caption">Gestão do dojo</span>
      </header>

      <section class="setup-card" aria-labelledby="setup-title">
        <p class="eyebrow">CONFIGURAÇÃO INICIAL</p>
        <h1 id="setup-title">Bem-vindo ao Seichin Dojo</h1>
        <p class="intro">Instala a aplicação e liga a tua conta Google para preparar a estrutura de dados do dojo.</p>

        <div class="action-group">
          <button class="button button-install" id="install-app" type="button">
            <span aria-hidden="true">↓</span> Instalar aplicação
          </button>
          <p class="hint" id="install-hint">Instala o Seichin Dojo no ecrã inicial do teu dispositivo.</p>
        </div>

        <div class="separator"></div>

        <div class="action-group">
          <h2>Conta Google</h2>
          <p class="hint">Inicia sessão para autorizar o acesso à pasta e às folhas do Seichin Dojo no teu Google Drive.</p>
          <button class="button button-google" id="google-login" type="button" disabled>
            Continuar com Google
          </button>
          <p class="hint small">A autenticação Google será ativada na próxima etapa de integração.</p>
        </div>

        <div class="action-group">
          <h2>Estrutura de dados</h2>
          <p class="hint">Depois de iniciares sessão, a aplicação verifica se a estrutura já existe e permite criar apenas o que estiver em falta.</p>
          <button class="button button-primary" id="create-structure" type="button" disabled>
            Criar estrutura no Google Sheets
          </button>
          <p class="status" id="setup-status" role="status">A aguardar autenticação Google.</p>
        </div>
      </section>
      <footer>Seichin Dojo · Gestão</footer>
    </main>`;

  const installButton = root.querySelector("#install-app");
  const installHint = root.querySelector("#install-hint");

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installPrompt = event;
    installButton.disabled = false;
    installHint.textContent = "A aplicação está pronta para ser instalada.";
  });

  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    installButton.disabled = true;
    installButton.textContent = "Aplicação instalada";
    installHint.textContent = "O Seichin Dojo já está instalado neste dispositivo.";
  });

  const isStandalone = window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;

  if (isStandalone) {
    installButton.disabled = true;
    installButton.textContent = "Aplicação instalada";
    installHint.textContent = "Já estás a utilizar o Seichin Dojo como aplicação.";
  } else {
    installButton.addEventListener("click", async () => {
      if (installPrompt) {
        installPrompt.prompt();
        const choice = await installPrompt.userChoice;
        installPrompt = null;
        installHint.textContent = choice.outcome === "accepted"
          ? "Instalação aceite. Segue os passos apresentados pelo dispositivo."
          : "Podes instalar mais tarde através do menu do navegador.";
        return;
      }

      installHint.textContent = location.protocol !== "https:" && location.hostname !== "localhost"
        ? "A instalação requer que a aplicação esteja publicada num endereço HTTPS."
        : "Se o navegador não mostrar a instalação automática, abre o menu do Chrome e escolhe «Instalar aplicação» ou «Adicionar ao ecrã inicial».";
    });
  }
}
