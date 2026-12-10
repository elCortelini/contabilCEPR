export type TipoMovimentacaoNatal = 'despesa' | 'receita_extra' | 'devolucao';
export type FormaPagamentoNatal = 'pix' | 'dinheiro' | 'maquininha';
export type StatusMovimentacaoNatal = 'pago' | 'pendente';
export type StatusRepasseNatal = 'pendente' | 'transferido';

export interface MovimentacaoNatal {
  id: number | string;
  tipo: TipoMovimentacaoNatal;
  descricao: string;
  categoria: string;
  fornecedor?: string | null;
  valor: number;
  data: string;
  formaPagamento: FormaPagamentoNatal;
  status: StatusMovimentacaoNatal;
  isReembolso?: boolean;
  beneficiarioReembolso?: string | null;
  comandaId?: number | string | null;
  comandaCodigo?: string | null;
  formaOriginalComanda?: string | null;
  observacoes?: string | null;
  comprovante?: string | null;
  repasseStatus?: StatusRepasseNatal | null;
  repasseData?: string | null;
  repasseEntradaGeralId?: number | string | null;
  loteImportacao?: string | null;
  criadaEm?: string;
  atualizadaEm?: string;
}

export interface SnapshotBalanceteEvento {
  receitaBrutaTotal: number;
  receitaLiquidaTotal: number;
  totalDespesas: number;
  lucroLiquidoCompetencia: number;
  saldoContaAppPix: number;
  saldoCaixaFisicoDinheiro: number;
  saldoMaquininhaPendente: number;
  saldoEmCaixaRealizado: number;
}

export interface FechamentoEvento {
  eventoId: string;
  eventoNome: string;
  fechado: boolean;
  fechadoEm: string;
  dataFechamento: string;
  carteiraBancoId: number | string;
  carteiraBancoNome: string;
  carteiraCaixaId: number | string;
  carteiraCaixaNome: string;
  categoriaEntradaId?: number | string | null;
  entradasGeradasIds: Array<number | string>;
  saidasGeradasIds: Array<number | string>;
  repasseEntradasIds: Array<number | string>;
  observacoes?: string | null;
  snapshotBalancete: SnapshotBalanceteEvento;
}

export const EVENTO_NATAL_LUZ_ID = 'natal_luz';
export const EVENTO_NATAL_LUZ_NOME = 'Natal Luz CEPR 2026';
export const LOTE_BALANCETE_NATAL_2026_ID = 'balancete_natal_luz_2026';

export function garantirPrefixoNatal(descricao: string, prefixo = 'Natal Luz'): string {
  const limpa = String(descricao || '').trim();
  if (!limpa) return '';
  if (/^natal\s*luz\b/i.test(limpa)) {
    return limpa;
  }
  return `${prefixo} - ${limpa}`;
}

