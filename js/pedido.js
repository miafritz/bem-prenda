/* =====================================================
   BEM PRENDADA — PÁGINA DE PEDIDO

   Sabores, tamanhos e preços: data/produtos.json
   WhatsApp e prazo mínimo:    data/configuracoes.json

   Preços no JSON:
   número = soma no total | 0 = já incluso | null = sob consulta
===================================================== */

// O cento é dividido em grupos de 25 docinhos, por isso cabem até 4 sabores.
const UNIDADES_POR_CENTO = 100;
const GRUPO_DE_DOCINHOS = 25;
const MAXIMO_DE_SABORES = UNIDADES_POR_CENTO / GRUPO_DE_DOCINHOS;

let cardapio = {};
let configuracoes = {};
let carrinho = carregarCarrinho();
let indiceEmEdicao = null;
let ignorarPopstate = false;

const elementos = {
  aviso: document.querySelector("#aviso-carregamento"),
  inicio: document.querySelector("#tela-inicial"),
  bolo: document.querySelector("#tela-bolo"),
  doces: document.querySelector("#tela-doces"),
  formBolo: document.querySelector("#form-bolo"),
  formDoces: document.querySelector("#form-doces"),
  resumo: document.querySelector(".resumo-pedido"),
  listaCarrinho: document.querySelector("#lista-carrinho"),
  subtotal: document.querySelector("#subtotal-pedido"),
  contador: document.querySelector("#contador-itens"),
  avisoOrcamento: document.querySelector("#aviso-orcamento"),
  dataEvento: document.querySelector("#data-evento"),
  finalizar: document.querySelector("#botao-finalizar")
};

document.addEventListener("DOMContentLoaded", iniciar);

/* ========================================
   INICIALIZAÇÃO
======================================== */

async function iniciar() {
  try {
    [cardapio, configuracoes] = await Promise.all([
      lerJson("./data/produtos.json"),
      lerJson("./data/configuracoes.json")
    ]);

    prepararFormularioBolo();
    prepararFormularioDoces();
    prepararData();
    configurarEventos();

    atualizarValoresDoCarrinho();
    atualizarResumo();
    atualizarPrecosIniciais();

    elementos.aviso.hidden = true;
    abrirPeloEndereco();

  } catch (erro) {
    console.error(erro);

    elementos.aviso.hidden = false;
    elementos.aviso.textContent = textoDoErro(erro);
  }
}

// Quem edita o site no próprio computador vê o arquivo e a linha do erro.
// Quem visita o site publicado vê só um aviso simples.
function textoDoErro(erro) {
  if (location.protocol === "file:") {
    return "Abra o site pelo Live Server. Aberto direto da pasta, o navegador não deixa ler os arquivos de data/.";
  }

  if (["localhost", "127.0.0.1"].includes(location.hostname)) {
    return `Erro nos dados do site. ${erro.message}`;
  }

  return "Não foi possível carregar as opções agora. Atualize a página ou tente de novo em alguns minutos.";
}

function configurarEventos() {
  document.querySelector("#botao-adicionar-bolo")
    .addEventListener("click", () => abrirTela("bolo"));

  document.querySelector("#botao-adicionar-doces")
    .addEventListener("click", () => abrirTela(cardapio.docinhos[0].id));

  document.querySelectorAll("[data-voltar-inicio]").forEach(botao => {
    botao.addEventListener("click", () => voltarAoInicio());
  });

  document.querySelector("#bolo-quantidade-recheios")
    .addEventListener("change", () => renderizarCamposRecheios());

  // Qualquer escolha no formulário atualiza o campo da decoração e o preço.
  elementos.formBolo.addEventListener("change", atualizarFormularioBolo);
  elementos.formBolo.addEventListener("submit", adicionarBolo);

  document.querySelector("#doces-tipo")
    .addEventListener("change", () => atualizarPrecoDoces());

  document.querySelector("#lista-sabores-doces")
    .addEventListener("change", atualizarEstadoSabores);

  elementos.formDoces.addEventListener("submit", adicionarDoces);

  elementos.listaCarrinho.addEventListener("click", tratarAcoesCarrinho);

  elementos.finalizar.addEventListener("click", finalizarPedido);

  // A própria página decide onde parar ao trocar de tela.
  history.scrollRestoration = "manual";

  window.addEventListener("popstate", () => {
    if (ignorarPopstate) {
      ignorarPopstate = false;
      return;
    }

    abrirPeloEndereco();
  });
}

