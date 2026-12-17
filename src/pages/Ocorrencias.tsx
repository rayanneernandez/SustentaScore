import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus, ChevronDown, ChevronUp, Filter, X, Trash2, Pencil,
  Upload, Paperclip, Link2, GraduationCap, ExternalLink, FileDown,
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { capitalizarPalavras, numeroComAno, rotuloAutoria } from '../utils/texto';
import { baixarManualAspectos } from '../utils/manualAspectos';
import { TAMANHO_MAX_ANEXO, MAX_ANEXOS_POR_ENVIO, arquivosParaAnexos } from '../utils/anexos';
import { deducaoPadrao, hojeISO, opcoesDeducao, rotuloDoAnoMes } from '../utils/score';
import type { Ocorrencia, TipoRegistroOcorrencia } from '../types';

function formatDate(dateStr: string) {
  const [year, month, day] = dateStr.split('-');
  const months = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  return `${parseInt(day)} de ${months[parseInt(month) - 1]}. de ${year}`;
}


function criarFormVazio() {
  return {
    fornecedorId: '',
    contratoId: '',
    indicadorId: '',
    eixoPDLSId: '',
    descricao: '',
    // Data em que a ocorrência aconteceu — é ela que define em qual mês a dedução é aplicada.
    data: hojeISO(),
    /** Pontos a deduzir: nunca 0 — mínimo 1. Fica '' enquanto a pessoa apaga para digitar outro valor. */
    deducao: deducaoPadrao() as number | '',
    tipoRegistro: 'ocorrencia' as TipoRegistroOcorrencia,
    /** Só usado em Aspectos de desempenho coletivo (`Indicador.impactoColetivo`): marca que
     * a pessoa quer descontar pontos mesmo assim (situação excepcional causada pelo fornecedor). */
    deducaoManual: false,
    justificativa: '',
    registradoPor: '',
    link: '',
  };
}

