import jsPDF from 'jspdf';
import { capitalizarPalavras } from './texto';
import { PAGAMENTO_MINIMO_NF, SCORE_INICIAL_MES, parametrosScoreAtuais } from './score';
import type { EixoPDLS, Indicador, IndicadorPDLS, UnidadeMedidaPDLS } from '../types';

/**
 * Manual de consulta em PDF para quem registra ocorrências: todos os Aspectos de
 * Sustentabilidade, com os Eixos PDLS, indicadores de desempenho, metas, meios de verificação
 * e referências. É montado na hora a partir do que está cadastrado em "Estrutura de
 * Sustentabilidade" — qualquer aspecto, eixo ou indicador criado depois aparece sozinho na
 * próxima vez que o PDF for gerado.
 */

type RGB = [number, number, number];
const VERDE: RGB = [44, 74, 46];
const VERDE_CLARO: RGB = [234, 240, 234];
const BEGE: RGB = [245, 241, 234];
const TEXTO: RGB = [26, 26, 26];
const MUTED: RGB = [107, 114, 128];
const BORDA: RGB = [226, 221, 213];
const AMBAR: RGB = [254, 249, 238];
const AMBAR_BORDA: RGB = [232, 168, 56];

const UNIDADE_LABEL: Record<UnidadeMedidaPDLS, string> = {
  percentual: 'Percentual',
  quantidade: 'Quantidade',
  conformidade: 'Conformidade',
  outro: 'Outro',
};

const SUBSCRITOS: Record<string, string> = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9' };

/** As fontes padrão do PDF só têm o alfabeto ocidental: troca subscritos e tira o que não existe nelas. */
function limpar(texto: string | undefined | null): string {
  return (texto ?? '')
    .replace(/[₀-₉]/g, (c) => SUBSCRITOS[c] ?? c)
    .replace(/[‐-‒]/g, '-')
    .replace(/→/g, '->')
    .replace(/\s+/g, ' ')
    .replace(/[^ -ÿ–—‘’“”•…€™]/g, '')
    .trim();
}

