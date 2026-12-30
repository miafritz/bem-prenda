// Leitura dos arquivos da pasta data/. Usado na página inicial e na de pedido.

async function lerJson(caminho) {
  const resposta = await fetch(caminho);

  if (!resposta.ok) {
    throw new Error(`${caminho}: arquivo não encontrado (${resposta.status}).`);
  }

  try {
    return await resposta.json();
  } catch (erro) {
    const linha = erro.message.match(/line (\d+)/)?.[1];

    throw new Error(
      `${caminho}: confira as vírgulas e aspas${linha ? ` perto da linha ${linha}` : ""}.`,
      { cause: erro }
    );
  }
}

// "R$ 95" ou "R$ 97,50"
function precoCurto(valor) {
  return Number(valor).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: Number.isInteger(valor) ? 0 : 2
  });
}

// "1 dia" ou "3 dias"
function formatarPrazo(dias) {
  return `${dias} ${Number(dias) === 1 ? "dia" : "dias"}`;
}