/* ========================================
   FUNÇÕES GERAIS
======================================== */

function buscarPorNome(lista, nome) {
  return lista.find(item => item.nome === nome);
}

function docinhoPorId(id) {
  return cardapio.docinhos.find(docinho => docinho.id === id);
}

function formatarDinheiro(valor) {
  return Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL"
  });
}

function textoComPreco(item) {
  if (item.preco == null) return `${item.nome} (sob consulta)`;
  if (item.preco > 0) return `${item.nome} (+ ${precoCurto(item.preco)})`;

  return item.nome;
}

function preencherSelect(seletor, opcoes) {
  document.querySelector(seletor).replaceChildren(
    ...opcoes.map(({ valor, texto }) => new Option(texto, valor))
  );
}

// Cria uma linha clicável de checkbox ou radio.
function criarOpcao({ tipo, nome = "", classe = "", valor, texto, marcado = false }) {
  const label = document.createElement("label");
  label.className = `opcao-${tipo}`;

  const input = document.createElement("input");
  input.type = tipo;
  input.name = nome;
  input.className = classe;
  input.value = valor;
  input.checked = marcado;

  const span = document.createElement("span");
  span.textContent = texto;

  label.append(input, span);

  return label;
}

function criarId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function atualizarPrecosIniciais() {
  const menorBolo = Math.min(...cardapio.bolo.tamanhos.map(item => item.preco));
  const menorCento = Math.min(...cardapio.docinhos.map(item => item.precoDoCento));

  document.querySelector("#preco-inicial-bolo").textContent =
    `A partir de ${formatarDinheiro(menorBolo)}`;

  document.querySelector("#preco-inicial-doces").textContent =
    `A partir de ${formatarDinheiro(menorCento)} o cento`;
}

/* ========================================
   TROCA DE TELAS

   O endereço acompanha a tela (#bolo, #doces-gourmet...). Assim o
   botão voltar do celular volta para os produtos, e os cards da
   página inicial abrem direto o formulário certo.
======================================== */

function abrirTela(endereco) {
  history.pushState({ interno: true }, "", `#${endereco}`);
  abrirPeloEndereco();
}

function abrirPeloEndereco() {
  const endereco = location.hash.slice(1);

  indiceEmEdicao = null;

  if (endereco === "bolo") {
    abrirNovoBolo();
  } else if (docinhoPorId(endereco)) {
    abrirNovosDoces(endereco);
  } else {
    mostrarTela("inicio");
  }
}

function voltarAoInicio({ mostrarResumo = false } = {}) {
  indiceEmEdicao = null;
  mostrarTela("inicio", mostrarResumo);

  if (history.state?.interno) {
    ignorarPopstate = true;
    history.back();
  } else {
    history.replaceState(null, "", location.pathname + location.search);
  }
}