export const LANCAMENTOS_BALANCETE_NATAL_2026: Array<Omit<MovimentacaoNatal, 'id'>> = [
  // 4 Receitas Extras (presenciais + maquininha; os R$ 2.997,00 das vendas antecipadas já vêm das comandas do app)
  {
    tipo: 'receita_extra',
    descricao: 'Natal Luz - Dinheiro presencial (dia da festa)',
    categoria: 'Caixa Presencial',
    fornecedor: 'Caixa Presencial da Festa',
    valor: 2371.0,
    data: '2026-12-05',
    formaPagamento: 'dinheiro',
    status: 'pago',
    observacoes: 'Apurado em cédulas e moedas no dia da festa',
    loteImportacao: LOTE_BALANCETE_NATAL_2026_ID,
  },
  {
    tipo: 'receita_extra',
    descricao: 'Natal Luz - Rifa (cédulas e moedas)',
    categoria: 'Brincadeiras / Rifa',
    fornecedor: 'Rifa da Festa',
    valor: 195.0,
    data: '2026-12-05',
    formaPagamento: 'dinheiro',
    status: 'pago',
    observacoes: 'Arrecadação presencial da rifa em dinheiro',
    loteImportacao: LOTE_BALANCETE_NATAL_2026_ID,
  },
  {
    tipo: 'receita_extra',
    descricao: 'Natal Luz - Pix presencial (dia da festa)',
    categoria: 'Caixa Presencial',
    fornecedor: 'Vendas Presenciais PIX',
    valor: 5914.58,
    data: '2026-12-05',
    formaPagamento: 'pix',
    status: 'pago',
    observacoes: 'Entradas via PIX direto na conta APP no dia da festa',
    loteImportacao: LOTE_BALANCETE_NATAL_2026_ID,
  },
  {
    tipo: 'receita_extra',
    descricao: 'Natal Luz - Maquininha (outra conta - a transferir)',
    categoria: 'Caixa Presencial',
    fornecedor: 'Maquininha (Outra Conta)',
    valor: 3667.0,
    data: '2026-12-05',
    formaPagamento: 'maquininha',
    status: 'pago',
    repasseStatus: 'pendente',
    observacoes: 'Recebido em outra conta; aguarda transferência para a conta principal da APP',
    loteImportacao: LOTE_BALANCETE_NATAL_2026_ID,
  },

  // 11 Saídas ainda não lançadas (todas pagas via PIX direto da Conta APP = R$ 6.690,98)
  // Nota: Mercado cachorro-quente/bolos (R$ 402,44) e Pães (R$ 400,00) = R$ 802,44 já foram lançados como pagos em dinheiro no Natal Luz.
  {
    tipo: 'despesa',
    descricao: 'Natal Luz - Pastel',
    categoria: 'Alimentos / Insumos',
    fornecedor: 'Pastel',
    valor: 2850.0,
    data: '2026-12-05',
    formaPagamento: 'pix',
    status: 'pago',
    isReembolso: false,
    loteImportacao: LOTE_BALANCETE_NATAL_2026_ID,
  },
  {
    tipo: 'despesa',
    descricao: 'Natal Luz - Bebidas (Bebedice)',
    categoria: 'Bebidas',
    fornecedor: 'Bebedice',
    valor: 1859.0,
    data: '2026-12-05',
    formaPagamento: 'pix',
    status: 'pago',
    isReembolso: false,
    loteImportacao: LOTE_BALANCETE_NATAL_2026_ID,
  },
  {
    tipo: 'despesa',
    descricao: 'Natal Luz - Mercado Bebidas/óleo/gelo',
    categoria: 'Alimentos / Insumos',
    fornecedor: 'Mercado',
    valor: 1326.38,
    data: '2026-12-04',
    formaPagamento: 'pix',
    status: 'pago',
    isReembolso: false,
    loteImportacao: LOTE_BALANCETE_NATAL_2026_ID,
  },
  {
    tipo: 'despesa',
    descricao: 'Natal Luz - Decoração (Katia)',
    categoria: 'Decoração / Estrutura',
    fornecedor: 'Katia',
    valor: 310.0,
    data: '2026-12-05',
    formaPagamento: 'pix',
    status: 'pago',
    isReembolso: true,
    beneficiarioReembolso: 'Katia',
    loteImportacao: LOTE_BALANCETE_NATAL_2026_ID,
  },
  {
    tipo: 'despesa',
    descricao: 'Natal Luz - Esticadores (Josi)',
    categoria: 'Decoração / Estrutura',
    fornecedor: 'Josi',
    valor: 56.97,
    data: '2026-12-05',
    formaPagamento: 'pix',
    status: 'pago',
    isReembolso: true,
    beneficiarioReembolso: 'Josi',
    loteImportacao: LOTE_BALANCETE_NATAL_2026_ID,
  },
  {
    tipo: 'despesa',
    descricao: 'Natal Luz - Spray com gliter (Cris)',
    categoria: 'Decoração / Estrutura',
    fornecedor: 'Cris',
    valor: 39.98,
    data: '2026-12-05',
    formaPagamento: 'pix',
    status: 'pago',
    isReembolso: true,
    beneficiarioReembolso: 'Cris',
    loteImportacao: LOTE_BALANCETE_NATAL_2026_ID,
  },
  {
    tipo: 'despesa',
    descricao: 'Natal Luz - Cabo de aço (Josi)',
    categoria: 'Decoração / Estrutura',
    fornecedor: 'Josi',
    valor: 32.95,
    data: '2026-12-05',
    formaPagamento: 'pix',
    status: 'pago',
    isReembolso: true,
    beneficiarioReembolso: 'Josi',
    loteImportacao: LOTE_BALANCETE_NATAL_2026_ID,
  },
  {
    tipo: 'despesa',
    descricao: 'Natal Luz - Parafusos (Josi)',
    categoria: 'Decoração / Estrutura',
    fornecedor: 'Josi',
    valor: 21.0,
    data: '2026-12-05',
    formaPagamento: 'pix',
    status: 'pago',
    isReembolso: true,
    beneficiarioReembolso: 'Josi',
    loteImportacao: LOTE_BALANCETE_NATAL_2026_ID,
  },
  {
    tipo: 'despesa',
    descricao: 'Natal Luz - Buchas e afins (Junior)',
    categoria: 'Decoração / Estrutura',
    fornecedor: 'Junior',
    valor: 48.0,
    data: '2026-12-05',
    formaPagamento: 'pix',
    status: 'pago',
    isReembolso: true,
    beneficiarioReembolso: 'Junior',
    loteImportacao: LOTE_BALANCETE_NATAL_2026_ID,
  },
  {
    tipo: 'despesa',
    descricao: 'Natal Luz - Saco plástico (Bruna)',
    categoria: 'Descartáveis',
    fornecedor: 'Bruna',
    valor: 26.7,
    data: '2026-12-05',
    formaPagamento: 'pix',
    status: 'pago',
    isReembolso: true,
    beneficiarioReembolso: 'Bruna',
    loteImportacao: LOTE_BALANCETE_NATAL_2026_ID,
  },
  {
    tipo: 'despesa',
    descricao: 'Natal Luz - Segurança',
    categoria: 'Serviços / Equipe',
    fornecedor: 'Segurança',
    valor: 120.0,
    data: '2026-12-05',
    formaPagamento: 'pix',
    status: 'pago',
    isReembolso: false,
    loteImportacao: LOTE_BALANCETE_NATAL_2026_ID,
  },
];