function dataBR(d: Date): string {
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

export function nomeArquivoManualAspectos(): string {
  const d = new Date();
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `Manual_Aspectos_Sustentabilidade_${d.getFullYear()}-${mes}-${dia}.pdf`;
}

interface Dados {
  indicadores: Indicador[];
  eixosPDLS: EixoPDLS[];
  indicadoresPDLS: IndicadorPDLS[];
}

export function gerarManualAspectosPDF({ indicadores, eixosPDLS, indicadoresPDLS }: Dados): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const L = doc.internal.pageSize.getWidth();
  const A = doc.internal.pageSize.getHeight();
  const M = 18; // margem lateral
  const TOPO = 20;
  const BASE = A - 18; // limite inferior do conteúdo
  const LARG = L - 2 * M;
  const hoje = new Date();
  let y = TOPO;

  const cor = (c: RGB) => doc.setTextColor(c[0], c[1], c[2]);
  const preencher = (c: RGB) => doc.setFillColor(c[0], c[1], c[2]);
  const traco = (c: RGB) => doc.setDrawColor(c[0], c[1], c[2]);
  const fonte = (estilo: 'normal' | 'bold' | 'italic', tamanho: number, c: RGB = TEXTO) => {
    doc.setFont('helvetica', estilo);
    doc.setFontSize(tamanho);
    cor(c);
  };
  const quebrar = (texto: string, largura: number) => doc.splitTextToSize(limpar(texto), largura) as string[];
  const novaPagina = () => {
    doc.addPage();
    y = TOPO;
  };
  const garantir = (altura: number) => {
    if (y + altura > BASE) novaPagina();
  };

  /** Escreve parágrafo(s) com quebra de linha e de página. Devolve a altura usada. */
  const paragrafo = (texto: string, opc: { x?: number; largura?: number; tamanho?: number; estilo?: 'normal' | 'bold' | 'italic'; cor?: RGB; entrelinha?: number } = {}) => {
    const tamanho = opc.tamanho ?? 10;
    const passo = opc.entrelinha ?? tamanho * 0.5;
    fonte(opc.estilo ?? 'normal', tamanho, opc.cor ?? TEXTO);
    for (const linha of quebrar(texto, opc.largura ?? LARG)) {
      garantir(passo);
      doc.text(linha, opc.x ?? M, y + passo * 0.8);
      y += passo;
    }
  };

  const titulo = (texto: string) => {
    garantir(16);
    preencher(VERDE_CLARO);
    doc.rect(M, y, LARG, 9, 'F');
    preencher(VERDE);
    doc.rect(M, y, 1.4, 9, 'F');
    fonte('bold', 13, VERDE);
    doc.text(limpar(texto), M + 4, y + 6.2);
    y += 13;
  };

  // ── Capa ─────────────────────────────────────────────────────────
  preencher(VERDE);
  doc.roundedRect(M, y, LARG, 40, 2, 2, 'F');
  fonte('bold', 22, [255, 255, 255]);
  doc.text('Manual de Consulta', M + 8, y + 15);
  fonte('normal', 11.5, [221, 232, 221]);
  doc.text('Aspectos de Sustentabilidade, Eixos PDLS e Meios de Verificação', M + 8, y + 23);
  fonte('normal', 9.5, [221, 232, 221]);
  doc.text(`SustentaScore  |  Gerado em ${dataBR(hoje)}`, M + 8, y + 33);
  y += 50;

  paragrafo(
    'Este manual reúne tudo o que foi cadastrado em Estrutura de Sustentabilidade: os aspectos de cada objeto contratual, os eixos do PDLS a que se ligam, as metas e os meios de verificação que a fiscalização usa para comprovar o atendimento. Use-o como consulta ao registrar uma ocorrência.',
    { tamanho: 10, entrelinha: 5 },
  );
  y += 2;
  paragrafo(
    'Ele é gerado a partir do cadastro atual: quando um aspecto, eixo ou indicador novo é criado, basta baixar o manual de novo para que ele apareça aqui.',
    { tamanho: 10, entrelinha: 5, cor: MUTED, estilo: 'italic' },
  );
  y += 6;

  // ── Como registrar uma ocorrência ────────────────────────────────
  titulo('Como registrar uma ocorrência');
  const passos: [string, string][] = [
    ['Fornecedor e contrato', 'Escolha o fornecedor (o CNPJ aparece junto) e o contrato. Se o fornecedor tiver um único contrato, ele já vem selecionado.'],
    ['Aspecto e Eixo PDLS', 'Escolha o aspecto de sustentabilidade que foi descumprido ou acompanhado e, quando houver, o eixo PDLS. Os aspectos e eixos disponíveis estão neste manual.'],
    ['Descrição e data', 'Descreva o que aconteceu. A data da ocorrência define o mês em que a dedução será aplicada; não é possível usar data futura.'],
    ['Com ou sem dedução', `"Com dedução" desconta pontos do score do mês, de ${parametrosScoreAtuais().deducaoPasso} em ${parametrosScoreAtuais().deducaoPasso} (de ${parametrosScoreAtuais().deducaoPasso} a ${parametrosScoreAtuais().deducaoMaxima} pontos). "Sem dedução" fica só registrado, para orientações e acompanhamentos.`],
    ['Meta da Unidade', 'Aspectos marcados como "Meta da Unidade" (como água, energia e resíduos) refletem o desempenho coletivo da unidade. Por padrão eles não descontam pontos do fornecedor: viram um registro de treinamento. Só descontam com dedução manual e justificativa escrita.'],
    ['Evidências', 'Sempre que possível, anexe fotos, ofícios ou documentos, ou informe um link. Os meios de verificação de cada indicador mostram o que costuma comprovar o atendimento.'],
  ];
  passos.forEach(([nome, texto], i) => {
    const linhas = quebrar(texto, LARG - 10);
    garantir(5 + linhas.length * 4.6 + 2);
    preencher(VERDE);
    doc.circle(M + 3, y + 3, 3, 'F');
    fonte('bold', 9, [255, 255, 255]);
    doc.text(String(i + 1), M + 3, y + 4.2, { align: 'center' });
    fonte('bold', 10, TEXTO);
    doc.text(limpar(nome), M + 10, y + 3.8);
    y += 6;
    paragrafo(texto, { x: M + 10, largura: LARG - 10, tamanho: 9.5, entrelinha: 4.6, cor: [70, 70, 70] });
    y += 2.5;
  });
  y += 2;
  garantir(29);
  preencher(BEGE);
  traco(BORDA);
  doc.roundedRect(M, y, LARG, 26, 1.5, 1.5, 'FD');
  fonte('bold', 9.5, TEXTO);
  doc.text('Pontuação e pagamento', M + 4, y + 6);
  fonte('normal', 9, [70, 70, 70]);
  doc.text(`O score de cada contrato recomeça em ${SCORE_INICIAL_MES} a cada mês e as deduções do mês vão descontando a partir daí.`, M + 4, y + 11.5);
  doc.text(`De ${parametrosScoreAtuais().limiteVerde} a ${SCORE_INICIAL_MES} pontos: ${parametrosScoreAtuais().pagamentoVerde}% da NF  |  de ${parametrosScoreAtuais().limiteCinza} a ${parametrosScoreAtuais().limiteVerde - 1}: ${parametrosScoreAtuais().pagamentoCinza}%  |  abaixo de ${parametrosScoreAtuais().limiteCinza}: ${PAGAMENTO_MINIMO_NF}% (mínimo garantido).`, M + 4, y + 16.5);
  doc.text('Valores padrão: cada contrato pode ter faixas e percentuais próprios, definidos no seu cadastro.', M + 4, y + 21.5);
  y += 33;

  // ── Organização dos dados ────────────────────────────────────────
  const eixosOrdenados = [...eixosPDLS].sort((a, b) => a.numero - b.numero);
  const porMacro = new Map<string, IndicadorPDLS[]>();
  for (const p of indicadoresPDLS) {
    const lista = porMacro.get(p.macroindicadorId) ?? [];
    lista.push(p);
    porMacro.set(p.macroindicadorId, lista);
  }
  const tipos = Array.from(new Set(indicadores.map((i) => i.tipo))).sort((a, b) => a.localeCompare(b, 'pt-BR'));

  // ── Sumário ──────────────────────────────────────────────────────
  if (tipos.length > 0) {
    novaPagina();
    titulo('Sumário');
    for (const tipo of tipos) {
      const lista = indicadores.filter((i) => i.tipo === tipo);
      garantir(7);
      fonte('bold', 10, VERDE);
      doc.text(limpar(capitalizarPalavras(tipo)), M, y + 4);
      fonte('normal', 9, MUTED);
      doc.text(`${lista.length} aspecto${lista.length !== 1 ? 's' : ''}`, L - M, y + 4, { align: 'right' });
      y += 6;
      for (const ind of lista) {
        garantir(5);
        fonte('normal', 9.5, TEXTO);
        doc.text(`•  ${limpar(ind.nome)}`.slice(0, 110), M + 3, y + 3.6);
        y += 4.8;
      }
      y += 2.5;
    }
  }

  /** Mede um indicador de desempenho (as linhas já quebradas e a altura do quadro). */
  const medirIndicador = (p: IndicadorPDLS) => {
    const larg = LARG - 3;
    const nomeLinhas = quebrar(p.nome, larg - 8);
    const detalhe = [p.meta ? `Meta: ${p.meta}` : '', `Unidade de medida: ${UNIDADE_LABEL[p.unidadeMedida] ?? p.unidadeMedida}`].filter(Boolean).join('   |   ');
    const detalheLinhas = quebrar(detalhe, larg - 8);
    const meios = p.meiosVerificacao.map((m) => quebrar(m.descricao, larg - 14));
    const refLinhas = p.referenciaNormativa ? quebrar(p.referenciaNormativa, larg - 8) : [];
    const obsLinhas = p.observacoes ? quebrar(p.observacoes, larg - 8) : [];
    const altura =
      4.6 + 4.6 + nomeLinhas.length * 4.8 + detalheLinhas.length * 4.4 + 1 +
      (meios.length ? 5 + meios.reduce((t, l) => t + l.length * 4.4 + 0.6, 0) : 0) +
      (refLinhas.length ? refLinhas.length * 4.2 + 1 : 0) +
      (obsLinhas.length ? 5.4 + obsLinhas.length * 4.2 : 0) + 1.5;
    return { larg, nomeLinhas, detalheLinhas, meios, refLinhas, obsLinhas, altura };
  };

  // ── Conteúdo por objeto contratual ───────────────────────────────
  for (const tipo of tipos) {
    novaPagina();
    titulo(`Objeto: ${capitalizarPalavras(tipo)}`);
    const lista = indicadores.filter((i) => i.tipo === tipo);

    for (const ind of lista) {
      const itens = porMacro.get(ind.id) ?? [];
      // O cabeçalho do aspecto nunca fica sozinho no fim da página: reserva espaço também para o
      // aviso, o título do eixo e o primeiro indicador.
      const primeiro = itens[0] ? medirIndicador(itens[0]).altura : 8;
      const alturaDoCabecalho = 14 + quebrar(ind.nome, LARG - 8).length * 5.6 + (ind.descricao ? quebrar(ind.descricao, LARG - 8).length * 4.4 : 0) + (ind.impactoColetivo ? 17 : 0);
      garantir(Math.min(alturaDoCabecalho + 9 + primeiro, BASE - TOPO));
      // cabeçalho do aspecto
      preencher(BEGE);
      const linhasNome = quebrar(ind.nome, LARG - 8);
      const alturaCab = 5 + linhasNome.length * 5.6 + (ind.descricao ? quebrar(ind.descricao, LARG - 8).length * 4.4 + 1 : 0) + 2;
      doc.roundedRect(M, y, LARG, alturaCab, 1.5, 1.5, 'F');
      let yy = y + 5.6;
      fonte('bold', 12, TEXTO);
      for (const l of linhasNome) {
        doc.text(l, M + 4, yy);
        yy += 5.6;
      }
      if (ind.descricao) {
        fonte('normal', 9.5, [70, 70, 70]);
        for (const l of quebrar(ind.descricao, LARG - 8)) {
          doc.text(l, M + 4, yy - 0.4);
          yy += 4.4;
        }
      }
      y += alturaCab + 2;
      if (ind.impactoColetivo) {
        const texto = 'Meta da Unidade: o resultado deste aspecto reflete o desempenho coletivo da unidade. O registro não desconta pontos do fornecedor por padrão (vira treinamento); só desconta com dedução manual justificada.';
        const linhas = quebrar(texto, LARG - 8);
        const h = linhas.length * 4.4 + 4;
        garantir(h + 2);
        preencher(AMBAR);
        traco(AMBAR_BORDA);
        doc.roundedRect(M, y, LARG, h, 1.2, 1.2, 'FD');
        fonte('normal', 9, [122, 82, 0]);
        linhas.forEach((l, i) => doc.text(l, M + 4, y + 4.6 + i * 4.4));
        y += h + 2.5;
      }

      if (itens.length === 0) {
        paragrafo('Nenhum indicador de desempenho cadastrado para este aspecto ainda.', { estilo: 'italic', cor: MUTED, tamanho: 9.5, entrelinha: 5 });
        y += 5;
        continue;
      }

      // eixos (em ordem) e, no fim, os indicadores sem vínculo com eixo
      const grupos: { rotulo: string; itens: IndicadorPDLS[] }[] = [];
      for (const eixo of eixosOrdenados) {
        const doEixo = itens.filter((p) => p.eixoId === eixo.id);
        if (doEixo.length) grupos.push({ rotulo: `Eixo ${eixo.numero} – ${eixo.nome}`, itens: doEixo });
      }
      const semEixo = itens.filter((p) => !p.eixoId || !eixosOrdenados.some((e) => e.id === p.eixoId));
      if (semEixo.length) grupos.push({ rotulo: 'Sem vinculação direta ao PDLS', itens: semEixo });

      for (const grupo of grupos) {
        // O título do eixo vai junto com o primeiro indicador dele.
        garantir(Math.min(7 + medirIndicador(grupo.itens[0]).altura, BASE - TOPO));
        paragrafo(grupo.rotulo, { estilo: 'italic', cor: VERDE, tamanho: 10, entrelinha: 5, largura: LARG });
        y += 1;
        for (const p of grupo.itens) {
          const x = M + 3;
          const { larg, nomeLinhas, detalheLinhas, meios, refLinhas, obsLinhas, altura } = medirIndicador(p);
          garantir(Math.min(altura, BASE - TOPO));
          const topo = y;
          preencher([250, 250, 248]);
          traco(BORDA);
          doc.roundedRect(x, y, larg, altura, 1.5, 1.5, 'FD');
          preencher(VERDE);
          doc.rect(x, y + 0.6, 1.2, altura - 1.2, 'F');
          let cy = y + 4.6;
          fonte('bold', 7.5, MUTED);
          doc.text('INDICADOR DE DESEMPENHO (PDLS)', x + 4, cy);
          cy += 4.8;
          fonte('bold', 10, TEXTO);
          for (const l of nomeLinhas) {
            doc.text(l, x + 4, cy);
            cy += 4.8;
          }
          cy -= 0.4;
          fonte('normal', 9.2, [60, 60, 60]);
          for (const l of detalheLinhas) {
            doc.text(l, x + 4, cy);
            cy += 4.4;
          }
          cy += 1;
          if (meios.length) {
            fonte('bold', 8.5, VERDE);
            doc.text('MEIOS DE VERIFICAÇÃO', x + 4, cy);
            cy += 4.6;
            for (const linhas of meios) {
              fonte('normal', 9.2, TEXTO);
              linhas.forEach((l, i) => {
                if (i === 0) doc.text('•', x + 5, cy);
                doc.text(l, x + 9, cy);
                cy += 4.4;
              });
              cy += 0.6;
            }
          }
          if (refLinhas.length) {
            fonte('italic', 8.8, MUTED);
            for (const l of refLinhas) {
              doc.text(l, x + 4, cy);
              cy += 4.2;
            }
          }
          if (obsLinhas.length) {
            cy += 1.2;
            fonte('bold', 8.5, VERDE);
            doc.text('OBSERVAÇÕES', x + 4, cy);
            cy += 4.4;
            fonte('normal', 9, [60, 60, 60]);
            for (const l of obsLinhas) {
              doc.text(l, x + 4, cy);
              cy += 4.2;
            }
          }
          y = topo + altura + 3.5;
        }
      }
      y += 5;
    }
  }

  if (indicadores.length === 0) {
    titulo('Aspectos de Sustentabilidade');
    paragrafo('Ainda não há aspectos cadastrados. Cadastre-os em Estrutura de Sustentabilidade e gere o manual novamente.', { estilo: 'italic', cor: MUTED });
  }

  // ── Rodapé em todas as páginas ───────────────────────────────────
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    traco(BORDA);
    doc.setLineWidth(0.2);
    doc.line(M, A - 13, L - M, A - 13);
    fonte('normal', 8, MUTED);
    doc.text('SustentaScore  |  Manual de Consulta - Aspectos de Sustentabilidade', M, A - 8.5);
    doc.text(`Página ${i} de ${total}`, L - M, A - 8.5, { align: 'right' });
  }
  return doc;
}

/** Gera e baixa o manual. */
export function baixarManualAspectos(dados: Dados) {
  gerarManualAspectosPDF(dados).save(nomeArquivoManualAspectos());
}

/**
 * Abre o manual numa nova aba do navegador (para consulta, com opção de baixar/imprimir ali).
 * A aba é aberta já no clique (antes de gerar o PDF) para o navegador não bloquear como pop-up.
 */
export function abrirManualAspectos(dados: Dados) {
  const aba = window.open('', '_blank');
  const doc = gerarManualAspectosPDF(dados);
  doc.setProperties({ title: nomeArquivoManualAspectos().replace(/\.pdf$/i, '') });
  const url = String(doc.output('bloburl'));
  if (aba) aba.location.href = url;
  else doc.save(nomeArquivoManualAspectos()); // pop-up bloqueado: baixa o arquivo
}
