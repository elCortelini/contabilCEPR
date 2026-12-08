export const MESES_PT_BR = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
] as const;

const UNIDADES = [
  '',
  'um',
  'dois',
  'três',
  'quatro',
  'cinco',
  'seis',
  'sete',
  'oito',
  'nove',
];

const ESPECIAIS = [
  'dez',
  'onze',
  'doze',
  'treze',
  'quatorze',
  'quinze',
  'dezesseis',
  'dezessete',
  'dezoito',
  'dezenove',
];

const DEZENAS = [
  '',
  '',
  'vinte',
  'trinta',
  'quarenta',
  'cinquenta',
  'sessenta',
  'setenta',
  'oitenta',
  'noventa',
];

const CENTENAS = [
  '',
  'cento',
  'duzentos',
  'trezentos',
  'quatrocentos',
  'quinhentos',
  'seiscentos',
  'setecentos',
  'oitocentos',
  'novecentos',
];

function centenaPorExtenso(n: number): string {
  if (n === 0) return '';
  if (n === 100) return 'cem';

  const c = Math.floor(n / 100);
  const resto = n % 100;
  const partes: string[] = [];

  if (c > 0) {
    partes.push(CENTENAS[c]);
  }

  if (resto >= 10 && resto <= 19) {
    partes.push(ESPECIAIS[resto - 10]);
  } else {
    const d = Math.floor(resto / 10);
    const u = resto % 10;
    if (d > 0) partes.push(DEZENAS[d]);
    if (u > 0) partes.push(UNIDADES[u]);
  }

  return partes.join(' e ');
}

/**
 * Converte um inteiro não negativo (0 a 999.999.999) para português por extenso.
 */
export function inteiroPorExtenso(n: number): string {
  const num = Math.floor(Math.abs(n));
  if (!Number.isFinite(num) || num === 0) return 'zero';

  if (num > 999_999_999) {
    return String(num);
  }

  const milhoes = Math.floor(num / 1_000_000);
  const restoMilhoes = num % 1_000_000;
  const milhares = Math.floor(restoMilhoes / 1000);
  const unidades = restoMilhoes % 1000;

  let resultado = '';

  if (milhoes > 0) {
    resultado = milhoes === 1 ? 'um milhão' : `${centenaPorExtenso(milhoes)} milhões`;
    if (restoMilhoes > 0) {
      const usaE =
        restoMilhoes < 100 ||
        (restoMilhoes < 1000 && restoMilhoes % 100 === 0) ||
        restoMilhoes % 1000 === 0;
      resultado += usaE ? ' e ' : ' ';
    }
  }

  if (milhares > 0) {
    resultado += milhares === 1 ? 'mil' : `${centenaPorExtenso(milhares)} mil`;
    if (unidades > 0) {
      const usaE = unidades < 100 || unidades % 100 === 0;
      resultado += usaE ? ' e ' : ' ';
    }
  }

  if (unidades > 0) {
    resultado += centenaPorExtenso(unidades);
  }

  return resultado;
}

/**
 * Converte um valor monetário em reais para português por extenso.
 */
export function valorPorExtenso(valor: number): string {
  const totalCentavos = Math.round(Math.abs(valor || 0) * 100);
  if (totalCentavos === 0) return 'zero reais';

  const reais = Math.floor(totalCentavos / 100);
  const centavos = totalCentavos % 100;
  const partes: string[] = [];

  if (reais > 0) {
    const sufixoReais =
      reais >= 1_000_000 && reais % 1_000_000 === 0
        ? 'de reais'
        : reais === 1
        ? 'real'
        : 'reais';
    partes.push(`${inteiroPorExtenso(reais)} ${sufixoReais}`);
  }

  if (centavos > 0) {
    const sufixoCentavos = centavos === 1 ? 'centavo' : 'centavos';
    partes.push(`${inteiroPorExtenso(centavos)} ${sufixoCentavos}`);
  }

  return partes.join(' e ');
}

/**
 * Formata um valor numérico como moeda brasileira (ex: "R$ 1.146,77").
 */
export function formatarMoedaBRL(valor: number): string {
  const num = Number.isFinite(valor) ? valor : 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
    .format(num)
    .replace(/\u00A0/g, ' ');
}

/**
 * Converte uma data ISO (YYYY-MM-DD) para abertura formal de ata em português.
 * Ex: "2026-05-20" -> "Aos vinte dias do mês de maio do ano de dois mil e vinte e seis".
 */
export function dataReuniaoPorExtenso(isoDate: string): string {
  const clean = String(isoDate || '').slice(0, 10);
  const match = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  let ano: number;
  let mesIdx: number;
  let dia: number;

  if (match) {
    ano = Number(match[1]);
    mesIdx = Number(match[2]) - 1;
    dia = Number(match[3]);
  } else {
    const hoje = new Date();
    ano = hoje.getFullYear();
    mesIdx = hoje.getMonth();
    dia = hoje.getDate();
  }

  const mesNome = MESES_PT_BR[mesIdx] || MESES_PT_BR[0];
  const anoExtenso = inteiroPorExtenso(ano);

  if (dia === 1) {
    return `Ao primeiro dia do mês de ${mesNome} do ano de ${anoExtenso}`;
  }
  return `Aos ${inteiroPorExtenso(dia)} dias do mês de ${mesNome} do ano de ${anoExtenso}`;
}

/**
 * Converte "YYYY-MM" para mês e ano por extenso.
 */
export function mesReferenciaPorExtenso(ym: string): {
  mesNome: string;
  anoExtenso: string;
  completo: string;
  tituloMesAno: string;
} {
  const match = String(ym || '').match(/^(\d{4})-(\d{2})/);
  const ano = match ? Number(match[1]) : new Date().getFullYear();
  const mesIdx = match ? Math.max(0, Math.min(11, Number(match[2]) - 1)) : new Date().getMonth();

  const mesNome = MESES_PT_BR[mesIdx] || MESES_PT_BR[0];
  const anoExtenso = inteiroPorExtenso(ano);
  const mesCapitalizado = mesNome.charAt(0).toUpperCase() + mesNome.slice(1);

  return {
    mesNome,
    anoExtenso,
    completo: `${mesNome} de ${anoExtenso}`,
    tituloMesAno: `${mesCapitalizado} de ${ano}`,
  };
}
