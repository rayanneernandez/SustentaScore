import type { Medicao, Ocorrencia, ParametrosScore, ScoreFaixa } from '../types';

/**
 * Pontuação com que todo contrato começa cada mês — pedido explícito da
 * usuária: o score NÃO é cumulativo entre meses, ele reinicia em 500 toda vez
 * que o mês vira, e as Ocorrências registradas naquele mês vão descontando a
 * partir daí. Mesma fórmula que já aparecia (só visualmente, sem ser calculada
 * de verdade) em "Cálculo do Score" ("Pontuação inicial do mês: 500").
 */
export const SCORE_INICIAL_MES = 500;

export type { ParametrosScore };

/**
 * Regras padrão do cálculo do score e do pagamento — o Administrador (e os perfis com acesso à tela
 * "Parâmetros do Score") define o padrão para os NOVOS contratos; cada contrato guarda a sua cópia (`Contrato.regrasScore`),
 * fixa depois do cadastro. Os valores abaixo são os padrões
 * do Indicador Nº 03 (Faixas de ajuste no pagamento): 5 a 4,5 → 100%; 4,5 a 3,5 → 95%; menor que
 * 3,5 → 90% (multiplicados por 100 no sistema, daí 500 / 450 / 350). A trava de pagamento mínimo
 * (90%) vale mesmo com o score abaixo de 350 (Zona Preta, que também prevê sanções).
 */
export const PARAMETROS_PADRAO: ParametrosScore = {
  limiteVerde: 450,
  limiteCinza: 350,
  pagamentoVerde: 100,
  pagamentoCinza: 95,
  pagamentoMinimo: 90,
  deducaoPasso: 25,
  deducaoMaxima: 500,
};

let parametros: ParametrosScore = { ...PARAMETROS_PADRAO };

/** Pagamento mínimo da NF (% do valor da NF da Unidade). `export let`: as telas veem o valor atual. */
export let PAGAMENTO_MINIMO_NF = PARAMETROS_PADRAO.pagamentoMinimo;

/** Abaixo desta pontuação o contrato está na Zona Preta (pagamento travado no mínimo). */
export let SCORE_ZONA_PRETA = PARAMETROS_PADRAO.limiteCinza;

/** Aceita só números válidos; qualquer campo inválido/ausente volta ao padrão. */
export function normalizarParametros(entrada: Partial<ParametrosScore> | null | undefined): ParametrosScore {
  const base = { ...PARAMETROS_PADRAO };
  if (!entrada) return base;
  for (const chave of Object.keys(base) as (keyof ParametrosScore)[]) {
    const v = Number(entrada[chave]);
    if (Number.isFinite(v) && v >= 0) base[chave] = v;
  }
  return base;
}

/** Erros de preenchimento dos parâmetros (lista vazia = pode salvar). */
export function validarParametros(p: ParametrosScore): string[] {
  const erros: string[] = [];
  if (!(p.limiteCinza > 0)) erros.push('O limite da Zona Cinza deve ser maior que zero.');
  if (p.limiteVerde <= p.limiteCinza) erros.push('O limite da Zona Verde deve ser maior que o da Zona Cinza.');
  if (p.limiteVerde > SCORE_INICIAL_MES) erros.push(`O limite da Zona Verde não pode passar de ${SCORE_INICIAL_MES} (pontuação inicial do mês).`);
  for (const [rotulo, v] of [['Pagamento da Zona Verde', p.pagamentoVerde], ['Pagamento da Zona Cinza', p.pagamentoCinza], ['Pagamento mínimo', p.pagamentoMinimo]] as const) {
    if (!(v > 0 && v <= 100)) erros.push(`${rotulo} deve ficar entre 1% e 100%.`);
  }
  if (p.pagamentoCinza > p.pagamentoVerde) erros.push('O pagamento da Zona Cinza não pode ser maior que o da Zona Verde.');
  if (p.pagamentoMinimo > p.pagamentoCinza) erros.push('O pagamento mínimo não pode ser maior que o da Zona Cinza.');
  if (!(p.deducaoPasso >= 1)) erros.push('O passo da dedução deve ser de 1 ponto ou mais.');
  if (p.deducaoMaxima < p.deducaoPasso) erros.push('A dedução máxima deve ser maior ou igual ao passo.');
  if (p.deducaoMaxima > SCORE_INICIAL_MES) erros.push(`A dedução máxima não pode passar de ${SCORE_INICIAL_MES}.`);
  return erros;
}

