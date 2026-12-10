import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  TrendingDown,
  TrendingUp,
  RotateCcw,
  Wallet,
  Search,
  Pencil,
  Trash2,
  CheckCircle2,
  Clock,
  Paperclip,
  Eye,
  X,
  Upload,
  AlertTriangle,
  UserCheck,
  Building2,
  Printer,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Maximize2,
  Check,
  Banknote,
  QrCode,
  FileText,
  CreditCard,
  Lock,
  Sparkles,
  ArrowRightLeft
} from 'lucide-react';
import { api } from '../../services/api';
import { formatLocalDate, getTodayLocalDate } from '../../utils/formatters';
import {
  BalanceteNatalCalculado,
  CATEGORIAS_DESPESA_NATAL,
  CATEGORIAS_RECEITA_EXTRA_NATAL,
  FechamentoEvento,
  FormaPagamentoNatal,
  LANCAMENTOS_BALANCETE_NATAL_2026,
  LOTE_BALANCETE_NATAL_2026_ID,
  MovimentacaoNatal,
  StatusMovimentacaoNatal,
  TipoMovimentacaoNatal,
  garantirPrefixoNatal,
  isComandaConfirmada,
  processarAnexoComprovante
} from '../../utils/natalFinanceiro';

interface FinanceiroNatalTabProps {
  comandas: any[];
  movimentacoes: MovimentacaoNatal[];
  balancete: BalanceteNatalCalculado;
  fechamento?: FechamentoEvento | null;
  onReload: () => Promise<void>;
  onOpenBalancetePrint: () => void;
  onConfirmarRepasseMaquininha?: (mov: MovimentacaoNatal) => void;
  devolucaoPreSelecionada?: any | null;
  onClearDevolucaoPreSelecionada?: () => void;
}

type FiltroMovimentacao =
  | 'todos'
  | 'despesas'
  | 'a_pagar'
  | 'reembolsos'
  | 'receitas_extras'
  | 'devolucoes';

