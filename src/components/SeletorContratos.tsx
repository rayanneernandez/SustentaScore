import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Check, X } from 'lucide-react';
import { numeroComAno } from '../utils/texto';
import type { Contrato, Fornecedor } from '../types';

interface Props {
  contratos: Contrato[];
  fornecedores: Fornecedor[];
  selecionados: string[];
  onChange: (ids: string[]) => void;
}

/**
 * Lista suspensa com seleção múltipla de contratos: mostra "nº/ano · fornecedor · CNPJ"
 * (e o objeto), com busca. Os escolhidos aparecem como etiquetas no próprio campo.
 */
export default function SeletorContratos({ contratos, fornecedores, selecionados, onChange }: Props) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState('');
  const raiz = useRef<HTMLDivElement>(null);

  const cnpjPorFornecedor = useMemo(() => new Map(fornecedores.map((f) => [f.id, f.cnpj ?? ''])), [fornecedores]);
  const porId = useMemo(() => new Map(contratos.map((c) => [c.id, c])), [contratos]);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => {
      if (raiz.current && !raiz.current.contains(e.target as Node)) setAberto(false);
    };
    document.addEventListener('mousedown', fora);
    return () => document.removeEventListener('mousedown', fora);
  }, [aberto]);

  const alternar = (id: string) =>
    onChange(selecionados.includes(id) ? selecionados.filter((x) => x !== id) : [...selecionados, id]);

  const termo = busca.trim().toLowerCase();
  const termoDigitos = termo.replace(/\D/g, '');
  const filtrados = contratos.filter((c) => {
    const cnpj = cnpjPorFornecedor.get(c.fornecedorId) ?? '';
    const texto = `${numeroComAno(c)} ${c.fornecedorNome} ${c.objeto ?? ''} ${cnpj}`.toLowerCase();
    return texto.includes(termo) || (termoDigitos.length >= 2 && cnpj.replace(/\D/g, '').includes(termoDigitos));
  });

  // Etiquetas só dos contratos que a pessoa enxerga; os demais já ficam preservados no salvar.
  const escolhidos = selecionados.map((id) => porId.get(id)).filter((c): c is Contrato => !!c);

  return (
    <div className="seletor-contratos" ref={raiz}>
      <div
        className={`seletor-contratos-campo${aberto ? ' seletor-contratos-campo--aberto' : ''}`}
        role="button"
        tabIndex={0}
        onClick={() => setAberto((a) => !a)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setAberto((a) => !a); }
          if (e.key === 'Escape') setAberto(false);
        }}
      >
        <div className="seletor-contratos-valor">
          {escolhidos.length === 0 ? (
            <span className="seletor-contratos-placeholder">Atua em todos os contratos (clique para escolher)</span>
          ) : (
            escolhidos.map((c) => (
              <span key={c.id} className="seletor-contratos-chip">
                <strong>{numeroComAno(c)}</strong> · {c.fornecedorNome}
                <button
                  type="button"
                  aria-label={`Remover contrato ${numeroComAno(c)}`}
                  onClick={(e) => { e.stopPropagation(); alternar(c.id); }}
                >
                  <X size={12} />
                </button>
              </span>
            ))
          )}
        </div>
        <ChevronDown size={16} className="seletor-contratos-seta" />
      </div>

      {aberto && (
        <div className="seletor-contratos-painel">
          <input
            className="form-input"
            autoFocus
            placeholder="Buscar por nº, ano, fornecedor, CNPJ ou objeto..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
          <div className="seletor-contratos-opcoes">
            {filtrados.map((c) => {
              const marcado = selecionados.includes(c.id);
              const cnpj = cnpjPorFornecedor.get(c.fornecedorId);
              return (
                <button
                  type="button"
                  key={c.id}
                  className={`seletor-contratos-opcao${marcado ? ' seletor-contratos-opcao--marcada' : ''}`}
                  onClick={() => alternar(c.id)}
                >
                  <span className="seletor-contratos-check">{marcado && <Check size={12} />}</span>
                  <span className="seletor-contratos-texto">
                    <span>
                      <strong>{numeroComAno(c)}</strong> · {c.fornecedorNome}
                      {c.status === 'inativo' ? <em> (inativo)</em> : null}
                    </span>
                    <small>
                      {cnpj ? `CNPJ ${cnpj}` : 'CNPJ não informado'}
                      {c.objeto ? ` · ${c.objeto}` : ''}
                    </small>
                  </span>
                </button>
              );
            })}
            {filtrados.length === 0 && (
              <p className="form-hint form-hint--muted" style={{ padding: 8 }}>
                {contratos.length === 0 ? 'Nenhum contrato cadastrado ainda.' : 'Nenhum contrato encontrado.'}
              </p>
            )}
          </div>
          <div className="seletor-contratos-rodape">
            <span>{selecionados.length} selecionado{selecionados.length !== 1 ? 's' : ''}</span>
            <span>
              {selecionados.length > 0 && (
                <button type="button" className="link-btn" onClick={() => onChange([])}>Limpar</button>
              )}
              <button type="button" className="link-btn" style={{ marginLeft: 12 }} onClick={() => setAberto(false)}>Fechar</button>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
