import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer } from 'lucide-react';

export interface ItemProducaoCozinha {
  id: string;
  nome: string;
  icone?: string;
  quantidade: number;
  isExtra?: boolean;
}

interface CozinhaPrintModalProps {
  itens: ItemProducaoCozinha[];
  totalComandas?: number;
  onClose: () => void;
}

export const CozinhaPrintModal: React.FC<CozinhaPrintModalProps> = ({
  itens,
  totalComandas,
  onClose,
}) => {
  const [processando, setProcessando] = useState(false);

  useEffect(() => {
    const previousTitle = document.title;
    document.body.classList.add('printing-portal-active');
    document.title = 'Demanda_Producao_Cozinha_Natal_Luz_2026';

    return () => {
      document.body.classList.remove('printing-portal-active');
      document.title = previousTitle;
    };
  }, []);

  const totalUnidades = useMemo(
    () => itens.reduce((acc, item) => acc + (Number(item.quantidade) || 0), 0),
    [itens]
  );

  const dataEmissao = useMemo(
    () =>
      new Date().toLocaleString('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
      }),
    []
  );

  const handleImprimir = () => {
    setProcessando(true);
    setTimeout(() => {
      window.print();
      setProcessando(false);
    }, 100);
  };

  return createPortal(
    <div className="print-portal-root fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-sm flex flex-col items-center justify-start p-2 sm:p-6 print:p-0 print:bg-white print:static print:block print:overflow-visible">
      {/* Barra de Controle Superior (Oculta na Impressão) */}
      <div className="no-print bg-slate-900 border border-slate-700/80 rounded-2xl p-4 sm:p-5 shadow-2xl w-full max-w-5xl mb-4 text-slate-100 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
            <Printer className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-extrabold text-base sm:text-lg text-white">
              Relatório de Produção da Cozinha • Natal Luz CEPR
            </h2>
            <p className="text-xs text-slate-400">
              <strong className="text-emerald-400">{itens.length}</strong> item(ns) do cardápio •{' '}
              <strong className="text-amber-300">{totalUnidades}</strong> porções / unidades no total
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 w-full md:w-auto">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-400 hover:text-white hover:bg-slate-800 transition border border-transparent cursor-pointer"
          >
            Fechar
          </button>

          <button
            type="button"
            disabled={processando || itens.length === 0}
            onClick={handleImprimir}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-green-500 hover:from-emerald-500 hover:to-green-400 text-white text-xs font-black tracking-wide flex items-center gap-2 shadow-lg shadow-emerald-950 transition active:scale-95 cursor-pointer disabled:opacity-50"
          >
            <Printer className="w-4 h-4" />
            <span>{processando ? 'Preparando...' : 'Confirmar & Imprimir (PDF)'}</span>
          </button>
        </div>
      </div>

      {/* ÁREA DE IMPRESSÃO: Ordem de Produção da Cozinha */}
      <div
        id="relatorio-impressao-area"
        className="w-full max-w-5xl space-y-6 print:space-y-0 print:max-w-none print:w-full print:m-0 print:p-0 print:block"
      >
        <div className="bg-white text-slate-900 rounded-2xl p-6 sm:p-8 shadow-2xl border border-slate-300 print:border-none print:shadow-none print:p-4 print:rounded-none page-break-comandas mb-6 print:mb-0">
          {/* Topo do Relatório */}
          <div className="border-b-2 border-slate-900 pb-2 mb-2 flex justify-between items-end gap-4">
            <div>
              <h1 className="text-xl font-black uppercase text-slate-950 tracking-tight">
                CE PEDRO RIZZI • NATAL LUZ 2026
              </h1>
              <h2 className="text-xs sm:text-sm font-bold text-emerald-800 uppercase tracking-wider">
                ORDEM DE PRODUÇÃO DA COZINHA • CONTROLE OPERACIONAL
              </h2>
            </div>
            <div className="text-right">
              <span className="text-sm font-bold text-slate-800 block">
                Volume Total: <strong className="text-slate-950 text-base">{totalUnidades} un.</strong>
              </span>
              {typeof totalComandas === 'number' && (
                <span className="text-xs text-slate-600 font-medium block">
                  Comandas contabilizadas: <strong className="text-slate-950">{totalComandas}</strong>
                </span>
              )}
              <span className="text-[11px] text-slate-500 font-medium block">
                Emitido em {dataEmissao}
              </span>
            </div>
          </div>

          {/* Subtítulo / Instrução Operacional */}
          <p className="text-xs text-slate-600 mb-3 italic">
            Equipe da Cozinha, utilize a lista abaixo para conferir e registrar as quantidades totais a produzir para o evento.
          </p>

          {/* Tabela de Produção */}
          <div className="border border-slate-300 rounded-lg overflow-hidden print:overflow-visible print:rounded-none">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-300 text-slate-700 font-bold uppercase text-[10px] tracking-wider">
                  <th className="p-2.5 w-12 text-center">#</th>
                  <th className="p-2.5">ITEM DO CARDÁPIO</th>
                  <th className="p-2.5 w-44 text-center">QUANTIDADE A PRODUZIR</th>
                  <th className="p-2.5 w-28 text-center">% DO TOTAL</th>
                  <th className="p-2.5 w-52 text-center">CONFERÊNCIA / PREPARADO</th>
                </tr>
              </thead>
              <tbody>
                {itens.map((item, i) => {
                  const qtd = Number(item.quantidade) || 0;
                  const pct = totalUnidades > 0 ? ((qtd / totalUnidades) * 100).toFixed(1).replace('.', ',') : '0,0';
                  return (
                    <tr
                      key={`${item.id}-${i}`}
                      className={`border-b border-slate-200 break-inside-avoid ${
                        i % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'
                      }`}
                    >
                      <td className="p-2.5 font-mono font-bold text-slate-600 text-center align-middle">
                        {String(i + 1).padStart(2, '0')}
                      </td>
                      <td className="p-2.5 font-bold text-slate-950 align-middle">
                        <span className="mr-1.5">{item.icone || '🍽️'}</span>
                        <span className="uppercase">{item.nome}</span>
                        {item.isExtra && (
                          <span className="ml-2 inline-block px-1.5 py-0.5 rounded border border-amber-300 bg-amber-50 text-amber-900 text-[10px] font-bold">
                            EXTRA
                          </span>
                        )}
                      </td>
                      <td className="p-2.5 text-center font-mono font-black text-base text-slate-950 align-middle">
                        {qtd} <span className="text-[10px] font-bold uppercase text-slate-500">un.</span>
                      </td>
                      <td className="p-2.5 text-center font-mono font-semibold text-slate-700 align-middle">
                        {pct}%
                      </td>
                      <td className="p-2.5 border-l border-slate-200 align-middle">
                        <div className="flex items-center gap-2">
                          <span className="inline-block w-4 h-4 border border-slate-500 rounded-sm shrink-0"></span>
                          <div className="h-4 border-b border-dotted border-slate-400 w-full"></div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-slate-100/90 font-bold text-xs border-t border-slate-300">
                  <td colSpan={2} className="p-2.5 text-right uppercase text-[10px] text-slate-700 font-bold">
                    TOTAL GERAL DE PRODUÇÃO:
                  </td>
                  <td className="p-2.5 text-center font-mono font-black text-base text-slate-950">
                    {totalUnidades} <span className="text-[10px] font-bold uppercase text-slate-600">itens</span>
                  </td>
                  <td className="p-2.5 text-center font-mono font-bold text-slate-700">100%</td>
                  <td className="p-2.5 border-l border-slate-200"></td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Rodapé Operacional de Assinaturas */}
          <div className="grid grid-cols-2 gap-8 mt-8 pt-4">
            <div className="text-center">
              <div className="border-b border-slate-500 h-6 mb-1"></div>
              <span className="text-[11px] font-bold uppercase text-slate-700">
                Responsável pela Cozinha
              </span>
            </div>
            <div className="text-center">
              <div className="border-b border-slate-500 h-6 mb-1"></div>
              <span className="text-[11px] font-bold uppercase text-slate-700">
                Conferência / Coordenação
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