/** Aplica os parâmetros em todo o cálculo (chamado ao carregar os dados e ao salvar a tela de parâmetros). */
export function aplicarParametrosScore(novos: Partial<ParametrosScore> | null | undefined): ParametrosScore {
  parametros = normalizarParametros(novos);
  PAGAMENTO_MINIMO_NF = parametros.pagamentoMinimo;
  SCORE_ZONA_PRETA = parametros.limiteCinza;
  return parametros;
}

export function parametrosScoreAtuais(): ParametrosScore {
  return { ...parametros };
}

/** Valores permitidos de dedução numa ocorrência (ex.: 25, 50 … 500). */
export function opcoesDeducao(regras: ParametrosScore = parametros): number[] {
  const lista: number[] = [];
  for (let v = regras.deducaoPasso; v <= regras.deducaoMaxima; v += regras.deducaoPasso) lista.push(v);
  return lista;
}

/** Dedução padrão de uma ocorrência nova: a primeira da lista. */
export function deducaoPadrao(regras: ParametrosScore = parametros): number {
  return regras.deducaoPasso;
}

/** Textos das faixas para as telas: "500 a 450", "449 a 350", "Abaixo de 350". */
export function rotulosFaixas(regras: ParametrosScore = parametros) {
  const { limiteVerde, limiteCinza, pagamentoVerde, pagamentoCinza, pagamentoMinimo } = regras;
  return {
    verde: { intervalo: `${SCORE_INICIAL_MES} a ${limiteVerde}`, pagamento: pagamentoVerde },
    cinza: { intervalo: `${limiteVerde - 1} a ${limiteCinza}`, pagamento: pagamentoCinza },
    preto: { intervalo: `Abaixo de ${limiteCinza}`, pagamento: pagamentoMinimo },
  };
}

/** Faixas de pontuação e o respectivo percentual de liberação do pagamento da
 * NF — os mesmos limites já usados em Cálculo do Score e Medição e Pagamento. */
export function faixaDoScore(score: number, regras: ParametrosScore = parametros): ScoreFaixa {
  if (score >= regras.limiteVerde) return 'verde';
  if (score >= regras.limiteCinza) return 'cinza';
  return 'preto';
}

export function pagamentoDaFaixa(faixa: ScoreFaixa, regras: ParametrosScore = parametros): number {
  if (faixa === 'verde') return regras.pagamentoVerde;
  if (faixa === 'cinza') return regras.pagamentoCinza;
  return regras.pagamentoMinimo;
}

/** Percentual do pagamento da NF a aplicar pra um score — já com a trava de
 * {@link PAGAMENTO_MINIMO_NF} (nunca devolve menos que isso, qualquer que seja o score). */
export function pagamentoDoScore(score: number, regras: ParametrosScore = parametros): number {
  return Math.max(regras.pagamentoMinimo, pagamentoDaFaixa(faixaDoScore(score, regras), regras));
}

export interface ValorAPagar {
  /** % do valor da NF a pagar (conforme os parâmetros), já com a trava de pagamento mínimo. */
  percentual: number;
  /** Valor da NF × percentual — o que deve ser pago ao fornecedor. */
  valorAPagar: number;
  /** Quanto fica de fora do pagamento (valor da NF − valor a pagar). */
  desconto: number;
}

/**
 * Valor a pagar de uma NF a partir do valor nominal informado pelo gestor e do score do mês,
 * seguindo as faixas de pagamento do Indicador Nº 03 (ver {@link pagamentoDoScore}). Arredonda
 * pra centavo. Ex: NF de R$ 10.000 com score 400 (faixa 95%) → paga R$ 9.500, desconto R$ 500.
 */
export function calcularValorAPagar(valorNF: number, score: number, regras: ParametrosScore = parametros): ValorAPagar {
  const percentual = pagamentoDoScore(score, regras);
  const valorAPagar = Math.round(valorNF * percentual) / 100;
  const desconto = Math.round((valorNF - valorAPagar) * 100) / 100;
  return { percentual, valorAPagar, desconto };
}

/**
 * Média de scores pra exibição (KPI e gráfico de evolução). Com mais de um
 * contrato a média é arredondada pro múltiplo de 5 mais próximo — a Vanessa
 * observou que, seguindo a matemática do score (descontos de 25 pontos), os
 * valores exibidos só podem terminar em 0 ou 5; uma média de 475 e 500 daria 487,5.
 * Com um contrato só, devolve o score dele como está.
 */
export function mediaDeScores(valores: number[]): number {
  if (valores.length === 0) return 0;
  if (valores.length === 1) return valores[0];
  const media = valores.reduce((soma, v) => soma + v, 0) / valores.length;
  return Math.max(0, Math.min(SCORE_INICIAL_MES, Math.round(media / 5) * 5));
}

