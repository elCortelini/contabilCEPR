import React from 'react';
import { Printer, FileSpreadsheet } from 'lucide-react';
import { BalanceteNatalCalculado, FechamentoEvento } from '../../utils/natalFinanceiro';
import { formatLocalDate } from '../../utils/formatters';

interface BalancetePrintModalProps {
  balancete: BalanceteNatalCalculado;
  fechamento?: FechamentoEvento | null;
  onClose: () => void;
}

export const BalancetePrintModal: React.FC<BalancetePrintModalProps> = ({
  balancete,
  fechamento,
  onClose,
}) => {
  const formatarMoeda = (val: number) => {
    return (Number(val) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  const dataEmissao = new Date().toLocaleString('pt-BR');

  const {
    comandasConfirmadas,
    comandasPendentes,
    comandasRecusadas,
    valorPendentes,
    receitaComandasPix,
    receitaComandasDinheiro,
    receitasExtrasPix,
    receitasExtrasDinheiro,
    receitaBrutaPix,
    receitaBrutaDinheiro,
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
    saldoEmCaixaRealizado,
    lucroLiquidoCompetencia,
    margemLiquidaPercent,
    despesas,
    receitasExtras,
    devolucoes,
    despesasPorCategoria,
    turmasCalculadas,
    produtosCalculados,
  } = balancete;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-sm flex flex-col items-center justify-start p-2 sm:p-6 print:p-0 print:bg-white print:static print:overflow-visible">
      {/* Barra de Ações (Oculta na Impressão) */}
      <div className="no-print bg-slate-900 border border-slate-700/80 rounded-2xl p-4 sm:p-5 shadow-2xl w-full max-w-4xl mb-4 text-slate-100 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/40">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-extrabold text-base text-white">
              Balancete Contábil Completo • Natal Luz CEPR
            </h2>
            <p className="text-xs text-slate-400">
              Receitas confirmadas, despesas, devoluções em dinheiro e conciliação Conta APP vs. Caixa Físico
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            Fechar
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-white text-xs font-black tracking-wide flex items-center gap-2 shadow-lg shadow-amber-950 transition active:scale-95 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimir Balancete (PDF)</span>
          </button>
        </div>
      </div>

      {/* ÁREA DE IMPRESSÃO (Papel A4 Contábil) */}
      <div
        id="balancete-impressao-area"
        className="bg-white text-slate-900 rounded-2xl p-8 sm:p-10 shadow-2xl border border-slate-300 w-full max-w-4xl print:border-none print:shadow-none print:p-4 print:max-w-none print:rounded-none page-break-balancete print:block print:m-0"
      >
        {/* Cabeçalho Institucional */}
        <div className="border-b-2 border-slate-900 pb-4 mb-5 flex justify-between items-start gap-4">
          <div>
            <span className="text-xs font-black text-emerald-800 uppercase tracking-widest block">
              COLÉGIO EDUCACIONAL CE PEDRO RIZZI • APP
            </span>
            <h1 className="text-xl font-black text-slate-950 tracking-tight">
              BALANCETE CONTÁBIL & PRESTAÇÃO DE CONTAS
            </h1>
            <p className="text-xs text-slate-600 font-medium mt-0.5">
              Centro de Custo Isolado: <strong>Evento Natal Luz</strong> (Receitas, Despesas, Devoluções e Conciliação)
            </p>
          </div>

          <div className="text-right text-xs text-slate-600 shrink-0">
            <span className="font-bold block text-slate-800">Emissão: {dataEmissao}</span>
            <span>Comandas Confirmadas: {comandasConfirmadas.length}</span>
            <span className="block">Lançamentos Financeiros: {despesas.length + receitasExtras.length + devolucoes.length}</span>
            {fechamento?.fechado && (
              <span className="inline-block mt-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-black text-[10px] border border-emerald-400">
                EVENTO FECHADO ({formatLocalDate(fechamento.dataFechamento)})
              </span>
            )}
          </div>
        </div>

        {/* 1. DRE DO EVENTO */}
        <div className="mb-6 break-inside-avoid">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 mb-2 border-b border-slate-300 pb-1">
            1. Demonstrativo de Resultado do Evento (DRE Natal Luz)
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
            <div className="border border-slate-300 rounded-xl p-3 bg-slate-50">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                (+) Receita Bruta
              </span>
              <span className="text-base font-black text-slate-950 mt-0.5 block font-mono">
                {formatarMoeda(receitaBrutaTotal)}
              </span>
              <span className="text-[10px] text-slate-600">
                Comandas + Extras
              </span>
            </div>

            <div className="border border-orange-300 rounded-xl p-3 bg-orange-50/50">
              <span className="text-[10px] font-bold text-orange-800 uppercase tracking-wider block">
                (-) Devoluções (Dinheiro)
              </span>
              <span className="text-base font-black text-orange-950 mt-0.5 block font-mono">
                {formatarMoeda(totalDevolucoes)}
              </span>
              <span className="text-[10px] text-orange-700">
                {devolucoes.length} estorno(s)
              </span>
            </div>

            <div className="border border-rose-300 rounded-xl p-3 bg-rose-50/50">
              <span className="text-[10px] font-bold text-rose-800 uppercase tracking-wider block">
                (-) Despesas Totais
              </span>
              <span className="text-base font-black text-rose-950 mt-0.5 block font-mono">
                {formatarMoeda(totalDespesas)}
              </span>
              <span className="text-[10px] text-rose-700">
                Pagas: {formatarMoeda(totalDespesasPagas)}
              </span>
            </div>

            <div className="border-2 border-slate-900 rounded-xl p-3 bg-emerald-50">
              <span className="text-[10px] font-black text-emerald-900 uppercase tracking-wider block">
                (=) Lucro Líquido
              </span>
              <span className="text-base font-black text-emerald-950 mt-0.5 block font-mono">
                {formatarMoeda(lucroLiquidoCompetencia)}
              </span>
              <span className="text-[10px] text-emerald-800 font-bold">
                Margem: {margemLiquidaPercent.toFixed(1)}%
              </span>
            </div>
          </div>

          <table className="w-full text-xs border-collapse border border-slate-300">
            <tbody>
              <tr className="border-b border-slate-200">
                <td className="py-1.5 px-3 font-semibold text-slate-800">
                  (+) Comandas Confirmadas (Pagas / Entregues)
                </td>
                <td className="py-1.5 px-3 text-right font-mono text-slate-900">
                  {formatarMoeda(balancete.receitaComandasTotal)}
                </td>
              </tr>
              <tr className="border-b border-slate-200">
                <td className="py-1.5 px-3 font-semibold text-slate-800">
                  (+) Receitas Extras da Festa ({receitasExtras.length} lançamento(s))
                </td>
                <td className="py-1.5 px-3 text-right font-mono text-slate-900">
                  {formatarMoeda(balancete.receitasExtrasTotal)}
                </td>
              </tr>
              <tr className="border-b border-slate-300 bg-slate-50 font-bold">
                <td className="py-1.5 px-3">(=) Receita Bruta Total da Festa</td>
                <td className="py-1.5 px-3 text-right font-mono">{formatarMoeda(receitaBrutaTotal)}</td>
              </tr>
              <tr className="border-b border-slate-200 text-orange-900">
                <td className="py-1.5 px-3 font-semibold">
                  (-) Devoluções de Tickets (pagas em Dinheiro)
                </td>
                <td className="py-1.5 px-3 text-right font-mono">
                  - {formatarMoeda(totalDevolucoes)}
                </td>
              </tr>
              <tr className="border-b border-slate-300 bg-slate-50 font-bold">
                <td className="py-1.5 px-3">(=) Receita Líquida da Festa</td>
                <td className="py-1.5 px-3 text-right font-mono">{formatarMoeda(receitaLiquidaTotal)}</td>
              </tr>
              <tr className="border-b border-slate-200 text-rose-900">
                <td className="py-1.5 px-3 font-semibold">
                  (-) Despesas Pagas (Conta APP + Caixa Físico)
                </td>
                <td className="py-1.5 px-3 text-right font-mono">
                  - {formatarMoeda(totalDespesasPagas)}
                </td>
              </tr>
              <tr className="border-b border-slate-200 text-amber-900">
                <td className="py-1.5 px-3 font-semibold">
                  (-) Despesas / Reembolsos A Pagar (Pendentes)
                </td>
                <td className="py-1.5 px-3 text-right font-mono">
                  - {formatarMoeda(totalDespesasPendentes)}
                </td>
              </tr>
              <tr className="bg-emerald-50 border-t-2 border-slate-900 font-black text-slate-950">
                <td className="py-2 px-3">(=) RESULTADO LÍQUIDO FINAL DO NATAL LUZ</td>
                <td className="py-2 px-3 text-right font-mono text-sm">
                  {formatarMoeda(lucroLiquidoCompetencia)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* 2. CONCILIAÇÃO DE CAIXA: CONTA APP (PIX) VS CAIXA FÍSICO (DINHEIRO) */}
        <div className="mb-6 break-inside-avoid">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 mb-2 border-b border-slate-300 pb-1">
            2. Conciliação de Caixa (Conta Bancária APP vs. Caixa Físico)
          </h3>
          <table className="w-full text-xs border-collapse border border-slate-300">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-400 text-slate-700 text-left">
                <th className="py-1.5 px-2.5 font-bold">Conta / Origem</th>
                <th className="py-1.5 px-2.5 font-bold text-right">Comandas</th>
                <th className="py-1.5 px-2.5 font-bold text-right">Extras</th>
                <th className="py-1.5 px-2.5 font-bold text-right">(-) Despesas Pagas</th>
                <th className="py-1.5 px-2.5 font-bold text-right">(-) Devoluções</th>
                <th className="py-1.5 px-2.5 font-bold text-right">Saldo Apurado</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-slate-200">
                <td className="py-1.5 px-2.5 font-bold text-emerald-900">
                  Conta Bancária APP (PIX)
                  {balancete.receitasExtrasMaquininhaTransferida > 0 && (
                    <span className="block text-[10px] font-normal text-emerald-700">
                      (+ Maq. transferida: {formatarMoeda(balancete.receitasExtrasMaquininhaTransferida)})
                    </span>
                  )}
                </td>
                <td className="py-1.5 px-2.5 text-right font-mono">{formatarMoeda(receitaComandasPix)}</td>
                <td className="py-1.5 px-2.5 text-right font-mono">
                  {formatarMoeda(receitasExtrasPix + balancete.receitasExtrasMaquininhaTransferida)}
                </td>
                <td className="py-1.5 px-2.5 text-right font-mono text-rose-800">
                  - {formatarMoeda(despesasPagasPix)}
                </td>
                <td className="py-1.5 px-2.5 text-right font-mono text-slate-400">R$ 0,00</td>
                <td className="py-1.5 px-2.5 text-right font-mono font-black text-emerald-900">
                  {formatarMoeda(saldoContaAppPix)}
                </td>
              </tr>
              <tr className="border-b border-slate-200">
                <td className="py-1.5 px-2.5 font-bold text-amber-900">Caixa Físico (Dinheiro)</td>
                <td className="py-1.5 px-2.5 text-right font-mono">{formatarMoeda(receitaComandasDinheiro)}</td>
                <td className="py-1.5 px-2.5 text-right font-mono">{formatarMoeda(receitasExtrasDinheiro)}</td>
                <td className="py-1.5 px-2.5 text-right font-mono text-rose-800">
                  - {formatarMoeda(despesasPagasDinheiro)}
                </td>
                <td className="py-1.5 px-2.5 text-right font-mono text-orange-800">
                  - {formatarMoeda(totalDevolucoes)}
                </td>
                <td className="py-1.5 px-2.5 text-right font-mono font-black text-amber-900">
                  {formatarMoeda(saldoCaixaFisicoDinheiro)}
                </td>
              </tr>
              {balancete.saldoMaquininhaPendente > 0 && (
                <tr className="border-b border-slate-200 bg-sky-50/60">
                  <td className="py-1.5 px-2.5 font-bold text-sky-900">Maquininha (Outra Conta — A Transferir)</td>
                  <td className="py-1.5 px-2.5 text-right font-mono text-slate-400">R$ 0,00</td>
                  <td className="py-1.5 px-2.5 text-right font-mono">{formatarMoeda(balancete.saldoMaquininhaPendente)}</td>
                  <td className="py-1.5 px-2.5 text-right font-mono text-slate-400">R$ 0,00</td>
                  <td className="py-1.5 px-2.5 text-right font-mono text-slate-400">R$ 0,00</td>
                  <td className="py-1.5 px-2.5 text-right font-mono font-black text-sky-900">
                    {formatarMoeda(balancete.saldoMaquininhaPendente)}
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-900 bg-slate-50 font-black">
                <td className="py-1.5 px-2.5">Total Consolidado (Com Repasses)</td>
                <td className="py-1.5 px-2.5 text-right font-mono">
                  {formatarMoeda(balancete.receitaComandasTotal)}
                </td>
                <td className="py-1.5 px-2.5 text-right font-mono">
                  {formatarMoeda(balancete.receitasExtrasTotal)}
                </td>
                <td className="py-1.5 px-2.5 text-right font-mono text-rose-900">
                  - {formatarMoeda(totalDespesasPagas)}
                </td>
                <td className="py-1.5 px-2.5 text-right font-mono text-orange-900">
                  - {formatarMoeda(totalDevolucoes)}
                </td>
                <td className="py-1.5 px-2.5 text-right font-mono text-slate-950">
                  {formatarMoeda(balancete.saldoTotalComRepasses)}
                </td>
              </tr>
              {balancete.saldoMaquininhaPendente > 0 && (
                <tr className="border-t border-slate-300 bg-emerald-50/70 font-bold text-emerald-950">
                  <td colSpan={5} className="py-1.5 px-2.5">
                    Já Realizado nas Contas APP hoje (sem Maquininha pendente)
                  </td>
                  <td className="py-1.5 px-2.5 text-right font-mono font-black">
                    {formatarMoeda(saldoEmCaixaRealizado)}
                  </td>
                </tr>
              )}
            </tfoot>
          </table>
          <p className="text-[10px] text-slate-600 mt-1.5">
            * Nota contábil: devoluções de tickets (mesmo de compras originalmente feitas no PIX) são pagas em espécie pelo Caixa Físico.{' '}
            {balancete.saldoMaquininhaPendente > 0
              ? `Realizado nas contas APP (${formatarMoeda(saldoEmCaixaRealizado)}) + Maquininha a transferir (${formatarMoeda(balancete.saldoMaquininhaPendente)}) - contas a pagar (${formatarMoeda(totalDespesasPendentes)}) = Lucro Líquido (${formatarMoeda(lucroLiquidoCompetencia)}).`
              : `Saldo realizado (${formatarMoeda(saldoEmCaixaRealizado)}) menos contas a pagar (${formatarMoeda(totalDespesasPendentes)}) = Lucro Líquido (${formatarMoeda(lucroLiquidoCompetencia)}).`}
          </p>
        </div>

        {/* 3. Arrecadação por Turma */}
        <div className="mb-6 break-inside-avoid">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 mb-2 border-b border-slate-300 pb-1">
            3. Comandas Confirmadas por Turma ({comandasConfirmadas.length} comanda(s))
          </h3>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-400 text-slate-600 text-left bg-slate-100">
                <th className="py-1.5 px-2 font-bold">Turma</th>
                <th className="py-1.5 px-2 font-bold text-center">Nº Comandas</th>
                <th className="py-1.5 px-2 font-bold text-right">Dinheiro</th>
                <th className="py-1.5 px-2 font-bold text-right">Pix</th>
                <th className="py-1.5 px-2 font-bold text-right">Total (R$)</th>
                <th className="py-1.5 px-2 font-bold text-right">% Comandas</th>
              </tr>
            </thead>
            <tbody>
              {turmasCalculadas.map((t, i) => (
                <tr key={i} className="border-b border-slate-200">
                  <td className="py-1.5 px-2 font-semibold text-slate-900">{t.turma}</td>
                  <td className="py-1.5 px-2 text-center text-slate-700">{t.totalComandas}</td>
                  <td className="py-1.5 px-2 text-right text-slate-700">{formatarMoeda(t.totalDinheiro)}</td>
                  <td className="py-1.5 px-2 text-right text-slate-700">{formatarMoeda(t.totalPix)}</td>
                  <td className="py-1.5 px-2 text-right font-bold text-slate-950">{formatarMoeda(t.total)}</td>
                  <td className="py-1.5 px-2 text-right text-slate-600">{t.porcentagem.toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-900 font-black bg-slate-50">
                <td className="py-1.5 px-2">Total Comandas Confirmadas</td>
                <td className="py-1.5 px-2 text-center">{comandasConfirmadas.length}</td>
                <td className="py-1.5 px-2 text-right">{formatarMoeda(receitaComandasDinheiro)}</td>
                <td className="py-1.5 px-2 text-right">{formatarMoeda(receitaComandasPix)}</td>
                <td className="py-1.5 px-2 text-right">{formatarMoeda(balancete.receitaComandasTotal)}</td>
                <td className="py-1.5 px-2 text-right">100,0%</td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* 4. Vendas por Item */}
        <div className="mb-6 break-inside-avoid">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 mb-2 border-b border-slate-300 pb-1">
            4. Vendas por Item de Consumo (Comandas Confirmadas)
          </h3>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-400 text-slate-600 text-left bg-slate-100">
                <th className="py-1.5 px-2 font-bold">Produto / Lanche</th>
                <th className="py-1.5 px-2 font-bold text-center">Qtd Vendida</th>
                <th className="py-1.5 px-2 font-bold text-right">Valor Unitário</th>
                <th className="py-1.5 px-2 font-bold text-right">Total Apurado</th>
                <th className="py-1.5 px-2 font-bold text-right">% Itens</th>
              </tr>
            </thead>
            <tbody>
              {produtosCalculados.map((p, i) => (
                <tr key={i} className="border-b border-slate-200">
                  <td className="py-1.5 px-2 font-semibold text-slate-900">{p.nome}</td>
                  <td className="py-1.5 px-2 text-center font-bold text-slate-800">{p.quantidade} un</td>
                  <td className="py-1.5 px-2 text-right text-slate-700">{formatarMoeda(p.valorUnitario)}</td>
                  <td className="py-1.5 px-2 text-right font-bold text-slate-950">{formatarMoeda(p.valorTotal)}</td>
                  <td className="py-1.5 px-2 text-right text-slate-600">{p.porcentagem.toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 5. Receitas Extras (se houver) */}
        {receitasExtras.length > 0 && (
          <div className="mb-6 break-inside-avoid">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 mb-2 border-b border-slate-300 pb-1">
              5. Receitas Extras da Festa (Fora das Comandas)
            </h3>
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-400 text-slate-600 text-left bg-slate-100">
                  <th className="py-1.5 px-2 font-bold">Data</th>
                  <th className="py-1.5 px-2 font-bold">Descrição / Origem</th>
                  <th className="py-1.5 px-2 font-bold">Categoria</th>
                  <th className="py-1.5 px-2 font-bold text-center">Destino</th>
                  <th className="py-1.5 px-2 font-bold text-right">Valor</th>
                </tr>
              </thead>
              <tbody>
                {receitasExtras.map((r) => (
                  <tr key={r.id} className="border-b border-slate-200">
                    <td className="py-1.5 px-2 font-mono">{formatLocalDate(r.data)}</td>
                    <td className="py-1.5 px-2 font-semibold">
                      {r.descricao}
                      {r.fornecedor ? ` (${r.fornecedor})` : ''}
                    </td>
                    <td className="py-1.5 px-2">{r.categoria}</td>
                    <td className="py-1.5 px-2 text-center uppercase text-[10px] font-bold">
                      {r.formaPagamento === 'dinheiro' ? 'Caixa Físico' : 'Conta APP (PIX)'}
                    </td>
                    <td className="py-1.5 px-2 text-right font-mono font-bold">
                      {formatarMoeda(r.valor)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 6. Devoluções de Tickets (se houver) */}
        {devolucoes.length > 0 && (
          <div className="mb-6 break-inside-avoid">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 mb-2 border-b border-slate-300 pb-1">
              6. Devoluções de Tickets (Estornos em Dinheiro)
            </h3>
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-400 text-slate-600 text-left bg-slate-100">
                  <th className="py-1.5 px-2 font-bold">Data</th>
                  <th className="py-1.5 px-2 font-bold">Descrição / Solicitante</th>
                  <th className="py-1.5 px-2 font-bold text-center">Comanda Ref.</th>
                  <th className="py-1.5 px-2 font-bold text-center">Saída</th>
                  <th className="py-1.5 px-2 font-bold text-right">Valor</th>
                </tr>
              </thead>
              <tbody>
                {devolucoes.map((d) => (
                  <tr key={d.id} className="border-b border-slate-200">
                    <td className="py-1.5 px-2 font-mono">{formatLocalDate(d.data)}</td>
                    <td className="py-1.5 px-2 font-semibold">
                      {d.descricao}
                      {d.fornecedor ? ` — ${d.fornecedor}` : ''}
                    </td>
                    <td className="py-1.5 px-2 text-center font-mono text-[11px]">
                      {d.comandaCodigo
                        ? `${d.comandaCodigo}${
                            d.formaOriginalComanda ? ` (${d.formaOriginalComanda.toUpperCase()})` : ''
                          }`
                        : 'Avulso'}
                    </td>
                    <td className="py-1.5 px-2 text-center text-[10px] font-bold uppercase">Dinheiro</td>
                    <td className="py-1.5 px-2 text-right font-mono font-bold text-orange-900">
                      - {formatarMoeda(d.valor)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 7. Despesas, Materiais e Fornecedores */}
        <div className="mb-6 break-inside-avoid">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 mb-2 border-b border-slate-300 pb-1">
            7. Despesas, Materiais e Fornecedores ({despesas.length} lançamento(s))
          </h3>

          {despesas.length === 0 ? (
            <p className="text-xs text-slate-500 italic py-2">
              Nenhuma despesa ou pagamento de fornecedor registrado até o momento.
            </p>
          ) : (
            <>
              {despesasPorCategoria.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3">
                  {despesasPorCategoria.map((cat) => (
                    <div key={cat.categoria} className="border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50 text-[11px]">
                      <div className="flex justify-between font-bold text-slate-800">
                        <span>{cat.categoria}</span>
                        <span className="font-mono">{formatarMoeda(cat.total)}</span>
                      </div>
                      <span className="text-[10px] text-slate-500">
                        {cat.qtd} item(ns) • {cat.porcentagem.toFixed(1)}%
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-400 text-slate-600 text-left bg-slate-100">
                    <th className="py-1.5 px-2 font-bold">Data</th>
                    <th className="py-1.5 px-2 font-bold">Descrição / Categoria</th>
                    <th className="py-1.5 px-2 font-bold">Fornecedor / Reembolso</th>
                    <th className="py-1.5 px-2 font-bold text-center">Origem</th>
                    <th className="py-1.5 px-2 font-bold text-center">Status</th>
                    <th className="py-1.5 px-2 font-bold text-right">Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {despesas.map((d) => (
                    <tr key={d.id} className="border-b border-slate-200">
                      <td className="py-1.5 px-2 font-mono">{formatLocalDate(d.data)}</td>
                      <td className="py-1.5 px-2">
                        <span className="font-semibold text-slate-900 block">{d.descricao}</span>
                        <span className="text-[10px] text-slate-500">{d.categoria}</span>
                      </td>
                      <td className="py-1.5 px-2 text-slate-700">
                        {d.fornecedor || '-'}
                        {d.isReembolso && d.beneficiarioReembolso && (
                          <span className="block text-[10px] font-bold text-indigo-800">
                            Reembolso: {d.beneficiarioReembolso}
                          </span>
                        )}
                      </td>
                      <td className="py-1.5 px-2 text-center text-[10px] font-bold uppercase">
                        {d.formaPagamento === 'dinheiro' ? 'Dinheiro' : 'PIX APP'}
                      </td>
                      <td className="py-1.5 px-2 text-center text-[10px] font-bold uppercase">
                        {d.status === 'pendente' ? 'A Pagar' : 'Pago'}
                      </td>
                      <td className="py-1.5 px-2 text-right font-mono font-bold text-rose-900">
                        {formatarMoeda(d.valor)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-900 font-black bg-slate-50">
                    <td colSpan={5} className="py-1.5 px-2">
                      Total de Despesas (Pagas: {formatarMoeda(totalDespesasPagas)} • A Pagar: {formatarMoeda(totalDespesasPendentes)})
                    </td>
                    <td className="py-1.5 px-2 text-right font-mono">{formatarMoeda(totalDespesas)}</td>
                  </tr>
                </tfoot>
              </table>
            </>
          )}
        </div>

        {/* Nota de Comandas Pendentes/Recusadas */}
        {(comandasPendentes.length > 0 || comandasRecusadas.length > 0) && (
          <div className="mb-6 border border-amber-300 bg-amber-50/70 rounded-xl p-3 text-[11px] text-amber-950 break-inside-avoid">
            <strong>Observação de Conferência:</strong> existem{' '}
            <strong>{comandasPendentes.length}</strong> comanda(s) pendente(s) de comprovação/aprovação (totalizando{' '}
            <strong>{formatarMoeda(valorPendentes)}</strong>) e{' '}
            <strong>{comandasRecusadas.length}</strong> comanda(s) recusada(s) que{' '}
            <strong>não foram somadas</strong> na receita oficial acima.
          </div>
        )}

        {/* Termo e Assinaturas */}
        <div className="pt-5 border-t-2 border-slate-900 text-xs break-inside-avoid">
          <p className="text-slate-600 text-[11px] leading-relaxed mb-8">
            Declaramos para os devidos fins de prestação de contas que os valores acima expressos correspondem
            fielmente às receitas apuradas, devoluções efetuadas em dinheiro e despesas pagas/a pagar para o evento festivo Natal Luz do CE Pedro Rizzi, estando a conciliação entre conta bancária da APP e caixa físico devidamente conferida.
          </p>

          <div className="grid grid-cols-3 gap-6 text-center text-[10px] text-slate-600">
            <div>
              <div className="border-t border-slate-400 pt-2 font-bold text-slate-900">
                Tesouraria da APP
              </div>
              <span>Responsável Financeiro</span>
            </div>
            <div>
              <div className="border-t border-slate-400 pt-2 font-bold text-slate-900">
                Direção Escolar
              </div>
              <span>CE Pedro Rizzi</span>
            </div>
            <div>
              <div className="border-t border-slate-400 pt-2 font-bold text-slate-900">
                Conselho Fiscal / APP
              </div>
              <span>Visto e Conferência</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
