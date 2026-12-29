export function renderShell(root) {
  if (!root) return;
  root.innerHTML = `
    <main class="boot">
      <span class="brand">SEICHIN DOJO</span>
      <p>Estrutura inicial pronta.</p>
    </main>`;
}