/** Transforma "ago/26" em um número comparável (ano*12+mês), pra ordenar períodos
 * cronologicamente — comparar as strings direto não funciona ("jan/27" < "dez/26"). */
export function periodoParaChave(periodo: string): number {
  const [mesStr, anoStr] = periodo.toLowerCase().split('/');
  const mes = Math.max(0, MESES_ABREV_ORDEM.indexOf(mesStr));
  const ano = Number(anoStr);
  return (Number.isFinite(ano) ? ano : 0) * 12 + mes;
}

/** Transforma "ago/26" em "2026-08" — o mesmo formato do início de `Ocorrencia.data`, pra filtrar
 * as ocorrências de um mês. Devolve `null` se o texto não for um período válido. */
export function periodoParaAnoMes(periodo: string): string | null {
  const [mesStr, anoStr] = periodo.toLowerCase().split('/');
  const mes = MESES_ABREV_ORDEM.indexOf(mesStr);
  const ano = Number(anoStr);
  if (mes < 0 || !Number.isFinite(ano)) return null;
  return `${2000 + ano}-${String(mes + 1).padStart(2, '0')}`;
}

/** Períodos ("mmm/aa") que têm Medição registrada pra algum dos contratos, em ordem cronológica. */
export function periodosComMedicao(medicoes: Medicao[], contratoIds: Set<string>): string[] {
  const periodos = new Set<string>();
  for (const m of medicoes) if (contratoIds.has(m.contratoId)) periodos.add(m.periodo);
  return [...periodos].sort((a, b) => periodoParaChave(a) - periodoParaChave(b));
}

/** Score médio (ver {@link mediaDeScores}) dos contratos informados num período, a partir
 * das Medições reais — `null` se nenhum deles tem Medição naquele mês. */
export function scoreMedioDoPeriodo(medicoes: Medicao[], contratoIds: Set<string>, periodo: string): number | null {
  const valores = medicoes.filter((m) => m.periodo === periodo && contratoIds.has(m.contratoId)).map((m) => m.score);
  return valores.length ? mediaDeScores(valores) : null;
}

/** "YYYY-MM" do mês corrente (horário local do navegador) — usado pra filtrar
 * quais Ocorrências contam pro score do mês em andamento. */
