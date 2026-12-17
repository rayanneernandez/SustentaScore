export type ScoreFaixa = 'verde' | 'cinza' | 'preto';

/**
 * Regras de pontuação e pagamento de um contrato: onde começa cada zona, o % da NF pago em cada uma
 * e os valores de dedução. São definidas por quem cadastra o contrato (Administrador) e ficam fixas
 * depois — contratos diferentes podem ter regras diferentes.
 */
export interface ParametrosScore {
  /** A partir deste score, Zona Verde. */
  limiteVerde: number;
  /** A partir deste score (e abaixo do verde), Zona Cinza; abaixo dele, Zona Preta. */
  limiteCinza: number;
  /** % do valor da NF pago na Zona Verde / Cinza. */
  pagamentoVerde: number;
  pagamentoCinza: number;
  /** % mínimo pago da NF — Zona Preta e piso de qualquer faixa. */
  pagamentoMinimo: number;
  /** Passo e teto das deduções de uma ocorrência (ex.: de 25 em 25, de 25 a 500). */
  deducaoPasso: number;
  deducaoMaxima: number;
}

export interface Fornecedor {
  id: string;
  nome: string;
  cnpj: string;
  contratos: number;
  score: number;
  faixa: ScoreFaixa;
  endereco?: string;
  telefone?: string;
  observacao?: string;
  /** Documentos do fornecedor (ex: contrato social, certidões) — opcional. */
  anexos?: Anexo[];
  /** Quem cadastrou (nome do usuário logado) e quando (ISO 8601) — preenchidos automaticamente. */
  criadoPor?: string;
  criadoEm?: string;
}

export type HistoricoTipo =
  | 'criacao'
  | 'edicao'
  | 'status'
  | 'prorrogacao'
  | 'anexo'
  | 'observacao'
  | 'ocorrencia';

export interface HistoricoEvento {
  id: string;
  data: string; // ISO datetime
  tipo: HistoricoTipo;
  descricao: string;
  /** Usuário logado que gerou o evento (preenchido automaticamente). */
  autor?: string;
}

export interface Anexo {
  id: string;
  /** Nome original do arquivo */
  nome: string;
  /** URL (data URL local) do arquivo */
  url: string;
  /** Tipo MIME do arquivo */
  tipo: string;
  /** Data/hora em que o anexo foi enviado */
  dataUpload: string;
}

export interface Contrato {
  id: string;
  /** Regras de pontuação/pagamento deste contrato, definidas no cadastro e fixas depois. Ausente em contratos
   * antigos: valem então as regras padrão do sistema vigentes até a primeira alteração delas. */
  regrasScore?: ParametrosScore;
  fornecedorId: string;
  fornecedorNome: string;
  numero: string;
  ano?: string;
  objeto?: string;
  unidade?: string;
  vigencia?: string;
  vigenciaInicio?: string;
  vigenciaFim?: string;
  tipo?: string;
  fiscalTecnico?: string;
  fiscalAdministrativo?: string;
  fiscalSubstituto?: string;
  gestor?: string;
  gestorSubstituto?: string;
  /** Preposto da empresa contratada responsável por este contrato específico
   *  — pode mudar de um contrato pra outro do mesmo fornecedor, por isso vive
   *  aqui e não em Fornecedor. */
  preposto?: string;
  observacao?: string;
  score: number;
  faixa: ScoreFaixa;
  pagamento: number;
  status: 'ativo' | 'inativo';
  /** Arquivos do contrato assinado/ativo anexados (pode ter mais de um) */
  anexos?: Anexo[];
  /** Quantos dias antes do vencimento o alerta de renovação deve aparecer (padrão 60) */
  alertaDiasAntes?: number;
  /** Linha do tempo completa do contrato: criação, edições, prorrogações, anexos, status */
  historico?: HistoricoEvento[];
  /**
   * Ids dos Aspectos de Sustentabilidade que valem para ESTE contrato, escolhidos no
   * cadastro. Os aspectos do objeto contratual vêm como sugestão, mas um contrato pode
   * ter menos (o edital não exige todos) ou incluir aspecto de outro objeto. Fica fixo
   * depois de salvo (mesmo nas prorrogações); só quem tem permissão de editar a
   * Estrutura de Sustentabilidade altera. `undefined` = contrato antigo, anterior a esta
   * escolha: usa todos os aspectos, como sempre foi.
   */
  aspectosIds?: string[];
  /** Quem cadastrou (nome do usuário logado) e quando (ISO 8601) — preenchidos automaticamente. */
  criadoPor?: string;
  criadoEm?: string;
}