export default function Ocorrencias() {
  const {
    fornecedores, contratos, ocorrencias, addOcorrencia, updateOcorrencia, removeOcorrencia, indicadores, podeAtuarNoContrato,
    regrasDoContrato, podeEditar: podeEditarPagina, podeExcluir: podeExcluirPagina, usuarioAtual,
    eixosPDLS, indicadoresPDLS, indicadoresPDLSDe, podeCriar: podeCriarPagina, podeVer,
  } = useData();
  const podeCriar = podeCriarPagina('ocorrencias');
  // Editar/excluir: quem tem a permissão na página, ou o próprio autor do registro — sempre só nos contratos em que atua.
  const podeMexer = (o: Ocorrencia, permitido: boolean) =>
    podeAtuarNoContrato(o.contratoId) && (permitido || (!!usuarioAtual?.nome && o.criadoPor === usuarioAtual.nome));
  const podeEditarOcorrencia = (o: Ocorrencia) => podeMexer(o, podeEditarPagina('ocorrencias'));
  const podeExcluirOcorrencia = (o: Ocorrencia) => podeMexer(o, podeExcluirPagina('ocorrencias'));
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [excluindo, setExcluindo] = useState<Ocorrencia | null>(null);
  const [anexosExistentes, setAnexosExistentes] = useState<NonNullable<Ocorrencia['anexos']>>([]);
  const podeVerCadastroPDLS = podeVer('cadastroPdls');

  const [filtroFornecedor, setFiltroFornecedor] = useState('todos');
  const [filtroContrato, setFiltroContrato] = useState('todos');
  const [filtroIndicador, setFiltroIndicador] = useState('todos');
  const [filtroEixo, setFiltroEixo] = useState('todos');
  const [expandido, setExpandido] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(() => criarFormVazio());
  const [arquivos, setArquivos] = useState<File[]>([]);
  const [erroArquivo, setErroArquivo] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erroJustificativa, setErroJustificativa] = useState(false);
  // Depois da primeira tentativa de salvar, o aviso lista (ao vivo) o que ainda falta preencher.
  const [tentouSalvar, setTentouSalvar] = useState(false);
  const avisoRef = useRef<HTMLDivElement>(null);

  const nomeEixo = (id?: string) => {
    const eixo = eixosPDLS.find((e) => e.id === id);
    return eixo ? `Eixo ${eixo.numero} – ${eixo.nome}` : '—';
  };

  /** Os "Eixos PDLS do Aspecto" são só os que têm pelo menos um Indicador de
   * Desempenho cadastrado pra ele (mesma lógica usada em Aspectos de
   * Sustentabilidade, ver `eixosDoAspecto` em `Indicadores.tsx`) — nunca os 6
   * eixos soltos, sem relação com o Aspecto escolhido. */
  const eixosDoAspecto = (indicadorId: string) =>
    indicadorId ? eixosPDLS.filter((eixo) => indicadoresPDLSDe(indicadorId, eixo.id).length > 0) : [];

  const filtradas = ocorrencias.filter((o) => {
    if (filtroFornecedor !== 'todos' && o.fornecedorId !== filtroFornecedor) return false;
    if (filtroContrato !== 'todos' && o.contratoId !== filtroContrato) return false;
    if (filtroIndicador !== 'todos' && o.indicadorId !== filtroIndicador) return false;
    if (filtroEixo !== 'todos' && o.eixoPDLSId !== filtroEixo) return false;
    return true;
  });

  // Registrar ocorrência só nos contratos em que a pessoa atua.
  const contratosParaRegistrar = contratos.filter((c) => podeAtuarNoContrato(c.id));
  const fornecedoresParaRegistrar = fornecedores.filter((f) => contratosParaRegistrar.some((c) => c.fornecedorId === f.id));
  const contratosDoFornecedorSelecionado = contratosParaRegistrar.filter((c) => c.fornecedorId === form.fornecedorId);
  const contratoSelecionado = contratos.find((c) => c.id === form.contratoId);
  const fornecedorDoForm = fornecedores.find((f) => f.id === form.fornecedorId);
  // Os pontos que podem ser descontados seguem as regras do contrato escolhido (ex.: de 25 em 25 ou de 15 em 15).
  const regrasDoForm = regrasDoContrato(contratoSelecionado);
  const opcoesDeducaoForm = (() => {
    const base = opcoesDeducao(regrasDoForm);
    // Ao editar um registro antigo cujo valor não está nas opções atuais, mantém o valor como opção.
    return typeof form.deducao === 'number' && form.deducao > 0 && !base.includes(form.deducao)
      ? [...base, form.deducao].sort((a, b) => a - b)
      : base;
  })();
  const cnpjDe = (fornecedorId?: string) => fornecedores.find((f) => f.id === fornecedorId)?.cnpj;
  // Aspectos que valem para o contrato escolhido (definidos no cadastro do contrato). Contrato antigo,
  // sem essa escolha, continua oferecendo todos os aspectos, como sempre foi.
  const aspectosDoContrato = contratoSelecionado?.aspectosIds
    ? indicadores.filter((i) => contratoSelecionado.aspectosIds!.includes(i.id))
    : indicadores;
  const eixosDoAspectoDoForm = eixosDoAspecto(form.indicadorId);
  /** O Aspecto escolhido reflete o desempenho coletivo da unidade (água, energia, resíduos)?
   * Se sim, o registro NÃO desconta pontos por padrão (vira Treinamento + alerta). */
  const aspectoColetivo = !!indicadores.find((i) => i.id === form.indicadorId)?.impactoColetivo;
  const fiscaisSugeridos = Array.from(
    new Set(
      [contratoSelecionado?.fiscalTecnico, contratoSelecionado?.fiscalAdministrativo, contratoSelecionado?.fiscalSubstituto]
        .filter((v): v is string => !!v && v.trim() !== '')
    )
  );

  const handleArquivos = (e: React.ChangeEvent<HTMLInputElement>) => {
    const novos = Array.from(e.target.files ?? []);
    if (!novos.length) return;

    const grandeDemais = novos.filter((f) => f.size > TAMANHO_MAX_ANEXO);
    const validos = novos.filter((f) => f.size <= TAMANHO_MAX_ANEXO);

    setArquivos((prev) => {
      const combinados = [...prev, ...validos];
      if (combinados.length > MAX_ANEXOS_POR_ENVIO) {
        setErroArquivo(`Você pode anexar no máximo ${MAX_ANEXOS_POR_ENVIO} arquivos.`);
        return combinados.slice(0, MAX_ANEXOS_POR_ENVIO);
      }
      setErroArquivo(grandeDemais.length ? 'Alguns arquivos passaram de 4MB e não foram adicionados.' : '');
      return combinados;
    });
    e.target.value = '';
  };

  const removerArquivo = (index: number) => {
    setArquivos((prev) => prev.filter((_, i) => i !== index));
  };

  const fecharModal = () => {
    setShowModal(false);
    setEditandoId(null);
    setAnexosExistentes([]);
    setForm(criarFormVazio());
    setArquivos([]);
    setErroArquivo('');
    setErroJustificativa(false);
    setTentouSalvar(false);
  };

  const deducaoManualAplicada = aspectoColetivo && form.deducaoManual;
  /** Campos obrigatórios ainda sem preenchimento (na ordem em que aparecem no formulário). */
  const camposFaltando: { chave: string; rotulo: string }[] = [];
  if (!form.fornecedorId) camposFaltando.push({ chave: 'fornecedor', rotulo: 'Fornecedor' });
  if (!form.contratoId) camposFaltando.push({ chave: 'contrato', rotulo: 'Contrato' });
  if (eixosDoAspectoDoForm.length > 0 && !form.eixoPDLSId) camposFaltando.push({ chave: 'eixo', rotulo: 'Eixo PDLS' });
  if (!form.descricao.trim()) camposFaltando.push({ chave: 'descricao', rotulo: 'Descrição' });
  if (!form.data) camposFaltando.push({ chave: 'data', rotulo: 'Data da ocorrência' });
  else if (form.data > hojeISO()) camposFaltando.push({ chave: 'data', rotulo: 'Data da ocorrência (não pode ser uma data futura)' });
  if (form.tipoRegistro === 'ocorrencia' && (form.deducao === '' || Number(form.deducao) < 1)) camposFaltando.push({ chave: 'deducao', rotulo: 'Dedução (pontos) — informe um valor de 1 ou mais' });
  if (deducaoManualAplicada && !form.justificativa.trim()) camposFaltando.push({ chave: 'justificativa', rotulo: 'Justificativa da dedução manual' });
  const invalido = (chave: string) => tentouSalvar && camposFaltando.some((c) => c.chave === chave);

  const numeroDoContrato = (contratoId?: string) => {
    const c = contratos.find((x) => x.id === contratoId);
    return c ? `${numeroComAno(c)}${c.unidade ? ` · ${c.unidade}` : ''}` : '—';
  };

  /** Escolheu o fornecedor: se ele só tem um contrato, o contrato já vem selecionado. */
  const escolherFornecedor = (fornecedorId: string) => {
    const doFornecedor = contratosParaRegistrar.filter((c) => c.fornecedorId === fornecedorId);
    const unico = doFornecedor.length === 1 ? doFornecedor[0] : undefined;
    const permitidos = unico?.aspectosIds;
    setErroJustificativa(false);
    setForm((p) => {
      const base = { ...p, fornecedorId, contratoId: unico?.id ?? '', registradoPor: '', deducao: deducaoPadrao(regrasDoContrato(unico)) as number | '' };
      const perdeAspecto = !!p.indicadorId && !!permitidos && !permitidos.includes(p.indicadorId);
      return perdeAspecto
        ? { ...base, indicadorId: '', eixoPDLSId: '', ...(aspectoColetivo ? { tipoRegistro: 'ocorrencia' as TipoRegistroOcorrencia, deducao: deducaoPadrao(regrasDoContrato(unico)), deducaoManual: false, justificativa: '' } : {}) }
        : base;
    });
  };

  /** Abre o formulário; havendo um único fornecedor, já vem selecionado (e o contrato, se ele só tiver um). */
  const abrirModal = () => {
    setShowModal(true);
    if (fornecedoresParaRegistrar.length === 1) escolherFornecedor(fornecedoresParaRegistrar[0].id);
  };

  /** Abre o formulário preenchido com o registro, para corrigir pontos, descrição, data etc. (fornecedor e contrato não mudam). */
  const abrirEdicao = (o: Ocorrencia) => {
    setEditandoId(o.id);
    setAnexosExistentes(o.anexos ?? []);
    setForm({
      ...criarFormVazio(),
      fornecedorId: o.fornecedorId,
      contratoId: o.contratoId,
      indicadorId: o.indicadorId ?? '',
      eixoPDLSId: o.eixoPDLSId ?? '',
      descricao: o.descricao,
      data: o.data,
      deducao: o.tipoRegistro === 'treinamento' ? deducaoPadrao(regrasDoContrato(contratos.find((c) => c.id === o.contratoId))) : o.deducao,
      tipoRegistro: o.tipoRegistro ?? 'ocorrencia',
      deducaoManual: !!o.justificativaDeducaoManual,
      justificativa: o.justificativaDeducaoManual ?? '',
      registradoPor: o.registradoPor ?? '',
      link: o.link ?? '',
    });
    setShowModal(true);
  };

  const confirmarExclusao = () => {
    if (!excluindo) return;
    removeOcorrencia(excluindo.id);
    setExcluindo(null);
    setExpandido(null);
  };

  const handleAdd = async () => {
    if (camposFaltando.length > 0) {
      setTentouSalvar(true);
      if (camposFaltando.some((c) => c.chave === 'justificativa')) setErroJustificativa(true);
      // O formulário rola dentro do modal: leva o aviso para a tela.
      setTimeout(() => avisoRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
      return;
    }
    setSalvando(true);
    const forn = fornecedores.find((f) => f.id === form.fornecedorId);
    const ind = indicadores.find((i) => i.id === form.indicadorId);
    const novosAnexos = arquivos.length ? await arquivosParaAnexos(arquivos) : [];
    if (editandoId) {
      const juntos = [...anexosExistentes, ...novosAnexos];
      updateOcorrencia(editandoId, {
        indicadorId: form.indicadorId,
        indicadorNome: ind?.nome || '',
        eixoPDLSId: form.eixoPDLSId || undefined,
        descricao: form.descricao,
        data: form.data,
        deducao: form.tipoRegistro === 'treinamento' ? 0 : Number(form.deducao),
        tipoRegistro: form.tipoRegistro,
        registradoPor: form.registradoPor || undefined,
        link: form.link || undefined,
        anexos: juntos.length ? juntos : undefined,
        justificativaDeducaoManual: deducaoManualAplicada ? form.justificativa.trim() : undefined,
      });
      setSalvando(false);
      fecharModal();
      return;
    }
    const anexos = novosAnexos.length ? novosAnexos : undefined;
    const nova: Ocorrencia = {
      id: `o${Date.now()}`,
      fornecedorId: form.fornecedorId,
      fornecedorNome: forn?.nome || '',
      contratoId: form.contratoId,
      indicadorId: form.indicadorId,
      indicadorNome: ind?.nome || '',
      eixoPDLSId: form.eixoPDLSId || undefined,
      descricao: form.descricao,
      data: form.data || new Date().toISOString().split('T')[0],
      deducao: form.tipoRegistro === 'treinamento' ? 0 : Number(form.deducao),
      tipoRegistro: form.tipoRegistro,
      registradoPor: form.registradoPor || undefined,
      link: form.link || undefined,
      anexos,
      justificativaDeducaoManual: deducaoManualAplicada ? form.justificativa.trim() : undefined,
    };
    addOcorrencia(nova);
    setSalvando(false);
    fecharModal();
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title-serif">Ocorrências</h1>
          <p className="page-subtitle">Registro de ocorrências do contrato — com dedução de pontos ou apenas para acompanhamento, sem dedução.</p>
        </div>
        <div className="page-header-acoes">
          <button
            type="button"
            className="btn-secondary btn-com-icone"
            title="Baixa um PDF com todos os aspectos, eixos, metas e meios de verificação cadastrados hoje"
            onClick={() => baixarManualAspectos({ indicadores, eixosPDLS, indicadoresPDLS })}
          >
            <FileDown size={16} />
            Manual de aspectos (PDF)
          </button>
          {podeCriar && (
            <button
              className="btn-primary"
              onClick={abrirModal}
              disabled={contratosParaRegistrar.length === 0}
              title={contratosParaRegistrar.length === 0 ? 'Você não atua em nenhum contrato — peça ao administrador para liberar' : undefined}
            >
              <Plus size={16} />
              Nova Ocorrência
            </button>
          )}
        </div>
      </div>

      {/* Filtros */}
      <div className="occurrence-filters">
        <Filter size={14} className="text-muted" />
        <select
          className="filter-select-plain"
          value={filtroFornecedor}
          onChange={(e) => {
            setFiltroFornecedor(e.target.value);
            // O contrato escolhido pode não ser do novo fornecedor: volta para "todos".
            setFiltroContrato('todos');
          }}
        >
          <option value="todos">Todos fornecedores</option>
          {fornecedores.map((f) => (
            <option key={f.id} value={f.id}>{f.nome}</option>
          ))}
        </select>
        <select className="filter-select-plain" value={filtroContrato} onChange={(e) => setFiltroContrato(e.target.value)}>
          <option value="todos">Todos os contratos</option>
          {contratos
            .filter((c) => filtroFornecedor === 'todos' || c.fornecedorId === filtroFornecedor)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {filtroFornecedor === 'todos' ? `${c.fornecedorNome} — ` : ''}{numeroComAno(c)}{c.unidade ? ` · ${c.unidade}` : ''}
              </option>
            ))}
        </select>
        <select className="filter-select-plain" value={filtroIndicador} onChange={(e) => setFiltroIndicador(e.target.value)}>
          <option value="todos">Todos os aspectos de sustentabilidade</option>
          {indicadores.map((i) => (
            <option key={i.id} value={i.id}>{i.nome}</option>
          ))}
        </select>
        <select className="filter-select-plain" value={filtroEixo} onChange={(e) => setFiltroEixo(e.target.value)}>
          <option value="todos">Todos os Eixos PDLS</option>
          {/* Eixos ainda sem nome definitivo ("nome a definir") não aparecem aqui — não
              fazem sentido como filtro enquanto ninguém usa. Continuam disponíveis pra
              gerenciar/renomear em Estrutura de Sustentabilidade. */}
          {eixosPDLS
            .filter((e) => !e.nome.toLowerCase().includes('a definir'))
            .map((e) => (
              <option key={e.id} value={e.id}>Eixo {e.numero} – {e.nome}</option>
            ))}
        </select>
        <span className="occurrence-count">{filtradas.length} ocorrência{filtradas.length !== 1 ? 's' : ''}</span>
      </div>

      {/* Lista */}
      <div className="occurrence-card">
        <h3 className="occurrence-section-title">Ocorrências Recentes</h3>
        <div className="occurrence-list">
          {filtradas.map((o) => {
            const treinamento = o.tipoRegistro === 'treinamento';
            return (
              <div key={o.id} className="occurrence-item">
                <div
                  className="occurrence-item-header"
                  onClick={() => setExpandido(expandido === o.id ? null : o.id)}
                >
                  <div className="occurrence-item-left">
                    <span className="occurrence-date">{formatDate(o.data)}</span>
                    <div className="occurrence-main">
                      <span className="occurrence-desc">{o.descricao}</span>
                      <span className="occurrence-meta">
                        <strong>{o.fornecedorNome}</strong>
                        <span>Contrato {numeroDoContrato(o.contratoId)}</span>
                        {o.indicadorNome && <span>{o.indicadorNome}</span>}
                      </span>
                    </div>
                    <div className="occurrence-badges">
                      <span className="badge badge--outline">Eixo {eixosPDLS.find((e) => e.id === o.eixoPDLSId)?.numero ?? '—'}</span>
                      {o.justificativaDeducaoManual && (
                        <span className="badge badge--outline badge--coletivo">Dedução manual</span>
                      )}
                    </div>
                  </div>
                  <div className="occurrence-item-right">
                    {treinamento ? (
                      <span className="occurrence-sem-deducao">Sem dedução</span>
                    ) : (
                      <span className="occurrence-deducao">-{o.deducao}</span>
                    )}
                    {expandido === o.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </div>
                </div>
                {expandido === o.id && (
                  <div className="occurrence-item-detail">
                    <div className="occurrence-detail-grid">
                      <div>
                        <span className="detail-label">Fornecedor</span>
                        <span className="detail-value">{o.fornecedorNome}</span>
                      </div>
                      <div>
                        <span className="detail-label">CNPJ</span>
                        <span className="detail-value">{cnpjDe(o.fornecedorId) ?? '—'}</span>
                      </div>
                      <div>
                        <span className="detail-label">Contrato</span>
                        <span className="detail-value">{numeroDoContrato(o.contratoId)}</span>
                      </div>
                      <div>
                        <span className="detail-label">Aspecto de Sustentabilidade</span>
                        <span className="detail-value">{o.indicadorNome || '—'}</span>
                      </div>
                      <div>
                        <span className="detail-label">Eixo PDLS</span>
                        <span className="detail-value">{nomeEixo(o.eixoPDLSId)}</span>
                      </div>
                      <div>
                        <span className="detail-label">Registrado por</span>
                        <span className="detail-value">{o.registradoPor || '—'}</span>
                      </div>
                      {rotuloAutoria(o.criadoPor, o.criadoEm, 'Lançado no sistema') && (
                        <div>
                          <span className="detail-label">Lançado no sistema</span>
                          <span className="detail-value">{rotuloAutoria(o.criadoPor, o.criadoEm, 'Lançado no sistema')?.replace('Lançado no sistema ', '')}</span>
                        </div>
                      )}
                      <div>
                        <span className="detail-label">{treinamento ? 'Dedução' : 'Dedução aplicada'}</span>
                        {treinamento ? (
                          <span className="detail-value">Sem dedução — registro apenas para acompanhamento</span>
                        ) : (
                          <span className="detail-value text-danger">-{o.deducao} pontos</span>
                        )}
                      </div>
                    </div>
                    {o.justificativaDeducaoManual && (
                      <div style={{ marginTop: 10 }}>
                        <span className="detail-label">Justificativa da dedução manual</span>
                        <span className="detail-value">{o.justificativaDeducaoManual}</span>
                      </div>
                    )}
                    {(o.link || (o.anexos && o.anexos.length > 0)) && (
                      <div className="occurrence-detail-anexos">
                        {o.link && (
                          <a className="anexo-item-link occurrence-link" href={o.link} target="_blank" rel="noreferrer">
                            <Link2 size={13} /> {o.link} <ExternalLink size={11} />
                          </a>
                        )}
                        {o.anexos && o.anexos.length > 0 && (
                          <div className="anexo-list">
                            {o.anexos.map((anexo) => (
                              <a key={anexo.id} className="anexo-item anexo-item-link" href={anexo.url} target="_blank" rel="noreferrer" download={anexo.nome}>
                                <Paperclip size={13} />
                                <span className="anexo-item-nome">{anexo.nome}</span>
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    {(podeEditarOcorrencia(o) || podeExcluirOcorrencia(o)) && (
                      <div className="occurrence-detail-acoes">
                        {podeEditarOcorrencia(o) && (
                          <button type="button" className="btn-secondary btn-secondary--sm btn-com-icone" onClick={() => abrirEdicao(o)}>
                            <Pencil size={14} /> Editar
                          </button>
                        )}
                        {podeExcluirOcorrencia(o) && (
                          <button type="button" className="btn-secondary btn-secondary--sm btn-com-icone occurrence-btn-excluir" onClick={() => setExcluindo(o)}>
                            <Trash2 size={14} /> Excluir
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {filtradas.length === 0 && (
            <div className="empty-state">Nenhuma ocorrência encontrada.</div>
          )}
        </div>
      </div>

      {/* Confirmação de exclusão */}
      {excluindo && (
        <div className="modal-overlay" onClick={() => setExcluindo(null)}>
          <div className="modal modal--confirmar" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Excluir ocorrência?</h2>
              <button className="modal-close" onClick={() => setExcluindo(null)}><X size={18} /></button>
            </div>
            <p className="form-hint">
              {excluindo.fornecedorNome} · {numeroDoContrato(excluindo.contratoId)} · {formatDate(excluindo.data)}
              {excluindo.tipoRegistro !== 'treinamento' && <> — <strong>-{excluindo.deducao} pontos</strong></>}
            </p>
            <p className="form-hint form-hint--muted">
              {excluindo.tipoRegistro !== 'treinamento'
                ? `Os ${excluindo.deducao} pontos voltam para o score do mês e o pagamento é recalculado. Não é possível desfazer.`
                : 'Não é possível desfazer.'}
            </p>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setExcluindo(null)}>Cancelar</button>
              <button className="btn-primary btn-primary--danger" onClick={confirmarExclusao}>Excluir</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Nova / Editar Ocorrência */}
      {showModal && (
        <div className="modal-overlay" onClick={fecharModal}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">{editandoId ? 'Editar Ocorrência' : 'Nova Ocorrência'}</h2>
              <button className="modal-close" onClick={fecharModal}><X size={18} /></button>
            </div>

            {aspectoColetivo ? (
              <div className="form-group form-group--full">
                <label className="form-label">Tipo de registro</label>
                <div className="trava-coletivo" role="note">
                  <GraduationCap size={16} />
                  <div>
                    <strong>Meta da Unidade — sem desconto de IMR</strong>
                    <span>
                      Este aspecto é uma meta da unidade: o resultado reflete o desempenho global da unidade
                      administrativa (servidores, outros terceirizados e características do prédio também influenciam), e não
                      a atuação de um único fornecedor. Por isso este registro entra <strong>sem dedução</strong>: fica registrado e gera o
                      alerta de campanha de treinamento dos funcionários do contrato, sem descontar pontos do score.
                    </span>
                  </div>
                </div>
                <label className="aspecto-coletivo-check" style={{ marginTop: 10 }}>
                  <input
                    type="checkbox"
                    checked={form.deducaoManual}
                    onChange={(e) => {
                      const marcado = e.target.checked;
                      setErroJustificativa(false);
                      setForm((p) => ({
                        ...p,
                        deducaoManual: marcado,
                        tipoRegistro: marcado ? 'ocorrencia' : 'treinamento',
                        deducao: marcado ? deducaoPadrao() : 0,
                        justificativa: marcado ? p.justificativa : '',
                      }));
                    }}
                  />
                  <span>
                    <strong>Aplicar dedução manual mesmo assim</strong> — só para situação excepcional que o fornecedor
                    causou (ex: vazamento ou desperdício comprovadamente dele). Exige justificativa escrita.
                  </span>
                </label>
                {form.deducaoManual && (
                  <>
                    <textarea
                      className="form-input"
                      style={{ marginTop: 8, minHeight: 70, resize: 'vertical' }}
                      placeholder="Justificativa da dedução manual (obrigatória)..."
                      value={form.justificativa}
                      onChange={(e) => {
                        setErroJustificativa(false);
                        setForm((p) => ({ ...p, justificativa: e.target.value }));
                      }}
                    />
                    {erroJustificativa && (
                      <span className="form-hint form-hint--danger">Informe a justificativa para aplicar a dedução manual.</span>
                    )}
                  </>
                )}
              </div>
            ) : (
            <div className="form-group form-group--full">
              <label className="form-label">Tipo de registro</label>
              <div className="segmented-toggle segmented-toggle--duas-linhas">
                <button
                  type="button"
                  className={`segmented-toggle-btn ${form.tipoRegistro === 'ocorrencia' ? 'segmented-toggle-btn--active' : ''}`}
                  onClick={() => setForm((p) => ({ ...p, tipoRegistro: 'ocorrencia', deducao: Number(p.deducao) > 0 ? p.deducao : deducaoPadrao(regrasDoForm) }))}
                >
                  <strong>Com dedução</strong>
                  <small>Desconta pontos do score do mês</small>
                </button>
                <button
                  type="button"
                  className={`segmented-toggle-btn ${form.tipoRegistro === 'treinamento' ? 'segmented-toggle-btn--active' : ''}`}
                  onClick={() => setForm((p) => ({ ...p, tipoRegistro: 'treinamento', deducao: 0 }))}
                >
                  <strong>Sem dedução</strong>
                  <small>Fica registrado, mas não desconta pontos</small>
                </button>
              </div>
              {form.tipoRegistro === 'treinamento' && (
                <p className="form-hint form-hint--muted">
                  O registro aparece no histórico do fornecedor, mas não altera o score. Serve para orientações, advertências, acompanhamentos
                  ou qualquer caso em que não deva haver desconto.
                </p>
              )}
            </div>
            )}

            <div className="form-group">
              <label className="form-label">Fornecedor *</label>
              <select
                className={`form-input${invalido('fornecedor') ? ' form-input--erro' : ''}`}
                value={form.fornecedorId}
                disabled={!!editandoId}
                onChange={(e) => escolherFornecedor(e.target.value)}
              >
                <option value="">Selecione...</option>
                {fornecedoresParaRegistrar.map((f) => <option key={f.id} value={f.id}>{f.nome}{f.cnpj ? ` — CNPJ ${f.cnpj}` : ''}</option>)}
              </select>
              {fornecedorDoForm && (
                <span className="form-hint form-hint--muted">
                  <strong>{fornecedorDoForm.nome}</strong>{fornecedorDoForm.cnpj ? ` · CNPJ ${fornecedorDoForm.cnpj}` : ''}
                </span>
              )}
            </div>
            <div className="form-group">
              <label className="form-label">Contrato *</label>
              <select
                className={`form-input${invalido('contrato') ? ' form-input--erro' : ''}`}
                value={form.contratoId}
                onChange={(e) => {
                  const novoContrato = contratos.find((c) => c.id === e.target.value);
                  const permitidos = novoContrato?.aspectosIds;
                  // Trocou de contrato e o aspecto já escolhido não vale para o novo: limpa a escolha
                  // (e a trava de Meta da Unidade que dependia dela).
                  const perdeAspecto = !!form.indicadorId && !!permitidos && !permitidos.includes(form.indicadorId);
                  setErroJustificativa(false);
                  const deducaoDoContrato = deducaoPadrao(regrasDoContrato(novoContrato));
                  setForm((p) =>
                    perdeAspecto
                      ? { ...p, contratoId: e.target.value, deducao: deducaoDoContrato, indicadorId: '', eixoPDLSId: '', ...(aspectoColetivo ? { tipoRegistro: 'ocorrencia' as TipoRegistroOcorrencia, deducaoManual: false, justificativa: '' } : {}) }
                      : { ...p, contratoId: e.target.value, deducao: deducaoDoContrato },
                  );
                }}
                disabled={!form.fornecedorId || !!editandoId}
              >
                <option value="">Selecione...</option>
                {contratosDoFornecedorSelecionado.map((c) => (
                  <option key={c.id} value={c.id}>{numeroComAno(c)}{c.unidade ? ` · ${c.unidade}` : ''}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Aspecto de Sustentabilidade</label>
              <select
                className="form-input"
                disabled={!form.contratoId}
                value={form.indicadorId}
                onChange={(e) => {
                  const novoIndicadorId = e.target.value;
                  const eixos = eixosDoAspecto(novoIndicadorId);
                  const novoColetivo = !!indicadores.find((i) => i.id === novoIndicadorId)?.impactoColetivo;
                  setErroJustificativa(false);
                  setForm((p) => {
                    const base = { ...p, indicadorId: novoIndicadorId, eixoPDLSId: eixos[0]?.id ?? '' };
                    // Aspecto de desempenho coletivo: entra como Treinamento (sem dedução). Ao sair
                    // dele, volta pro padrão (Ocorrência com 25 pontos) — mas só se o tipo tinha
                    // sido definido por essa trava, nunca sobrescreve uma escolha manual.
                    if (novoColetivo && !aspectoColetivo) return { ...base, tipoRegistro: 'treinamento' as TipoRegistroOcorrencia, deducao: 0, deducaoManual: false, justificativa: '' };
                    if (!novoColetivo && aspectoColetivo) return { ...base, tipoRegistro: 'ocorrencia' as TipoRegistroOcorrencia, deducao: deducaoPadrao(regrasDoForm), deducaoManual: false, justificativa: '' };
                    return base;
                  });
                }}
              >
                <option value="">{form.contratoId ? 'Selecione...' : 'Escolha o contrato primeiro'}</option>
                {aspectosDoContrato.map((i) => <option key={i.id} value={i.id}>{capitalizarPalavras(i.nome)}</option>)}
              </select>
              {contratoSelecionado?.aspectosIds && (
                <span className="form-hint form-hint--muted">
                  Só aparecem os aspectos definidos no cadastro deste contrato.
                </span>
              )}
            </div>
            <div className="form-group">
              <label className="form-label">Eixo PDLS{eixosDoAspectoDoForm.length > 0 ? ' *' : ''}</label>
              {!form.indicadorId ? (
                <p className="form-hint form-hint--muted">Selecione um Aspecto de Sustentabilidade acima pra ver os Eixos PDLS vinculados a ele.</p>
              ) : eixosDoAspectoDoForm.length === 0 ? (
                <p className="form-hint form-hint--muted">Não possui vinculação direta ao PDLS.</p>
              ) : (
                <select className={`form-input${invalido('eixo') ? ' form-input--erro' : ''}`} value={form.eixoPDLSId} onChange={(e) => setForm({ ...form, eixoPDLSId: e.target.value })}>
                  {eixosDoAspectoDoForm.map((e) => <option key={e.id} value={e.id}>Eixo {e.numero} – {e.nome}</option>)}
                </select>
              )}
              {podeVerCadastroPDLS && (
                <p className="form-hint form-hint--muted">
                  Precisa de um eixo novo? Cadastre em <Link to="/estrutura-sustentabilidade">Estrutura de Sustentabilidade</Link>.
                </p>
              )}
            </div>
            <div className="form-group form-group--full">
              <label className="form-label">Registrado por (fiscal)</label>
              <input
                className="form-input"
                list="fiscais-sugeridos-datalist"
                placeholder="Nome do fiscal que constatou/relatou"
                value={form.registradoPor}
                onChange={(e) => setForm({ ...form, registradoPor: e.target.value })}
              />
              <datalist id="fiscais-sugeridos-datalist">
                {fiscaisSugeridos.map((f) => <option key={f} value={f} />)}
              </datalist>
              {contratoSelecionado && fiscaisSugeridos.length > 0 && (
                <p className="form-hint form-hint--muted">Sugestões a partir dos fiscais deste contrato: {fiscaisSugeridos.join(', ')}.</p>
              )}
            </div>
            <div className="form-group form-group--full">
              <label className="form-label">Descrição *</label>
              <input className={`form-input${invalido('descricao') ? ' form-input--erro' : ''}`} placeholder="Descreva a ocorrência..." value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Data da ocorrência *</label>
              <input
                type="date"
                className={`form-input${invalido('data') ? ' form-input--erro' : ''}`}
                value={form.data}
                max={hojeISO()}
                onChange={(e) => setForm({ ...form, data: e.target.value })}
              />
              {form.data && form.data <= hojeISO() && form.tipoRegistro === 'ocorrencia' && (
                <span className="form-hint form-hint--muted">
                  A dedução será aplicada no score de {rotuloDoAnoMes(form.data.slice(0, 7))}, o mês desta data.
                </span>
              )}
            </div>
            {form.tipoRegistro === 'ocorrencia' && (
              <div className="form-group">
                <label className="form-label">Dedução (pontos) *</label>
                {/* Só múltiplos de 25 (25, 50, 75 … 500) — não é um valor livre. */}
                <select
                  className={`form-input ${invalido('deducao') ? 'form-input--erro' : ''}`}
                  value={form.deducao}
                  onChange={(e) => setForm({ ...form, deducao: Number(e.target.value) })}
                >
                  {opcoesDeducaoForm.map((v) => (
                    <option key={v} value={v}>{v} pontos</option>
                  ))}
                </select>
              </div>
            )}

            {/* Link e anexos valem para qualquer registro — com ou sem dedução (evidência, foto, ofício, material). */}
            <>
                <div className="form-group form-group--full">
                  <label className="form-label">Link (opcional)</label>
                  <input
                    className="form-input"
                    placeholder="Ex: link de evidência, material de apoio, norma ou procedimento"
                    value={form.link}
                    onChange={(e) => setForm({ ...form, link: e.target.value })}
                  />
                </div>
                <div className="form-group form-group--full">
                  <label className="form-label">Anexos (opcional)</label>
                  <label className="file-upload-box">
                    <Upload size={16} />
                    <span>
                      {arquivos.length
                        ? `${arquivos.length} arquivo${arquivos.length !== 1 ? 's' : ''} selecionado${arquivos.length !== 1 ? 's' : ''}`
                        : 'Anexar fotos, ofícios ou documentos — PDF, imagem ou documento (até 4MB cada)'}
                    </span>
                    <input type="file" multiple accept=".pdf,.doc,.docx,image/*" className="file-upload-input" onChange={handleArquivos} />
                  </label>
                  {arquivos.length > 0 && (
                    <div className="anexo-list">
                      {arquivos.map((f, i) => (
                        <div key={`${f.name}-${i}`} className="anexo-item">
                          <Paperclip size={13} />
                          <span className="anexo-item-nome">{f.name}</span>
                          <button type="button" className="anexo-item-remove" onClick={() => removerArquivo(i)} aria-label="Remover arquivo">
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  {anexosExistentes.length > 0 && (
                    <div className="anexo-list">
                      {anexosExistentes.map((a) => (
                        <div key={a.id} className="anexo-item">
                          <Paperclip size={13} />
                          <span className="anexo-item-nome">{a.nome}</span>
                          <button type="button" className="anexo-item-remove" onClick={() => setAnexosExistentes((prev) => prev.filter((x) => x.id !== a.id))} aria-label="Remover anexo">
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  {erroArquivo && <span className="form-hint form-hint--danger">{erroArquivo}</span>}
                </div>
            </>

            {tentouSalvar && camposFaltando.length > 0 && (
              <div ref={avisoRef} className="form-alerta-campos" role="alert">
                <strong>Não foi possível salvar ainda.</strong> Preencha o que falta:
                <ul>
                  {camposFaltando.map((c) => <li key={c.chave}>{c.rotulo}</li>)}
                </ul>
              </div>
            )}

            <div className="modal-actions">
              <button className="btn-secondary" onClick={fecharModal}>Cancelar</button>
              <button className="btn-primary" onClick={handleAdd} disabled={salvando}>
                {salvando ? 'Salvando...' : editandoId ? 'Salvar alterações' : 'Salvar'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
