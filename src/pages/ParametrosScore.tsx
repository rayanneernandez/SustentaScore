import { useEffect, useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { useData } from '../context/DataContext';
import { PARAMETROS_PADRAO, SCORE_INICIAL_MES, validarParametros, type ParametrosScore } from '../utils/score';

type Campo = { chave: keyof ParametrosScore; rotulo: string; dica: string; sufixo: string };

const GRUPOS: { titulo: string; descricao: string; campos: Campo[] }[] = [
  {
    titulo: 'Faixas de pontuação',
    descricao: `O score de cada contrato recomeça em ${SCORE_INICIAL_MES} a cada mês. Abaixo, a partir de quantos pontos vale cada zona.`,
    campos: [
      { chave: 'limiteVerde', rotulo: 'Zona Verde — a partir de', dica: 'Padrão: 450 pontos', sufixo: 'pontos' },
      { chave: 'limiteCinza', rotulo: 'Zona Cinza — a partir de', dica: 'Padrão: 350 pontos. Abaixo disso é a Zona Preta (pagamento no mínimo).', sufixo: 'pontos' },
    ],
  },
  {
    titulo: 'Pagamento da nota fiscal',
    descricao: 'Percentual do valor da NF que é pago em cada zona.',
    campos: [
      { chave: 'pagamentoVerde', rotulo: 'Zona Verde', dica: 'Padrão: 100%', sufixo: '%' },
      { chave: 'pagamentoCinza', rotulo: 'Zona Cinza', dica: 'Padrão: 95%', sufixo: '%' },
      { chave: 'pagamentoMinimo', rotulo: 'Pagamento mínimo (Zona Preta)', dica: 'Padrão: 90%. Nunca se paga menos que isso, qualquer que seja o score.', sufixo: '%' },
    ],
  },
  {
    titulo: 'Dedução nas ocorrências',
    descricao: 'Valores que a lista "Dedução" oferece ao registrar uma ocorrência com dedução.',
    campos: [
      { chave: 'deducaoPasso', rotulo: 'De quanto em quanto', dica: 'Padrão: 25 pontos (25, 50, 75…)', sufixo: 'pontos' },
      { chave: 'deducaoMaxima', rotulo: 'Dedução máxima', dica: `Padrão: 500 pontos. Não pode passar de ${SCORE_INICIAL_MES}.`, sufixo: 'pontos' },
    ],
  },
];

export default function ParametrosScorePagina() {
  const { parametrosScore, salvarParametrosScore, podeVer, podeEditar } = useData();
  const editavel = podeEditar('parametros');
  const [form, setForm] = useState<Record<keyof ParametrosScore, string>>(() => paraTexto(parametrosScore));
  const [salvou, setSalvou] = useState(false);

  useEffect(() => setForm(paraTexto(parametrosScore)), [parametrosScore]);

  if (!podeVer('parametros')) {
    return (
      <div className="page">
        <div className="page-header">
          <div>
            <h1 className="page-title-serif">Parâmetros do Score</h1>
            <p className="page-subtitle">Acesso restrito.</p>
          </div>
        </div>
        <div className="empty-state">Seu perfil de acesso não tem permissão para ver esta tela.</div>
      </div>
    );
  }

  const numeros = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim() === '' ? NaN : Number(v)])) as unknown as ParametrosScore;
  const algumVazio = Object.values(numeros).some((n) => !Number.isFinite(n));
  const erros = algumVazio ? ['Preencha todos os campos com números.'] : validarParametros(numeros);
  const alterado = (Object.keys(form) as (keyof ParametrosScore)[]).some((k) => Number(form[k]) !== parametrosScore[k]);

  const mudar = (chave: keyof ParametrosScore, valor: string) => {
    setSalvou(false);
    setForm((p) => ({ ...p, [chave]: valor.replace(/[^\d]/g, '') }));
  };

  const salvar = () => {
    if (erros.length || !editavel) return;
    salvarParametrosScore(numeros);
    setSalvou(true);
  };

  const previa = erros.length === 0 ? numeros : parametrosScore;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title-serif">Parâmetros do Score</h1>
          <p className="page-subtitle">
            Faixas de pontuação, percentuais de pagamento e valores de dedução. Vale para o mês corrente e os próximos; os meses
            já fechados em Medição e Pagamento mantêm o que foi apurado na época.
          </p>
        </div>
        {editavel && (
          <div className="page-header-acoes">
            <button
              type="button"
              className="btn-secondary btn-com-icone"
              onClick={() => { setSalvou(false); setForm(paraTexto(PARAMETROS_PADRAO)); }}
            >
              <RotateCcw size={16} />
              Restaurar padrão
            </button>
            <button type="button" className="btn-primary btn-com-icone" disabled={!alterado || erros.length > 0} onClick={salvar}>
              <Save size={16} />
              Salvar parâmetros
            </button>
          </div>
        )}
      </div>

      {!editavel && (
        <p className="form-hint form-hint--muted" style={{ marginBottom: 12 }}>
          Você pode consultar os parâmetros, mas só quem tem permissão de edição nesta tela altera.
        </p>
      )}

      <div className="parametros-grid">
        {GRUPOS.map((g) => (
          <div key={g.titulo} className="table-card parametros-card">
            <h3 className="chart-title">{g.titulo.toUpperCase()}</h3>
            <p className="form-hint form-hint--muted">{g.descricao}</p>
            <div className="parametros-campos">
              {g.campos.map((c) => (
                <div key={c.chave} className="form-group">
                  <label className="form-label" htmlFor={`par-${c.chave}`}>{c.rotulo}</label>
                  <div className="parametros-input">
                    <input
                      id={`par-${c.chave}`}
                      className="form-input"
                      inputMode="numeric"
                      value={form[c.chave]}
                      disabled={!editavel}
                      onChange={(e) => mudar(c.chave, e.target.value)}
                    />
                    <span>{c.sufixo}</span>
                  </div>
                  <span className="form-hint form-hint--muted">{c.dica}</span>
                </div>
              ))}
            </div>
          </div>
        ))}

        <div className="table-card parametros-card">
          <h3 className="chart-title">COMO VAI FICAR</h3>
          <table className="payment-table">
            <thead>
              <tr><th>SCORE</th><th>PAGAMENTO DA NF</th><th>ZONA</th></tr>
            </thead>
            <tbody>
              <tr><td>{SCORE_INICIAL_MES} a {previa.limiteVerde}</td><td>{previa.pagamentoVerde}%</td><td>Verde</td></tr>
              <tr><td>{previa.limiteVerde - 1} a {previa.limiteCinza}</td><td>{previa.pagamentoCinza}%</td><td>Cinza</td></tr>
              <tr><td>Abaixo de {previa.limiteCinza}</td><td>{previa.pagamentoMinimo}% (mínimo)</td><td>Preta</td></tr>
            </tbody>
          </table>
          <p className="form-hint form-hint--muted" style={{ marginTop: 10 }}>
            Deduções oferecidas: {listaDeducoes(previa)}.
          </p>
        </div>
      </div>

      {erros.length > 0 && (
        <div className="form-alerta-campos" role="alert" style={{ marginTop: 12 }}>
          <strong>Ajuste antes de salvar:</strong>
          <ul>{erros.map((e) => <li key={e}>{e}</li>)}</ul>
        </div>
      )}
      {salvou && <p className="form-hint" style={{ marginTop: 12, color: 'var(--primary)' }}>Parâmetros salvos e aplicados.</p>}
    </div>
  );
}

function paraTexto(p: ParametrosScore): Record<keyof ParametrosScore, string> {
  return Object.fromEntries(Object.entries(p).map(([k, v]) => [k, String(v)])) as Record<keyof ParametrosScore, string>;
}

function listaDeducoes(p: ParametrosScore): string {
  const itens: number[] = [];
  for (let v = p.deducaoPasso; v <= p.deducaoMaxima; v += p.deducaoPasso) itens.push(v);
  if (itens.length <= 8) return itens.join(', ');
  return `${itens.slice(0, 4).join(', ')} … ${itens.slice(-2).join(', ')} (${itens.length} opções)`;
}