const formatBrl = (valor: number) =>
  (Number(valor) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const FinanceiroNatalTab: React.FC<FinanceiroNatalTabProps> = ({
  comandas,
  movimentacoes,
  balancete,
  fechamento,
  onReload,
  onOpenBalancetePrint,
  onConfirmarRepasseMaquininha,
  devolucaoPreSelecionada,
  onClearDevolucaoPreSelecionada
}) => {
  const eventoFechado = Boolean(fechamento?.fechado);
  const [filtro, setFiltro] = useState<FiltroMovimentacao>('todos');
  const [busca, setBusca] = useState('');

  // Modal de importação do balancete
  const [modalImportarAberto, setModalImportarAberto] = useState(false);
  const [importandoLote, setImportandoLote] = useState(false);

  // Modal de criação / edição
  const [modalAberto, setModalAberto] = useState(false);
  const [editandoItem, setEditandoItem] = useState<MovimentacaoNatal | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [processandoAnexo, setProcessandoAnexo] = useState(false);
  const [erroForm, setErroForm] = useState('');

  // Formulário unificado adaptativo
  const [tipoForm, setTipoForm] = useState<TipoMovimentacaoNatal>('despesa');
  const [descricao, setDescricao] = useState('');
  const [fornecedor, setFornecedor] = useState('');
  const [categoria, setCategoria] = useState<string>(CATEGORIAS_DESPESA_NATAL[0]);
  const [valor, setValor] = useState('');
  const [data, setData] = useState(getTodayLocalDate());
  const [formaPagamento, setFormaPagamento] = useState<FormaPagamentoNatal>('pix');
  const [status, setStatus] = useState<StatusMovimentacaoNatal>('pago');
  const [isReembolso, setIsReembolso] = useState(false);
  const [beneficiarioReembolso, setBeneficiarioReembolso] = useState('');
  const [comandaIdSelecionada, setComandaIdSelecionada] = useState<string>('');
  const [buscaComandaDevolucao, setBuscaComandaDevolucao] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [comprovante, setComprovante] = useState<string | null>(null);

  // Modal de quitação rápida
  const [quitandoItem, setQuitandoItem] = useState<MovimentacaoNatal | null>(null);
  const [formaQuitacao, setFormaQuitacao] = useState<FormaPagamentoNatal>('pix');
  const [salvandoQuitacao, setSalvandoQuitacao] = useState(false);

  // Lightbox de comprovante/nota
  const [anexoLightbox, setAnexoLightbox] = useState<MovimentacaoNatal | null>(null);
  const [zoomAnexo, setZoomAnexo] = useState(1);
  const [rotacaoAnexo, setRotacaoAnexo] = useState(0);

  const comandasConfirmadasOrdenadas = useMemo(() => {
    return comandas
      .filter(isComandaConfirmada)
      .sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));
  }, [comandas]);

  const comandasDevolucaoFiltradas = useMemo(() => {
    const q = buscaComandaDevolucao.trim().toLowerCase();
    if (!q) return comandasConfirmadasOrdenadas.slice(0, 40);
    return comandasConfirmadasOrdenadas
      .filter((c) => {
        const codigo = (c.codigoPedido || `NL-${String(c.id).padStart(4, '0')}`).toLowerCase();
        return (
          codigo.includes(q) ||
          (c.estudante || '').toLowerCase().includes(q) ||
          (c.responsavel || '').toLowerCase().includes(q) ||
          (c.turma || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 40);
  }, [comandasConfirmadasOrdenadas, buscaComandaDevolucao]);

  const comandaSelecionadaObj = useMemo(() => {
    if (!comandaIdSelecionada) return null;
    return (
      comandasConfirmadasOrdenadas.find((c) => String(c.id) === String(comandaIdSelecionada)) || null
    );
  }, [comandasConfirmadasOrdenadas, comandaIdSelecionada]);

  const abrirModalNovo = (tipo: TipoMovimentacaoNatal, comandaPre?: any) => {
    setEditandoItem(null);
    setErroForm('');
    setTipoForm(tipo);
    setData(getTodayLocalDate());
    setObservacoes('');
    setComprovante(null);
    setBuscaComandaDevolucao('');

    if (tipo === 'despesa') {
      setDescricao('');
      setFornecedor('');
      setCategoria(CATEGORIAS_DESPESA_NATAL[0]);
      setValor('');
      setFormaPagamento('pix');
      setStatus('pago');
      setIsReembolso(false);
      setBeneficiarioReembolso('');
      setComandaIdSelecionada('');
    } else if (tipo === 'receita_extra') {
      setDescricao('');
      setFornecedor('');
      setCategoria(CATEGORIAS_RECEITA_EXTRA_NATAL[0]);
      setValor('');
      setFormaPagamento('dinheiro');
      setStatus('pago');
      setIsReembolso(false);
      setBeneficiarioReembolso('');
      setComandaIdSelecionada('');
    } else {
      // Devolução de ticket — SEMPRE em dinheiro
      setCategoria('Devolução de Ticket');
      setFormaPagamento('dinheiro');
      setStatus('pago');
      setIsReembolso(false);
      setBeneficiarioReembolso('');
      if (comandaPre) {
        const codigo = comandaPre.codigoPedido || `NL-${String(comandaPre.id).padStart(4, '0')}`;
        const jaDevolvido = balancete.devolucoesPorComandaId[String(comandaPre.id)] || 0;
        const restante = Math.max(0, (Number(comandaPre.total) || 0) - jaDevolvido);
        setComandaIdSelecionada(String(comandaPre.id));
        setFornecedor(comandaPre.responsavel || comandaPre.estudante || '');
        setValor(restante > 0 ? restante.toFixed(2) : String(Number(comandaPre.total || 0).toFixed(2)));
        setDescricao(`Devolução de ticket - ${comandaPre.estudante} (${codigo})`);
      } else {
        setComandaIdSelecionada('');
        setFornecedor('');
        setValor('');
        setDescricao('Devolução de fichas no caixa da festa');
      }
    }
    setModalAberto(true);
  };

  useEffect(() => {
    if (devolucaoPreSelecionada) {
      abrirModalNovo('devolucao', devolucaoPreSelecionada);
      onClearDevolucaoPreSelecionada?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [devolucaoPreSelecionada]);

  const abrirModalEditar = (item: MovimentacaoNatal) => {
    setEditandoItem(item);
    setErroForm('');
    setTipoForm(item.tipo);
    setDescricao(item.descricao || '');
    setFornecedor(item.fornecedor || '');
    setCategoria(
      item.categoria ||
        (item.tipo === 'receita_extra'
          ? CATEGORIAS_RECEITA_EXTRA_NATAL[0]
          : item.tipo === 'devolucao'
          ? 'Devolução de Ticket'
          : CATEGORIAS_DESPESA_NATAL[0])
    );
    setValor(String(Number(item.valor || 0).toFixed(2)));
    setData((item.data || getTodayLocalDate()).slice(0, 10));
    setFormaPagamento(item.tipo === 'devolucao' ? 'dinheiro' : item.formaPagamento);
    setStatus(item.tipo === 'despesa' ? item.status : 'pago');
    setIsReembolso(Boolean(item.isReembolso));
    setBeneficiarioReembolso(item.beneficiarioReembolso || '');
    setComandaIdSelecionada(item.comandaId ? String(item.comandaId) : '');
    setObservacoes(item.observacoes || '');
    setComprovante(item.comprovante || null);
    setModalAberto(true);
  };

  const handleSelecionarComandaDevolucao = (idStr: string) => {
    setComandaIdSelecionada(idStr);
    if (!idStr) return;
    const cmd = comandasConfirmadasOrdenadas.find((c) => String(c.id) === idStr);
    if (!cmd) return;
    const codigo = cmd.codigoPedido || `NL-${String(cmd.id).padStart(4, '0')}`;
    const jaDevolvido = balancete.devolucoesPorComandaId[String(cmd.id)] || 0;
    const restante = Math.max(0, (Number(cmd.total) || 0) - jaDevolvido);
    setFornecedor(cmd.responsavel || cmd.estudante || '');
    setValor(restante > 0 ? restante.toFixed(2) : (Number(cmd.total) || 0).toFixed(2));
    setDescricao(`Devolução de ticket - ${cmd.estudante} (${codigo})`);
  };

  const handleAnexoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErroForm('');
    setProcessandoAnexo(true);
    try {
      const base64 = await processarAnexoComprovante(file);
      setComprovante(base64);
    } catch (err: any) {
      setErroForm(err?.message || 'Não foi possível anexar este arquivo.');
    } finally {
      setProcessandoAnexo(false);
      e.target.value = '';
    }
  };

  const handleSalvar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErroForm('');

    const valorNum = Number(String(valor).replace(',', '.'));
    if (!descricao.trim()) {
      setErroForm('Informe uma descrição para o lançamento.');
      return;
    }
    if (!Number.isFinite(valorNum) || valorNum <= 0) {
      setErroForm('Informe um valor válido maior que zero.');
      return;
    }
    if (tipoForm === 'despesa' && isReembolso && !beneficiarioReembolso.trim()) {
      setErroForm('Informe o nome de quem pagou e receberá o reembolso.');
      return;
    }
    if (tipoForm === 'devolucao' && !fornecedor.trim() && !comandaSelecionadaObj) {
      setErroForm('Informe o nome de quem está recebendo a devolução em dinheiro.');
      return;
    }

    const comandaRef = tipoForm === 'devolucao' ? comandaSelecionadaObj : null;
    const comandaCodigoFinal = comandaRef
      ? comandaRef.codigoPedido || `NL-${String(comandaRef.id).padStart(4, '0')}`
      : editandoItem?.comandaCodigo || null;
    const formaOriginalFinal = comandaRef
      ? (comandaRef.formaPagamento || 'pix').toLowerCase()
      : editandoItem?.formaOriginalComanda || null;

    const payload = {
      tipo: tipoForm,
      descricao: garantirPrefixoNatal(descricao),
      categoria: tipoForm === 'devolucao' ? 'Devolução de Ticket' : categoria,
      fornecedor: fornecedor.trim() || null,
      valor: valorNum,
      data: data || getTodayLocalDate(),
      formaPagamento:
        tipoForm === 'devolucao'
          ? 'dinheiro'
          : tipoForm === 'despesa' && formaPagamento === 'maquininha'
          ? 'pix'
          : formaPagamento,
      status: tipoForm === 'despesa' ? status : 'pago',
      isReembolso: tipoForm === 'despesa' ? isReembolso : false,
      beneficiarioReembolso:
        tipoForm === 'despesa' && isReembolso ? beneficiarioReembolso.trim() : null,
      repasseStatus:
        tipoForm === 'receita_extra' && formaPagamento === 'maquininha'
          ? editandoItem?.repasseStatus || 'pendente'
          : null,
      repasseData:
        tipoForm === 'receita_extra' && formaPagamento === 'maquininha'
          ? editandoItem?.repasseData || null
          : null,
      repasseEntradaGeralId:
        tipoForm === 'receita_extra' && formaPagamento === 'maquininha'
          ? editandoItem?.repasseEntradaGeralId || null
          : null,
      comandaId:
        tipoForm === 'devolucao' && comandaIdSelecionada ? Number(comandaIdSelecionada) : null,
      comandaCodigo: tipoForm === 'devolucao' ? comandaCodigoFinal : null,
      formaOriginalComanda: tipoForm === 'devolucao' ? formaOriginalFinal : null,
      observacoes: observacoes.trim() || null,
      comprovante: comprovante || null
    };

    setSalvando(true);
    try {
      if (editandoItem) {
        await api.updateNatalMovimentacao(editandoItem.id, payload);
      } else {
        await api.createNatalMovimentacao(payload);
      }
      await onReload();
      setModalAberto(false);
    } catch (err: any) {
      setErroForm(err?.message || 'Erro ao salvar lançamento.');
    } finally {
      setSalvando(false);
    }
  };

  const handleConfirmarQuitacao = async () => {
    if (!quitandoItem) return;
    setSalvandoQuitacao(true);
    try {
      await api.updateNatalMovimentacaoStatus(
        quitandoItem.id,
        'pago',
        formaQuitacao === 'dinheiro' ? 'dinheiro' : 'pix'
      );
      await onReload();
      setQuitandoItem(null);
    } catch (err) {
      console.error('Erro ao quitar despesa:', err);
      alert('Não foi possível quitar esta despesa.');
    } finally {
      setSalvandoQuitacao(false);
    }
  };

  const handleExcluir = async (item: MovimentacaoNatal) => {
    if (!window.confirm(`Deseja excluir "${item.descricao}" (${formatBrl(item.valor)})?`)) return;
    try {
      await api.deleteNatalMovimentacao(item.id);
      await onReload();
    } catch (err) {
      console.error('Erro ao excluir movimentação:', err);
      alert('Erro ao excluir movimentação.');
    }
  };

  const loteBalanceteJaImportado = useMemo(() => {
    return movimentacoes.some((m) => m.loteImportacao === LOTE_BALANCETE_NATAL_2026_ID);
  }, [movimentacoes]);

  const handleImportarLoteBalancete = async () => {
    setImportandoLote(true);
    try {
      const baseId = Date.now();
      for (let i = 0; i < LANCAMENTOS_BALANCETE_NATAL_2026.length; i++) {
        const item = LANCAMENTOS_BALANCETE_NATAL_2026[i];
        await api.createNatalMovimentacao({
          ...item,
          id: baseId + i + 1
        });
      }
      await onReload();
      setModalImportarAberto(false);
    } catch (err: any) {
      alert(err?.message || 'Erro ao importar os lançamentos do balancete.');
    } finally {
      setImportandoLote(false);
    }
  };

  const movimentacoesFiltradas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return movimentacoes.filter((m) => {
      if (filtro === 'despesas' && m.tipo !== 'despesa') return false;
      if (filtro === 'a_pagar' && !(m.tipo === 'despesa' && m.status === 'pendente')) return false;
      if (filtro === 'reembolsos' && !(m.tipo === 'despesa' && m.isReembolso)) return false;
      if (filtro === 'receitas_extras' && m.tipo !== 'receita_extra') return false;
      if (filtro === 'devolucoes' && m.tipo !== 'devolucao') return false;

      if (!q) return true;
      return (
        (m.descricao || '').toLowerCase().includes(q) ||
        (m.fornecedor || '').toLowerCase().includes(q) ||
        (m.categoria || '').toLowerCase().includes(q) ||
        (m.beneficiarioReembolso || '').toLowerCase().includes(q) ||
        (m.comandaCodigo || '').toLowerCase().includes(q) ||
        (m.observacoes || '').toLowerCase().includes(q)
      );
    });
  }, [movimentacoes, filtro, busca]);

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* Aviso quando o evento já estiver fechado e integrado */}
      {eventoFechado && (
        <div className="bg-emerald-950/60 border border-emerald-500/40 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-emerald-200">
          <div className="flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              <strong>Evento Fechado & Integrado ao Saldo Geral:</strong> edição e exclusão de lançamentos estão travadas para preservar a conciliação contábil. Para alterar algo, reabra o evento na aba <strong>Balancete & Fechamento</strong>.
            </span>
          </div>
        </div>
      )}

      {/* Cabeçalho e Ações Principais */}
      <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-4 sm:p-5 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/40 shrink-0">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-extrabold text-base sm:text-lg text-white tracking-wide">
              Despesas, Fornecedores & Caixa do Natal Luz
            </h2>
            <p className="text-xs text-slate-400">
              Controle isolado da festa (prefixo automático <strong>Natal Luz -</strong>). Devoluções sempre saem em Dinheiro.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!eventoFechado && !loteBalanceteJaImportado && (
            <button
              type="button"
              onClick={() => setModalImportarAberto(true)}
              className="min-h-[48px] flex-1 sm:flex-initial px-3.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white border border-indigo-400/50 text-xs font-black flex items-center justify-center gap-1.5 shadow-lg shadow-indigo-950/60 transition active:scale-95 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Importar Balancete ({LANCAMENTOS_BALANCETE_NATAL_2026.length} itens)</span>
            </button>
          )}

          <button
            type="button"
            disabled={eventoFechado}
            onClick={() => abrirModalNovo('despesa')}
            className="min-h-[48px] flex-1 sm:flex-initial px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-white text-xs sm:text-sm font-black tracking-wide flex items-center justify-center gap-2 shadow-lg shadow-amber-950/60 transition active:scale-95 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Plus className="w-4 h-4" />
            <span>Lançar Despesa</span>
          </button>

          <button
            type="button"
            disabled={eventoFechado}
            onClick={() => abrirModalNovo('receita_extra')}
            className="min-h-[48px] flex-1 sm:flex-initial px-3.5 py-2.5 rounded-xl bg-emerald-950/80 hover:bg-emerald-900/80 text-emerald-200 border border-emerald-500/50 text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            <span>+ Receita Extra</span>
          </button>

          <button
            type="button"
            disabled={eventoFechado}
            onClick={() => abrirModalNovo('devolucao')}
            className="min-h-[48px] flex-1 sm:flex-initial px-3.5 py-2.5 rounded-xl bg-rose-950/70 hover:bg-rose-900/70 text-rose-200 border border-rose-500/40 text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <RotateCcw className="w-4 h-4 text-rose-400" />
            <span>Devolver Ticket (Dinheiro)</span>
          </button>
        </div>
      </div>

      {/* 4 Cards de Resumo das Movimentações */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-800/80 border border-rose-500/30 rounded-2xl p-4">
          <span className="text-[11px] font-bold text-rose-300 uppercase tracking-wider block">
            Despesas da Festa
          </span>
          <span className="text-xl sm:text-2xl font-black text-white mt-1 block font-mono">
            {formatBrl(balancete.totalDespesas)}
          </span>
          <span className="text-[10px] text-slate-400 font-medium block mt-0.5">
            Pago: <strong className="text-slate-200">{formatBrl(balancete.totalDespesasPagas)}</strong> • A Pagar:{' '}
            <strong className={balancete.totalDespesasPendentes > 0 ? 'text-amber-300' : 'text-slate-300'}>
              {formatBrl(balancete.totalDespesasPendentes)}
            </strong>
          </span>
        </div>

        <div className="bg-slate-800/80 border border-amber-500/30 rounded-2xl p-4">
          <span className="text-[11px] font-bold text-amber-300 uppercase tracking-wider block">
            Reembolsos
          </span>
          <span className="text-xl sm:text-2xl font-black text-amber-400 mt-1 block font-mono">
            {formatBrl(balancete.totalReembolsosPendentes)}
          </span>
          <span className="text-[10px] text-slate-400 font-medium block mt-0.5">
            {balancete.qtdReembolsosPendentes} pendente(s) • Já devolvidos:{' '}
            <strong className="text-emerald-300">{formatBrl(balancete.totalReembolsosPagos)}</strong>
          </span>
        </div>

        <div className="bg-slate-800/80 border border-emerald-500/30 rounded-2xl p-4">
          <span className="text-[11px] font-bold text-emerald-300 uppercase tracking-wider block">
            Receitas Extras
          </span>
          <span className="text-xl sm:text-2xl font-black text-emerald-300 mt-1 block font-mono">
            {formatBrl(balancete.receitasExtrasTotal)}
          </span>
          <span className="text-[10px] text-slate-400 font-medium block mt-0.5">
            PIX: {formatBrl(balancete.receitasExtrasPix)} • Dinheiro: {formatBrl(balancete.receitasExtrasDinheiro)}
            {balancete.receitasExtrasMaquininhaTotal > 0 && (
              <> • Maq.: {formatBrl(balancete.receitasExtrasMaquininhaTotal)}</>
            )}
          </span>
        </div>

        <div className="bg-slate-800/80 border border-orange-500/30 rounded-2xl p-4">
          <span className="text-[11px] font-bold text-orange-300 uppercase tracking-wider block">
            Devoluções (Dinheiro)
          </span>
          <span className="text-xl sm:text-2xl font-black text-orange-300 mt-1 block font-mono">
            {formatBrl(balancete.totalDevolucoes)}
          </span>
          <span className="text-[10px] text-slate-400 font-medium block mt-0.5">
            {balancete.devolucoes.length} estorno(s) abatidos do Caixa Físico
          </span>
        </div>
      </div>

      {/* Mini Conciliação em Tempo Real */}
      <div className="bg-slate-950/70 border border-slate-700/80 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div
          className={`grid grid-cols-1 ${
            balancete.saldoMaquininhaPendente > 0 ? 'sm:grid-cols-4' : 'sm:grid-cols-3'
          } gap-4 flex-1`}
        >
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 block">
              Saldo Conta APP (PIX da Festa)
            </span>
            <span
              className={`text-lg font-black font-mono ${
                balancete.saldoContaAppPix < 0 ? 'text-rose-400' : 'text-white'
              }`}
            >
              {formatBrl(balancete.saldoContaAppPix)}
            </span>
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block">
              Saldo Caixa Físico (Dinheiro)
            </span>
            <span
              className={`text-lg font-black font-mono ${
                balancete.saldoCaixaFisicoDinheiro < 0 ? 'text-rose-400' : 'text-white'
              }`}
            >
              {formatBrl(balancete.saldoCaixaFisicoDinheiro)}
            </span>
            {balancete.saldoCaixaFisicoDinheiro < 0 && (
              <span className="text-[10px] text-rose-300 block">
                Caixa físico negativo por devoluções/saídas em espécie (compensado pelo PIX na APP).
              </span>
            )}
          </div>
          {balancete.saldoMaquininhaPendente > 0 && (
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-sky-400 block">
                Maquininha (A Transferir)
              </span>
              <span className="text-lg font-black font-mono text-sky-300">
                {formatBrl(balancete.saldoMaquininhaPendente)}
              </span>
              <span className="text-[10px] text-sky-400/80 block">
                Em outra conta até fechar/transferir
              </span>
            </div>
          )}
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300 block">
              Lucro Líquido da Festa
            </span>
            <span
              className={`text-lg font-black font-mono ${
                balancete.lucroLiquidoCompetencia >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {formatBrl(balancete.lucroLiquidoCompetencia)}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenBalancetePrint}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/40 text-xs font-black flex items-center justify-center gap-2 transition cursor-pointer shrink-0"
        >
          <Printer className="w-4 h-4" />
          <span>Ver Balancete Oficial (PDF)</span>
        </button>
      </div>

      {/* Filtros & Busca */}
      <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'todos', label: `Todos (${movimentacoes.length})` },
                { id: 'despesas', label: `Despesas (${balancete.despesas.length})` },
                {
                  id: 'a_pagar',
                  label: `A Pagar (${balancete.despesas.filter((d) => d.status === 'pendente').length})`
                },
                {
                  id: 'reembolsos',
                  label: `Reembolsos (${balancete.despesas.filter((d) => d.isReembolso).length})`
                },
                { id: 'receitas_extras', label: `Receitas Extras (${balancete.receitasExtras.length})` },
                { id: 'devolucoes', label: `Devoluções (${balancete.devolucoes.length})` }
              ] as Array<{ id: FiltroMovimentacao; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFiltro(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  filtro === tab.id
                    ? 'bg-amber-500 text-slate-950 shadow'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-700 border border-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar fornecedor, descrição..."
              className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
        </div>

        {/* Lista de Movimentações */}
        {movimentacoesFiltradas.length === 0 ? (
          <div className="text-center py-10 bg-slate-900/50 rounded-2xl border border-dashed border-slate-700">
            <Wallet className="w-8 h-8 text-slate-500 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-300">
              Nenhum lançamento encontrado nesta visualização.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Use os botões acima para registrar compras de materiais, fornecedores, receitas extras ou devoluções.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {movimentacoesFiltradas.map((m) => {
              const isDespesa = m.tipo === 'despesa';
              const isExtra = m.tipo === 'receita_extra';
              const isDevolucao = m.tipo === 'devolucao';

              return (
                <div
                  key={m.id}
                  className="bg-slate-900/70 border border-slate-700/80 hover:border-slate-600 rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {isDespesa && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-950 text-rose-300 border border-rose-500/40 inline-flex items-center gap-1">
                          <TrendingDown className="w-3 h-3" />
                          <span>DESPESA</span>
                        </span>
                      )}
                      {isExtra && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-950 text-emerald-300 border border-emerald-500/40 inline-flex items-center gap-1">
                          <TrendingUp className="w-3 h-3" />
                          <span>RECEITA EXTRA</span>
                        </span>
                      )}
                      {isDevolucao && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-orange-950 text-orange-300 border border-orange-500/40 inline-flex items-center gap-1">
                          <RotateCcw className="w-3 h-3" />
                          <span>DEVOLUÇÃO (DINHEIRO)</span>
                        </span>
                      )}

                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
                        {m.categoria}
                      </span>

                      <span className="text-[11px] font-mono text-slate-400">
                        {formatLocalDate(m.data)}
                      </span>

                      {isDespesa && m.status === 'pendente' ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-950 text-amber-300 border border-amber-500/50 inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>A PAGAR</span>
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950/70 text-emerald-300 border border-emerald-500/30 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>{isExtra ? 'Recebido' : 'Pago'}</span>
                        </span>
                      )}

                      {m.isReembolso && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-950 text-indigo-300 border border-indigo-500/40 inline-flex items-center gap-1">
                          <UserCheck className="w-3 h-3" />
                          <span>Reembolso: {m.beneficiarioReembolso}</span>
                        </span>
                      )}

                      {isDevolucao && m.comandaCodigo && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-800 text-amber-300 border border-amber-500/30">
                          {m.comandaCodigo}
                          {m.formaOriginalComanda
                            ? ` • Origem: ${m.formaOriginalComanda.toUpperCase()} → Saiu Dinheiro`
                            : ''}
                        </span>
                      )}
                    </div>

                    <h4 className="font-bold text-white text-sm truncate">{m.descricao}</h4>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                      {m.fornecedor && (
                        <span className="inline-flex items-center gap-1 text-slate-300">
                          <Building2 className="w-3.5 h-3.5 text-slate-500" />
                          <span>{isDevolucao ? `Solicitante: ${m.fornecedor}` : m.fornecedor}</span>
                        </span>
                      )}

                      <span className="inline-flex items-center gap-1">
                        {m.formaPagamento === 'dinheiro' ? (
                          <>
                            <Banknote className="w-3.5 h-3.5 text-amber-400" />
                            <span className="text-amber-300 font-semibold">Dinheiro (Caixa Físico)</span>
                          </>
                        ) : m.formaPagamento === 'maquininha' ? (
                          <>
                            <CreditCard className="w-3.5 h-3.5 text-sky-400" />
                            <span className="text-sky-300 font-semibold">
                              {m.repasseStatus === 'transferido'
                                ? `Maquininha • Transferida${m.repasseData ? ` em ${formatLocalDate(m.repasseData)}` : ''}`
                                : 'Maquininha • Outra conta (A transferir)'}
                            </span>
                          </>
                        ) : (
                          <>
                            <QrCode className="w-3.5 h-3.5 text-emerald-400" />
                            <span className="text-emerald-300 font-semibold">PIX / Conta APP</span>
                          </>
                        )}
                      </span>

                      {m.observacoes && <span className="italic text-slate-500">• {m.observacoes}</span>}
                    </div>
                  </div>

                  {/* Valor e Ações */}
                  <div className="flex flex-wrap sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                    <span
                      className={`text-base sm:text-lg font-black font-mono ${
                        isExtra ? 'text-emerald-400' : isDevolucao ? 'text-orange-400' : 'text-rose-400'
                      }`}
                    >
                      {isExtra ? '+' : '-'} {formatBrl(m.valor)}
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {isExtra &&
                        m.formaPagamento === 'maquininha' &&
                        m.repasseStatus !== 'transferido' &&
                        onConfirmarRepasseMaquininha && (
                          <button
                            type="button"
                            onClick={() => onConfirmarRepasseMaquininha(m)}
                            className="px-2.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black flex items-center gap-1 transition cursor-pointer shadow"
                          >
                            <ArrowRightLeft className="w-3.5 h-3.5" />
                            <span>Confirmar Transferência</span>
                          </button>
                        )}

                      {!eventoFechado && isDespesa && m.status === 'pendente' && (
                        <button
                          type="button"
                          onClick={() => {
                            setQuitandoItem(m);
                            setFormaQuitacao(m.formaPagamento === 'dinheiro' ? 'dinheiro' : 'pix');
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1 transition cursor-pointer shadow"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Quitar</span>
                        </button>
                      )}

                      {m.comprovante && (
                        <button
                          type="button"
                          onClick={() => {
                            setAnexoLightbox(m);
                            setZoomAnexo(1);
                            setRotacaoAnexo(0);
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-blue-950/70 hover:bg-blue-900/70 text-blue-300 border border-blue-500/40 text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                          title="Ver nota/comprovante anexado"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Nota</span>
                        </button>
                      )}

                      {!eventoFechado && (
                        <>
                          <button
                            type="button"
                            onClick={() => abrirModalEditar(m)}
                            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 transition cursor-pointer"
                            title="Editar lançamento"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleExcluir(m)}
                            className="p-2 rounded-xl bg-slate-800 hover:bg-rose-950 text-rose-400 border border-slate-700 hover:border-rose-700 transition cursor-pointer"
                            title="Excluir lançamento"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* MODAL DE CRIAÇÃO / EDIÇÃO DE LANÇAMENTO                        */}
      {/* ============================================================== */}
      {modalAberto && (
        <div
          onClick={() => !salvando && setModalAberto(false)}
          className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border border-slate-700 w-full max-w-xl rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 my-6 text-slate-100"
          >
            <div className="flex items-start justify-between border-b border-slate-800 pb-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                  {editandoItem ? 'Editar Lançamento' : 'Novo Lançamento da Festa'}
                </span>
                <h3 className="text-lg font-black text-white mt-0.5">
                  {tipoForm === 'despesa' && 'Despesa / Material / Fornecedor'}
                  {tipoForm === 'receita_extra' && 'Receita Extra da Festa'}
                  {tipoForm === 'devolucao' && 'Devolução de Ticket (Dinheiro)'}
                </h3>
              </div>
              <button
                type="button"
                disabled={salvando}
                onClick={() => setModalAberto(false)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Seletor rápido de tipo (apenas na criação) */}
            {!editandoItem && (
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'despesa', label: 'Despesa' },
                    { id: 'receita_extra', label: 'Receita Extra' },
                    { id: 'devolucao', label: 'Devolução' }
                  ] as Array<{ id: TipoMovimentacaoNatal; label: string }>
                ).map((op) => (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => abrirModalNovo(op.id)}
                    className={`py-2 px-2 rounded-xl text-xs font-black border transition cursor-pointer ${
                      tipoForm === op.id
                        ? op.id === 'despesa'
                          ? 'bg-rose-600/30 border-rose-400 text-white'
                          : op.id === 'receita_extra'
                          ? 'bg-emerald-600/30 border-emerald-400 text-white'
                          : 'bg-orange-600/30 border-orange-400 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {op.label}
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={handleSalvar} className="space-y-3.5">
              {/* Banner e vínculo específico para DEVOLUÇÃO */}
              {tipoForm === 'devolucao' && (
                <div className="space-y-3">
                  <div className="bg-orange-950/50 border border-orange-500/40 rounded-2xl p-3 text-xs text-orange-200 flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
                    <span>
                      <strong>Regra de Devolução:</strong> toda devolução de ticket sai exclusivamente em{' '}
                      <strong>Dinheiro do Caixa Físico</strong>, mesmo que a comanda original tenha sido paga no PIX.
                    </span>
                  </div>

                  <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3 space-y-2">
                    <label className="block text-xs font-bold text-slate-300">
                      Vincular a uma Comanda (Opcional)
                    </label>
                    <input
                      type="text"
                      value={buscaComandaDevolucao}
                      onChange={(e) => setBuscaComandaDevolucao(e.target.value)}
                      placeholder="Filtrar comanda por aluno, turma ou código NL-..."
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500"
                    />
                    <select
                      value={comandaIdSelecionada}
                      onChange={(e) => handleSelecionarComandaDevolucao(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white"
                    >
                      <option value="">Devolução avulsa (sem vínculo de comanda)</option>
                      {comandasDevolucaoFiltradas.map((c) => {
                        const codigo = c.codigoPedido || `NL-${String(c.id).padStart(4, '0')}`;
                        return (
                          <option key={c.id} value={String(c.id)}>
                            {codigo} • {c.estudante} ({c.turma || 'S/T'}) •{' '}
                            {(c.formaPagamento || 'pix').toUpperCase()} • {formatBrl(c.total)}
                          </option>
                        );
                      })}
                    </select>

                    {comandaSelecionadaObj && (
                      <div className="text-[11px] bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-slate-300 space-y-1">
                        <div className="flex justify-between">
                          <span>
                            Pagamento original:{' '}
                            <strong className="text-amber-300 uppercase">
                              {comandaSelecionadaObj.formaPagamento || 'pix'}
                            </strong>
                          </span>
                          <span>
                            Valor da comanda:{' '}
                            <strong className="text-white">{formatBrl(comandaSelecionadaObj.total)}</strong>
                          </span>
                        </div>
                        {(balancete.devolucoesPorComandaId[String(comandaSelecionadaObj.id)] || 0) > 0 && (
                          <p className="text-orange-300 font-semibold">
                            ⚠️ Já existe devolução registrada para esta comanda:{' '}
                            {formatBrl(balancete.devolucoesPorComandaId[String(comandaSelecionadaObj.id)])}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Descrição <span className="text-rose-400">*</span>
                  <span className="text-[10px] font-normal text-slate-400 ml-1.5">
                    (prefixo &quot;Natal Luz - &quot; aplicado automaticamente)
                  </span>
                </label>
                <input
                  type="text"
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder={
                    tipoForm === 'despesa'
                      ? 'Ex: 30kg salsicha + pães cachorro-quente'
                      : tipoForm === 'receita_extra'
                      ? 'Ex: Caixa presencial barraca de doces'
                      : 'Ex: Devolução de 2 tickets de pastel'
                  }
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    {tipoForm === 'despesa'
                      ? 'Fornecedor / Loja'
                      : tipoForm === 'receita_extra'
                      ? 'Origem / Pagador (Opcional)'
                      : 'Solicitante / Responsável *'}
                  </label>
                  <input
                    type="text"
                    value={fornecedor}
                    onChange={(e) => setFornecedor(e.target.value)}
                    placeholder={
                      tipoForm === 'despesa'
                        ? 'Ex: Supermercado Central'
                        : tipoForm === 'receita_extra'
                        ? 'Ex: Venda direta / Patrocinador'
                        : 'Nome de quem recebeu o dinheiro'
                    }
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500"
                  />
                </div>

                {tipoForm !== 'devolucao' ? (
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">Categoria</label>
                    <select
                      value={categoria}
                      onChange={(e) => setCategoria(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
                    >
                      {(tipoForm === 'despesa'
                        ? CATEGORIAS_DESPESA_NATAL
                        : CATEGORIAS_RECEITA_EXTRA_NATAL
                      ).map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Saída Financeira (Travado)
                    </label>
                    <div className="w-full bg-amber-950/40 border border-amber-500/40 rounded-xl px-3.5 py-2.5 text-sm text-amber-300 font-bold flex items-center gap-2">
                      <Banknote className="w-4 h-4" />
                      <span>Dinheiro (Caixa Físico)</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Valor (R$) <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={valor}
                    onChange={(e) => setValor(e.target.value)}
                    placeholder="0,00"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Data</label>
                  <input
                    type="date"
                    value={data}
                    onChange={(e) => setData(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
              </div>

              {/* Origem/Destino do Pagamento (não mostrado para Devolução pois é travado em Dinheiro) */}
              {tipoForm !== 'devolucao' && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-300">
                    {tipoForm === 'despesa' ? 'De onde saiu / sairá o pagamento?' : 'Onde entrou o valor?'}
                  </label>
                  <div className={`grid ${tipoForm === 'receita_extra' ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2'} gap-2.5`}>
                    <button
                      type="button"
                      onClick={() => setFormaPagamento('pix')}
                      className={`min-h-[52px] p-2.5 rounded-2xl border text-xs font-black flex items-center justify-center gap-2 transition cursor-pointer ${
                        formaPagamento === 'pix'
                          ? 'bg-emerald-950 border-emerald-400 text-emerald-200 ring-1 ring-emerald-400/50'
                          : 'bg-slate-950 border-slate-700 text-slate-400 hover:border-slate-500'
                      }`}
                    >
                      <QrCode className="w-4 h-4 text-emerald-400" />
                      <span>PIX / Conta APP</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFormaPagamento('dinheiro')}
                      className={`min-h-[52px] p-2.5 rounded-2xl border text-xs font-black flex items-center justify-center gap-2 transition cursor-pointer ${
                        formaPagamento === 'dinheiro'
                          ? 'bg-amber-950 border-amber-400 text-amber-200 ring-1 ring-amber-400/50'
                          : 'bg-slate-950 border-slate-700 text-slate-400 hover:border-slate-500'
                      }`}
                    >
                      <Banknote className="w-4 h-4 text-amber-400" />
                      <span>Dinheiro (Caixa Festa)</span>
                    </button>

                    {tipoForm === 'receita_extra' && (
                      <button
                        type="button"
                        onClick={() => setFormaPagamento('maquininha')}
                        className={`min-h-[52px] p-2.5 rounded-2xl border text-xs font-black flex items-center justify-center gap-2 transition cursor-pointer ${
                          formaPagamento === 'maquininha'
                            ? 'bg-sky-950 border-sky-400 text-sky-200 ring-1 ring-sky-400/50'
                            : 'bg-slate-950 border-slate-700 text-slate-400 hover:border-slate-500'
                        }`}
                      >
                        <CreditCard className="w-4 h-4 text-sky-400" />
                        <span>Maquininha (A transferir)</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Status & Reembolso (exclusivos de Despesa) */}
              {tipoForm === 'despesa' && (
                <div className="space-y-3 bg-slate-950/60 border border-slate-800 rounded-2xl p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-300">Situação do Pagamento:</span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setStatus('pago')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black border cursor-pointer transition ${
                          status === 'pago'
                            ? 'bg-emerald-600 border-emerald-400 text-white'
                            : 'bg-slate-900 border-slate-700 text-slate-400'
                        }`}
                      >
                        Já Pago
                      </button>
                      <button
                        type="button"
                        onClick={() => setStatus('pendente')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black border cursor-pointer transition ${
                          status === 'pendente'
                            ? 'bg-amber-600 border-amber-400 text-white'
                            : 'bg-slate-900 border-slate-700 text-slate-400'
                        }`}
                      >
                        A Pagar (Pendente)
                      </button>
                    </div>
                  </div>

                  <label className="flex items-start gap-2.5 cursor-pointer pt-1 border-t border-slate-800">
                    <input
                      type="checkbox"
                      checked={isReembolso}
                      onChange={(e) => setIsReembolso(e.target.checked)}
                      className="mt-0.5 rounded border-slate-600 bg-slate-900 text-amber-500"
                    />
                    <span className="text-xs text-slate-300">
                      <strong className="text-indigo-300">É Reembolso?</strong>{' '}
                      <span className="text-slate-400">
                        (Marque se um voluntário/professor pagou do próprio bolso e a festa vai ressarcir)
                      </span>
                    </span>
                  </label>

                  {isReembolso && (
                    <div>
                      <label className="block text-xs font-bold text-indigo-300 mb-1">
                        Quem pagou (Beneficiário do Reembolso) <span className="text-rose-400">*</span>
                      </label>
                      <input
                        type="text"
                        value={beneficiarioReembolso}
                        onChange={(e) => setBeneficiarioReembolso(e.target.value)}
                        placeholder="Ex: Prof. Maria / Tesoureira Ana"
                        className="w-full bg-slate-900 border border-indigo-500/50 rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Observações (Opcional)
                </label>
                <input
                  type="text"
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  placeholder="Detalhes adicionais, nº da nota, motivo..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500"
                />
              </div>

              {/* Anexo de Nota / Comprovante */}
              <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <Paperclip className="w-4 h-4 text-amber-400" />
                  <span>
                    {comprovante
                      ? 'Nota / Comprovante anexado'
                      : 'Anexar foto da nota ou PDF (opcional)'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {comprovante && (
                    <button
                      type="button"
                      onClick={() => setComprovante(null)}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-950 text-rose-300 border border-rose-700/60 text-xs font-bold cursor-pointer"
                    >
                      Remover
                    </button>
                  )}
                  <label className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-600 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{processandoAnexo ? 'Processando...' : comprovante ? 'Trocar' : 'Escolher Arquivo'}</span>
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      onChange={handleAnexoChange}
                      className="hidden"
                      disabled={processandoAnexo}
                    />
                  </label>
                </div>
              </div>

              {erroForm && (
                <div className="bg-rose-950/60 border border-rose-600/60 text-rose-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold">
                  ⚠️ {erroForm}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  disabled={salvando}
                  onClick={() => setModalAberto(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvando || processandoAnexo}
                  className="min-h-[44px] px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-white text-xs font-black tracking-wide shadow-lg cursor-pointer disabled:opacity-50"
                >
                  {salvando ? 'Salvando...' : editandoItem ? 'Salvar Alterações' : 'Confirmar Lançamento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL DE IMPORTAÇÃO DO BALANCETE OFICIAL (17 LANÇAMENTOS)      */}
      {/* ============================================================== */}
      {modalImportarAberto && (
        <div
          onClick={() => !importandoLote && setModalImportarAberto(false)}
          className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border border-indigo-500/40 w-full max-w-2xl rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 my-6 text-slate-100"
          >
            <div className="flex items-start justify-between border-b border-slate-800 pb-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-400">
                  Importação Assistida • Balancete Natal Luz
                </span>
                <h3 className="text-lg font-black text-white mt-0.5">
                  Lançar 4 Entradas Presenciais + 11 Saídas PIX
                </h3>
              </div>
              <button
                type="button"
                disabled={importandoLote}
                onClick={() => setModalImportarAberto(false)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-emerald-950/50 border border-emerald-500/40 rounded-2xl p-3 text-xs text-emerald-200 space-y-1">
              <p>
                <strong>Vendas Antecipadas (R$ 2.997,00):</strong> NÃO serão duplicadas aqui. O sistema já soma automaticamente as comandas confirmadas do App Natal Luz (hoje:{' '}
                <strong className="font-mono text-white">{formatBrl(balancete.receitaComandasTotal)}</strong> — PIX{' '}
                <strong className="font-mono">{formatBrl(balancete.receitaComandasPix)}</strong> + Dinheiro{' '}
                <strong className="font-mono">{formatBrl(balancete.receitaComandasDinheiro)}</strong>).
              </p>
              <p className="text-sky-200">
                <strong>Maquininha (R$ 3.667,00):</strong> entra como <em>A transferir</em> para não inflar o saldo bancário da APP antes do repasse.
              </p>
              <p className="text-amber-200">
                <strong>Despesas já lançadas em Dinheiro (Mercado R$ 402,44 + Pães R$ 400,00 = R$ 802,44):</strong> foram excluídas deste lote para não duplicar.
              </p>
            </div>

            <div className="max-h-72 overflow-y-auto border border-slate-800 rounded-2xl divide-y divide-slate-800 bg-slate-950/60 text-xs">
              {LANCAMENTOS_BALANCETE_NATAL_2026.map((it, idx) => (
                <div key={idx} className="px-3.5 py-2 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="font-bold text-white block truncate">{it.descricao}</span>
                    <span className="text-[11px] text-slate-400">
                      {it.tipo === 'receita_extra' ? 'Receita Extra' : 'Despesa PIX APP'} • {it.categoria} • {formatLocalDate(it.data)}
                      {it.formaPagamento === 'maquininha' ? ' • Maquininha (A transferir)' : it.formaPagamento === 'dinheiro' ? ' • Dinheiro' : ' • PIX'}
                      {it.isReembolso && it.beneficiarioReembolso ? ` • Reemb.: ${it.beneficiarioReembolso}` : ''}
                    </span>
                  </div>
                  <span
                    className={`font-mono font-black shrink-0 ${
                      it.tipo === 'receita_extra' ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {it.tipo === 'receita_extra' ? '+' : '-'} {formatBrl(it.valor)}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                disabled={importandoLote}
                onClick={() => setModalImportarAberto(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={importandoLote}
                onClick={handleImportarLoteBalancete}
                className="min-h-[44px] px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black tracking-wide shadow-lg cursor-pointer disabled:opacity-50"
              >
                {importandoLote
                  ? `Importando ${LANCAMENTOS_BALANCETE_NATAL_2026.length} lançamentos...`
                  : `Confirmar Importação (${LANCAMENTOS_BALANCETE_NATAL_2026.length} itens)`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL DE QUITAÇÃO RÁPIDA (1 CLIQUE COM ESCOLHA DE ORIGEM)      */}
      {/* ============================================================== */}
      {quitandoItem && (
        <div
          onClick={() => !salvandoQuitacao && setQuitandoItem(null)}
          className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border border-emerald-500/40 w-full max-w-md rounded-3xl p-5 shadow-2xl space-y-4 text-slate-100"
          >
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                Confirmar Pagamento
              </span>
              <h3 className="text-lg font-black text-white mt-0.5">{quitandoItem.descricao}</h3>
              <p className="text-xs text-slate-400 mt-1">
                Valor: <strong className="text-emerald-300 font-mono">{formatBrl(quitandoItem.valor)}</strong>
                {quitandoItem.isReembolso && quitandoItem.beneficiarioReembolso
                  ? ` • Reembolso para ${quitandoItem.beneficiarioReembolso}`
                  : quitandoItem.fornecedor
                  ? ` • Fornecedor: ${quitandoItem.fornecedor}`
                  : ''}
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-300">
                Por onde este valor foi pago?
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setFormaQuitacao('pix')}
                  className={`min-h-[48px] p-2.5 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                    formaQuitacao === 'pix'
                      ? 'bg-emerald-950 border-emerald-400 text-emerald-200'
                      : 'bg-slate-950 border-slate-700 text-slate-400'
                  }`}
                >
                  <QrCode className="w-4 h-4 text-emerald-400" />
                  <span>PIX / Conta APP</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFormaQuitacao('dinheiro')}
                  className={`min-h-[48px] p-2.5 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                    formaQuitacao === 'dinheiro'
                      ? 'bg-amber-950 border-amber-400 text-amber-200'
                      : 'bg-slate-950 border-slate-700 text-slate-400'
                  }`}
                >
                  <Banknote className="w-4 h-4 text-amber-400" />
                  <span>Dinheiro Caixa</span>
                </button>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                disabled={salvandoQuitacao}
                onClick={() => setQuitandoItem(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={salvandoQuitacao}
                onClick={handleConfirmarQuitacao}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black cursor-pointer"
              >
                {salvandoQuitacao ? 'Confirmando...' : 'Confirmar Pagamento'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* LIGHTBOX DE NOTA / COMPROVANTE                                 */}
      {/* ============================================================== */}
      {anexoLightbox && anexoLightbox.comprovante && (
        <div
          onClick={() => setAnexoLightbox(null)}
          className="fixed inset-0 bg-slate-950/90 backdrop-blur-md z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border border-slate-700 w-full max-w-4xl rounded-3xl p-5 shadow-2xl space-y-4 text-slate-100"
          >
            <div className="flex items-start justify-between border-b border-slate-800 pb-3">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                  Nota Fiscal / Comprovante
                </span>
                <h3 className="text-lg font-black text-white">{anexoLightbox.descricao}</h3>
                <p className="text-xs text-slate-400">
                  {formatLocalDate(anexoLightbox.data)} • {formatBrl(anexoLightbox.valor)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAnexoLightbox(null)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {anexoLightbox.comprovante.startsWith('data:image') ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950 px-3 py-2 rounded-xl border border-slate-800 text-xs">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setZoomAnexo((z) => Math.min(z + 0.3, 3.5))}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-amber-300 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                      <span>{Math.round(zoomAnexo * 100)}%</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setZoomAnexo((z) => Math.max(z - 0.3, 0.5))}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-300 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setRotacaoAnexo((r) => (r + 90) % 360)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-emerald-400 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      <span>Girar</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const w = window.open('');
                      if (w && anexoLightbox.comprovante) {
                        w.document.write(
                          `<body style="margin:0;background:#090d16;display:flex;align-items:center;justify-content:center;min-height:100vh;"><img src="${anexoLightbox.comprovante}" style="max-width:98vw;max-height:98vh;object-fit:contain;" /></body>`
                        );
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-blue-900/40 text-blue-300 border border-blue-500/40 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Tela Cheia</span>
                  </button>
                </div>

                <div className="bg-slate-950 rounded-2xl p-3 border border-slate-800 min-h-[320px] max-h-[60vh] overflow-auto flex items-center justify-center">
                  <img
                    src={anexoLightbox.comprovante}
                    alt="Comprovante da despesa"
                    style={{
                      transform: `scale(${zoomAnexo}) rotate(${rotacaoAnexo}deg)`,
                      transformOrigin: 'center center',
                      transition: 'transform 0.15s ease-out'
                    }}
                    className="max-h-[56vh] w-auto max-w-full rounded-xl object-contain"
                  />
                </div>
              </>
            ) : (
              <div className="bg-slate-950 rounded-2xl p-3 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-amber-400" />
                    Documento PDF Anexado
                  </span>
                  <a
                    href={anexoLightbox.comprovante}
                    download={`comprovante_${anexoLightbox.id}.pdf`}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold"
                  >
                    Baixar PDF
                  </a>
                </div>
                <iframe
                  src={anexoLightbox.comprovante}
                  title="Comprovante PDF"
                  className="w-full h-[58vh] rounded-xl border-none bg-white"
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
