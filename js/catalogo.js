// Cardápio da página inicial.
// Os cards ficam no index.html; preços, sabores, prazo e filtros vêm da pasta data/.

montarCatalogo();

async function montarCatalogo() {
  try {
    const [produtos, { categorias }, configuracoes] = await Promise.all([
      lerJson("./data/produtos.json"),
      lerJson("./data/categorias.json"),
      lerJson("./data/configuracoes.json")
    ]);

    preencherCards(produtos);
    preencherPrazo(configuracoes.prazoMinimoEncomendaDias);
    montarFiltros(categorias);
  } catch (erro) {
    // Se algo falhar, os cards continuam com o texto que está no HTML.
    console.error(erro);
  }
}

function preencherCards(produtos) {
  const menorPreco = Math.min(...produtos.bolo.tamanhos.map(item => item.preco));

  document.querySelectorAll('[data-preco="bolo"]').forEach(elemento => {
    elemento.textContent = precoCurto(menorPreco);
  });

  produtos.docinhos.forEach(docinho => {
    document.querySelectorAll(`[data-preco="${docinho.id}"]`).forEach(elemento => {
      elemento.textContent = precoCurto(docinho.precoDoCento);
    });

    document.querySelectorAll(`[data-sabores="${docinho.id}"]`).forEach(elemento => {
      if (docinho.sabores.length > 0) {
        elemento.textContent = resumirSabores(docinho.sabores);
      }
    });
  });
}

function preencherPrazo(dias) {
  document.querySelectorAll("[data-prazo]").forEach(elemento => {
    elemento.textContent = formatarPrazo(dias);
  });
}

// Lista até cinco sabores; se houver mais, mostra quatro e conta o resto.
function resumirSabores(sabores) {
  const nomes = sabores.length > 5
    ? [...sabores.slice(0, 4), `mais ${sabores.length - 4} sabores`]
    : sabores;

  return `${new Intl.ListFormat("pt-BR").format(nomes)}.`;
}

// Só aparecem as categorias que têm algum card na página.
// Para uma nova categoria entrar, crie o card com data-categoria="id-da-categoria".
function montarFiltros(categorias) {
  const area = document.querySelector(".category-pills");
  const cards = [...document.querySelectorAll(".product-card")];

  const comProduto = categorias.filter(categoria =>
    cards.some(card => card.dataset.categoria === categoria.id)
  );

  const botoes = [{ id: "todos", nome: "Todos" }, ...comProduto].map(categoria => {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "pill";
    botao.textContent = categoria.nome;
    botao.addEventListener("click", () => filtrar(categoria.id));
    botao.dataset.categoria = categoria.id;
    return botao;
  });

  function filtrar(id) {
    cards.forEach(card => {
      card.hidden = id !== "todos" && card.dataset.categoria !== id;
    });

    botoes.forEach(botao => {
      const escolhido = botao.dataset.categoria === id;
      botao.classList.toggle("selected", escolhido);
      botao.setAttribute("aria-pressed", String(escolhido));
    });
  }

  area.replaceChildren(...botoes);
  filtrar("todos");
}