export function anoMesAtual(): string {
  const agora = new Date();
  return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}`;
}

const MESES_ABREV_ORDEM = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** "mmm/aa" do mês corrente (ex: "ago/26") — mesmo formato já usado em todo o
 * histórico de Medições (Cálculo do Score, Medição e Pagamento, Histórico de
 * Score no cadastro do contrato). */
export function rotuloMesAtual(): string {
  const agora = new Date();
  return `${MESES_ABREV_ORDEM[agora.getMonth()]}/${String(agora.getFullYear()).slice(-2)}`;
}

/** "mmm/aa" de um mês no formato "YYYY-MM" (ex: "2026-10" → "out/26"). */
export function rotuloDoAnoMes(anoMes: string): string {
  const [ano, mes] = anoMes.split('-');
  return `${MESES_ABREV_ORDEM[Number(mes) - 1] ?? mes}/${(ano ?? '').slice(-2)}`;
}

/** Hoje no formato "YYYY-MM-DD" (horário local) — limite máximo da data de uma ocorrência. */
export function hojeISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Aplica uma Ocorrência com dedução ao score de um mês que NÃO é o corrente (a data informada pelo
 * fiscal manda: a dedução cai no mês da data da ocorrência, não no mês em que ela foi lançada).
 * - Se o contrato já tem Medição daquele mês: tira os pontos da nota que já está lá.
 * - Se não tem: cria a Medição do mês partindo de 500 e descontando todas as ocorrências do contrato naquele mês.
 * O score nunca fica abaixo de 0 nem acima de 500.
 */
export function aplicarOcorrenciaEmMesPassado(
  contratoId: string,
  anoMes: string,
  deducao: number,
  ocorrenciasDoContratoNoMes: Ocorrencia[],
  medicoesExistentes: Medicao[],
  regras: ParametrosScore = parametros,
): { nova: true; medicaoCompleta: Medicao } | { nova: false; id: string; patch: Partial<Medicao> } {
  const periodo = rotuloDoAnoMes(anoMes);
  const existente = medicoesExistentes.find((m) => m.contratoId === contratoId && m.periodo === periodo);
  if (existente) {
    const score = Math.max(0, Math.min(SCORE_INICIAL_MES, existente.score - deducao));
    const faixa = faixaDoScore(score, regras);
    return {
      nova: false,
      id: existente.id,
      patch: {
        score,
        ocorrencias: existente.ocorrencias + 1,
        pagamento: pagamentoDaFaixa(faixa, regras),
        // Respeita o status que a usuária já definiu (ex: "pendente"); só passa a bloqueado ao cair na Zona Preta.
        status: faixa === 'preto' ? 'bloqueado' : existente.status,
      },
    };
  }
  const total = ocorrenciasDoContratoNoMes.reduce((soma, o) => soma + (o.deducao || 0), 0);
  const score = Math.max(0, Math.min(SCORE_INICIAL_MES, SCORE_INICIAL_MES - total));
  const faixa = faixaDoScore(score, regras);
  const id = `mes-${contratoId}-${periodo.replace('/', '')}`;
  return {
    nova: true,
    medicaoCompleta: {
      id,
      contratoId,
      periodo,
      score,
      ocorrencias: ocorrenciasDoContratoNoMes.length,
      pagamento: pagamentoDaFaixa(faixa, regras),
      valor: 0,
      status: faixa === 'preto' ? 'bloqueado' : 'liberado',
    },
  };
}

/**
 * Medições dos meses ANTERIORES ao corrente que um contrato ativo ainda não tem, desde o mês do início da vigência
 * (até o mês do fim da vigência, se ele já passou). Cada mês nasce com 500 pontos (100% de pagamento), descontando
 * as ocorrências com dedução já registradas pro contrato naquele mês — assim dá para lançar ocorrências e o valor
 * da nota nos meses passados de um contrato que começou antes de ser cadastrado no sistema.
 * O mês corrente continua sendo tratado por `prepararMedicaoMesAtual`.
 */
export function medicoesDosMesesAnteriores(
  contrato: { id: string; vigenciaInicio?: string; vigenciaFim?: string },
  medicoesExistentes: Medicao[],
  ocorrencias: Ocorrencia[],
  regras: ParametrosScore = parametros,
): Medicao[] {
  const inicio = (contrato.vigenciaInicio ?? '').slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(inicio)) return [];
  const atual = anoMesAtual();
  const fim = (contrato.vigenciaFim ?? '').slice(0, 7);
  const novas: Medicao[] = [];
  let [ano, mes] = inicio.split('-').map(Number);
  // Trava de segurança: no máximo 10 anos de histórico automático.
  for (let i = 0; i < 120; i++) {
    const anoMes = `${ano}-${String(mes).padStart(2, '0')}`;
    if (anoMes >= atual) break;
    if (/^\d{4}-\d{2}$/.test(fim) && anoMes > fim) break;
    const periodo = rotuloDoAnoMes(anoMes);
    if (!medicoesExistentes.some((m) => m.contratoId === contrato.id && m.periodo === periodo)) {
      const doMes = ocorrencias.filter(
        (o) => o.contratoId === contrato.id && o.tipoRegistro !== 'treinamento' && (o.data || '').startsWith(anoMes),
      );
      const total = doMes.reduce((soma, o) => soma + (o.deducao || 0), 0);
      const score = Math.max(0, Math.min(SCORE_INICIAL_MES, SCORE_INICIAL_MES - total));
      const faixa = faixaDoScore(score, regras);
      novas.push({
        id: `mes-${contrato.id}-${periodo.replace('/', '')}`,
        contratoId: contrato.id,
        periodo,
        score,
        ocorrencias: doMes.length,
        pagamento: pagamentoDaFaixa(faixa, regras),
        valor: 0,
        status: faixa === 'preto' ? 'bloqueado' : 'liberado',
      });
    }
    mes += 1;
    if (mes > 12) { mes = 1; ano += 1; }
  }
  return novas;
}

export interface ScoreMesAtual {
  score: number;
  faixa: ScoreFaixa;
  pagamento: number;
  ocorrenciasQtd: number;
  deducaoTotal: number;
}

/**
 * Calcula o score do mês corrente de um contrato a partir das Ocorrências já
 * registradas pra ele: soma a dedução de cada Ocorrência do tipo 'ocorrencia'
 * (ou sem `tipoRegistro` nenhum, caso de registros antigos/seed) com `data`
 * dentro do mês atual — registros do tipo 'treinamento' nunca descontam (ver
 * o seletor "Tipo de registro" em `Ocorrencias.tsx`). O resultado nunca passa
 * de 500 nem fica negativo.
 */
export function calcularScoreMesAtual(contratoId: string, ocorrencias: Ocorrencia[], regras: ParametrosScore = parametros): ScoreMesAtual {
  const mesAtual = anoMesAtual();
  const doMesComDesconto = ocorrencias.filter(
    (o) => o.contratoId === contratoId && o.tipoRegistro !== 'treinamento' && o.data.startsWith(mesAtual),
  );
  const deducaoTotal = doMesComDesconto.reduce((soma, o) => soma + (o.deducao || 0), 0);
  const score = Math.max(0, Math.min(SCORE_INICIAL_MES, SCORE_INICIAL_MES - deducaoTotal));
  const faixa = faixaDoScore(score, regras);
  const pagamento = pagamentoDaFaixa(faixa, regras);
  return { score, faixa, pagamento, ocorrenciasQtd: doMesComDesconto.length, deducaoTotal };
}

export interface MedicaoMesAtualPreparada {
  /** true = precisa inserir uma Medição nova no banco; false = precisa atualizar a Medição `id` já existente com `patch`. */
  nova: boolean;
  id: string;
  medicaoCompleta?: Medicao;
  patch?: Partial<Medicao>;
}

/**
 * Decide o que fazer com a Medição do mês corrente de um contrato, a partir
 * do score recém-calculado (`calcularScoreMesAtual`): cria uma Medição nova
 * (se ainda não existe nenhuma pra esse contrato+mês) ou devolve o patch pra
 * atualizar a já existente — devolve `null` quando nada mudou, pra não gerar
 * escritas à toa no Supabase a cada recarregamento.
 *
 * Isso é o que faz o "Histórico de Score" (no cadastro do contrato) e o
 * "Histórico Mensal" (Cálculo do Score) mostrarem o mês corrente, em
 * andamento, sempre com o valor em dia — igual um mês já fechado — pedido
 * explícito da usuária: esse histórico precisa ficar registrado de verdade,
 * não só calculado na hora só pra exibir numa tela específica.
 *
 * `valor` (valor da NF) não tem de onde ser puxado automaticamente — não
 * existe esse dado em nenhum outro lugar do app hoje (nem no Contrato, nem em
 * nenhuma tela) — então fica 0 nas Medições criadas automaticamente; isso não
 * aparece em nenhuma tela hoje (campo não utilizado). `status` é inferido da
 * faixa: 'bloqueado' na Zona Preta (que já prevê sanções), 'liberado' nas
 * outras duas.
 */
export function prepararMedicaoMesAtual(
  contratoId: string,
  resultado: ScoreMesAtual,
  medicoesExistentes: Medicao[],
): MedicaoMesAtualPreparada | null {
  const periodo = rotuloMesAtual();
  const { score, faixa, pagamento, ocorrenciasQtd } = resultado;
  const status: Medicao['status'] = faixa === 'preto' ? 'bloqueado' : 'liberado';
  const existente = medicoesExistentes.find((m) => m.contratoId === contratoId && m.periodo === periodo);

  if (!existente) {
    const id = `mes-${contratoId}-${periodo.replace('/', '')}`;
    return {
      nova: true,
      id,
      medicaoCompleta: { id, contratoId, periodo, score, ocorrencias: ocorrenciasQtd, pagamento, valor: 0, status },
    };
  }
  if (
    existente.score === score &&
    existente.ocorrencias === ocorrenciasQtd &&
    existente.pagamento === pagamento &&
    existente.status === status
  ) {
    return null;
  }
  return { nova: false, id: existente.id, patch: { score, ocorrencias: ocorrenciasQtd, pagamento, status } };
}


/** As duas regras são idênticas? (ausente conta como "sem regra definida"). */
export function regrasIguais(a?: ParametrosScore | null, b?: ParametrosScore | null): boolean {
  if (!a || !b) return a === b;
  return (Object.keys(PARAMETROS_PADRAO) as (keyof ParametrosScore)[]).every((k) => a[k] === b[k]);
}

/** Resumo em uma linha das regras de um contrato, ex.: "Verde a partir de 450 (100%) · Cinza a partir de 350 (95%) · Preta (70%) · dedução de 15 em 15". */
export function resumoRegras(r: ParametrosScore): string {
  return `Verde a partir de ${r.limiteVerde} pontos (${r.pagamentoVerde}% da NF) · Cinza a partir de ${r.limiteCinza} (${r.pagamentoCinza}%) · Preta abaixo de ${r.limiteCinza} (${r.pagamentoMinimo}%) · dedução de ${r.deducaoPasso} em ${r.deducaoPasso}, até ${r.deducaoMaxima}`;
}
