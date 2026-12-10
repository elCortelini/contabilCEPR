import React, { useEffect, useState } from 'react';
import {
  Lock,
  CheckCircle2,
  CreditCard,
  ArrowRightLeft,
  RotateCcw,
  FileSpreadsheet,
  AlertTriangle,
  Wallet,
  X
} from 'lucide-react';
import { api } from '../../services/api';
import { formatLocalDate, getTodayLocalDate } from '../../utils/formatters';
import {
  BalanceteNatalCalculado,
  FechamentoEvento,
  MovimentacaoNatal
} from '../../utils/natalFinanceiro';

interface FechamentoNatalPanelProps {
  balancete: BalanceteNatalCalculado;
  movimentacoes: MovimentacaoNatal[];
  fechamento: FechamentoEvento | null;
  onReload: () => Promise<void>;
  repasseModalMov: MovimentacaoNatal | null;
  setRepasseModalMov: (mov: MovimentacaoNatal | null) => void;
}

const formatBrl = (valor: number) =>
  (Number(valor) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const FechamentoNatalPanel: React.FC<FechamentoNatalPanelProps> = ({
  balancete,
  movimentacoes,
  fechamento,
  onReload,
  repasseModalMov,
  setRepasseModalMov
}) => {
  const [carteiras, setCarteiras] = useState<any[]>([]);
  const [categoriasEntrada, setCategoriasEntrada] = useState<any[]>([]);
  const [categoriasSaida, setCategoriasSaida] = useState<any[]>([]);

  // Modal de Fechamento & Integração ao Saldo Geral
  const [modalFecharAberto, setModalFecharAberto] = useState(false);
  const [carteiraBancoId, setCarteiraBancoId] = useState('');
  const [carteiraCaixaId, setCarteiraCaixaId] = useState('');
  const [categoriaEntradaId, setCategoriaEntradaId] = useState('');
  const [categoriaSaidaId, setCategoriaSaidaId] = useState('');
  const [dataFechamento, setDataFechamento] = useState(getTodayLocalDate());
  const [observacoesFechamento, setObservacoesFechamento] = useState('');
  const [processandoFechamento, setProcessandoFechamento] = useState(false);
  const [erroFechamento, setErroFechamento] = useState('');

  // Modal de Confirmação de Transferência da Maquininha
  const [repasseCarteiraId, setRepasseCarteiraId] = useState('');
  const [repasseData, setRepasseData] = useState(getTodayLocalDate());
  const [processandoRepasse, setProcessandoRepasse] = useState(false);

  // Reabertura / Estorno
  const [processandoEstorno, setProcessandoEstorno] = useState(false);

  useEffect(() => {
    Promise.all([api.getCarteiras(), api.getCategorias()]).then(([carts, cats]) => {
      const listaCarts = (carts as any[]) || [];
      const listaCats = (cats as any[]) || [];
      setCarteiras(listaCarts);

      const ents = listaCats.filter((c: any) => c.tipo === 'entrada');
      const sais = listaCats.filter((c: any) => c.tipo === 'saida');
      setCategoriasEntrada(ents);
      setCategoriasSaida(sais);

      const bancoPadrao =
        listaCarts.find((c: any) => c.tipo === 'banco' || /bb|banco|app/i.test(c.nome || '')) ||
        listaCarts[0];
      const caixaPadrao =
        listaCarts.find((c: any) => c.tipo === 'dinheiro' || /f[ií]sico|caixa/i.test(c.nome || '')) ||
        listaCarts[0];

      if (bancoPadrao) {
        setCarteiraBancoId(String(bancoPadrao.id));
        setRepasseCarteiraId(String(bancoPadrao.id));
      }
      if (caixaPadrao) {
        setCarteiraCaixaId(String(caixaPadrao.id));
      }

      const catEvento =
        ents.find((c: any) => /evento|festa/i.test(c.nome || '')) || ents[0];
      if (catEvento) {
        setCategoriaEntradaId(String(catEvento.id));
      }

      const catSaidaEvento =
        sais.find((c: any) => /alimenta|evento|outro/i.test(c.nome || '')) || sais[0];
      if (catSaidaEvento) {
        setCategoriaSaidaId(String(catSaidaEvento.id));
      }
    });
  }, []);

  const eventoFechado = Boolean(fechamento?.fechado);

  const handleConfirmarFechamento = async (e: React.FormEvent) => {
    e.preventDefault();
    setErroFechamento('');

    if (!carteiraBancoId || !carteiraCaixaId) {
      setErroFechamento('Selecione as carteiras de destino (Conta Bancária APP e Caixa Físico).');
      return;
    }

    const bancoObj = carteiras.find((c) => String(c.id) === String(carteiraBancoId));
    const caixaObj = carteiras.find((c) => String(c.id) === String(carteiraCaixaId));

    setProcessandoFechamento(true);
    try {
      await api.fecharEventoNatalEIntegrarSaldo({
        balancete,
        carteiraBancoId: bancoObj?.id || carteiraBancoId,
        carteiraBancoNome: bancoObj?.nome || 'Banco BB APP',
        carteiraCaixaId: caixaObj?.id || carteiraCaixaId,
        carteiraCaixaNome: caixaObj?.nome || 'CAIXA FÍSICO',
        categoriaEntradaId: categoriaEntradaId || null,
        categoriaSaidaId: categoriaSaidaId || null,
        dataFechamento: dataFechamento || getTodayLocalDate(),
        observacoes: observacoesFechamento
      });
      await onReload();
      setModalFecharAberto(false);
    } catch (err: any) {
      setErroFechamento(err?.message || 'Erro ao fechar e integrar o evento.');
    } finally {
      setProcessandoFechamento(false);
    }
  };

  const handleConfirmarRepasse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repasseModalMov) return;
    setProcessandoRepasse(true);
    try {
      const bancoDestino =
        carteiras.find((c) => String(c.id) === String(repasseCarteiraId)) || carteiras[0];
      await api.confirmarRepasseMaquininhaNatal({
        movimentacao: repasseModalMov,
        carteiraBancoId: bancoDestino?.id || repasseCarteiraId || fechamento?.carteiraBancoId || '',
        categoriaEntradaId: categoriaEntradaId || fechamento?.categoriaEntradaId || null,
        dataTransferencia: repasseData || getTodayLocalDate(),
        fechamento
      });
      await onReload();
      setRepasseModalMov(null);
    } catch (err: any) {
      alert(err?.message || 'Não foi possível confirmar a transferência da maquininha.');
    } finally {
      setProcessandoRepasse(false);
    }
  };

  const handleReabrirEstornar = async () => {
    if (!fechamento) return;
    const confirmar = window.confirm(
      'Deseja reabrir o evento Natal Luz e estornar os lançamentos gerados no Saldo Geral (Entradas/Saídas)?'
    );
    if (!confirmar) return;

    setProcessandoEstorno(true);
    try {
      await api.reabrirEventoNatalEstornar(fechamento, movimentacoes);
      await onReload();
    } catch (err: any) {
      alert(err?.message || 'Erro ao reabrir o evento.');
    } finally {
      setProcessandoEstorno(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Banner de Status do Evento (Aberto vs Fechado) */}
      {eventoFechado && fechamento ? (
        <div className="bg-gradient-to-r from-emerald-950/90 via-slate-900 to-emerald-950/80 border-2 border-emerald-500/60 rounded-2xl p-4 sm:p-5 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shrink-0">
              <Lock className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500 text-slate-950 uppercase tracking-wider">
                  Evento Fechado & Integrado
                </span>
                <span className="text-xs text-slate-300 font-mono">
                  Data do fechamento: {formatLocalDate(fechamento.dataFechamento)}
                </span>
              </div>
              <h3 className="font-black text-base text-white mt-1">
                Saldo do Natal Luz integrado às carteiras gerais da APP
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                Carteiras vinculadas: <strong>{fechamento.carteiraBancoNome}</strong> &{' '}
                <strong>{fechamento.carteiraCaixaNome}</strong> •{' '}
                {(fechamento.entradasGeradasIds?.length || 0) + (fechamento.repasseEntradasIds?.length || 0)}{' '}
                entrada(s) e {fechamento.saidasGeradasIds?.length || 0} saída(s) gerada(s) no livro geral.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={processandoEstorno}
            onClick={handleReabrirEstornar}
            className="px-3.5 py-2 rounded-xl bg-slate-900/90 hover:bg-rose-950 text-rose-300 border border-rose-500/40 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0 disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{processandoEstorno ? 'Estornando...' : 'Reabrir / Estornar Integração'}</span>
          </button>
        </div>
      ) : (
        <div className="bg-gradient-to-r from-amber-950/70 via-slate-900 to-slate-900 border border-amber-500/40 rounded-2xl p-4 sm:p-5 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/40 shrink-0">
              <Wallet className="w-6 h-6" />
            </div>
            <div>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40 uppercase tracking-wider">
                Evento em Aberto (Isolado)
              </span>
              <h3 className="font-black text-base text-white mt-1">
                Pronto para fechar o Natal Luz e integrar o saldo ao Saldo Geral?
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                O fechamento lança no Saldo Geral o saldo já realizado em <strong>CAIXA FÍSICO</strong> (
                <strong className="font-mono text-amber-300">{formatBrl(balancete.saldoCaixaFisicoDinheiro)}</strong>) e{' '}
                <strong>Conta Bancária APP</strong> (
                <strong className="font-mono text-emerald-300">{formatBrl(balancete.saldoContaAppPix)}</strong>), mantendo a Maquininha separada até cair na conta.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setModalFecharAberto(true)}
            className="min-h-[48px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white text-xs sm:text-sm font-black tracking-wide flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/60 transition active:scale-95 cursor-pointer shrink-0"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Fechar Evento & Integrar ao Saldo Geral</span>
          </button>
        </div>
      )}

      {/* Card de Repasse Pendente da Maquininha */}
      {balancete.maquininhasPendentes.length > 0 && (
        <div className="bg-sky-950/50 border-2 border-sky-500/50 rounded-2xl p-4 sm:p-5 shadow-lg space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-sky-500/20 text-sky-300 border border-sky-500/40 shrink-0">
                <CreditCard className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-black text-sm sm:text-base text-white">
                  Maquininha em Outra Conta (Aguardando Transferência)
                </h3>
                <p className="text-xs text-sky-200/90">
                  Total pendente de repasse: <strong className="font-mono text-white">{formatBrl(balancete.saldoMaquininhaPendente)}</strong>. Assim que o valor for transferido para a conta principal da APP, confirme abaixo para atualizar o saldo bancário.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            {balancete.maquininhasPendentes.map((mov) => (
              <div
                key={mov.id}
                className="bg-slate-900/80 border border-sky-500/30 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="text-xs">
                  <span className="font-bold text-white block">{mov.descricao}</span>
                  <span className="text-slate-400">
                    {formatLocalDate(mov.data)} • {mov.observacoes || 'Aguardando transferência'}
                  </span>
                </div>
                <div className="flex items-center gap-3 justify-between sm:justify-end">
                  <span className="font-mono font-black text-sky-300 text-sm">
                    {formatBrl(mov.valor)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setRepasseData(getTodayLocalDate());
                      setRepasseModalMov(mov);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black flex items-center gap-1.5 transition cursor-pointer shadow"
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5" />
                    <span>Confirmar Transferência para Conta APP</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quadro Balancete Total da Festa (Espelho da Planilha Oficial: Entradas × Saídas) */}
      <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-4 sm:p-5 shadow-lg space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-700/60 pb-3">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
            <div>
              <h3 className="font-extrabold text-sm sm:text-base text-white">
                Balancete Total da Festa (Entradas × Saídas)
              </h3>
              <p className="text-xs text-slate-400">
                Visão consolidada do evento isolado: Vendas Antecipadas do App (PIX + Dinheiro) + Receitas Presenciais − Saídas
              </p>
            </div>
          </div>
          <span className="text-xs font-mono font-black px-3 py-1 rounded-xl bg-emerald-950 text-emerald-300 border border-emerald-500/40 self-start sm:self-auto">
            LUCRO: {formatBrl(balancete.lucroLiquidoCompetencia)}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Coluna ENTRADAS */}
          <div className="bg-slate-900/70 border border-emerald-500/25 rounded-2xl overflow-hidden flex flex-col">
            <div className="bg-emerald-950/60 px-4 py-2.5 border-b border-emerald-500/20 flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-emerald-300">
                ENTRADAS DO EVENTO
              </span>
              <span className="text-xs font-mono font-black text-emerald-300">
                {formatBrl(balancete.receitaLiquidaTotal)}
              </span>
            </div>

            <div className="divide-y divide-slate-800 text-xs flex-1">
              <div className="px-4 py-2.5 bg-slate-900/40">
                <div className="flex justify-between font-bold text-white">
                  <span>Vendas Antecipadas (App Natal Luz)</span>
                  <span className="font-mono text-emerald-300">
                    {formatBrl(balancete.receitaComandasTotal)}
                  </span>
                </div>
                <div className="flex justify-between text-[11px] text-slate-400 mt-1 pl-2">
                  <span>↳ Via PIX (Conta APP) — {balancete.comandasConfirmadas.filter(c => (c.formaPagamento || 'pix').toLowerCase() !== 'dinheiro').length} comanda(s)</span>
                  <span className="font-mono text-emerald-300/90">{formatBrl(balancete.receitaComandasPix)}</span>
                </div>
                <div className="flex justify-between text-[11px] text-slate-400 mt-0.5 pl-2">
                  <span>↳ Via Dinheiro (Caixa Físico) — {balancete.comandasConfirmadas.filter(c => (c.formaPagamento || 'pix').toLowerCase() === 'dinheiro').length} comanda(s)</span>
                  <span className="font-mono text-amber-300/90">{formatBrl(balancete.receitaComandasDinheiro)}</span>
                </div>
              </div>

              {balancete.receitasExtras.map((rec) => (
                <div key={rec.id} className="px-4 py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-semibold text-slate-100 block truncate">{rec.descricao}</span>
                    <span className="text-[10px] text-slate-400">
                      {rec.formaPagamento === 'dinheiro'
                        ? 'Dinheiro (Caixa Físico)'
                        : rec.formaPagamento === 'maquininha'
                        ? rec.repasseStatus === 'transferido'
                          ? `Maquininha (Transferida${rec.repasseData ? ` em ${formatLocalDate(rec.repasseData)}` : ''})`
                          : 'Maquininha (Outra conta — A transferir)'
                        : 'PIX (Conta APP)'}
                    </span>
                  </div>
                  <span
                    className={`font-mono font-bold shrink-0 ${
                      rec.formaPagamento === 'maquininha' && rec.repasseStatus !== 'transferido'
                        ? 'text-sky-300'
                        : 'text-emerald-300'
                    }`}
                  >
                    {formatBrl(rec.valor)}
                  </span>
                </div>
              ))}

              {balancete.totalDevolucoes > 0 && (
                <div className="px-4 py-2.5 flex items-center justify-between gap-2 bg-orange-950/20 text-orange-300">
                  <span className="font-semibold">(-) Devoluções de Tickets (Dinheiro)</span>
                  <span className="font-mono font-bold">- {formatBrl(balancete.totalDevolucoes)}</span>
                </div>
              )}
            </div>

            <div className="bg-slate-950/80 px-4 py-2.5 border-t border-slate-800 flex justify-between text-xs font-black">
              <span className="text-slate-300">TOTAL ENTRADAS LÍQUIDAS</span>
              <span className="font-mono text-emerald-400">{formatBrl(balancete.receitaLiquidaTotal)}</span>
            </div>
          </div>

          {/* Coluna SAÍDAS */}
          <div className="bg-slate-900/70 border border-rose-500/25 rounded-2xl overflow-hidden flex flex-col">
            <div className="bg-rose-950/60 px-4 py-2.5 border-b border-rose-500/20 flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-rose-300">
                SAÍDAS DO EVENTO ({balancete.despesas.length} itens)
              </span>
              <span className="text-xs font-mono font-black text-rose-300">
                {formatBrl(balancete.totalDespesas)}
              </span>
            </div>

            <div className="divide-y divide-slate-800 text-xs flex-1 max-h-96 overflow-y-auto">
              {balancete.despesas.length === 0 ? (
                <div className="p-6 text-center text-slate-500">Nenhuma saída lançada ainda.</div>
              ) : (
                balancete.despesas.map((desp) => (
                  <div key={desp.id} className="px-4 py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-100 block truncate">{desp.descricao}</span>
                      <span className="text-[10px] text-slate-400">
                        {formatLocalDate(desp.data)} • {desp.formaPagamento === 'dinheiro' ? 'Dinheiro' : 'PIX APP'} •{' '}
                        {desp.status === 'pendente' ? 'A PAGAR' : 'PAGO'}
                        {desp.isReembolso && desp.beneficiarioReembolso ? ` • Reemb. ${desp.beneficiarioReembolso}` : ''}
                      </span>
                    </div>
                    <span className="font-mono font-bold text-rose-300 shrink-0">
                      {formatBrl(desp.valor)}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="bg-slate-950/80 px-4 py-2.5 border-t border-slate-800 flex justify-between text-xs font-black">
              <span className="text-slate-300">TOTAL SAÍDAS</span>
              <span className="font-mono text-rose-400">{formatBrl(balancete.totalDespesas)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* MODAL DE FECHAMENTO E INTEGRAÇÃO AO SALDO GERAL                */}
      {/* ============================================================== */}
      {modalFecharAberto && (
        <div
          onClick={() => !processandoFechamento && setModalFecharAberto(false)}
          className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border border-emerald-500/40 w-full max-w-xl rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 my-6 text-slate-100"
          >
            <div className="flex items-start justify-between border-b border-slate-800 pb-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                  Fechamento Oficial do Evento
                </span>
                <h3 className="text-lg font-black text-white mt-0.5">
                  Fechar Natal Luz & Integrar ao Saldo Geral
                </h3>
              </div>
              <button
                type="button"
                disabled={processandoFechamento}
                onClick={() => setModalFecharAberto(false)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(balancete.comandasPendentes.length > 0 || balancete.totalDespesasPendentes > 0) && (
              <div className="bg-amber-950/60 border border-amber-500/40 rounded-2xl p-3 text-xs text-amber-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  Atenção: há{' '}
                  {balancete.comandasPendentes.length > 0
                    ? `${balancete.comandasPendentes.length} comanda(s) pendente(s)`
                    : ''}
                  {balancete.comandasPendentes.length > 0 && balancete.totalDespesasPendentes > 0 ? ' e ' : ''}
                  {balancete.totalDespesasPendentes > 0
                    ? `${formatBrl(balancete.totalDespesasPendentes)} em despesas a pagar`
                    : ''}
                  . Eles não compõem o saldo realizado abaixo.
                </span>
              </div>
            )}

            <form onSubmit={handleConfirmarFechamento} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Carteira Bancária (PIX / APP)
                  </label>
                  <select
                    value={carteiraBancoId}
                    onChange={(e) => setCarteiraBancoId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white"
                  >
                    {carteiras.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.nome} ({formatBrl(c.saldoAtual)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Carteira Caixa Físico (Dinheiro)
                  </label>
                  <select
                    value={carteiraCaixaId}
                    onChange={(e) => setCarteiraCaixaId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white"
                  >
                    {carteiras.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.nome} ({formatBrl(c.saldoAtual)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Categoria da Entrada Geral
                  </label>
                  <select
                    value={categoriaEntradaId}
                    onChange={(e) => setCategoriaEntradaId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white"
                  >
                    <option value="">Sem categoria</option>
                    {categoriasEntrada.map((cat) => (
                      <option key={cat.id} value={String(cat.id)}>
                        {cat.nome}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Data do Fechamento
                  </label>
                  <input
                    type="date"
                    value={dataFechamento}
                    onChange={(e) => setDataFechamento(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              {/* Prévia do que será lançado no Saldo Geral */}
              <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-3.5 space-y-2 text-xs">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                  Prévia da Integração no Livro Geral
                </span>
                <div className="flex justify-between">
                  <span className="text-slate-300">
                    1. Caixa Físico ({balancete.saldoCaixaFisicoDinheiro >= 0 ? 'Entrada' : 'Saída'}):
                  </span>
                  <span
                    className={`font-mono font-black ${
                      balancete.saldoCaixaFisicoDinheiro >= 0 ? 'text-amber-300' : 'text-rose-400'
                    }`}
                  >
                    {balancete.saldoCaixaFisicoDinheiro >= 0 ? '+' : '-'}{' '}
                    {formatBrl(Math.abs(balancete.saldoCaixaFisicoDinheiro))}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-300">
                    2. Conta Bancária APP ({balancete.saldoContaAppPix >= 0 ? 'Entrada' : 'Saída'}):
                  </span>
                  <span
                    className={`font-mono font-black ${
                      balancete.saldoContaAppPix >= 0 ? 'text-emerald-300' : 'text-rose-400'
                    }`}
                  >
                    {balancete.saldoContaAppPix >= 0 ? '+' : '-'}{' '}
                    {formatBrl(Math.abs(balancete.saldoContaAppPix))}
                  </span>
                </div>
                {balancete.saldoMaquininhaPendente > 0 && (
                  <div className="flex justify-between text-sky-300 pt-1 border-t border-slate-800">
                    <span>3. Maquininha (Fica pendente até transferir):</span>
                    <span className="font-mono font-black">
                      {formatBrl(balancete.saldoMaquininhaPendente)}
                    </span>
                  </div>
                )}
                <div className="pt-1.5 border-t border-slate-800 space-y-1">
                  <div className="flex justify-between font-bold text-white">
                    <span>Total a integrar agora (Realizado):</span>
                    <span className="font-mono text-emerald-300">
                      {formatBrl(balancete.saldoEmCaixaRealizado)}
                    </span>
                  </div>
                  {balancete.saldoMaquininhaPendente > 0 && (
                    <div className="flex justify-between text-[11px] text-slate-300">
                      <span>Total com Maquininha (Lucro Líquido):</span>
                      <span className="font-mono font-bold text-white">
                        {formatBrl(balancete.lucroLiquidoCompetencia)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Observações do Fechamento (Opcional)
                </label>
                <input
                  type="text"
                  value={observacoesFechamento}
                  onChange={(e) => setObservacoesFechamento(e.target.value)}
                  placeholder="Ex: Evento fechado conforme conferência da diretoria"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500"
                />
              </div>

              {erroFechamento && (
                <div className="bg-rose-950/60 border border-rose-600/60 text-rose-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold">
                  ⚠️ {erroFechamento}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  disabled={processandoFechamento}
                  onClick={() => setModalFecharAberto(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={processandoFechamento}
                  className="min-h-[44px] px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white text-xs font-black tracking-wide shadow-lg cursor-pointer disabled:opacity-50"
                >
                  {processandoFechamento ? 'Integrando...' : 'Confirmar Fechamento & Integrar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL DE CONFIRMAÇÃO DE TRANSFERÊNCIA DA MAQUININHA            */}
      {/* ============================================================== */}
      {repasseModalMov && (
        <div
          onClick={() => !processandoRepasse && setRepasseModalMov(null)}
          className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border border-sky-500/40 w-full max-w-md rounded-3xl p-5 shadow-2xl space-y-4 text-slate-100"
          >
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-sky-400">
                Confirmar Repasse da Maquininha
              </span>
              <h3 className="text-lg font-black text-white mt-0.5">{repasseModalMov.descricao}</h3>
              <p className="text-xs text-slate-400 mt-1">
                Valor a transferir: <strong className="text-sky-300 font-mono">{formatBrl(repasseModalMov.valor)}</strong>
              </p>
            </div>

            <form onSubmit={handleConfirmarRepasse} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Carteira Bancária de Destino
                </label>
                <select
                  value={repasseCarteiraId}
                  onChange={(e) => setRepasseCarteiraId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white"
                >
                  {carteiras.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.nome} ({formatBrl(c.saldoAtual)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Data em que caiu na Conta APP
                </label>
                <input
                  type="date"
                  value={repasseData}
                  onChange={(e) => setRepasseData(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="bg-sky-950/40 border border-sky-500/30 rounded-xl p-3 text-[11px] text-sky-200">
                {eventoFechado
                  ? 'Como o evento já está fechado, será lançada imediatamente uma Entrada no Saldo Geral na carteira selecionada acima.'
                  : 'Como o evento ainda está aberto, este valor passará a compor o Saldo Conta APP (PIX) para o fechamento.'}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  disabled={processandoRepasse}
                  onClick={() => setRepasseModalMov(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={processandoRepasse}
                  className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black cursor-pointer"
                >
                  {processandoRepasse ? 'Confirmando...' : 'Confirmar Transferência'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