export const CATEGORIAS_DESPESA_NATAL = [
  'Alimentos / Insumos',
  'Bebidas',
  'Descartáveis',
  'Decoração / Estrutura',
  'Serviços / Equipe',
  'Outros',
] as const;

export const CATEGORIAS_RECEITA_EXTRA_NATAL = [
  'Caixa Presencial',
  'Doação / Patrocínio',
  'Brincadeiras / Rifa',
  'Outros',
] as const;

export function normalizarProdutoNatal(item: { id?: string; nome?: string }): { id: string; nome: string } {
  const canonicalPorId: Record<string, string> = {
    hotdog: 'Cachorro-quente',
    pastel: 'Pastel',
    refri: 'Refrigerante',
    agua: 'Água',
    pipoca_doce: 'Pipoca doce',
    pipoca_salgada: 'Pipoca salgada',
    bolo: 'Bolo',
  };

  const idLimpo = String(item?.id || '').trim().toLowerCase();
  if (idLimpo && canonicalPorId[idLimpo]) {
    return { id: idLimpo, nome: canonicalPorId[idLimpo] };
  }

  const nomeLimpo = String(item?.nome || '').trim();
  const nomeSemAcento = nomeLimpo
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');

  const aliasPorNome: Record<string, string> = {
    'cachorro-quente': 'hotdog',
    'cachorro quente': 'hotdog',
    cachorroquente: 'hotdog',
    hotdog: 'hotdog',
    'hot dog': 'hotdog',
    'hot-dog': 'hotdog',
    pastel: 'pastel',
    'pastel frito': 'pastel',
    'pastel assado': 'pastel',
    refrigerante: 'refri',
    'refrigerante lata': 'refri',
    refri: 'refri',
    agua: 'agua',
    'agua mineral': 'agua',
    'agua com gas': 'agua',
    'agua sem gas': 'agua',
    'agua s/ gas': 'agua',
    'agua c/ gas': 'agua',
    'agua garrafa': 'agua',
    'pipoca doce': 'pipoca_doce',
    'pipoca salgada': 'pipoca_salgada',
    pipoca: 'pipoca_salgada',
    bolo: 'bolo',
    'bolo caseiro': 'bolo',
    'fatia de bolo': 'bolo',
    'bolo fatia': 'bolo',
  };

  const idMapeado = aliasPorNome[nomeSemAcento];
  if (idMapeado) {
    return { id: idMapeado, nome: canonicalPorId[idMapeado] };
  }

  // Regras por padrão (ordem importa: pipoca doce/salgada antes de demais)
  if (nomeSemAcento.includes('pipoca')) {
    if (nomeSemAcento.includes('doce') || nomeSemAcento.includes('caramel')) {
      return { id: 'pipoca_doce', nome: canonicalPorId.pipoca_doce };
    }
    if (nomeSemAcento.includes('salgad') || nomeSemAcento.includes('tradicional')) {
      return { id: 'pipoca_salgada', nome: canonicalPorId.pipoca_salgada };
    }
  }
  if (
    nomeSemAcento.includes('cachorro') ||
    nomeSemAcento.includes('hot dog') ||
    nomeSemAcento.includes('hotdog') ||
    nomeSemAcento.includes('hot-dog')
  ) {
    return { id: 'hotdog', nome: canonicalPorId.hotdog };
  }
  if (nomeSemAcento.startsWith('pastel ') || nomeSemAcento.includes('pastel')) {
    return { id: 'pastel', nome: canonicalPorId.pastel };
  }
  if (nomeSemAcento.includes('refrigerante') || nomeSemAcento.startsWith('refri')) {
    return { id: 'refri', nome: canonicalPorId.refri };
  }
  if (nomeSemAcento.startsWith('agua ') || nomeSemAcento.includes('agua')) {
    return { id: 'agua', nome: canonicalPorId.agua };
  }
  if (nomeSemAcento.startsWith('bolo ') || nomeSemAcento.includes('bolo')) {
    return { id: 'bolo', nome: canonicalPorId.bolo };
  }

  return {
    id: idLimpo || nomeSemAcento || 'item',
    nome: nomeLimpo || 'Item',
  };
}

