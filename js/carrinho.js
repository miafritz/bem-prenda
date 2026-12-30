// Carrinho guardado no navegador do cliente. Usado na página inicial e na de pedido.

const CHAVE_CARRINHO = "bemPrendaCarrinho";

function carregarCarrinho() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE_CARRINHO));
    return Array.isArray(salvo) ? salvo : [];
  } catch {
    return [];
  }
}

function guardarCarrinho(itens) {
  try {
    localStorage.setItem(CHAVE_CARRINHO, JSON.stringify(itens));
  } catch (erro) {
    // Navegador sem espaço ou bloqueando dados: o pedido continua valendo nesta visita.
    console.warn("O carrinho não pôde ser salvo.", erro);
  }
}
