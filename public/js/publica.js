/* Crenvo — inicialização mínima de páginas públicas estáticas (privacidade, 404). */
window.Crenvo = window.Crenvo || {};
window.Crenvo.publica = true;
document.addEventListener("DOMContentLoaded", () => window.Crenvo.marcar && window.Crenvo.marcar());