function mostrarTela(tela, mostrarResumo = false) {
  elementos.inicio.hidden = tela !== "inicio";
  elementos.bolo.hidden = tela !== "bolo";
  elementos.doces.hidden = tela !== "doces";

  if (mostrarResumo) {
    elementos.resumo.scrollIntoView({ behavior: "smooth" });
    return;
  }

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

/* ========================================
   FORMULÁRIO DO BOLO
======================================== */

function abrirNovoBolo() {
  elementos.formBolo.reset();
  prepararFormularioBolo();
  mudarBotao(elementos.formBolo, "Adicionar bolo à encomenda");
  mostrarTela("bolo");
}

function prepararFormularioBolo() {
  const { tamanhos, massas, coberturas, quantidadeDeRecheios } = cardapio.bolo;

  preencherSelect("#bolo-tamanho", tamanhos.map(item => ({
    valor: item.nome,
    texto: `${item.nome} · ${precoCurto(item.preco)} (serve ${item.serve})`
  })));

  preencherSelect("#bolo-massa", massas.map(nome => ({
    valor: nome,
    texto: nome
  })));

  preencherSelect("#bolo-cobertura", coberturas.map(item => ({
    valor: item.nome,
    texto: textoComPreco(item)
  })));

  const { minimo, maximo, inclusosNoPreco } = quantidadeDeRecheios;
  const quantidades = [];

  for (let numero = minimo; numero <= maximo; numero++) {
    quantidades.push({
      valor: numero,
      texto: numero === 1 ? "1 recheio" : `${numero} recheios`
    });
  }

  preencherSelect("#bolo-quantidade-recheios", quantidades);
  document.querySelector("#bolo-quantidade-recheios").value = inclusosNoPreco;

  renderizarCamposRecheios([]);
  renderizarDecoracoes();
  renderizarAdicionais();
  atualizarFormularioBolo();
}

// Sem argumento, mantém os sabores que o cliente já tinha escolhido.
function renderizarCamposRecheios(escolhidos = obterRecheios()) {
  const quantidade = Number(
    document.querySelector("#bolo-quantidade-recheios").value
  );

  const campos = [];

  for (let i = 0; i < quantidade; i++) {
    campos.push(criarCampoRecheio(i, escolhidos[i]));
  }

  document.querySelector("#campos-recheios").replaceChildren(...campos);
}

function criarCampoRecheio(indice, escolhido) {
  const campo = document.createElement("div");
  campo.className = "campo-recheio";

  const grupo = document.createElement("div");
  grupo.className = "campo-grupo";

  const label = document.createElement("label");
  label.htmlFor = `bolo-recheio-${indice}`;
  label.textContent = `Sabor do recheio ${indice + 1}`;

  const select = document.createElement("select");
  select.id = `bolo-recheio-${indice}`;
  select.className = "sabor-recheio";
  select.required = true;
  select.append(...cardapio.bolo.recheios.map(nome => new Option(nome, nome)));

  if (escolhido) select.value = escolhido.sabor;

  grupo.append(label, select);

  const acompanhamentos = document.createElement("fieldset");
  acompanhamentos.className = "campo-grupo campo-opcoes";

  const titulo = document.createElement("legend");
  titulo.textContent = `Acompanhamentos do recheio ${indice + 1} (opcionais)`;

  acompanhamentos.append(
    titulo,
    ...cardapio.bolo.acompanhamentos.map(item =>
      criarAcompanhamento(item, escolhido?.acompanhamentos.find(({ nome }) => nome === item.nome))
    )
  );

  campo.append(grupo, acompanhamentos);

  return campo;
}

function criarAcompanhamento(item, escolhido) {
  const acompanhamento = document.createElement("div");
  acompanhamento.className = "acompanhamento";

  const opcao = criarOpcao({
    tipo: "checkbox",
    classe: "acompanhamento-recheio",
    valor: item.nome,
    texto: textoComPreco(item),
    marcado: Boolean(escolhido)
  });

  acompanhamento.append(opcao);

  // Ex.: "Frutas" abre uma lista para escolher qual fruta.
  if (item.opcoes) {
    const select = document.createElement("select");
    select.setAttribute("aria-label", `${item.nome}: qual?`);
    select.append(...item.opcoes.map(nome => new Option(nome, nome)));
    select.hidden = !escolhido;

    if (escolhido) select.value = escolhido.opcao;

    opcao.querySelector("input").addEventListener("change", evento => {
      select.hidden = !evento.target.checked;
    });

    acompanhamento.append(select);
  }

  return acompanhamento;
}

function renderizarDecoracoes(escolhida = cardapio.bolo.decoracoes[0].nome) {
  document.querySelector("#lista-decoracoes").replaceChildren(
    ...cardapio.bolo.decoracoes.map(item => criarOpcao({
      tipo: "radio",
      nome: "decoracao",
      valor: item.nome,
      texto: item.preco === 0
        ? `${item.nome} (inclusa no valor)`
        : textoComPreco(item),
      marcado: item.nome === escolhida
    }))
  );
}

function renderizarAdicionais(escolhidos = []) {
  document.querySelector("#lista-adicionais").replaceChildren(
    ...cardapio.bolo.adicionais.map(item => criarOpcao({
      tipo: "checkbox",
      classe: "adicional-bolo",
      valor: item.nome,
      texto: textoComPreco(item),
      marcado: escolhidos.includes(item.nome)
    }))
  );
}

function obterRecheios() {
  return [...document.querySelectorAll(".campo-recheio")].map(campo => ({
    sabor: campo.querySelector(".sabor-recheio").value,

    acompanhamentos: [
      ...campo.querySelectorAll(".acompanhamento-recheio:checked")
    ].map(input => ({
      nome: input.value,
      opcao: input.closest(".acompanhamento").querySelector("select")?.value
    }))
  }));
}

function obterDadosBolo() {
  const decoracao = document.querySelector(
    'input[name="decoracao"]:checked'
  ).value;

  const { pedirDescricao } = buscarPorNome(cardapio.bolo.decoracoes, decoracao);

  return {
    tamanho: document.querySelector("#bolo-tamanho").value,
    massa: document.querySelector("#bolo-massa").value,
    recheios: obterRecheios(),
    cobertura: document.querySelector("#bolo-cobertura").value,
    decoracao,

    // Quem descreve a festa e depois volta para a simples não manda o texto antigo.
    descricaoDecoracao: pedirDescricao
      ? document.querySelector("#bolo-descricao-decoracao").value.trim()
      : "",

    adicionais: [
      ...document.querySelectorAll(".adicional-bolo:checked")
    ].map(input => input.value),

    observacoes: document.querySelector("#bolo-observacoes").value.trim()
  };
}

// Soma os preços do JSON e avisa se alguma escolha está sob consulta.
function calcularBolo(dados) {
  const { bolo } = cardapio;

  const escolhas = [
    buscarPorNome(bolo.tamanhos, dados.tamanho),
    buscarPorNome(bolo.coberturas, dados.cobertura),
    buscarPorNome(bolo.decoracoes, dados.decoracao),

    ...dados.adicionais.map(nome => buscarPorNome(bolo.adicionais, nome)),

    ...dados.recheios.flatMap(recheio =>
      recheio.acompanhamentos.map(({ nome }) => buscarPorNome(bolo.acompanhamentos, nome))
    )
  ];

  const temRecheioExtra =
    dados.recheios.length > bolo.quantidadeDeRecheios.inclusosNoPreco;

  return {
    valor: escolhas.reduce((soma, item) => soma + Number(item?.preco || 0), 0),
    precisaOrcamento: temRecheioExtra || escolhas.some(item => item?.preco == null)
  };
}

function atualizarFormularioBolo() {
  const dados = obterDadosBolo();
  const { valor, precisaOrcamento } = calcularBolo(dados);
  const { tipoDeBolo, pedirDescricao } = buscarPorNome(cardapio.bolo.decoracoes, dados.decoracao);

  document.querySelector("#campo-descricao-decoracao").hidden = !pedirDescricao;
  document.querySelector("#bolo-descricao-decoracao").required = pedirDescricao;

  document.querySelector("#titulo-preco-bolo").textContent =
    `Valor conhecido deste ${tipoDeBolo.toLowerCase()}`;

  document.querySelector("#preco-bolo").textContent = formatarDinheiro(valor);

  document.querySelector("#aviso-preco-bolo").textContent = precisaOrcamento
    ? "Este valor não inclui o que está sob consulta. A confeitaria confirma pelo WhatsApp."
    : "Valor com as opções escolhidas. Confirme os detalhes pelo WhatsApp.";
}

function descreverBolo(dados) {
  const { serve } = buscarPorNome(cardapio.bolo.tamanhos, dados.tamanho);

  const recheios = dados.recheios.map((recheio, indice) => {
    const acompanhamentos = recheio.acompanhamentos
      .map(({ nome, opcao }) => opcao ? `${nome}: ${opcao}` : nome)
      .join(", ");

    return acompanhamentos
      ? `Recheio ${indice + 1}: ${recheio.sabor} — acompanhamentos: ${acompanhamentos}`
      : `Recheio ${indice + 1}: ${recheio.sabor}`;
  });

  return [
    `${dados.tamanho} (${serve} porções)`,
    `Massa: ${dados.massa}`,
    ...recheios,
    `Cobertura: ${dados.cobertura}`,
    dados.decoracao,
    dados.descricaoDecoracao && `Descrição da decoração: ${dados.descricaoDecoracao}`,
    dados.adicionais.length > 0 && `Adicionais: ${dados.adicionais.join(", ")}`,
    dados.observacoes && `Observações: ${dados.observacoes}`
  ].filter(Boolean);
}

function adicionarBolo(evento) {
  evento.preventDefault();

  const dados = obterDadosBolo();

  salvarItem({
    tipo: "bolo",

    // "Bolo simples" ou "Bolo de festa": quem define é a decoração.
    nome: buscarPorNome(cardapio.bolo.decoracoes, dados.decoracao).tipoDeBolo,

    descricao: descreverBolo(dados),
    ...calcularBolo(dados),
    configuracao: dados
  });
}

/* ========================================
   FORMULÁRIO DOS DOCINHOS
======================================== */

function abrirNovosDoces(id) {
  prepararFormularioDoces(id);
  mudarBotao(elementos.formDoces, "Adicionar cento à encomenda");
  mostrarTela("doces");
}

function prepararFormularioDoces(id = cardapio.docinhos[0].id, escolhidos = []) {
  preencherSelect("#doces-tipo", cardapio.docinhos.map(docinho => ({
    valor: docinho.id,
    texto: `${docinho.nome} · ${precoCurto(docinho.precoDoCento)}`
  })));

  document.querySelector("#doces-tipo").value = id;

  atualizarPrecoDoces(escolhidos);
}

function atualizarPrecoDoces(escolhidos = []) {
  const docinho = docinhoPorId(document.querySelector("#doces-tipo").value);

  document.querySelector("#preco-doces").textContent =
    formatarDinheiro(docinho.precoDoCento);

  document.querySelector("#lista-sabores-doces").replaceChildren(
    ...docinho.sabores.map(nome =>
      criarLinhaSabor(nome, escolhidos.find(sabor => sabor.nome === nome))
    )
  );

  atualizarEstadoSabores();
}

function criarLinhaSabor(nome, escolhido) {
  const linha = document.createElement("div");
  linha.className = "sabor-doce-linha";

  const label = document.createElement("label");

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "checkbox-sabor";
  checkbox.value = nome;
  checkbox.checked = Boolean(escolhido);

  const texto = document.createElement("span");
  texto.textContent = nome;

  label.append(checkbox, texto);

  const quantidade = document.createElement("select");
  quantidade.className = "quantidade-sabor";
  quantidade.setAttribute("aria-label", `Quantidade de ${nome}`);
  quantidade.disabled = !escolhido;

  for (let unidades = GRUPO_DE_DOCINHOS; unidades <= UNIDADES_POR_CENTO; unidades += GRUPO_DE_DOCINHOS) {
    quantidade.append(new Option(`${unidades} unidades`, unidades));
  }

  if (escolhido) quantidade.value = escolhido.quantidade;

  checkbox.addEventListener("change", () => {
    if (linhasSelecionadas().length > MAXIMO_DE_SABORES) {
      checkbox.checked = false;
      alert(`Você pode escolher no máximo ${MAXIMO_DE_SABORES} sabores por cento.`);
      return;
    }

    quantidade.disabled = !checkbox.checked;
    distribuirQuantidades();
  });

  linha.append(label, quantidade);

  return linha;
}

function linhasSelecionadas() {
  return [...document.querySelectorAll(".sabor-doce-linha")].filter(linha =>
    linha.querySelector(".checkbox-sabor").checked
  );
}

// Divide o cento entre os sabores marcados. O último fica com o que sobrar.
function distribuirQuantidades() {
  const linhas = linhasSelecionadas();
  const gruposPorSabor = Math.floor(MAXIMO_DE_SABORES / linhas.length);

  linhas.forEach((linha, indice) => {
    const ultimo = indice === linhas.length - 1;

    const grupos = ultimo
      ? MAXIMO_DE_SABORES - gruposPorSabor * indice
      : gruposPorSabor;

    linha.querySelector(".quantidade-sabor").value = grupos * GRUPO_DE_DOCINHOS;
  });
}

function obterSabores() {
  return linhasSelecionadas().map(linha => ({
    nome: linha.querySelector(".checkbox-sabor").value,
    quantidade: Number(linha.querySelector(".quantidade-sabor").value)
  }));
}

function somarUnidades(sabores) {
  return sabores.reduce((soma, sabor) => soma + sabor.quantidade, 0);
}

function atualizarEstadoSabores() {
  const estado = document.querySelector("#estado-sabores");
  const sabores = obterSabores();

  if (!document.querySelector(".sabor-doce-linha")) {
    estado.textContent = "Estamos atualizando os sabores deste tipo. Tente de novo mais tarde.";
  } else if (sabores.length === 0) {
    estado.textContent = "Selecione pelo menos um sabor.";
  } else {
    estado.textContent =
      `${sabores.length}/${MAXIMO_DE_SABORES} sabores selecionados · ${somarUnidades(sabores)}/${UNIDADES_POR_CENTO} unidades`;
  }
}

function adicionarDoces(evento) {
  evento.preventDefault();

  const docinho = docinhoPorId(document.querySelector("#doces-tipo").value);
  const sabores = obterSabores();
  const total = somarUnidades(sabores);

  if (sabores.length === 0) {
    alert("Selecione pelo menos um sabor de docinho.");
    return;
  }

  if (total !== UNIDADES_POR_CENTO) {
    alert(
      `A quantidade precisa fechar ${UNIDADES_POR_CENTO} unidades. Atualmente são ${total}. Ajuste as quantidades.`
    );

    return;
  }

  salvarItem({
    tipo: "doces",
    nome: docinho.nome,
    descricao: sabores.map(sabor => `${sabor.nome}: ${sabor.quantidade} unidades`),
    valor: docinho.precoDoCento,
    precisaOrcamento: false,
    configuracao: { produto: docinho.id, sabores }
  });
}

/* ========================================
   EDITAR PRODUTOS DO CARRINHO
======================================== */

function editarProduto(indice) {
  const { tipo, configuracao } = carrinho[indice];

  if (tipo === "bolo") {
    abrirTela("bolo");
    editarBolo(configuracao);
  } else {
    abrirTela(configuracao.produto);
    editarDoces(configuracao);
  }

  indiceEmEdicao = indice;
}

function editarBolo(dados) {
  document.querySelector("#bolo-tamanho").value = dados.tamanho;
  document.querySelector("#bolo-massa").value = dados.massa;
  document.querySelector("#bolo-quantidade-recheios").value = dados.recheios.length;
  document.querySelector("#bolo-cobertura").value = dados.cobertura;
  document.querySelector("#bolo-descricao-decoracao").value = dados.descricaoDecoracao;
  document.querySelector("#bolo-observacoes").value = dados.observacoes;

  renderizarCamposRecheios(dados.recheios);
  renderizarDecoracoes(dados.decoracao);
  renderizarAdicionais(dados.adicionais);
  atualizarFormularioBolo();

  mudarBotao(elementos.formBolo, "Salvar alterações");
}

function editarDoces(dados) {
  prepararFormularioDoces(dados.produto, dados.sabores);
  mudarBotao(elementos.formDoces, "Salvar alterações");
}

function mudarBotao(formulario, texto) {
  formulario.querySelector('button[type="submit"]').textContent = texto;
}

/* ========================================
   CARRINHO
======================================== */

function salvarItem(item) {
  if (indiceEmEdicao !== null) {
    carrinho[indiceEmEdicao] = { ...item, id: carrinho[indiceEmEdicao].id };
  } else {
    carrinho.push({ ...item, id: criarId() });
  }

  salvarCarrinho();
  voltarAoInicio({ mostrarResumo: true });
}

function salvarCarrinho() {
  guardarCarrinho(carrinho);
  atualizarResumo();
}

// O carrinho fica salvo no navegador. Se um preço mudar no JSON, ele acompanha.
function atualizarValoresDoCarrinho() {
  carrinho.forEach(item => {
    if (item.tipo === "bolo") {
      Object.assign(item, calcularBolo(item.configuracao));
      return;
    }

    const docinho = docinhoPorId(item.configuracao.produto);
    if (docinho) item.valor = docinho.precoDoCento;
  });
}

// "1 item" ou "2 itens"
function contarItens() {
  return `${carrinho.length} ${carrinho.length === 1 ? "item" : "itens"}`;
}

function temItemSobConsulta() {
  return carrinho.some(item => item.precisaOrcamento);
}

function calcularSubtotal() {
  return carrinho.reduce(
    (soma, item) => soma + Number(item.valor || 0),
    0
  );
}

function atualizarResumo() {
  elementos.listaCarrinho.innerHTML = "";

  if (carrinho.length === 0) {
    elementos.listaCarrinho.innerHTML =
      '<p class="carrinho-vazio">Você ainda não adicionou nenhum produto.</p>';
  }

  carrinho.forEach(item => {
    const artigo = document.createElement("article");
    artigo.className = "item-carrinho";

    const conteudo = document.createElement("div");
    conteudo.className = "item-carrinho-conteudo";

    const titulo = document.createElement("h3");
    titulo.textContent = item.nome;

    const descricao = document.createElement("div");
    descricao.className = "item-carrinho-descricao";

    item.descricao.forEach(linha => {
      const paragrafo = document.createElement("p");
      paragrafo.textContent = linha;
      descricao.appendChild(paragrafo);
    });

    const acoes = document.createElement("div");
    acoes.className = "acoes-item";

    const editar = document.createElement("button");
    editar.type = "button";
    editar.className = "botao-texto botao-editar";
    editar.dataset.acao = "editar";
    editar.dataset.id = item.id;
    editar.setAttribute("aria-label", `Editar ${item.nome}`);
    editar.innerHTML = '<span aria-hidden="true">✏️</span> Editar';

    const remover = document.createElement("button");
    remover.type = "button";
    remover.className = "botao-texto botao-remover";
    remover.dataset.acao = "remover";
    remover.dataset.id = item.id;
    remover.setAttribute("aria-label", `Excluir ${item.nome}`);
    remover.innerHTML = '<span aria-hidden="true">🗑️</span> Excluir';

    acoes.append(editar, remover);

    conteudo.append(titulo, descricao, acoes);

    const valor = document.createElement("strong");
    valor.textContent = formatarDinheiro(item.valor);

    artigo.append(conteudo, valor);

    elementos.listaCarrinho.appendChild(artigo);
  });

  elementos.subtotal.textContent = formatarDinheiro(calcularSubtotal());

  elementos.contador.textContent = contarItens();
  elementos.avisoOrcamento.hidden = !temItemSobConsulta();
  elementos.finalizar.disabled = carrinho.length === 0;
}

function tratarAcoesCarrinho(evento) {
  const botao = evento.target.closest("button[data-acao]");

  if (!botao) return;

  const indice = carrinho.findIndex(
    item => item.id === botao.dataset.id
  );

  if (indice === -1) return;

  if (botao.dataset.acao === "editar") {
    editarProduto(indice);
    return;
  }

  if (botao.dataset.acao === "remover") {
    const confirmar = confirm(
      "Deseja realmente remover este produto da encomenda?"
    );

    if (!confirmar) return;

    carrinho.splice(indice, 1);

    salvarCarrinho();
  }
}

/* ========================================
   DATA DA ENCOMENDA
======================================== */

// Hoje + prazo mínimo, no formato do campo de data (AAAA-MM-DD).
function dataMinima() {
  const data = new Date();
  data.setDate(data.getDate() + Number(configuracoes.prazoMinimoEncomendaDias || 0));

  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");

  return `${data.getFullYear()}-${mes}-${dia}`;
}

function formatarData(data) {
  const [ano, mes, dia] = data.split("-");
  return `${dia}/${mes}/${ano}`;
}

function prepararData() {
  elementos.dataEvento.min = dataMinima();

  document.querySelector("#ajuda-data").textContent =
    `Encomendas com pelo menos ${formatarPrazo(configuracoes.prazoMinimoEncomendaDias)} de antecedência.`;
}

/* ========================================
   FINALIZAR E ENVIAR PELO WHATSAPP
======================================== */

// Aceita o número com ou sem o 55. Sem ele, o DDD 51 seria lido como Peru.
function numeroWhatsapp() {
  const numero = String(configuracoes.whatsapp || "").replace(/\D/g, "");
  const semCodigoDoBrasil = numero.length === 10 || numero.length === 11;

  return semCodigoDoBrasil ? `55${numero}` : numero;
}

function finalizarPedido() {
  if (carrinho.length === 0) return;

  const whatsapp = numeroWhatsapp();

  if (!whatsapp) {
    console.error('Preencha o campo "whatsapp" em data/configuracoes.json.');
    alert("O envio pelo WhatsApp está indisponível no momento. Tente de novo mais tarde.");
    return;
  }

  const campoNome = document.querySelector("#nome-cliente");
  const nome = campoNome.value.trim();
  const data = elementos.dataEvento.value;

  const observacoes = document.querySelector(
    "#observacoes-pedido"
  ).value.trim();

  if (!nome) {
    alert("Informe seu nome para continuar.");
    campoNome.focus();
    return;
  }

  if (!data || data < dataMinima()) {
    alert(`Escolha uma data a partir de ${formatarData(dataMinima())}.`);
    elementos.dataEvento.focus();
    return;
  }

  const linhas = [
    `Olá! Meu nome é ${nome} e gostaria de solicitar uma encomenda pela ${configuracoes.marca}.`,
    "",
    `MEU PEDIDO (${contarItens()}):`
  ];

  carrinho.forEach((item, index) => {
    linhas.push("");
    linhas.push(`${index + 1}. ${item.nome}`);

    item.descricao.forEach(detalhe => {
      linhas.push(`- ${detalhe}`);
    });

    linhas.push(`Valor conhecido: ${formatarDinheiro(item.valor)}`);

    if (item.precisaOrcamento) {
      linhas.push(
        "- Possui personalizações/adicionais que precisam de orçamento."
      );
    }
  });

  const total = formatarDinheiro(calcularSubtotal());

  linhas.push("");
  linhas.push(
    `Valor total: ${total}${temItemSobConsulta() ? " + itens sob consulta" : ""}`
  );

  linhas.push(`Data desejada: ${formatarData(data)}`);

  if (observacoes) {
    linhas.push(`Observações gerais: ${observacoes}`);
  }

  linhas.push("");
  linhas.push("Se necessário, posso enviar referências e imagens por aqui.");
  linhas.push(
    "Aguardo a confirmação de disponibilidade e do valor final. Agradeço desde já!"
  );

  const url =
    `https://wa.me/${whatsapp}?text=${encodeURIComponent(linhas.join("\n"))}`;

  window.open(url, "_blank", "noopener,noreferrer");
}
