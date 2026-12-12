/* Tavri — ícones e marca (um lugar só). */
window.Tavri = window.Tavri || {};
(function (Tavri) {
  const ICONES = {
    busca: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/>',
    mais: '<path d="M12 5v14M5 12h14"/>',
    fechar: '<path d="M6 6l12 12M18 6 6 18"/>',
    pontos: '<circle cx="12" cy="5" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="19" r="1.4" fill="currentColor"/>',
    olho: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    alerta: '<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v5M12 17.5v.5"/>',
    check: '<path d="m4 12 5 5L20 6"/>',
    copiar: '<rect x="8" y="8" width="12" height="12"/><path d="M4 16V4h12"/>',
    lixo: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    seta: '<path d="M4 12h16M14 6l6 6-6 6"/>',
    voltar: '<path d="M20 12H4M10 6l-6 6 6 6"/>',
    filtro: '<path d="M4 6h16M7 12h10M10 18h4"/>',
    conta: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>',
    calendario: '<rect x="3.5" y="5" width="17" height="15.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    esq: '<path d="M15 5l-7 7 7 7"/>',
    dir: '<path d="M9 5l7 7-7 7"/>',
    baixo: '<path d="M5 9l7 7 7-7"/>',
    imagem: '<rect x="3.5" y="4.5" width="17" height="15"/><circle cx="9" cy="10" r="1.8"/><path d="M4 18l5.5-5 4 3.5 3-2.5 3.5 3.5"/>',
    instagram: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r="1.1" fill="currentColor"/>',
    facebook: '<circle cx="12" cy="12" r="9"/><path d="M13 21v-7h3M10 12h6M13 12V9.5c0-1.5 1-2.5 2.5-2.5"/>',
    brilho: '<path d="M11 3l1.8 5.2L18 10l-5.2 1.8L11 17l-1.8-5.2L4 10l5.2-1.8L11 3Z"/><path d="M19 15v5M16.5 17.5h5"/>',
    vazio: '',
  };
  Tavri.icone = (nome, classe) => `<svg class="ic ${classe || ""}" viewBox="0 0 24 24" aria-hidden="true">${ICONES[nome]}</svg>`;
  Tavri.marca = '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="9" fill="none" stroke="currentColor" stroke-width="3"/><path d="M16 4.5v3M6.5 9.2l2.1 2.1M25.5 9.2l-2.1 2.1" stroke="currentColor" stroke-width="2"/><path d="M1 16h30" style="stroke:var(--acao)" stroke-width="3"/></svg>';
})(window.Tavri);