export interface Indicador {
  id: string;
  nome: string;
  descricao: string;
  /**
   * ATENÇÃO: este tipo já teve um campo `eixoPDLSId` único (uma "badge" de Eixo PDLS
   * por Aspecto). Foi removido de novo — a usuária achou confuso ter um Eixo PDLS
   * "principal" do Aspecto E, ao mesmo tempo, vários Eixos PDLS internos (com seus
   * Indicadores de Desempenho, ver `IndicadorPDLS`) para o mesmo Aspecto. Agora só
   * existe UM jeito de associar Eixo PDLS a um Aspecto: através de `IndicadorPDLS`
   * (`macroindicadorId` + `eixoId`) — os "Eixos PDLS deste Aspecto" são simplesmente
   * os eixos que têm pelo menos um Indicador de Desempenho cadastrado para ele
   * (ver `indicadoresPDLSDe` no `DataContext`). Esse cadastro é feito na tela
   * `Estrutura de Sustentabilidade` (`EstruturaSustentabilidade.tsx`), não mais dentro do detalhe do Aspecto em
   * `Indicadores.tsx` (que agora só exibe, em modo leitura).
   */
  tipo: string;
  contratosVinculados: number;
  icone: string;
  /**
   * Aspecto cujo resultado reflete o desempenho COLETIVO da unidade administrativa
   * (consumo de água, energia elétrica, geração de resíduos) — e não a atuação de um
   * único fornecedor, que não controla o comportamento dos servidores, de outros
   * terceirizados e as características físicas do prédio (pedido da Vanessa, gestora
   * do contrato). Aspectos marcados assim NÃO descontam pontos do score
   * automaticamente: o registro vira "Treinamento" (gera alerta de campanha de
   * redução de recursos), e só desconta se alguém aplicar a dedução manual com
   * justificativa escrita (ver `Ocorrencias.tsx`). Opcional: ausente = `false`.
   */
  impactoColetivo?: boolean;
}

/**
 * Um dos 6 Eixos temáticos do PDLS (Plano de Desenvolvimento Local Sustentável).
 * Um mesmo Eixo pode servir a vários Macroindicadores diferentes — a ligação de fato
 * entre Macroindicador e Eixo é feita através de cada `IndicadorPDLS` (que carrega os
 * dois ids), não por um campo fixo no Macroindicador.
 */
export interface EixoPDLS {
  id: string;
  numero: number;
  nome: string;
}

/** Um meio de verificação usado pela fiscalização para comprovar o atendimento de uma meta. */
export interface MeioVerificacao {
  id: string;
  descricao: string;
}

export type UnidadeMedidaPDLS = 'percentual' | 'quantidade' | 'conformidade' | 'outro';

/**
 * Indicador de Desempenho do PDLS — a "subcategoria" que aparece dentro de um Eixo,
 * para um Macroindicador específico. Guarda a meta (ainda sujeita a definição mais
 * precisa pelo órgão), a unidade de medida e os meios de verificação que a
 * fiscalização usa para comprovar o cumprimento.
 */
export interface IndicadorPDLS {
  id: string;
  macroindicadorId: string;
  /**
   * Opcional: algumas exigências contratuais/legais (ex: Saúde e Segurança do
   * Trabalho, Combate ao Trabalho Infantil) não têm vinculação com nenhum dos 6
   * Eixos PDLS — o próprio documento de origem já as marca como "Não possui
   * vinculação direta ao PDLS". Fica `undefined` nesse caso, em vez de forçar
   * um Eixo qualquer. Ver `indicadoresPDLSDe(macroindicadorId, null)` no
   * `DataContext` e o passo 3 de `EstruturaSustentabilidade.tsx`.
   */
  eixoId?: string;
  nome: string;
  /** Meta de referência (PDLS) — texto livre; a metodologia exata ainda pode ser definida pelo órgão. */
  meta?: string;
  /** Documento de referência da meta, quando houver. */
  metaAnexo?: Anexo;
  unidadeMedida: UnidadeMedidaPDLS;
  meiosVerificacao: MeioVerificacao[];
  /** Referência normativa / Objetivo do PDLS (ex: "OB04 – Racionalizar a gestão de resíduos"). */
  referenciaNormativa?: string;
  /**
   * Observações e documentos de apoio (passo 5, opcional, de `EstruturaSustentabilidade.tsx`) —
   * anotação livre e/ou arquivo anexado quando for útil registrar algo a mais sobre este
   * Indicador de Desempenho (ex: uma justificativa, um documento de apoio que não é
   * exatamente um "meio de verificação"). Não confundir com `metaAnexo`, que é especificamente
   * o documento de referência da meta.
   */
  observacoes?: string;
  anexos?: Anexo[];
}