export function normalizarItensComanda(itens: any[]): any[] {
  if (!Array.isArray(itens)) return [];

  const mapa = new Map<string, any>();
  for (const it of itens) {
    if (!it || typeof it !== 'object') continue;
    const norm = normalizarProdutoNatal(it);
    const qtd = parseInt(String(it.quantidade), 10) || 0;
    const unit = Number(it.valorUnitario) || 0;
    const sub = arredondarMoeda(parseFloat(String(it.subtotal ?? it.total ?? qtd * unit)) || 0);

    const existente = mapa.get(norm.id);
    if (existente) {
      existente.quantidade += qtd;
      const novoSub = arredondarMoeda((Number(existente.subtotal) || 0) + sub);
      existente.subtotal = novoSub;
      existente.total = novoSub;
      if (!existente.valorUnitario && unit > 0) {
        existente.valorUnitario = unit;
      }
    } else {
      mapa.set(norm.id, {
        ...it,
        id: norm.id,
        nome: norm.nome,
        quantidade: qtd,
        valorUnitario: unit,
        subtotal: sub,
        total: sub,
      });
    }
  }

  return Array.from(mapa.values());
}

export function arredondarMoeda(valor: number): number {
  return Math.round(((Number(valor) || 0) + Number.EPSILON) * 100) / 100;
}

export function getStatusEfetivoComanda(comanda: any): string {
  if (!comanda) return 'aguardando_comprovante';
  return comanda.status || (comanda.ticketEntregue ? 'entregue' : 'pago');
}

export function isComandaConfirmada(comanda: any): boolean {
  const status = getStatusEfetivoComanda(comanda);
  return status === 'pago' || status === 'entregue';
}

export interface TurmaCalculadaNatal {
  turma: string;
  totalComandas: number;
  totalPix: number;
  totalDinheiro: number;
  total: number;
  porcentagem: number;
}

