import {
  AlignmentType,
  Document,
  Packer,
  Paragraph,
  TextRun,
  convertMillimetersToTwip,
} from 'docx';
import {
  dataReuniaoPorExtenso,
  formatarMoedaBRL,
  mesReferenciaPorExtenso,
  valorPorExtenso,
} from './extensoPtBr';
import { getTodayLocalDate } from './formatters';

export interface AtaConfig {
  mesReferencia: string;
  dataReuniao: string;
  tipoAssembleia: 'ordinária' | 'extraordinária';
  localReuniao: string;
  administradoraNome: string;
  cargoAdministradora: string;
  tituloInstituicao: string;
  modoSaidas: 'detalhado_limpo' | 'consolidado_categoria';
  incluirResumoCarteiras: boolean;
  ignorarAjustes: boolean;
  ignorarTrocasPix: boolean;
  assuntosExtras: string;
}

export interface ResumoCarteiraAta {
  id: string | number;
  nome: string;
  entradas: number;
  saidas: number;
  resultado: number;
}

export interface ResumoMensalAta {
  mesReferencia: string;
  totalEntradas: number;
  qtdEntradas: number;
  totalSaidas: number;
  qtdSaidas: number;
  totalCantina: number;
  qtdCantina: number;
  totalDiversos: number;
  qtdDiversos: number;
  resultadoLiquido: number;
  carteiras: ResumoCarteiraAta[];
}

export interface AtaConstruida {
  resumo: ResumoMensalAta;
  titulo: string;
  paragrafos: string[];
}

export const DEFAULT_ATA_CONFIG: Omit<AtaConfig, 'mesReferencia'> = {
  dataReuniao: getTodayLocalDate(),
  tipoAssembleia: 'ordinária',
  localReuniao: 'na sala de administração do Centro Educacional Pedro Rizzi',
  administradoraNome: 'Gabriela Eckstein Mello',
  cargoAdministradora: 'A Administradora Escolar',
  tituloInstituicao: 'APP DO CENTRO EDUCACIONAL PEDRO RIZZI',
  modoSaidas: 'detalhado_limpo',
  incluirResumoCarteiras: false,
  ignorarAjustes: true,
  ignorarTrocasPix: false,
  assuntosExtras: '',
};

const CANTINA_REGEX =
  /\bcantina\b|pizza|past[eé]is|pastel|cachorro[\s-]?quente|salgadinho|refrigerante|\brefri\b/i;

const TROCA_PIX_REGEX = /troca\s*(por|de)\s*pix/i;

function roundCents(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
}

function limparDescricao(desc: string | null | undefined, fallback: string): string {
  const limpa = String(desc || '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[.;,:\s]+$/, '');
  return limpa || fallback;
}

function juntarListaPtBr(itens: string[]): string {
  if (itens.length === 0) return '';
  if (itens.length === 1) return itens[0];
  if (itens.length === 2) return `${itens[0]} e ${itens[1]}`;
  return `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1]}`;
}

export function isSaidaCantina(saida: any): boolean {
  const categoriaNome = String(saida?.categoriaNome || '').toLowerCase();
  const descricao = String(saida?.descricao || '');
  if (saida?.eventoOrigem || /\bnatal\s*luz\b|\bfechamento\s+de\s+evento\b/i.test(descricao)) {
    return false;
  }
  return categoriaNome.includes('cantina') || CANTINA_REGEX.test(descricao);
}

/**
 * Extrai a lista de meses disponíveis (YYYY-MM) com contagem de lançamentos.
 */
export function listarMesesDisponiveis(
  entradas: any[],
  saidas: any[],
): Array<{ mes: string; qtdEntradas: number; qtdSaidas: number }> {
  const mapa = new Map<string, { mes: string; qtdEntradas: number; qtdSaidas: number }>();

  for (const e of entradas || []) {
    const mes = String(e?.data || '').slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(mes)) continue;
    const item = mapa.get(mes) || { mes, qtdEntradas: 0, qtdSaidas: 0 };
    item.qtdEntradas += 1;
    mapa.set(mes, item);
  }

  for (const s of saidas || []) {
    const mes = String(s?.data || '').slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(mes)) continue;
    const item = mapa.get(mes) || { mes, qtdEntradas: 0, qtdSaidas: 0 };
    item.qtdSaidas += 1;
    mapa.set(mes, item);
  }

  return Array.from(mapa.values()).sort((a, b) => b.mes.localeCompare(a.mes));
}

