import { SCORE_INICIAL_MES, validarParametros } from '../utils/score';
import type { ParametrosScore } from '../types';

type Campo = { chave: keyof ParametrosScore; rotulo: string; dica: string; sufixo: string };
export type TextoRegras = Record<keyof ParametrosScore, string>;

const GRUPOS: { titulo: string; descricao: string; campos: Campo[] }[] = [
  {
    titulo: 'Faixas de pontuação',
    descricao: `O score do contrato recomeça em ${SCORE_INICIAL_MES} a cada mês. Abaixo, a partir de quantos pontos vale cada zona.`,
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

export function regrasParaTexto(p: ParametrosScore): TextoRegras {
  return Object.fromEntries(Object.entries(p).map(([k, v]) => [k, String(v)])) as TextoRegras;
}

/** Converte o texto digitado em números e valida; `erros` vazio = pode salvar. */
export function analisarRegras(texto: TextoRegras): { valores: ParametrosScore; erros: string[] } {
  const valores = Object.fromEntries(
    Object.entries(texto).map(([k, v]) => [k, v.trim() === '' ? NaN : Number(v)]),
  ) as unknown as ParametrosScore;
  const algumVazio = Object.values(valores).some((n) => !Number.isFinite(n));
  return { valores, erros: algumVazio ? ['Preencha todos os campos com números.'] : validarParametros(valores) };
}

function listaDeducoes(p: ParametrosScore): string {
  const itens: number[] = [];
  for (let v = p.deducaoPasso; v <= p.deducaoMaxima && itens.length < 1000; v += p.deducaoPasso) itens.push(v);
  if (itens.length <= 8) return itens.join(', ');
  return `${itens.slice(0, 4).join(', ')} … ${itens.slice(-2).join(', ')} (${itens.length} opções)`;
}

/** Campos das regras de pontuação/pagamento (usado na tela Parâmetros do Score e no cadastro do contrato). */
export default function EditorRegrasScore({
  texto,
  onChange,
  disabled,
  previa,
}: {
  texto: TextoRegras;
  onChange: (proximo: TextoRegras) => void;
  disabled?: boolean;
  /** Regras válidas para mostrar em "Como vai ficar" (quando o texto tem erro, mostra as últimas válidas). */
  previa: ParametrosScore;
}) {
  const mudar = (chave: keyof ParametrosScore, valor: string) => onChange({ ...texto, [chave]: valor.replace(/[^\d]/g, '') });
  return (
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
                    value={texto[c.chave]}
                    disabled={disabled}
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
  );
}
