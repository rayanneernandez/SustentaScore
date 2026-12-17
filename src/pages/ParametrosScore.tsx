import { useEffect, useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { useData } from '../context/DataContext';
import { PARAMETROS_PADRAO } from '../utils/score';
import EditorRegrasScore, { analisarRegras, regrasParaTexto, type TextoRegras } from '../components/EditorRegrasScore';

export default function ParametrosScorePagina() {
  const { parametrosScore, salvarParametrosScore, podeVer, podeEditar } = useData();
  const editavel = podeEditar('parametros');
  const [texto, setTexto] = useState<TextoRegras>(() => regrasParaTexto(parametrosScore));
  const [salvou, setSalvou] = useState(false);

  useEffect(() => setTexto(regrasParaTexto(parametrosScore)), [parametrosScore]);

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

  const { valores, erros } = analisarRegras(texto);
  const alterado = (Object.keys(texto) as (keyof typeof parametrosScore)[]).some((k) => Number(texto[k]) !== parametrosScore[k]);
  const previa = erros.length === 0 ? valores : parametrosScore;

  const salvar = () => {
    if (erros.length || !editavel) return;
    salvarParametrosScore(valores);
    setSalvou(true);
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title-serif">Parâmetros do Score</h1>
          <p className="page-subtitle">
            Regras padrão para os <strong>novos contratos</strong>: faixas de pontuação, percentuais de pagamento e valores de dedução.
            Ao cadastrar um contrato, o administrador pode ajustar essas regras só para ele; depois do cadastro as regras do contrato
            ficam fixas. Contratos já cadastrados não mudam.
          </p>
        </div>
        {editavel && (
          <div className="page-header-acoes">
            <button
              type="button"
              className="btn-secondary btn-com-icone"
              onClick={() => { setSalvou(false); setTexto(regrasParaTexto(PARAMETROS_PADRAO)); }}
            >
              <RotateCcw size={16} />
              Restaurar padrão
            </button>
            <button type="button" className="btn-primary btn-com-icone" disabled={!alterado || erros.length > 0} onClick={salvar}>
              <Save size={16} />
              Salvar padrão
            </button>
          </div>
        )}
      </div>

      {!editavel && (
        <p className="form-hint form-hint--muted" style={{ marginBottom: 12 }}>
          Você pode consultar os parâmetros, mas só quem tem permissão de edição nesta tela altera.
        </p>
      )}

      <EditorRegrasScore texto={texto} onChange={(t) => { setSalvou(false); setTexto(t); }} disabled={!editavel} previa={previa} />

      {erros.length > 0 && (
        <div className="form-alerta-campos" role="alert" style={{ marginTop: 12 }}>
          <strong>Ajuste antes de salvar:</strong>
          <ul>{erros.map((e) => <li key={e}>{e}</li>)}</ul>
        </div>
      )}
      {salvou && <p className="form-hint" style={{ marginTop: 12, color: 'var(--primary)' }}>Padrão salvo: vale para os contratos cadastrados daqui para frente.</p>}
    </div>
  );
}