/**
 * Calcula o resumo mensal e gera os parágrafos da Ata no padrão simples e limpo do CEPR.
 */
export function construirAtaMensal(
  entradas: any[],
  saidas: any[],
  carteiras: any[],
  categorias: any[],
  config: AtaConfig,
): AtaConstruida {
  const categoriasMap = new Map<string, string>();
  for (const cat of categorias || []) {
    if (cat?.id !== undefined && cat?.nome) {
      categoriasMap.set(String(cat.id), String(cat.nome));
    }
  }

  const filtrarItem = (item: any): boolean => {
    const mes = String(item?.data || '').slice(0, 7);
    if (mes !== config.mesReferencia) return false;
    if (config.ignorarAjustes && Boolean(item?.isAjuste)) return false;
    if (config.ignorarTrocasPix && TROCA_PIX_REGEX.test(String(item?.descricao || ''))) {
      return false;
    }
    return true;
  };

  const entradasMes = (entradas || []).filter(filtrarItem);
  const saidasMes = (saidas || [])
    .filter(filtrarItem)
    .map((s: any) => ({
      ...s,
      categoriaNome:
        s.categoriaNome ||
        (s.categoriaId !== null && s.categoriaId !== undefined
          ? categoriasMap.get(String(s.categoriaId))
          : undefined) ||
        '',
    }))
    .sort((a: any, b: any) => {
      const da = String(a?.data || '').slice(0, 10);
      const db = String(b?.data || '').slice(0, 10);
      if (da !== db) return da.localeCompare(db);
      return Number(a?.id || 0) - Number(b?.id || 0);
    });

  const totalEntradas = roundCents(
    entradasMes.reduce((acc, e) => acc + roundCents(e?.valor), 0),
  );
  const totalSaidas = roundCents(
    saidasMes.reduce((acc, s) => acc + roundCents(s?.valor), 0),
  );

  const saidasCantina = saidasMes.filter(isSaidaCantina);
  const saidasDiversas = saidasMes.filter((s) => !isSaidaCantina(s));

  const totalCantina = roundCents(
    saidasCantina.reduce((acc, s) => acc + roundCents(s?.valor), 0),
  );
  const totalDiversos = roundCents(
    saidasDiversas.reduce((acc, s) => acc + roundCents(s?.valor), 0),
  );

  // Resumo por carteira no mês selecionado
  const resumoCarteiras: ResumoCarteiraAta[] = (carteiras || []).map((c: any) => {
    const cid = String(c.id);
    const ent = roundCents(
      entradasMes
        .filter((e) => String(e.carteiraId) === cid)
        .reduce((acc, e) => acc + roundCents(e?.valor), 0),
    );
    const sai = roundCents(
      saidasMes
        .filter((s) => String(s.carteiraId) === cid)
        .reduce((acc, s) => acc + roundCents(s?.valor), 0),
    );
    return {
      id: c.id,
      nome: String(c.nome || 'Carteira'),
      entradas: ent,
      saidas: sai,
      resultado: roundCents(ent - sai),
    };
  });

  const resumo: ResumoMensalAta = {
    mesReferencia: config.mesReferencia,
    totalEntradas,
    qtdEntradas: entradasMes.length,
    totalSaidas,
    qtdSaidas: saidasMes.length,
    totalCantina,
    qtdCantina: saidasCantina.length,
    totalDiversos,
    qtdDiversos: saidasDiversas.length,
    resultadoLiquido: roundCents(totalEntradas - totalSaidas),
    carteiras: resumoCarteiras,
  };

  const ref = mesReferenciaPorExtenso(config.mesReferencia);
  const titulo = `ATA DA REUNIÃO ${config.tipoAssembleia.toUpperCase()} DA ${config.tituloInstituicao.trim().toUpperCase()}`;

  const paragrafos: string[] = [];

  // 1. Abertura
  paragrafos.push(
    `${dataReuniaoPorExtenso(config.dataReuniao)}, ${config.localReuniao.trim()}, reuniu-se a Associação de Pais e Professores em assembleia ${config.tipoAssembleia}, com quórum da maioria absoluta dos associados, para deliberar sobre a prestação de contas referente ao mês de ${ref.completo}, bem como outros assuntos pertinentes.`,
  );

  // 2. Início da reunião
  paragrafos.push(
    `${config.cargoAdministradora.trim()} ${config.administradoraNome.trim()} deu início à reunião cumprimentando os presentes e agradecendo a participação de todos. Na sequência, foi apresentada a prestação de contas dos recursos e movimentações financeiras da APP durante o mês de ${ref.mesNome}.`,
  );

  // 3. Entradas do mês
  if (totalEntradas > 0) {
    const complementoSaidas =
      totalSaidas > 0
        ? 'Também foram apresentadas as saídas referentes às despesas do período.'
        : 'No período referido não foram registradas saídas (despesas).';
    paragrafos.push(
      `Foram registradas entradas provenientes da cantina, contribuições e demais arrecadações da APP, totalizando ${formatarMoedaBRL(totalEntradas)} (${valorPorExtenso(totalEntradas)}). ${complementoSaidas}`,
    );
  } else {
    const complementoSaidas =
      totalSaidas > 0
        ? 'Foram apresentadas as saídas referentes às despesas do período.'
        : 'Também não foram registradas saídas (despesas) no mês.';
    paragrafos.push(
      `No período referido não foram registradas entradas (receitas). ${complementoSaidas}`,
    );
  }

  // 4. Gastos com a cantina
  if (totalCantina > 0) {
    const descricoesUnicas: string[] = [];
    const vistas = new Set<string>();
    for (const s of saidasCantina) {
      const d = limparDescricao(s?.descricao, '');
      if (d && !vistas.has(d.toLowerCase())) {
        vistas.add(d.toLowerCase());
        descricoesUnicas.push(d);
      }
    }
    const resumoDescCantina =
      descricoesUnicas.length > 0
        ? juntarListaPtBr(descricoesUnicas)
        : 'compra de insumos e itens para a cantina';

    paragrafos.push(
      `Os gastos com a cantina totalizaram ${formatarMoedaBRL(totalCantina)} (${valorPorExtenso(totalCantina)}), referentes a ${resumoDescCantina}.`,
    );
  }

  // 5. Gastos diversos da escola
  if (totalDiversos > 0) {
    paragrafos.push(
      `Também foram apresentados gastos diversos da escola, totalizando ${formatarMoedaBRL(totalDiversos)} (${valorPorExtenso(totalDiversos)}), distribuídos da seguinte forma:`,
    );

    if (config.modoSaidas === 'consolidado_categoria') {
      const porCategoria = new Map<string, { nome: string; total: number; qtd: number }>();
      for (const s of saidasDiversas) {
        const nomeCat = String(s.categoriaNome || '').trim() || 'Despesas diversas da escola';
        const atual = porCategoria.get(nomeCat) || { nome: nomeCat, total: 0, qtd: 0 };
        atual.total = roundCents(atual.total + roundCents(s?.valor));
        atual.qtd += 1;
        porCategoria.set(nomeCat, atual);
      }
      const grupos = Array.from(porCategoria.values());
      grupos.forEach((g, idx) => {
        const pontuacao = idx === grupos.length - 1 ? '.' : ';';
        const sufixoQtd = g.qtd === 1 ? '1 lançamento' : `${g.qtd} lançamentos`;
        paragrafos.push(
          `${formatarMoedaBRL(g.total)} referentes a ${g.nome} (${sufixoQtd})${pontuacao}`,
        );
      });
    } else {
      saidasDiversas.forEach((s, idx) => {
        const pontuacao = idx === saidasDiversas.length - 1 ? '.' : ';';
        const fallback = String(s.categoriaNome || '').trim() || 'despesa diversa da escola';
        const desc = limparDescricao(s?.descricao, fallback);
        const valorItem = roundCents(s?.valor);
        paragrafos.push(`${formatarMoedaBRL(valorItem)} referentes a ${desc}${pontuacao}`);
      });
    }
  }

  // 6. Resumo opcional por carteira
  if (config.incluirResumoCarteiras && resumoCarteiras.length > 0) {
    const detalhesCarteiras = resumoCarteiras.map(
      (c) =>
        `${c.nome} (entradas de ${formatarMoedaBRL(c.entradas)}, saídas de ${formatarMoedaBRL(c.saidas)} e resultado mensal de ${formatarMoedaBRL(c.resultado)})`,
    );
    const resultadoStr = `${formatarMoedaBRL(resumo.resultadoLiquido)} (${valorPorExtenso(resumo.resultadoLiquido)})`;
    const sinal = resumo.resultadoLiquido < 0 ? 'negativo de ' : '';
    paragrafos.push(
      `No consolidado do mês, o resultado líquido apurado foi ${sinal}${resultadoStr}, distribuído por carteira da seguinte forma: ${juntarListaPtBr(detalhesCarteiras)}.`,
    );
  }

  // 7. Assuntos extras (opcional)
  const linhasExtras = String(config.assuntosExtras || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  for (const linha of linhasExtras) {
    paragrafos.push(linha);
  }

  // 8. Encerramento
  paragrafos.push(
    `Nada mais havendo a tratar, a reunião foi encerrada, e eu, ${config.administradoraNome.trim()}, lavrei a presente ata que, após lida e aprovada, segue assinada pelos presentes.`,
  );

  return {
    resumo,
    titulo,
    paragrafos,
  };
}

/**
 * Gera um arquivo .docx limpo (A4, Arial 11pt, texto justificado e espaço para assinaturas).
 */
export async function gerarBlobDocxAta(
  titulo: string,
  textoCorpo: string,
): Promise<Blob> {
  const linhas = textoCorpo
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const paragrafosDocx: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 280, line: 276 },
      children: [
        new TextRun({
          text: titulo.trim().toUpperCase(),
          bold: true,
          font: 'Arial',
          size: 24,
          color: '111111',
        }),
      ],
    }),
  ];

  linhas.forEach((linha, idx) => {
    const ehItemLista = /^R\$\s/.test(linha);
    const proximoEhItemLista = idx + 1 < linhas.length && /^R\$\s/.test(linhas[idx + 1]);
    const espacoDepois = ehItemLista && proximoEhItemLista ? 60 : 120;

    paragrafosDocx.push(
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        spacing: {
          after: espacoDepois,
          line: 276,
        },
        children: [
          new TextRun({
            text: linha,
            font: 'Arial',
            size: 22,
            color: '111111',
          }),
        ],
      }),
    );
  });

  // Espaço em branco ao final para assinaturas manuais (igual ao modelo)
  paragrafosDocx.push(
    new Paragraph({
      spacing: { before: 480 },
      children: [new TextRun({ text: '', font: 'Arial', size: 22 })],
    }),
  );

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: convertMillimetersToTwip(210),
              height: convertMillimetersToTwip(297),
            },
            margin: {
              top: convertMillimetersToTwip(25),
              bottom: convertMillimetersToTwip(25),
              left: convertMillimetersToTwip(25),
              right: convertMillimetersToTwip(25),
            },
          },
        },
        children: paragrafosDocx,
      },
    ],
  });

  return await Packer.toBlob(doc);
}

/**
 * Dispara o download do arquivo .docx no navegador.
 */
export function baixarDocx(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