export interface ProdutoCalculadoNatal {
  nome: string;
  quantidade: number;
  valorUnitario: number;
  valorTotal: number;
  porcentagem: number;
}

export interface DespesaCategoriaNatal {
  categoria: string;
  qtd: number;
  pago: number;
  pendente: number;
  total: number;
  porcentagem: number;
}

export interface BalanceteNatalCalculado {
  comandasConfirmadas: any[];
  comandasPendentes: any[];
  comandasRecusadas: any[];
  valorPendentes: number;

  receitaComandasPix: number;
  receitaComandasDinheiro: number;
  receitaComandasTotal: number;

  receitasExtrasPix: number;
  receitasExtrasDinheiro: number;
  receitasExtrasMaquininhaPendente: number;
  receitasExtrasMaquininhaTransferida: number;
  receitasExtrasMaquininhaTotal: number;
  receitasExtrasTotal: number;

  receitaBrutaPix: number;
  receitaBrutaDinheiro: number;
  receitaBrutaMaquininhaPendente: number;
  receitaBrutaTotal: number;

  totalDevolucoes: number;
  receitaLiquidaTotal: number;

  despesasPagasPix: number;
  despesasPagasDinheiro: number;
  totalDespesasPagas: number;
  totalDespesasPendentes: number;
  totalDespesas: number;

  saldoContaAppPix: number;
  saldoCaixaFisicoDinheiro: number;
  saldoMaquininhaPendente: number;
  saldoEmCaixaRealizado: number;
  saldoTotalComRepasses: number;
  lucroLiquidoCompetencia: number;
  margemLiquidaPercent: number;

  despesas: MovimentacaoNatal[];
  receitasExtras: MovimentacaoNatal[];
  devolucoes: MovimentacaoNatal[];
  maquininhasPendentes: MovimentacaoNatal[];
  despesasPorCategoria: DespesaCategoriaNatal[];

  totalReembolsosPendentes: number;
  qtdReembolsosPendentes: number;
  totalReembolsosPagos: number;

  devolucoesPorComandaId: Record<string, number>;
  turmasCalculadas: TurmaCalculadaNatal[];
  produtosCalculados: ProdutoCalculadoNatal[];
}