/**
 * Um registro pode ser uma ocorrência de fato (com dedução de pontos) ou um
 * treinamento/orientação aplicado ao local — sem dedução, apenas informativo,
 * geralmente acompanhado de um link ou material anexado.
 */
export type TipoRegistroOcorrencia = 'ocorrencia' | 'treinamento';

export interface Ocorrencia {
  id: string;
  fornecedorId: string;
  fornecedorNome: string;
  contratoId: string;
  /** Opcional: o formulário de cadastro pede um Aspecto de Sustentabilidade, mas
   * registros de seed/migração podem ficar sem essa ligação (ex: quando o
   * Aspecto de exemplo que a ocorrência citava foi removido). A tela já trata
   * ausência normalmente (`indicadorNome || '—'`). */
  indicadorId?: string;
  indicadorNome?: string;
  /**
   * Eixo PDLS (1 a 6) ao qual esta ocorrência está atrelada. Opcional pelo mesmo
   * motivo do `IndicadorPDLS.eixoId`: o Aspecto de Sustentabilidade escolhido pode
   * não ter nenhum Eixo PDLS vinculado (ver `indicadoresPDLSDe` no `DataContext`)
   * — nesse caso fica `undefined`, e a tela mostra "Não possui vinculação direta
   * ao PDLS" em vez de deixar escolher um eixo qualquer.
   */
  eixoPDLSId?: string;
  descricao: string;
  data: string;
  deducao: number;
  /** 'ocorrencia' (padrão, com dedução) ou 'treinamento' (sem dedução, apenas orientação/material). */
  tipoRegistro?: TipoRegistroOcorrencia;
  /** Fiscal responsável pelo registro (quem constatou/relatou). */
  registradoPor?: string;
  /** Usuário logado que lançou o registro e quando (ISO 8601) — automático, diferente de `registradoPor` (quem relatou). */
  criadoPor?: string;
  criadoEm?: string;
  /** Link de referência — ex: material de treinamento, norma, procedimento. */
  link?: string;
  /** Arquivos anexados ao registro — ex: certificado de participação, material do treinamento. */
  anexos?: Anexo[];
  /**
   * Justificativa escrita da dedução MANUAL — só existe em ocorrências de Aspectos de
   * desempenho coletivo (`Indicador.impactoColetivo`), que por padrão não descontam
   * pontos: aqui alguém decidiu descontar mesmo assim, por uma situação excepcional
   * causada comprovadamente pelo fornecedor, e precisou explicar o porquê.
   */
  justificativaDeducaoManual?: string;
}

export interface Medicao {
  id: string;
  contratoId: string;
  periodo: string;
  score: number;
  ocorrencias: number;
  pagamento: number;
  valor: number;
  status: 'liberado' | 'pendente' | 'bloqueado';
}

export interface ScoreHistorico {
  mes: string;
  score: number;
}

/**
 * Notificação genérica do sistema. Hoje só existem notificações de vigência de
 * contrato, mas o modelo é propositalmente aberto para outras origens no
 * futuro (ocorrências, quedas de score, medições pendentes, etc.) — `tipo`
 * identifica a origem e `link` para onde a notificação deve levar o usuário.
 */
export interface Notificacao {
  id: string;
  tipo: string;
  titulo: string;
  descricao: string;
  urgencia: 'alta' | 'media' | 'baixa';
  link?: string;
  lida: boolean;
}

/**
 * Cada tela/seção do sistema que pode ter acesso controlado por perfil. Usada
 * tanto para montar o menu lateral (esconder o que o perfil não pode ver) quanto
 * para a grade de permissões na tela de Usuários e Permissões.
 */
