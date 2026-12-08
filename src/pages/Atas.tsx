import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Download,
  Edit3,
  Eye,
  FileText,
  Printer,
  RotateCcw,
  ScrollText,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { api } from '../services/api';
import {
  AtaConfig,
  DEFAULT_ATA_CONFIG,
  baixarDocx,
  construirAtaMensal,
  gerarBlobDocxAta,
  listarMesesDisponiveis,
} from '../utils/ataGenerator';
import { formatarMoedaBRL, mesReferenciaPorExtenso } from '../utils/extensoPtBr';
import { getTodayLocalDate } from '../utils/formatters';

export const Atas: React.FC = () => {
  const [entradas, setEntradas] = useState<any[]>([]);
  const [saidas, setSaidas] = useState<any[]>([]);
  const [carteiras, setCarteiras] = useState<any[]>([]);
  const [categorias, setCategorias] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [mesReferencia, setMesReferencia] = useState(() =>
    getTodayLocalDate().slice(0, 7),
  );
  const [config, setConfig] = useState<Omit<AtaConfig, 'mesReferencia'>>(
    DEFAULT_ATA_CONFIG,
  );

  const [modoVisualizacao, setModoVisualizacao] = useState<'folha' | 'editar'>('folha');
  const [textoEditado, setTextoEditado] = useState('');
  const [editadoManualmente, setEditadoManualmente] = useState(false);
  const [gerandoDocx, setGerandoDocx] = useState(false);

  useEffect(() => {
    let ativo = true;
    const carregar = async () => {
      try {
        const [ent, sai, cart, cat] = await Promise.all([
          api.getEntradas(),
          api.getSaidas(),
          api.getCarteiras(),
          api.getCategorias(),
        ]);
        if (!ativo) return;

        const entList = Array.isArray(ent) ? ent : [];
        const saiList = Array.isArray(sai) ? sai : [];
        setEntradas(entList);
        setSaidas(saiList);
        setCarteiras(Array.isArray(cart) ? cart : []);
        setCategorias(Array.isArray(cat) ? cat : []);

        const meses = listarMesesDisponiveis(entList, saiList);
        if (meses.length > 0) {
          setMesReferencia(meses[0].mes);
        }
      } finally {
        if (ativo) setLoading(false);
      }
    };
    carregar();
    return () => {
      ativo = false;
    };
  }, []);

  const mesesDisponiveis = useMemo(
    () => listarMesesDisponiveis(entradas, saidas),
    [entradas, saidas],
  );

  const ataConstruida = useMemo(
    () =>
      construirAtaMensal(entradas, saidas, carteiras, categorias, {
        ...config,
        mesReferencia,
      }),
    [entradas, saidas, carteiras, categorias, config, mesReferencia],
  );

  const textoAutomatico = useMemo(
    () => ataConstruida.paragrafos.join('\n\n'),
    [ataConstruida.paragrafos],
  );

  // Ao trocar o mês de referência, sempre reseta edições manuais para evitar exportar números antigos
  const handleSelectMes = (novoMes: string) => {
    if (!novoMes) return;
    setMesReferencia(novoMes);
    setEditadoManualmente(false);
  };

  useEffect(() => {
    if (!editadoManualmente) {
      setTextoEditado(textoAutomatico);
    }
  }, [textoAutomatico, editadoManualmente]);

  const handleRestaurarAutomatico = () => {
    setEditadoManualmente(false);
    setTextoEditado(textoAutomatico);
  };

  const handleDownloadDocx = async () => {
    setGerandoDocx(true);
    try {
      const corpo = editadoManualmente ? textoEditado : textoAutomatico;
      const blob = await gerarBlobDocxAta(ataConstruida.titulo, corpo);
      baixarDocx(blob, `Ata_APP_CEPR_${mesReferencia}.docx`);
    } finally {
      setGerandoDocx(false);
    }
  };

  const handlePrint = () => {
    if (modoVisualizacao === 'editar') {
      setModoVisualizacao('folha');
      setTimeout(() => window.print(), 100);
    } else {
      window.print();
    }
  };

  const paragrafosExibicao = useMemo(
    () =>
      (editadoManualmente ? textoEditado : textoAutomatico)
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean),
    [editadoManualmente, textoEditado, textoAutomatico],
  );

  const { resumo } = ataConstruida;
  const infoMes = mesReferenciaPorExtenso(mesReferencia);

  return (
    <div className="p-4 sm:p-6 space-y-6">
      {/* Cabeçalho Principal */}
      <div className="no-print glass-card p-5 sm:p-6 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2.5">
            <ScrollText className="w-5 h-5 text-indigo-600" />
            Atas Mensais da APP
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Geração automática em Word editável (.docx) no modelo limpo do CEPR, a partir das entradas e saídas do mês
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadDocx}
          disabled={loading || gerandoDocx}
          className="flex items-center justify-center gap-2.5 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold text-sm shadow-lg shadow-indigo-600/25 transition cursor-pointer min-h-[48px]"
        >
          <Download className="w-4 h-4" />
          <span>{gerandoDocx ? 'Gerando Word...' : 'Baixar Ata (.docx)'}</span>
        </button>
      </div>

      {/* Passo 1: Seleção do Mês de Referência e Resumo */}
      <div className="no-print glass-card p-5 sm:p-6 rounded-2xl space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
              Passo 1 de 3
            </span>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2 mt-0.5">
              <Calendar className="w-4 h-4 text-indigo-600" />
              Escolha o mês de referência da ata
            </h3>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {mesesDisponiveis.length > 0 && (
              <select
                value={
                  mesesDisponiveis.some((m) => m.mes === mesReferencia)
                    ? mesReferencia
                    : ''
                }
                onChange={(e) => handleSelectMes(e.target.value)}
                aria-label="Meses com lançamentos"
                className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="" disabled>
                  Meses com lançamentos...
                </option>
                {mesesDisponiveis.map((m) => {
                  const rotulo = mesReferenciaPorExtenso(m.mes).tituloMesAno;
                  return (
                    <option key={m.mes} value={m.mes}>
                      {rotulo} — {m.qtdEntradas} entrada(s) • {m.qtdSaidas} saída(s)
                    </option>
                  );
                })}
              </select>
            )}

            <input
              type="month"
              value={mesReferencia}
              onChange={(e) => handleSelectMes(e.target.value)}
              aria-label="Selecionar qualquer mês e ano"
              className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* 4 KPIs do Mês Selecionado */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
              <span>Entradas ({infoMes.tituloMesAno})</span>
              <TrendingUp className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-xl font-black text-emerald-700 mt-1">
              {formatarMoedaBRL(resumo.totalEntradas)}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {resumo.qtdEntradas} lançamento(s) de receita
            </p>
          </div>

          <div className="p-4 rounded-xl bg-rose-50/70 border border-rose-200">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
              <span>Saídas do Mês</span>
              <TrendingDown className="w-4 h-4 text-rose-600" />
            </div>
            <p className="text-xl font-black text-rose-700 mt-1">
              {formatarMoedaBRL(resumo.totalSaidas)}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Cantina: {formatarMoedaBRL(resumo.totalCantina)} • Diversos:{' '}
              {formatarMoedaBRL(resumo.totalDiversos)}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
              <span>Resultado do Mês</span>
              <Wallet className="w-4 h-4 text-indigo-600" />
            </div>
            <p
              className={`text-xl font-black mt-1 ${
                resumo.resultadoLiquido >= 0 ? 'text-indigo-700' : 'text-rose-700'
              }`}
            >
              {formatarMoedaBRL(resumo.resultadoLiquido)}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Diferença entre entradas e saídas
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
              <span>Lançamentos na Ata</span>
              <FileText className="w-4 h-4 text-slate-600" />
            </div>
            <p className="text-xl font-black text-slate-800 mt-1">
              {resumo.qtdEntradas + resumo.qtdSaidas}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {resumo.qtdCantina} cantina • {resumo.qtdDiversos} diversos
            </p>
          </div>
        </div>
      </div>

      {/* Passo 2 (Configuração) & Passo 3 (Prévia A4 / Edição) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Coluna Esquerda: Dados da Reunião */}
        <div className="no-print xl:col-span-5 glass-card p-5 sm:p-6 rounded-2xl space-y-5">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
              Passo 2 de 3
            </span>
            <h3 className="text-base font-bold text-slate-900 mt-0.5">
              Dados da Reunião & Opções
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">Data da Reunião</span>
              <input
                type="date"
                value={config.dataReuniao}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, dataReuniao: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">Tipo de Assembleia</span>
              <select
                value={config.tipoAssembleia}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    tipoAssembleia: e.target.value as 'ordinária' | 'extraordinária',
                  }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="ordinária">Ordinária</option>
                <option value="extraordinária">Extraordinária</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">Cargo / Abertura</span>
              <input
                type="text"
                value={config.cargoAdministradora}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, cargoAdministradora: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">
                Administradora / Relatora
              </span>
              <input
                type="text"
                value={config.administradoraNome}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, administradoraNome: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700">Local da Reunião</span>
            <input
              type="text"
              value={config.localReuniao}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, localReuniao: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700">
              Apresentação das Saídas Diversas
            </span>
            <select
              value={config.modoSaidas}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  modoSaidas: e.target.value as 'detalhado_limpo' | 'consolidado_categoria',
                }))
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="detalhado_limpo">
                Lista limpa como o modelo (R$ X,XX referentes a ...;)
              </option>
              <option value="consolidado_categoria">
                Consolidado por categoria (ata mais curta)
              </option>
            </select>
          </label>

          <div className="space-y-2.5 pt-1 border-t border-slate-200">
            <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={config.incluirResumoCarteiras}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    incluirResumoCarteiras: e.target.checked,
                  }))
                }
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Incluir parágrafo de resumo por carteira (BB APP / Caixa Físico)</span>
            </label>

            <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={config.ignorarAjustes}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, ignorarAjustes: e.target.checked }))
                }
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Ignorar lançamentos de ajuste de saldo</span>
            </label>

            <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={config.ignorarTrocasPix}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, ignorarTrocasPix: e.target.checked }))
                }
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Ignorar movimentações internas &quot;Troca por pix&quot;</span>
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700">
              Assuntos extras / ações especiais (opcional)
            </span>
            <textarea
              rows={3}
              value={config.assuntosExtras}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, assuntosExtras: e.target.value }))
              }
              placeholder="Ex: Também foi apresentada a prestação de contas referente à ação..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-y"
            />
          </label>
        </div>

        {/* Coluna Direita: Prévia da Ata e Exportação */}
        <div className="xl:col-span-7 space-y-4">
          <div className="no-print glass-card p-4 rounded-2xl flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                Passo 3 de 3
              </span>
              <h3 className="text-sm font-bold text-slate-900">
                Prévia da Ata {editadoManualmente ? '(Editada manualmente)' : '(Automática)'}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setModoVisualizacao('folha')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    modoVisualizacao === 'folha'
                      ? 'bg-white text-indigo-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  Visualizar Folha
                </button>
                <button
                  type="button"
                  onClick={() => setModoVisualizacao('editar')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    modoVisualizacao === 'editar'
                      ? 'bg-white text-indigo-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Editar Texto
                </button>
              </div>

              {editadoManualmente && (
                <button
                  type="button"
                  onClick={handleRestaurarAutomatico}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-semibold transition cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restaurar automático
                </button>
              )}

              <button
                type="button"
                onClick={handlePrint}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold transition cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Imprimir / PDF
              </button>
            </div>
          </div>

          {modoVisualizacao === 'editar' ? (
            <div className="glass-card p-5 rounded-2xl space-y-3">
              <p className="text-xs text-slate-500">
                Edite o texto livremente abaixo. O título centralizado será incluído automaticamente no arquivo Word (.docx).
              </p>
              <textarea
                rows={22}
                value={textoEditado}
                onChange={(e) => {
                  setTextoEditado(e.target.value);
                  setEditadoManualmente(true);
                }}
                className="w-full p-4 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm leading-relaxed font-sans focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          ) : (
            <div
              id="relatorio-impressao-area"
              className="bg-white text-slate-900 rounded-2xl shadow-xl border border-slate-300 p-8 sm:p-12 print:shadow-none print:border-none print:rounded-none print:p-8 min-h-[760px] flex flex-col justify-between"
              style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
            >
              <div className="space-y-3 text-[13.5px] leading-[1.55] text-slate-900">
                <h1 className="text-center font-bold uppercase tracking-wide text-[14.5px] mb-6 text-slate-950">
                  {ataConstruida.titulo}
                </h1>

                {paragrafosExibicao.map((paragrafo, idx) => {
                  const ehLinhaItem = /^R\$\s/.test(paragrafo);
                  return (
                    <p
                      key={idx}
                      className={`text-justify ${ehLinhaItem ? '!mt-1.5' : ''}`}
                    >
                      {paragrafo}
                    </p>
                  );
                })}
              </div>

              {/* Espaço em branco ao final para assinaturas manuais dos presentes */}
              <div className="pt-20 pb-6 print:pt-24">
                <p className="no-print text-[11px] text-slate-400 text-center italic">
                  (Espaço reservado para assinaturas manuais dos presentes após impressão)
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