export function calcularBalanceteNatal(
  comandas: any[] = [],
  movimentacoes: MovimentacaoNatal[] = []
): BalanceteNatalCalculado {
  const comandasConfirmadas: any[] = [];
  const comandasPendentes: any[] = [];
  const comandasRecusadas: any[] = [];

  let valorPendentes = 0;
  let receitaComandasPix = 0;
  let receitaComandasDinheiro = 0;

  const turmasMapa: Record<
    string,
    { totalComandas: number; totalPix: number; totalDinheiro: number; total: number }
  > = {};
  const produtosMapa: Record<
    string,
    { nome: string; quantidade: number; valorUnitario: number; valorTotal: number }
  > = {};

  for (const c of comandas) {
    const status = getStatusEfetivoComanda(c);
    const val = arredondarMoeda(parseFloat(c.total) || 0);

    if (status === 'recusado') {
      comandasRecusadas.push(c);
      continue;
    }

    if (!isComandaConfirmada(c)) {
      comandasPendentes.push(c);
      valorPendentes = arredondarMoeda(valorPendentes + val);
      continue;
    }

    comandasConfirmadas.push(c);
    const forma = (c.formaPagamento || 'pix').toLowerCase() === 'dinheiro' ? 'dinheiro' : 'pix';

    if (forma === 'dinheiro') {
      receitaComandasDinheiro = arredondarMoeda(receitaComandasDinheiro + val);
    } else {
      receitaComandasPix = arredondarMoeda(receitaComandasPix + val);
    }

    const nomeTurma = (c.turma || '').trim() || 'Sem Turma Definida';
    if (!turmasMapa[nomeTurma]) {
      turmasMapa[nomeTurma] = { totalComandas: 0, totalPix: 0, totalDinheiro: 0, total: 0 };
    }
    turmasMapa[nomeTurma].totalComandas += 1;
    turmasMapa[nomeTurma].total = arredondarMoeda(turmasMapa[nomeTurma].total + val);
    if (forma === 'dinheiro') {
      turmasMapa[nomeTurma].totalDinheiro = arredondarMoeda(turmasMapa[nomeTurma].totalDinheiro + val);
    } else {
      turmasMapa[nomeTurma].totalPix = arredondarMoeda(turmasMapa[nomeTurma].totalPix + val);
    }

    const itens = Array.isArray(c.itens) ? c.itens : [];
    for (const it of itens) {
      const prodNorm = normalizarProdutoNatal(it);
      const qtd = parseInt(it.quantidade, 10) || 0;
      const unit = parseFloat(it.valorUnitario) || 0;
      const sub = arredondarMoeda(parseFloat(it.subtotal || it.total) || qtd * unit);

      if (!produtosMapa[prodNorm.id]) {
        produtosMapa[prodNorm.id] = { nome: prodNorm.nome, quantidade: 0, valorUnitario: unit, valorTotal: 0 };
      }
      produtosMapa[prodNorm.id].quantidade += qtd;
      produtosMapa[prodNorm.id].valorTotal = arredondarMoeda(produtosMapa[prodNorm.id].valorTotal + sub);
      if (!produtosMapa[prodNorm.id].valorUnitario && unit > 0) {
        produtosMapa[prodNorm.id].valorUnitario = unit;
      }
    }
  }

  const receitaComandasTotal = arredondarMoeda(receitaComandasPix + receitaComandasDinheiro);

  const turmasCalculadas: TurmaCalculadaNatal[] = Object.entries(turmasMapa)
    .map(([turma, dados]) => ({
      turma,
      ...dados,
      porcentagem: receitaComandasTotal > 0 ? (dados.total / receitaComandasTotal) * 100 : 0,
    }))
    .sort((a, b) => b.total - a.total);

  const produtosSomaTotal = Object.values(produtosMapa).reduce((acc, p) => acc + p.valorTotal, 0);
  const produtosCalculados: ProdutoCalculadoNatal[] = Object.values(produtosMapa)
    .map((p) => ({
      ...p,
      porcentagem: produtosSomaTotal > 0 ? (p.valorTotal / produtosSomaTotal) * 100 : 0,
    }))
    .sort((a, b) => b.valorTotal - a.valorTotal);

  const despesas: MovimentacaoNatal[] = [];
  const receitasExtras: MovimentacaoNatal[] = [];
  const devolucoes: MovimentacaoNatal[] = [];
  const maquininhasPendentes: MovimentacaoNatal[] = [];

  let receitasExtrasPix = 0;
  let receitasExtrasDinheiro = 0;
  let receitasExtrasMaquininhaPendente = 0;
  let receitasExtrasMaquininhaTransferida = 0;
  let totalDevolucoes = 0;

  let despesasPagasPix = 0;
  let despesasPagasDinheiro = 0;
  let totalDespesasPendentes = 0;

  let totalReembolsosPendentes = 0;
  let qtdReembolsosPendentes = 0;
  let totalReembolsosPagos = 0;

  const devolucoesPorComandaId: Record<string, number> = {};
  const categoriasMapa: Record<string, { categoria: string; qtd: number; pago: number; pendente: number; total: number }> = {};

  for (const mov of movimentacoes) {
    const valor = arredondarMoeda(parseFloat(String(mov.valor)) || 0);
    const tipo = mov.tipo || 'despesa';
    const formaBruta = String(mov.formaPagamento || 'pix').toLowerCase();
    const forma: FormaPagamentoNatal =
      tipo === 'devolucao'
        ? 'dinheiro'
        : tipo === 'receita_extra' && formaBruta === 'maquininha'
        ? 'maquininha'
        : formaBruta === 'dinheiro'
        ? 'dinheiro'
        : 'pix';
    const status: StatusMovimentacaoNatal =
      tipo === 'despesa' && mov.status === 'pendente' ? 'pendente' : 'pago';
    const repasseStatus: StatusRepasseNatal | null =
      tipo === 'receita_extra' && forma === 'maquininha'
        ? mov.repasseStatus === 'transferido'
          ? 'transferido'
          : 'pendente'
        : null;

    const normalizada: MovimentacaoNatal = {
      ...mov,
      valor,
      formaPagamento: forma,
      status,
      repasseStatus,
      isReembolso: tipo === 'despesa' ? Boolean(mov.isReembolso) : false,
    };

    if (tipo === 'receita_extra') {
      receitasExtras.push(normalizada);
      if (forma === 'dinheiro') {
        receitasExtrasDinheiro = arredondarMoeda(receitasExtrasDinheiro + valor);
      } else if (forma === 'maquininha') {
        if (repasseStatus === 'transferido') {
          receitasExtrasMaquininhaTransferida = arredondarMoeda(receitasExtrasMaquininhaTransferida + valor);
        } else {
          receitasExtrasMaquininhaPendente = arredondarMoeda(receitasExtrasMaquininhaPendente + valor);
          maquininhasPendentes.push(normalizada);
        }
      } else {
        receitasExtrasPix = arredondarMoeda(receitasExtrasPix + valor);
      }
    } else if (tipo === 'devolucao') {
      devolucoes.push(normalizada);
      totalDevolucoes = arredondarMoeda(totalDevolucoes + valor);
      if (mov.comandaId !== undefined && mov.comandaId !== null && String(mov.comandaId).trim() !== '') {
        const key = String(mov.comandaId);
        devolucoesPorComandaId[key] = arredondarMoeda((devolucoesPorComandaId[key] || 0) + valor);
      }
    } else {
      despesas.push(normalizada);
      const cat = (mov.categoria || 'Outros').trim() || 'Outros';
      if (!categoriasMapa[cat]) {
        categoriasMapa[cat] = { categoria: cat, qtd: 0, pago: 0, pendente: 0, total: 0 };
      }
      categoriasMapa[cat].qtd += 1;
      categoriasMapa[cat].total = arredondarMoeda(categoriasMapa[cat].total + valor);

      if (status === 'pago') {
        categoriasMapa[cat].pago = arredondarMoeda(categoriasMapa[cat].pago + valor);
        if (forma === 'dinheiro') {
          despesasPagasDinheiro = arredondarMoeda(despesasPagasDinheiro + valor);
        } else {
          despesasPagasPix = arredondarMoeda(despesasPagasPix + valor);
        }
        if (normalizada.isReembolso) {
          totalReembolsosPagos = arredondarMoeda(totalReembolsosPagos + valor);
        }
      } else {
        categoriasMapa[cat].pendente = arredondarMoeda(categoriasMapa[cat].pendente + valor);
        totalDespesasPendentes = arredondarMoeda(totalDespesasPendentes + valor);
        if (normalizada.isReembolso) {
          totalReembolsosPendentes = arredondarMoeda(totalReembolsosPendentes + valor);
          qtdReembolsosPendentes += 1;
        }
      }
    }
  }

  const receitasExtrasMaquininhaTotal = arredondarMoeda(
    receitasExtrasMaquininhaPendente + receitasExtrasMaquininhaTransferida
  );
  const receitasExtrasTotal = arredondarMoeda(
    receitasExtrasPix + receitasExtrasDinheiro + receitasExtrasMaquininhaTotal
  );
  // Maquininha já transferida compõe o saldo da Conta Bancária APP (PIX/Banco); pendente fica separada até repasse
  const receitaBrutaPix = arredondarMoeda(
    receitaComandasPix + receitasExtrasPix + receitasExtrasMaquininhaTransferida
  );
  const receitaBrutaDinheiro = arredondarMoeda(receitaComandasDinheiro + receitasExtrasDinheiro);
  const receitaBrutaMaquininhaPendente = receitasExtrasMaquininhaPendente;
  const receitaBrutaTotal = arredondarMoeda(
    receitaBrutaPix + receitaBrutaDinheiro + receitaBrutaMaquininhaPendente
  );
  const receitaLiquidaTotal = arredondarMoeda(receitaBrutaTotal - totalDevolucoes);

  const totalDespesasPagas = arredondarMoeda(despesasPagasPix + despesasPagasDinheiro);
  const totalDespesas = arredondarMoeda(totalDespesasPagas + totalDespesasPendentes);

  const saldoContaAppPix = arredondarMoeda(receitaBrutaPix - despesasPagasPix);
  const saldoCaixaFisicoDinheiro = arredondarMoeda(
    receitaBrutaDinheiro - despesasPagasDinheiro - totalDevolucoes
  );
  const saldoMaquininhaPendente = receitasExtrasMaquininhaPendente;
  // Realizado nas contas da APP hoje (exclui o que ainda está em outra conta aguardando transferência)
  const saldoEmCaixaRealizado = arredondarMoeda(saldoContaAppPix + saldoCaixaFisicoDinheiro);
  const saldoTotalComRepasses = arredondarMoeda(saldoEmCaixaRealizado + saldoMaquininhaPendente);
  const lucroLiquidoCompetencia = arredondarMoeda(receitaLiquidaTotal - totalDespesas);
  const margemLiquidaPercent =
    receitaLiquidaTotal > 0 ? (lucroLiquidoCompetencia / receitaLiquidaTotal) * 100 : 0;

  const despesasPorCategoria: DespesaCategoriaNatal[] = Object.values(categoriasMapa)
    .map((c) => ({
      ...c,
      porcentagem: totalDespesas > 0 ? (c.total / totalDespesas) * 100 : 0,
    }))
    .sort((a, b) => b.total - a.total);

  return {
    comandasConfirmadas,
    comandasPendentes,
    comandasRecusadas,
    valorPendentes,

    receitaComandasPix,
    receitaComandasDinheiro,
    receitaComandasTotal,

    receitasExtrasPix,
    receitasExtrasDinheiro,
    receitasExtrasMaquininhaPendente,
    receitasExtrasMaquininhaTransferida,
    receitasExtrasMaquininhaTotal,
    receitasExtrasTotal,

    receitaBrutaPix,
    receitaBrutaDinheiro,
    receitaBrutaMaquininhaPendente,
    receitaBrutaTotal,

    totalDevolucoes,
    receitaLiquidaTotal,

    despesasPagasPix,
    despesasPagasDinheiro,
    totalDespesasPagas,
    totalDespesasPendentes,
    totalDespesas,

    saldoContaAppPix,
    saldoCaixaFisicoDinheiro,
    saldoMaquininhaPendente,
    saldoEmCaixaRealizado,
    saldoTotalComRepasses,
    lucroLiquidoCompetencia,
    margemLiquidaPercent,

    despesas,
    receitasExtras,
    devolucoes,
    maquininhasPendentes,
    despesasPorCategoria,

    totalReembolsosPendentes,
    qtdReembolsosPendentes,
    totalReembolsosPagos,

    devolucoesPorComandaId,
    turmasCalculadas,
    produtosCalculados,
  };
}

export async function processarAnexoComprovante(file: File): Promise<string> {
  if (!file) {
    throw new Error('Nenhum arquivo selecionado.');
  }

  if (file.type === 'application/pdf') {
    if (file.size > 700 * 1024) {
      throw new Error(
        'PDF acima de 700 KB. Envie um PDF menor ou tire uma foto/print da nota para compressão automática.'
      );
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Falha ao ler arquivo PDF.'));
      reader.readAsDataURL(file);
    });
  }

  if (file.type.startsWith('image/')) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const dataUrl = String(ev.target?.result || '');
        const img = new Image();
        img.onload = () => {
          const maxDim = 1280;
          let width = img.width;
          let height = img.height;

          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(dataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.75));
        };
        img.onerror = () => reject(new Error('Não foi possível processar a imagem selecionada.'));
        img.src = dataUrl;
      };
      reader.onerror = () => reject(new Error('Falha ao ler arquivo de imagem.'));
      reader.readAsDataURL(file);
    });
  }

  throw new Error('Formato não suportado. Envie uma imagem (JPG/PNG) ou documento PDF.');
}