export type PaginaKey =
  | 'logs'
  | 'dashboard'
  | 'cadastro'
  | 'contratos'
  | 'indicadores'
  | 'cadastroPdls'
  | 'ocorrencias'
  | 'score'
  | 'medicao'
  | 'usuarios'
  | 'perfis'
  | 'parametros';

/**
 * Permissão de um perfil sobre uma tela específica. `criar`, `editar` e
 * `excluir` são independentes entre si — um perfil pode, por exemplo, criar e
 * editar ocorrências mas não excluir nenhuma.
 */
export interface PermissaoPagina {
  /** Pode ver/acessar a tela. Sem isso, a tela nem aparece no menu, e as outras 3 permissões não têm efeito. */
  ver: boolean;
  /** Pode criar novos registros na tela (ex: novo fornecedor, nova ocorrência, novo usuário). */
  criar: boolean;
  /** Pode editar registros já existentes na tela. */
  editar: boolean;
  /** Pode excluir registros na tela. */
  excluir: boolean;
}

/**
 * Perfil de acesso — substitui o antigo modelo fixo de 'administrador' | 'colaborador'.
 * Além dos dois perfis padrão (que sempre existem), qualquer novo perfil pode ser
 * criado com sua própria combinação de telas/permissões, atribuída em
 * `permissoes` (uma entrada por `PaginaKey`).
 */
export interface Perfil {
  id: string;
  nome: string;
  /**
   * Perfis padrão do sistema (Administrador e Colaborador) — não podem ser
   * excluídos, pra sempre existir pelo menos um caminho de acesso total e um de
   * só-leitura. O perfil Administrador padrão também não tem suas permissões
   * editáveis (sempre acesso total), pra evitar que alguém se tranque fora do
   * próprio sistema.
   */
  padrao?: boolean;
  permissoes: Record<PaginaKey, PermissaoPagina>;
}

/**
 * Usuário do sistema. ATENÇÃO: este é um protótipo de frontend sem backend — o
 * login aqui é só local (compara com esta lista guardada no navegador) e a senha
 * fica em texto simples. Não é seguro para produção; existe só para simular o
 * controle de acesso até haver um banco de dados de verdade por trás.
 */
export interface Usuario {
  id: string;
  nome: string;
  email: string;
  senha: string;
  /** Cargo/função do usuário na organização (ex: "Fiscal de Contrato") — só informativo. */
  cargo?: string;
  /** Id do `Perfil` que define o que este usuário pode ver e editar. */
  perfilId: string;
  /** Contratos em que este usuário atua (registra ocorrências, edita, informa NF). Vazio/ausente = atua e
   * enxerga todos (comportamento normal). O Administrador nunca é limitado por isso.
   * Quem pode CONSULTAR os demais contratos é definido pelo Administrador: `consultaTodosContratos` (todos,
   * só leitura) ou `contratosConsulta` (alguns escolhidos, só leitura). Sem nenhum dos dois, o usuário só
   * enxerga os contratos em que atua. */
  contratosPermitidos?: string[];
  /** Contratos extras que o usuário pode apenas consultar (não registra nem edita). */
  contratosConsulta?: string[];
  /** Pode consultar (só leitura) todos os contratos de todas as unidades. */
  consultaTodosContratos?: boolean;
  /** Definido pelo Administrador: com contratos marcados, `true` libera registrar/editar (e consultar) em
   * todos os demais; `false`/ausente deixa os demais conforme a consulta definida acima. */
  registraEmTodosContratos?: boolean;
}

/** Tipo de ação registrada na tela de Logs. */
export type AcaoLog = 'criou' | 'editou' | 'excluiu' | 'entrou' | 'saiu';

/** Uma linha do histórico de atividades do sistema (quem fez o quê, e quando). */
export interface LogAtividade {
  id: string;
  usuarioId?: string;
  usuarioNome: string;
  acao: AcaoLog;
  /** Tela/tipo de registro afetado — ex: "Fornecedor", "Contrato", "Ocorrência". */
  entidade: string;
  entidadeId?: string;
  descricao: string;
  /** Para edições: o que mudou (campo, valor antigo e novo). */
  detalhes?: { campo: string; de?: string; para?: string }[];
  /** Data/hora (ISO 8601). */
  criadoEm: string;
}
