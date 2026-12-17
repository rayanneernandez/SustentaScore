import { useEffect, useMemo, useState } from 'react';
import { PieChart, Pie, Cell } from 'recharts';
import { useData } from '../context/DataContext';
import { numeroComAno } from '../utils/texto';
import { SCORE_INICIAL_MES, faixaDoScore, pagamentoDaFaixa, periodoParaChave } from '../utils/score';
import type { ParametrosScore } from '../types';

function getFaixa(score: number, regras: ParametrosScore): { label: string; color: string; pct: string } {
  const faixa = faixaDoScore(score, regras);
  if (faixa === 'verde') return { label: 'Zona Verde', color: '#3D5C3E', pct: `${pagamentoDaFaixa('verde', regras)}% do pagamento` };
  if (faixa === 'cinza') return { label: 'Zona Cinza', color: '#9CA3AF', pct: `${pagamentoDaFaixa('cinza', regras)}% do pagamento` };
  return { label: 'Zona Preta', color: '#1F2937', pct: `${regras.pagamentoMinimo}% do pagamento (mínimo)` };
}

export default function CalculoScore() {
  const { contratos: todosContratos, medicoes, regrasDoContrato } = useData();

  // Contratos inativos continuam aparecendo aqui, marcados como "(Inativo — histórico)"
  // — servem como informação gerencial para futuras contratações, mas não entram no
  // score atual do fornecedor (isso é calculado só com os contratos ativos, em
  // scoreFornecedor no DataContext).
  // O seletor de contrato começa vazio — mostra um rótulo descritivo ("Selecione um
  // contrato"), igual ao seletor de unidade tem "Todas as unidades". Antes ele já
  // vinha com o primeiro contrato da lista pré-selecionado, puxando um fornecedor
  // específico sem o usuário ter escolhido nada — a usuária achou isso confuso.
  const [unidadeSel, setUnidadeSel] = useState('Todos');
  const [contratoSel, setContratoSel] = useState('');
  const [periodoSel, setPeriodoSel] = useState('');

  const opcoesUnidade = useMemo(
    () => ['Todos', ...new Set(todosContratos.map((c) => c.unidade).filter(Boolean) as string[])],
    [todosContratos],
  );

  // O contrato listado fica atrelado à unidade escolhida — inclui todos os contratos
  // daquela unidade, mesmo quando o mesmo fornecedor aparece em mais de um contrato,
  // e mesmo quando o contrato está inativo (fica marcado, mas continua visível).
  const contratosParaSelecao = useMemo(
    () => todosContratos.filter((c) => unidadeSel === 'Todos' || c.unidade === unidadeSel),
    [todosContratos, unidadeSel],
  );

  // Só limpa a seleção se o contrato escolhido saiu da lista filtrada (ex: trocou de
  // unidade) — nunca escolhe um novo automaticamente no lugar; sem seleção, o
  // seletor volta a mostrar "Selecione um contrato" e o usuário escolhe de novo.
  useEffect(() => {
    if (contratoSel && !contratosParaSelecao.some((c) => c.id === contratoSel)) {
      setContratoSel('');
    }
  }, [contratosParaSelecao, contratoSel]);

  const contrato = todosContratos.find((c) => c.id === contratoSel);

  const historico = useMemo(
    () => (contrato ? medicoes.filter((m) => m.contratoId === contrato.id) : []),
    [contrato, medicoes],
  );

  // Ordenado do mês mais antigo pro mais recente — é como o Histórico Mensal é
  // exibido. O seletor de período usa a ordem inversa (mês mais recente primeiro)
  // e também define o padrão selecionado ao trocar de contrato.
  const historicoAsc = useMemo(
    () => [...historico].sort((a, b) => periodoParaChave(a.periodo) - periodoParaChave(b.periodo)),
    [historico],
  );

  const opcoesPeriodo = useMemo(
    () => [...historicoAsc].reverse().map((m) => m.periodo),
    [historicoAsc],
  );

  // Se o contrato mudou (ou o período escolhido não existe mais no histórico dele),
  // volta pro mês mais recente disponível — nunca fica um período "fantasma" que
  // não está na lista.
  useEffect(() => {
    if (!opcoesPeriodo.includes(periodoSel)) {
      setPeriodoSel(opcoesPeriodo[0] ?? '');
    }
  }, [opcoesPeriodo, periodoSel]);

  if (todosContratos.length === 0) {
    return (
      <div className="page">
        <div className="page-header">
          <div>
            <h1 className="page-title-serif">Cálculo do Score</h1>
            <p className="page-subtitle">Processamento automático da pontuação mensal.</p>
          </div>
        </div>
        <div className="empty-state">
          Nenhum contrato cadastrado ainda — cadastre um contrato em Fornecedores para calcular a pontuação.
        </div>
      </div>
    );
  }

  // A partir daqui, tudo é opcional (`?.`/`??`) porque `contrato` pode ser `undefined`
  // — o usuário ainda não escolheu nenhum no seletor. O bloco de score só é
  // renderizado quando `contrato` existe (ver `{contrato ? ... : ...}` mais abaixo).
  // O score exibido é sempre o do período escolhido no seletor — nunca cai por
  // baixo dos panos pra outro mês do contrato.
  const medicao = periodoSel ? historico.find((m) => m.periodo === periodoSel) : undefined;

  const score = medicao?.score ?? contrato?.score ?? 0;
  const ocorrenciasQtd = medicao?.ocorrencias ?? 0;
  // Total de deduções = o que foi descontado dos 500 pontos iniciais — não `ocorrências × 25`,
  // porque a dedução de cada ocorrência é registrada na hora (25 por padrão, mas editável).
  const deducaoTotal = Math.max(0, SCORE_INICIAL_MES - score);
  // Regras do contrato (faixas, pagamento e trava mínima) — definidas no cadastro de cada contrato.
  const regras = regrasDoContrato(contrato);
  const pagamentoPct = Math.max(regras.pagamentoMinimo, medicao?.pagamento ?? contrato?.pagamento ?? 0);
  const faixa = getFaixa(score, regras);

  const donutData = [
    { value: score, color: faixa.color },
    { value: 500 - score, color: '#E5E1D8' },
  ];

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title-serif">Cálculo do Score</h1>
          <p className="page-subtitle">
            Processamento automático da pontuação mensal. Contratos inativos aparecem marcados como histórico —
            úteis para avaliar o desempenho passado do fornecedor, mas não contam no score atual dele.
          </p>
        </div>
      </div>

      {/* Seletores */}
      <div className="score-selectors">
        <select
          className="score-selector"
          value={unidadeSel}
          onChange={(e) => setUnidadeSel(e.target.value)}
        >
          {opcoesUnidade.map((u) => (
            <option key={u} value={u}>{u === 'Todos' ? 'Todas as unidades' : u}</option>
          ))}
        </select>
        <select
          className="score-selector"
          value={contratoSel}
          onChange={(e) => setContratoSel(e.target.value)}
        >
          <option value="">Selecione um contrato</option>
          {contratosParaSelecao.map((c) => (
            <option key={c.id} value={c.id}>
              {c.fornecedorNome} — {numeroComAno(c)}{c.unidade ? ` · ${c.unidade}` : ''}{c.status === 'inativo' ? ' (Inativo — histórico)' : ''}
            </option>
          ))}
        </select>
        <select
          className="score-selector"
          value={periodoSel}
          onChange={(e) => setPeriodoSel(e.target.value)}
          disabled={opcoesPeriodo.length === 0}
        >
          {opcoesPeriodo.length === 0 ? (
            <option value="">Sem histórico</option>
          ) : (
            opcoesPeriodo.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))
          )}
        </select>
      </div>

      {!contrato ? (
        <div className="empty-state">Selecione um contrato acima para ver o score calculado.</div>
      ) : (
      <div className="score-content">
        {/* Gauge */}
        <div className="score-gauge-card">
          <h3 className="score-card-title">Índice Raiz</h3>
          <div className="score-gauge-wrapper">
            <PieChart width={220} height={220}>
              <Pie
                data={donutData}
                cx={110}
                cy={110}
                innerRadius={70}
                outerRadius={100}
                dataKey="value"
                startAngle={90}
                endAngle={-270}
                strokeWidth={0}
              >
                {donutData.map((entry, index) => (
                  <Cell key={index} fill={entry.color} />
                ))}
              </Pie>
            </PieChart>
            <div className="score-gauge-center">
              <span className="score-gauge-value">{score}</span>
              <span className="score-gauge-max">DE 500</span>
            </div>
          </div>
          <div className="score-faixa-badge" style={{ borderColor: faixa.color }}>
            <span className="score-faixa-dot" style={{ background: faixa.color }} />
            <span className="score-faixa-label">{faixa.label}</span>
            <span className="score-faixa-pct">{faixa.pct}</span>
          </div>
          {periodoSel && <p className="score-faixa-mes">Índice referente a <strong>{periodoSel}</strong></p>}
        </div>

        {/* Detalhamento */}
        <div className="score-detail-card">
          <h3 className="score-card-title">Detalhamento — {contrato.fornecedorNome}</h3>
          <p className="score-contract-num">{numeroComAno(contrato)}{contrato.unidade ? ` · ${contrato.unidade}` : ''}</p>
          {contrato.status === 'inativo' && (
            <p className="form-hint form-hint--muted" style={{ marginTop: -4, marginBottom: 8 }}>
              Contrato inativo — dados exibidos apenas como histórico de desempenho, sem impacto no score atual do fornecedor.
            </p>
          )}

          <div className="score-breakdown">
            <div className="breakdown-row">
              <span>Pontuação inicial do mês</span>
              <strong>{SCORE_INICIAL_MES}</strong>
            </div>
            <div className="breakdown-row breakdown-row--warn">
              <span>Ocorrências no período</span>
              <strong>× {ocorrenciasQtd}</strong>
            </div>
            <div className="breakdown-row breakdown-row--danger">
              <span>Total de deduções</span>
              <strong>-{deducaoTotal}</strong>
            </div>
            <div className="breakdown-row breakdown-row--total">
              <span>Score Final</span>
              <strong>{score}</strong>
            </div>
            <div className="breakdown-row">
              <span>Pagamento da NF</span>
              <strong>{pagamentoPct}%</strong>
            </div>
          </div>
          {score < regras.limiteCinza && (
            <p className="form-hint form-hint--muted" style={{ marginTop: 8 }}>
              Score abaixo de {regras.limiteCinza}: o pagamento da NF fica travado em {regras.pagamentoMinimo}% (nunca abaixo disso).
            </p>
          )}

          {/* Histórico */}
          <div className="score-history">
            <h4 className="score-history-title">Histórico Mensal</h4>
            {historicoAsc.map((m) => (
              <div key={m.id} className="score-history-row">
                <div className="history-period">{m.periodo}</div>
                <div className="history-meta">Score: {m.score} · {Math.max(regras.pagamentoMinimo, m.pagamento)}% do pagamento · {m.ocorrencias} ocorrência{m.ocorrencias !== 1 ? 's' : ''}</div>
                <div className={`history-status history-status--${m.status}`}>
                  {m.status === 'liberado' ? 'Liberado' : m.status === 'pendente' ? 'Pendente' : 'Bloqueado'}
                </div>
              </div>
            ))}
            <ul className="status-legenda" aria-label="O que significa cada status">
              <li>
                <span className="history-status history-status--liberado">Liberado</span>
                Score a partir de {regras.limiteCinza} (zona verde ou cinza): a NF é paga conforme a faixa.
              </li>
              <li>
                <span className="history-status history-status--bloqueado">Bloqueado</span>
                Score abaixo de {regras.limiteCinza} (zona preta): o pagamento fica no mínimo de {regras.pagamentoMinimo}% da NF.
              </li>
              <li>
                <span className="history-status history-status--pendente">Pendente</span>
                Mês ainda sem definição de pagamento.
              </li>
            </ul>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
