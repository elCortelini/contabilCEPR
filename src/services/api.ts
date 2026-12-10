import initialData from '../../dados_financeiros_completos.json';
import { firebaseApi } from './firebaseApi';
import { MOCK_COMANDAS_NATAL } from '../data/mockComandasNatal';
import {
  BalanceteNatalCalculado,
  EVENTO_NATAL_LUZ_ID,
  EVENTO_NATAL_LUZ_NOME,
  FechamentoEvento,
  MovimentacaoNatal,
  StatusRepasseNatal,
  arredondarMoeda,
  normalizarProdutoNatal,
  normalizarItensComanda
} from '../utils/natalFinanceiro';

const IS_STATIC = typeof window !== 'undefined' && !window.location.host.includes('localhost:3000') && !window.location.host.includes('localhost:5000');

function getStorage(key: string, defaultVal: any) {
  try {
    const item = localStorage.getItem(`cepr_${key}`);
    return item ? JSON.parse(item) : defaultVal;
  } catch {
    return defaultVal;
  }
}

function setStorage(key: string, val: any) {
  try {
    localStorage.setItem(`cepr_${key}`, JSON.stringify(val));
  } catch (e) {
    console.error(e);
  }
}

// Seed initial static storage if static and not seeded
if (IS_STATIC && typeof window !== 'undefined' && !localStorage.getItem('cepr_users')) {
  setStorage('users', initialData.tabelas.users.map((u: any) => ({ ...u, status: 'approved' })));
  setStorage('carteiras', initialData.tabelas.carteiras);

  const seededEntradas = (initialData.tabelas.entradas || []).map((e: any, idx: number) => ({
    ...e,
    turno: e.turno || (idx % 2 === 0 ? 'Matutino' : 'Vespertino')
  }));
  setStorage('entradas', seededEntradas);
  setStorage('saidas', initialData.tabelas.saidas);
  setStorage('fornecedores', []);
  setStorage('produtos', []);
  setStorage('categorias', [
    { id: 1, nome: 'Vendas Cantina', tipo: 'entrada', cor: '#10b981' },
    { id: 2, nome: 'Mensalidades Escolares', tipo: 'entrada', cor: '#6366f1' },
    { id: 3, nome: 'Eventos & Festas', tipo: 'entrada', cor: '#f59e0b' },
    { id: 4, nome: 'Taxas de Matrícula', tipo: 'entrada', cor: '#06b6d4' },
    { id: 5, nome: 'Insumos Cantina', tipo: 'saida', cor: '#f43f5e' },
    { id: 6, nome: 'Material Didático', tipo: 'saida', cor: '#ec4899' },
    { id: 7, nome: 'Manutenção & Obras', tipo: 'saida', cor: '#ef4444' },
    { id: 8, nome: 'Alimentação & Bebidas', tipo: 'saida', cor: '#f97316' },
  ]);
  setStorage('turmas', [
    { id: 1, nome: '6º Ano A', anoLetivo: '2026', turno: 'Matutino' },
    { id: 2, nome: '7º Ano B', anoLetivo: '2026', turno: 'Vespertino' }
  ]);
  setStorage('alunos', [
    { id: 1, nome: 'Beatriz Cortelini', turmaId: 1, turmaNome: '6º Ano A', responsavel: 'Elevi Cortelini', contato: '(47) 99911-2233', status: 'ativo' },
    { id: 2, nome: 'Arthur Silva', turmaId: 1, turmaNome: '6º Ano A', responsavel: 'Roberto Silva', contato: '(47) 99944-5566', status: 'ativo' },
  ]);
  setStorage('mensalidades', [
    { id: 1, alunoId: 1, alunoNome: 'Beatriz Cortelini', responsavel: 'Elevi Cortelini', turmaNome: '6º Ano A', mesReferencia: '2026-08', valor: 450, vencimento: '2026-08-10', status: 'pago' },
    { id: 2, alunoId: 2, alunoNome: 'Arthur Silva', responsavel: 'Roberto Silva', turmaNome: '6º Ano A', mesReferencia: '2026-08', valor: 450, vencimento: '2026-08-10', status: 'pendente' },
  ]);
}

// Attempt Firebase seed if configured
if (firebaseApi.isConfigured()) {
  firebaseApi.seedIfEmpty();
}

export const api = {
  async getDashboard() {
    if (firebaseApi.isConfigured()) {
      const carteiras = (await firebaseApi.getCollection('carteiras')) as any[];
      const entradas = (await firebaseApi.getCollection('entradas')) as any[];
      const saidas = (await firebaseApi.getCollection('saidas')) as any[];
      const fornecedores = (await firebaseApi.getCollection('fornecedores')) as any[];
      const produtos = (await firebaseApi.getCollection('produtos')) as any[];
      const ajustes = (await firebaseApi.getCollection('ajustesSaldo')) as any[];

      const distribuicaoCarteiras = carteiras.map((c: any) => {
        const sumEnt = entradas.filter((e: any) => Number(e.carteiraId) === Number(c.id)).reduce((acc: number, e: any) => acc + (parseFloat(e.valor) || 0), 0);
        const sumSai = saidas.filter((s: any) => Number(s.carteiraId) === Number(c.id)).reduce((acc: number, s: any) => acc + (parseFloat(s.valor) || 0), 0);
        const saldoCalc = sumEnt - sumSai;
        const ajustePendente = ajustes.find((a: any) => Number(a.carteiraId) === Number(c.id) && a.status === 'pendente');
        return {
          id: c.id,
          nome: c.nome,
          saldo: saldoCalc,
          tipo: c.tipo,
          saldoReal: ajustePendente ? ajustePendente.saldoApurado : null,
          despesasALancar: ajustePendente ? Math.max(0, saldoCalc - (ajustePendente.saldoApurado || 0)) : 0
        };
      });

      const saldoTotal = distribuicaoCarteiras.reduce((acc: number, c: any) => acc + c.saldo, 0);
      const totalEntradas = entradas.reduce((acc: number, e: any) => acc + (parseFloat(e.valor) || 0), 0);
      const totalSaidas = saidas.reduce((acc: number, s: any) => acc + (parseFloat(s.valor) || 0), 0);
      const pendenteFornecedores = fornecedores.reduce((acc: number, f: any) => acc + (parseFloat(f.saldoPendente) || 0), 0);

      const mesesMap = new Map<string, { mes: string; entradas: number; saidas: number; liquido: number; qtdEntradas: number; qtdSaidas: number }>();
      entradas.forEach((e: any) => {
        const mes = e.data ? e.data.substring(0, 7) : '';
        if (!mes) return;
        const curr = mesesMap.get(mes) || { mes, entradas: 0, saidas: 0, liquido: 0, qtdEntradas: 0, qtdSaidas: 0 };
        curr.entradas += parseFloat(e.valor) || 0;
        curr.qtdEntradas = (curr.qtdEntradas || 0) + 1;
        curr.liquido = curr.entradas - curr.saidas;
        mesesMap.set(mes, curr);
      });

      saidas.forEach((s: any) => {
        const mes = s.data ? s.data.substring(0, 7) : '';
        if (!mes) return;
        const curr = mesesMap.get(mes) || { mes, entradas: 0, saidas: 0, liquido: 0, qtdEntradas: 0, qtdSaidas: 0 };
        curr.saidas += parseFloat(s.valor) || 0;
        curr.qtdSaidas = (curr.qtdSaidas || 0) + 1;
        curr.liquido = curr.entradas - curr.saidas;
        mesesMap.set(mes, curr);
      });

      const fluxoCaixa = Array.from(mesesMap.values()).sort((a, b) => a.mes.localeCompare(b.mes));

      const carteirasMap = new Map();
      carteiras.forEach((c: any) => {
        carteirasMap.set(Number(c.id), c.nome);
        carteirasMap.set(String(c.id), c.nome);
      });
      const eRecentes = entradas.map((e: any) => ({
        ...e,
        tipo: 'entrada',
        forma: e.formaRecebimento,
        turno: e.turno || 'Matutino',
        carteiraNome: carteirasMap.get(Number(e.carteiraId)) || carteirasMap.get(String(e.carteiraId)) || 'CAIXA FÍSICO'
      }));
      const sRecentes = saidas.map((s: any) => ({
        ...s,
        tipo: 'saida',
        forma: s.formaPagamento,
        turno: 'Geral',
        carteiraNome: carteirasMap.get(Number(s.carteiraId)) || carteirasMap.get(String(s.carteiraId)) || 'CAIXA FÍSICO'
      }));
      const ultimasMovimentacoes = [...eRecentes, ...sRecentes]
        .sort((a: any, b: any) => new Date(b.data).getTime() - new Date(a.data).getTime())
        .slice(0, 10);

      const produtosEstoqueBaixo = produtos.filter((p: any) => parseInt(p.quantidade || 0) <= 5);
      const fornecedoresPendentes = fornecedores.filter((f: any) => parseFloat(f.saldoPendente || 0) > 0);

      return {
        saldoTotal,
        totalEntradas,
        totalSaidas,
        pendenteFornecedores,
        fluxoCaixa,
        distribuicaoCarteiras,
        ultimasMovimentacoes,
        alertas: { produtosEstoqueBaixo, fornecedoresPendentes }
      };
    }

    if (!IS_STATIC) {
      const res = await fetch('/api/dashboard');
      if (res.ok) return res.json();
    }
    const carteiras = getStorage('carteiras', initialData.tabelas.carteiras);
    const entradas = getStorage('entradas', initialData.tabelas.entradas);
    const saidas = getStorage('saidas', initialData.tabelas.saidas);
    const fornecedores = getStorage('fornecedores', []);
    const produtos = getStorage('produtos', []);
    const ajustes = getStorage('ajustesSaldo', initialData.tabelas.ajustesSaldo || []);

    const distribuicaoCarteiras = carteiras.map((c: any) => {
      const sumEnt = entradas.filter((e: any) => Number(e.carteiraId) === Number(c.id)).reduce((acc: number, e: any) => acc + (parseFloat(e.valor) || 0), 0);
      const sumSai = saidas.filter((s: any) => Number(s.carteiraId) === Number(c.id)).reduce((acc: number, s: any) => acc + (parseFloat(s.valor) || 0), 0);
      const saldoCalc = sumEnt - sumSai;
      const ajustePendente = ajustes.find((a: any) => Number(a.carteiraId) === Number(c.id) && a.status === 'pendente');
      return {
        id: c.id,
        nome: c.nome,
        saldo: saldoCalc,
        tipo: c.tipo,
        saldoReal: ajustePendente ? ajustePendente.saldoApurado : null,
        despesasALancar: ajustePendente ? Math.max(0, saldoCalc - (ajustePendente.saldoApurado || 0)) : 0
      };
    });

    const saldoTotal = distribuicaoCarteiras.reduce((acc: number, c: any) => acc + c.saldo, 0);
    const totalEntradas = entradas.reduce((acc: number, e: any) => acc + (parseFloat(e.valor) || 0), 0);
    const totalSaidas = saidas.reduce((acc: number, s: any) => acc + (parseFloat(s.valor) || 0), 0);
    const pendenteFornecedores = fornecedores.reduce((acc: number, f: any) => acc + (parseFloat(f.saldoPendente) || 0), 0);

    const mesesMap = new Map<string, { mes: string; entradas: number; saidas: number; liquido: number; qtdEntradas: number; qtdSaidas: number }>();
    entradas.forEach((e: any) => {
      const mes = e.data ? e.data.substring(0, 7) : '';
      if (!mes) return;
      const curr = mesesMap.get(mes) || { mes, entradas: 0, saidas: 0, liquido: 0, qtdEntradas: 0, qtdSaidas: 0 };
      curr.entradas += parseFloat(e.valor) || 0;
      curr.qtdEntradas = (curr.qtdEntradas || 0) + 1;
      curr.liquido = curr.entradas - curr.saidas;
      mesesMap.set(mes, curr);
    });

    saidas.forEach((s: any) => {
      const mes = s.data ? s.data.substring(0, 7) : '';
      if (!mes) return;
      const curr = mesesMap.get(mes) || { mes, entradas: 0, saidas: 0, liquido: 0, qtdEntradas: 0, qtdSaidas: 0 };
      curr.saidas += parseFloat(s.valor) || 0;
      curr.qtdSaidas = (curr.qtdSaidas || 0) + 1;
      curr.liquido = curr.entradas - curr.saidas;
      mesesMap.set(mes, curr);
    });

    const fluxoCaixa = Array.from(mesesMap.values()).sort((a, b) => a.mes.localeCompare(b.mes));

    const carteirasMap = new Map();
    carteiras.forEach((c: any) => {
      carteirasMap.set(Number(c.id), c.nome);
      carteirasMap.set(String(c.id), c.nome);
    });
    const eRecentes = entradas.map((e: any) => ({
      ...e,
      tipo: 'entrada',
      forma: e.formaRecebimento,
      turno: e.turno || 'Matutino',
      carteiraNome: carteirasMap.get(Number(e.carteiraId)) || carteirasMap.get(String(e.carteiraId)) || 'CAIXA FÍSICO'
    }));
    const sRecentes = saidas.map((s: any) => ({
      ...s,
      tipo: 'saida',
      forma: s.formaPagamento,
      turno: 'Geral',
      carteiraNome: carteirasMap.get(Number(s.carteiraId)) || carteirasMap.get(String(s.carteiraId)) || 'CAIXA FÍSICO'
    }));
    const ultimasMovimentacoes = [...eRecentes, ...sRecentes]
      .sort((a: any, b: any) => new Date(b.data).getTime() - new Date(a.data).getTime())
      .slice(0, 10);

    const produtosEstoqueBaixo = produtos.filter((p: any) => parseInt(p.quantidade || 0) <= 5);
    const fornecedoresPendentes = fornecedores.filter((f: any) => parseFloat(f.saldoPendente || 0) > 0);

    return { 
      saldoTotal, 
      totalEntradas, 
      totalSaidas, 
      pendenteFornecedores, 
      fluxoCaixa, 
      distribuicaoCarteiras, 
      ultimasMovimentacoes,
      alertas: { produtosEstoqueBaixo, fornecedoresPendentes }
    };
  },

  async getComparativoTurnos(inicio?: string, fim?: string) {
    if (firebaseApi.isConfigured()) {
      const entradas = (await firebaseApi.getCollection('entradas')) as any[];
      const filtered = entradas.filter((e: any) => {
        const itemDate = e.data ? e.data.substring(0, 10) : '';
        const matchesInicio = !inicio || itemDate >= inicio;
        const matchesFim = !fim || itemDate <= fim;
        return matchesInicio && matchesFim;
      });

      const result = {
        matutino: { total: 0, qtd: 0 },
        vespertino: { total: 0, qtd: 0 },
        noturno: { total: 0, qtd: 0 },
      };

      for (const e of filtered) {
        const t = (e.turno || 'Matutino').toLowerCase();
        if (t.includes('vespert')) {
          result.vespertino.total += parseFloat(e.valor) || 0;
          result.vespertino.qtd += 1;
        } else if (t.includes('noturn')) {
          result.noturno.total += parseFloat(e.valor) || 0;
          result.noturno.qtd += 1;
        } else {
          result.matutino.total += parseFloat(e.valor) || 0;
          result.matutino.qtd += 1;
        }
      }
      return result;
    }

    if (!IS_STATIC) {
      let url = '/api/relatorios/comparativo-turnos';
      const params = new URLSearchParams();
      if (inicio) params.append('inicio', inicio);
      if (fim) params.append('fim', fim);
      if (params.toString()) url += `?${params.toString()}`;
      const res = await fetch(url);
      if (res.ok) return res.json();
    }
    const entradas = getStorage('entradas', []);
    const filtered = entradas.filter((e: any) => {
      const itemDate = e.data ? e.data.substring(0, 10) : '';
      const matchesInicio = !inicio || itemDate >= inicio;
      const matchesFim = !fim || itemDate <= fim;
      return matchesInicio && matchesFim;
    });

    const result = {
      matutino: { total: 0, qtd: 0 },
      vespertino: { total: 0, qtd: 0 },
      noturno: { total: 0, qtd: 0 },
    };

    for (const e of filtered) {
      const t = (e.turno || 'Matutino').toLowerCase();
      if (t.includes('vespert')) {
        result.vespertino.total += parseFloat(e.valor) || 0;
        result.vespertino.qtd += 1;
      } else if (t.includes('noturn')) {
        result.noturno.total += parseFloat(e.valor) || 0;
        result.noturno.qtd += 1;
      } else {
        result.matutino.total += parseFloat(e.valor) || 0;
        result.matutino.qtd += 1;
      }
    }
    return result;
  },

  async getCategorias() {
    if (firebaseApi.isConfigured()) {
      return await firebaseApi.getCollection('categorias');
    }
    if (!IS_STATIC) {
      const res = await fetch('/api/categorias');
      if (res.ok) return res.json();
    }
    return getStorage('categorias', []);
  },

  async createCategoria(data: any) {
    const newC = { ...data, id: Date.now() };
    if (firebaseApi.isConfigured()) {
      await firebaseApi.setDocument('categorias', newC.id, newC);
      return newC;
    }
    if (!IS_STATIC) {
      const res = await fetch('/api/categorias', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      return res.json();
    }
    const cats = getStorage('categorias', []);
    cats.push(newC);
    setStorage('categorias', cats);
  },

  async deleteCategoria(id: number) {
    if (firebaseApi.isConfigured()) {
      await firebaseApi.deleteDocument('categorias', id);
      return;
    }
    if (!IS_STATIC) {
      await fetch(`/api/categorias/${id}`, { method: 'DELETE' });
      return;
    }
    const cats = getStorage('categorias', []).filter((c: any) => c.id !== id);
    setStorage('categorias', cats);
  },

  async getTurmas() {
    if (firebaseApi.isConfigured()) {
      return await firebaseApi.getCollection('turmas');
    }
    if (!IS_STATIC) {
      const res = await fetch('/api/turmas');
      if (res.ok) return res.json();
    }
    return getStorage('turmas', []);
  },

  async createTurma(data: any) {
    const newT = { ...data, id: Date.now() };
    if (firebaseApi.isConfigured()) {
      await firebaseApi.setDocument('turmas', newT.id, newT);
      return newT;
    }
    if (!IS_STATIC) {
      const res = await fetch('/api/turmas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      return res.json();
    }
    const turmas = getStorage('turmas', []);
    turmas.push(newT);
    setStorage('turmas', turmas);
  },

  async getAlunos() {
    if (firebaseApi.isConfigured()) {
      return await firebaseApi.getCollection('alunos');
    }
    if (!IS_STATIC) {
      const res = await fetch('/api/alunos');
      if (res.ok) return res.json();
    }
    return getStorage('alunos', []);
  },

  async createAluno(data: any) {
    const turmas = (await this.getTurmas()) as any[];
    const turmasMap = new Map(turmas.map((t: any) => [Number(t.id), t.nome]));
    const newA = { ...data, id: Date.now(), turmaId: parseInt(data.turmaId), turmaNome: turmasMap.get(parseInt(data.turmaId)) || 'Sem Turma', status: 'ativo' };

    if (firebaseApi.isConfigured()) {
      await firebaseApi.setDocument('alunos', newA.id, newA);
      return newA;
    }
    if (!IS_STATIC) {
      const res = await fetch('/api/alunos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      return res.json();
    }
    const alunos = getStorage('alunos', []);
    alunos.push(newA);
    setStorage('alunos', alunos);
  },

  async getMensalidades() {
    if (firebaseApi.isConfigured()) {
      return await firebaseApi.getCollection('mensalidades');
    }
    if (!IS_STATIC) {
      const res = await fetch('/api/mensalidades');
      if (res.ok) return res.json();
    }
    return getStorage('mensalidades', []);
  },

  async createMensalidade(data: any) {
    const alunos = (await this.getAlunos()) as any[];
    const aluno = alunos.find((a: any) => Number(a.id) === parseInt(data.alunoId));
    const newM = {
      ...data,
      id: Date.now(),
      alunoId: parseInt(data.alunoId),
      alunoNome: aluno ? aluno.nome : 'Aluno',
      responsavel: aluno ? aluno.responsavel : '',
      turmaNome: aluno ? aluno.turmaNome : '',
      valor: parseFloat(data.valor),
      status: 'pendente'
    };

    if (firebaseApi.isConfigured()) {
      await firebaseApi.setDocument('mensalidades', newM.id, newM);
      return newM;
    }
    if (!IS_STATIC) {
      const res = await fetch('/api/mensalidades', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      return res.json();
    }
    const mensalidades = getStorage('mensalidades', []);
    mensalidades.unshift(newM);
    setStorage('mensalidades', mensalidades);
  },

  async payMensalidade(id: number, carteiraId: number, formaRecebimento: string) {
    const mensalidades = (await this.getMensalidades()) as any[];
    const mens = mensalidades.find((m: any) => Number(m.id) === id);
    if (!mens) return;

    mens.status = 'pago';

    if (firebaseApi.isConfigured()) {
      await firebaseApi.updateDocument('mensalidades', id, { status: 'pago' });
      await this.createEntrada({
        carteiraId,
        valor: mens.valor,
        descricao: `Mensalidade ${mens.mesReferencia} - Aluno: ${mens.alunoNome}`,
        formaRecebimento: formaRecebimento || 'pix',
        turno: 'Matutino',
        data: new Date().toISOString().split('T')[0]
      });
      return;
    }

    if (!IS_STATIC) {
      await fetch(`/api/mensalidades/${id}/pagar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ carteiraId, formaRecebimento }),
      });
      return;
    }

    setStorage('mensalidades', mensalidades);
    await this.createEntrada({
      carteiraId,
      valor: mens.valor,
      descricao: `Mensalidade ${mens.mesReferencia} - Aluno: ${mens.alunoNome}`,
      formaRecebimento: formaRecebimento || 'pix',
      turno: 'Matutino',
      data: new Date().toISOString().split('T')[0]
    });
  },

  async getUsers() {
    if (firebaseApi.isConfigured()) {
      return await firebaseApi.getCollection('users');
    }
    if (!IS_STATIC) {
      const res = await fetch('/api/users');
      if (res.ok) return res.json();
    }
    return getStorage('users', initialData.tabelas.users.map((u: any) => ({ ...u, status: 'approved' })));
  },

  async approveUser(id: number) {
    if (firebaseApi.isConfigured()) {
      await firebaseApi.updateDocument('users', id, { status: 'approved' });
      return;
    }
    if (!IS_STATIC) {
      await fetch(`/api/users/${id}/approve`, { method: 'PUT' });
      return;
    }
    const users = getStorage('users', []);
    const updated = users.map((u: any) => (u.id === id ? { ...u, status: 'approved' } : u));
    setStorage('users', updated);
  },

  async blockUser(id: number) {
    if (firebaseApi.isConfigured()) {
      await firebaseApi.updateDocument('users', id, { status: 'blocked' });
      return;
    }
    if (!IS_STATIC) {
      await fetch(`/api/users/${id}/block`, { method: 'PUT' });
      return;
    }
    const users = getStorage('users', []);
    const updated = users.map((u: any) => (u.id === id ? { ...u, status: 'blocked' } : u));
    setStorage('users', updated);
  },

  async updateUserRole(id: number, role: string) {
    if (firebaseApi.isConfigured()) {
      await firebaseApi.updateDocument('users', id, { role });
      return;
    }
    if (!IS_STATIC) {
      await fetch(`/api/users/${id}/role`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });
      return;
    }
    const users = getStorage('users', []);
    const updated = users.map((u: any) => (u.id === id ? { ...u, role } : u));
    setStorage('users', updated);
  },

  async login(email: string, name?: string) {
    if (firebaseApi.isConfigured()) {
      const users = (await firebaseApi.getCollection('users')) as any[];
      let user = users.find((u: any) => u.email?.toLowerCase() === email.toLowerCase());

      if (!user) {
        user = {
          id: Date.now(),
          openId: Math.random().toString(36).substring(2, 10),
          name: name || email.split('@')[0],
          email,
          loginMethod: 'google',
          role: 'user',
          status: 'pending',
          createdAt: new Date().toISOString(),
        };
        await firebaseApi.setDocument('users', user.id, user);
      }
      return user;
    }

    if (!IS_STATIC) {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name }),
      });
      if (res.ok) return res.json();
    }

    const users = getStorage('users', initialData.tabelas.users.map((u: any) => ({ ...u, status: 'approved' })));
    let user = users.find((u: any) => u.email.toLowerCase() === email.toLowerCase());

    if (!user) {
      user = {
        id: Date.now(),
        openId: Math.random().toString(36).substring(2, 10),
        name: name || email.split('@')[0],
        email,
        loginMethod: 'google',
        role: 'user',
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      users.push(user);
      setStorage('users', users);
    }
    return user;
  },

  async getCarteiras() {
    if (firebaseApi.isConfigured()) {
      const carteiras = (await firebaseApi.getCollection('carteiras')) as any[];
      const entradas = (await firebaseApi.getCollection('entradas')) as any[];
      const saidas = (await firebaseApi.getCollection('saidas')) as any[];

      return carteiras.map((c: any) => {
        const totalEntradas = entradas.filter((e: any) => Number(e.carteiraId) === Number(c.id)).reduce((acc: number, e: any) => acc + (parseFloat(e.valor) || 0), 0);
        const totalSaidas = saidas.filter((s: any) => Number(s.carteiraId) === Number(c.id)).reduce((acc: number, s: any) => acc + (parseFloat(s.valor) || 0), 0);
        return { ...c, totalEntradas, totalSaidas, saldoAtual: totalEntradas - totalSaidas };
      });
    }

    if (!IS_STATIC) {
      const res = await fetch('/api/carteiras');
      if (res.ok) return res.json();
    }

    const carteiras = getStorage('carteiras', initialData.tabelas.carteiras);
    const entradas = getStorage('entradas', []);
    const saidas = getStorage('saidas', []);

    return carteiras.map((c: any) => {
      const totalEntradas = entradas.filter((e: any) => e.carteiraId === c.id).reduce((acc: number, e: any) => acc + (parseFloat(e.valor) || 0), 0);
      const totalSaidas = saidas.filter((s: any) => s.carteiraId === c.id).reduce((acc: number, s: any) => acc + (parseFloat(s.valor) || 0), 0);
      return { ...c, totalEntradas, totalSaidas, saldoAtual: totalEntradas - totalSaidas };
    });
  },

  async getEntradas() {
    if (firebaseApi.isConfigured()) {
      const carteiras = (await firebaseApi.getCollection('carteiras')) as any[];
      const categorias = (await firebaseApi.getCollection('categorias')) as any[];
      const entradas = (await firebaseApi.getCollection('entradas')) as any[];

      const carteirasMap = new Map();
      carteiras.forEach((c: any) => {
        carteirasMap.set(Number(c.id), c.nome);
        carteirasMap.set(String(c.id), c.nome);
      });
      const categoriasMap = new Map();
      categorias.forEach((cat: any) => {
        categoriasMap.set(Number(cat.id), cat);
        categoriasMap.set(String(cat.id), cat);
      });

      return entradas.map((e: any) => {
        let cat = categoriasMap.get(Number(e.categoriaId)) || categoriasMap.get(String(e.categoriaId));
        if (!cat && (e.descricao || '').toLowerCase().includes('cantina')) {
          cat = { nome: 'Vendas Cantina', cor: '#10b981' };
        }
        return {
          ...e,
          turno: e.turno || 'Matutino',
          carteiraNome: carteirasMap.get(Number(e.carteiraId)) || carteirasMap.get(String(e.carteiraId)) || 'CAIXA FÍSICO',
          categoriaNome: cat?.nome,
          categoriaCor: cat?.cor
        };
      });
    }

    if (!IS_STATIC) {
      const res = await fetch('/api/entradas');
      if (res.ok) return res.json();
    }
    const carteirasMap = new Map();
    (getStorage('carteiras', []) as any[]).forEach((c: any) => {
      carteirasMap.set(Number(c.id), c.nome);
      carteirasMap.set(String(c.id), c.nome);
    });
    const categoriasMap = new Map();
    (getStorage('categorias', []) as any[]).forEach((cat: any) => {
      categoriasMap.set(Number(cat.id), cat);
      categoriasMap.set(String(cat.id), cat);
    });
    const entradas = getStorage('entradas', []);
    return entradas.map((e: any) => {
      let cat = categoriasMap.get(Number(e.categoriaId)) || categoriasMap.get(String(e.categoriaId));
      if (!cat && (e.descricao || '').toLowerCase().includes('cantina')) {
        cat = { nome: 'Vendas Cantina', cor: '#10b981' };
      }
      return {
        ...e,
        turno: e.turno || 'Matutino',
        carteiraNome: carteirasMap.get(Number(e.carteiraId)) || carteirasMap.get(String(e.carteiraId)) || 'CAIXA FÍSICO',
        categoriaNome: cat?.nome,
        categoriaCor: cat?.cor
      };
    });
  },

  async createEntrada(data: any) {
    const newEntrada = {
      ...data,
      id: data.id || Date.now(),
      valor: parseFloat(data.valor),
      carteiraId: parseInt(data.carteiraId),
      categoriaId: data.categoriaId ? parseInt(data.categoriaId) : null,
      turno: data.turno || 'Matutino'
    };

    if (firebaseApi.isConfigured()) {
      await firebaseApi.setDocument('entradas', newEntrada.id, newEntrada);
      return newEntrada;
    }

    if (!IS_STATIC) {
      const res = await fetch('/api/entradas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      return res.json();
    }
    const entradas = getStorage('entradas', []);
    entradas.unshift(newEntrada);
    setStorage('entradas', entradas);
    return newEntrada;
  },

  async updateEntrada(id: number, data: any) {
    const updated = {
      ...data,
      valor: parseFloat(data.valor),
      carteiraId: parseInt(data.carteiraId),
      categoriaId: data.categoriaId ? parseInt(data.categoriaId) : null,
      turno: data.turno || 'Matutino'
    };

    if (firebaseApi.isConfigured()) {
      await firebaseApi.updateDocument('entradas', id, updated);
      return;
    }

    if (!IS_STATIC) {
      const res = await fetch(`/api/entradas/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      return res.json();
    }
    const entradas = getStorage('entradas', []);
    const list = entradas.map((e: any) => (e.id === id ? { ...e, ...updated } : e));
    setStorage('entradas', list);
  },

  async deleteEntrada(id: number) {
    if (firebaseApi.isConfigured()) {
      await firebaseApi.deleteDocument('entradas', id);
      return;
    }
    if (!IS_STATIC) {
      await fetch(`/api/entradas/${id}`, { method: 'DELETE' });
      return;
    }
    const entradas = getStorage('entradas', []).filter((e: any) => e.id !== id);
    setStorage('entradas', entradas);
  },

  async getSaidas() {
    if (firebaseApi.isConfigured()) {
      const carteiras = (await firebaseApi.getCollection('carteiras')) as any[];
      const categorias = (await firebaseApi.getCollection('categorias')) as any[];
      const saidas = (await firebaseApi.getCollection('saidas')) as any[];

      const carteirasMap = new Map();
      carteiras.forEach((c: any) => {
        carteirasMap.set(Number(c.id), c.nome);
        carteirasMap.set(String(c.id), c.nome);
      });
      const categoriasMap = new Map();
      categorias.forEach((cat: any) => {
        categoriasMap.set(Number(cat.id), cat);
        categoriasMap.set(String(cat.id), cat);
      });

      return saidas.map((s: any) => {
        const cat = categoriasMap.get(Number(s.categoriaId)) || categoriasMap.get(String(s.categoriaId));
        return {
          ...s,
          carteiraNome: carteirasMap.get(Number(s.carteiraId)) || carteirasMap.get(String(s.carteiraId)) || 'CAIXA FÍSICO',
          categoriaNome: cat?.nome,
          categoriaCor: cat?.cor
        };
      });
    }

    if (!IS_STATIC) {
      const res = await fetch('/api/saidas');
      if (res.ok) return res.json();
    }
    const carteirasMap = new Map();
    (getStorage('carteiras', []) as any[]).forEach((c: any) => {
      carteirasMap.set(Number(c.id), c.nome);
      carteirasMap.set(String(c.id), c.nome);
    });
    const categoriasMap = new Map();
    (getStorage('categorias', []) as any[]).forEach((cat: any) => {
      categoriasMap.set(Number(cat.id), cat);
      categoriasMap.set(String(cat.id), cat);
    });
    const saidas = getStorage('saidas', []);
    return saidas.map((s: any) => {
      const cat = categoriasMap.get(Number(s.categoriaId)) || categoriasMap.get(String(s.categoriaId));
      return {
        ...s,
        carteiraNome: carteirasMap.get(Number(s.carteiraId)) || carteirasMap.get(String(s.carteiraId)) || 'CAIXA FÍSICO',
        categoriaNome: cat?.nome,
        categoriaCor: cat?.cor
      };
    });
  },

  async createSaida(data: any) {
    const newSaida = {
      ...data,
      id: data.id || Date.now(),
      valor: parseFloat(data.valor),
      carteiraId: parseInt(data.carteiraId),
      categoriaId: data.categoriaId ? parseInt(data.categoriaId) : null
    };

    if (firebaseApi.isConfigured()) {
      await firebaseApi.setDocument('saidas', newSaida.id, newSaida);
      return newSaida;
    }

    if (!IS_STATIC) {
      const res = await fetch('/api/saidas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      return res.json();
    }
    const saidas = getStorage('saidas', []);
    saidas.unshift(newSaida);
    setStorage('saidas', saidas);
    return newSaida;
  },

  async updateSaida(id: number, data: any) {
    const updated = {
      ...data,
      valor: parseFloat(data.valor),
      carteiraId: parseInt(data.carteiraId),
      categoriaId: data.categoriaId ? parseInt(data.categoriaId) : null
    };

    if (firebaseApi.isConfigured()) {
      await firebaseApi.updateDocument('saidas', id, updated);
      return;
    }

    if (!IS_STATIC) {
      const res = await fetch(`/api/saidas/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      return res.json();
    }
    const saidas = getStorage('saidas', []);
    const list = saidas.map((s: any) => (s.id === id ? { ...s, ...updated } : s));
    setStorage('saidas', list);
  },

  async deleteSaida(id: number) {
    if (firebaseApi.isConfigured()) {
      await firebaseApi.deleteDocument('saidas', id);
      return;
    }
    if (!IS_STATIC) {
      await fetch(`/api/saidas/${id}`, { method: 'DELETE' });
      return;
    }
    const saidas = getStorage('saidas', []).filter((s: any) => s.id !== id);
    setStorage('saidas', saidas);
  },

  async getFornecedores() {
    if (firebaseApi.isConfigured()) {
      return await firebaseApi.getCollection('fornecedores');
    }
    if (!IS_STATIC) {
      const res = await fetch('/api/fornecedores');
      if (res.ok) return res.json();
    }
    return getStorage('fornecedores', []);
  },

  async createFornecedor(data: any) {
    const newF = { ...data, id: Date.now(), saldoPendente: parseFloat(data.saldoPendente || 0) };

    if (firebaseApi.isConfigured()) {
      await firebaseApi.setDocument('fornecedores', newF.id, newF);
      return newF;
    }

    if (!IS_STATIC) {
      const res = await fetch('/api/fornecedores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      return res.json();
    }
    const fornecedores = getStorage('fornecedores', []);
    fornecedores.push(newF);
    setStorage('fornecedores', fornecedores);
  },

  async getProdutos() {
    if (firebaseApi.isConfigured()) {
      const produtos = (await firebaseApi.getCollection('produtos')) as any[];
      return produtos.map((p: any) => {
        const qtd = parseInt(p.quantidade || 0);
        const custo = parseFloat(p.custoUnitario || 0);
        const preco = parseFloat(p.precoUnitario || 0);
        const custoTotalEstoque = qtd * custo;
        const valorTotalVenda = qtd * preco;
        const lucroBruto = valorTotalVenda - custoTotalEstoque;
        return { ...p, custoTotalEstoque, valorTotalVenda, lucroBruto };
      });
    }

    if (!IS_STATIC) {
      const res = await fetch('/api/produtos');
      if (res.ok) return res.json();
    }
    const produtos = getStorage('produtos', []);
    return produtos.map((p: any) => {
      const qtd = parseInt(p.quantidade || 0);
      const custo = parseFloat(p.custoUnitario || 0);
      const preco = parseFloat(p.precoUnitario || 0);
      const custoTotalEstoque = qtd * custo;
      const valorTotalVenda = qtd * preco;
      const lucroBruto = valorTotalVenda - custoTotalEstoque;
      return { ...p, custoTotalEstoque, valorTotalVenda, lucroBruto };
    });
  },

  async createProduto(data: any) {
    const newP = { ...data, id: Date.now() };

    if (firebaseApi.isConfigured()) {
      await firebaseApi.setDocument('produtos', newP.id, newP);
      return newP;
    }

    if (!IS_STATIC) {
      const res = await fetch('/api/produtos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      return res.json();
    }
    const produtos = getStorage('produtos', []);
    produtos.push(newP);
    setStorage('produtos', produtos);
  },

  async deleteCarteira(id: number) {
    if (firebaseApi.isConfigured()) {
      await firebaseApi.deleteDocument('carteiras', id);
      return;
    }
    const carteiras = getStorage('carteiras', []).filter((c: any) => c.id !== id);
    setStorage('carteiras', carteiras);
  },

  async transferirSaldo(data: {
    carteiraOrigemId: number;
    carteiraOrigemNome: string;
    carteiraDestinoId: number;
    carteiraDestinoNome: string;
    valor: number;
    observacao?: string;
  }) {
    const hoje = new Date().toISOString().split('T')[0];
    const descSaida = `Transferência para ${data.carteiraDestinoNome}${data.observacao ? ' — ' + data.observacao : ''}`;
    const descEntrada = `Transferência de ${data.carteiraOrigemNome}${data.observacao ? ' — ' + data.observacao : ''}`;
    await this.createSaida({
      carteiraId: data.carteiraOrigemId,
      valor: data.valor,
      descricao: descSaida,
      formaPagamento: 'transferencia',
      data: hoje,
      categoriaId: null,
    });
    await this.createEntrada({
      carteiraId: data.carteiraDestinoId,
      valor: data.valor,
      descricao: descEntrada,
      formaRecebimento: 'transferencia',
      turno: 'Geral',
      data: hoje,
      categoriaId: null,
    });
  },

  async getAjustesSaldo() {
    if (firebaseApi.isConfigured()) {
      return await firebaseApi.getCollection('ajustesSaldo');
    }
    return getStorage('ajustesSaldo', []);
  },

  async saveAjusteSaldo(data: {
    carteiraId: number;
    carteiraNome: string;
    saldoCalculado: number;
    saldoApurado: number;
    diferenca: number;
    observacao: string;
    criadoPor?: string;
  }) {
    const newAjuste = {
      ...data,
      id: Date.now(),
      data: new Date().toISOString().split('T')[0],
      criadoEm: new Date().toISOString(),
      status: 'pendente',
    };
    if (firebaseApi.isConfigured()) {
      await firebaseApi.setDocument('ajustesSaldo', newAjuste.id, newAjuste);
      return newAjuste;
    }
    const ajustes = getStorage('ajustesSaldo', []);
    ajustes.unshift(newAjuste);
    setStorage('ajustesSaldo', ajustes);
    return newAjuste;
  },

  async resolverAjusteSaldo(id: number) {
    if (firebaseApi.isConfigured()) {
      await firebaseApi.updateDocument('ajustesSaldo', id, { status: 'resolvido' });
      return;
    }
    const ajustes = getStorage('ajustesSaldo', []).map((a: any) =>
      a.id === id ? { ...a, status: 'resolvido' } : a
    );
    setStorage('ajustesSaldo', ajustes);
  },

  async exportBackupJSON() {
    if (!IS_STATIC && !firebaseApi.isConfigured()) {
      window.open('/api/backup/export', '_blank');
      return;
    }

    let users: any[] = [];
    let carteiras: any[] = [];
    let entradas: any[] = [];
    let saidas: any[] = [];
    let fornecedores: any[] = [];
    let produtos: any[] = [];
    let categorias: any[] = [];
    let turmas: any[] = [];
    let alunos: any[] = [];
    let mensalidades: any[] = [];
    let ajustesSaldo: any[] = [];
    let comandas_natal: any[] = [];
    let movimentacoes_natal: any[] = [];

    if (firebaseApi.isConfigured()) {
      users = (await firebaseApi.getCollection('users')) as any[];
      carteiras = (await firebaseApi.getCollection('carteiras')) as any[];
      entradas = (await firebaseApi.getCollection('entradas')) as any[];
      saidas = (await firebaseApi.getCollection('saidas')) as any[];
      fornecedores = (await firebaseApi.getCollection('fornecedores')) as any[];
      produtos = (await firebaseApi.getCollection('produtos')) as any[];
      categorias = (await firebaseApi.getCollection('categorias')) as any[];
      turmas = (await firebaseApi.getCollection('turmas')) as any[];
      alunos = (await firebaseApi.getCollection('alunos')) as any[];
      mensalidades = (await firebaseApi.getCollection('mensalidades')) as any[];
      ajustesSaldo = (await firebaseApi.getCollection('ajustesSaldo')) as any[];
      comandas_natal = (await firebaseApi.getCollection('comandas_natal')) as any[];
      movimentacoes_natal = (await firebaseApi.getCollection('movimentacoes_natal')) as any[];
    } else {
      users = getStorage('users', []);
      carteiras = getStorage('carteiras', []);
      entradas = getStorage('entradas', []);
      saidas = getStorage('saidas', []);
      fornecedores = getStorage('fornecedores', []);
      produtos = getStorage('produtos', []);
      categorias = getStorage('categorias', []);
      turmas = getStorage('turmas', []);
      alunos = getStorage('alunos', []);
      mensalidades = getStorage('mensalidades', []);
      ajustesSaldo = getStorage('ajustesSaldo', []);
      comandas_natal = getStorage('comandas_natal', []);
      movimentacoes_natal = getStorage('movimentacoes_natal', []);
    }

    const backupData = {
      formato: 'sistema-financeiro-escolar-export-v2',
      exportadoEm: new Date().toISOString(),
      tabelas: {
        users,
        carteiras,
        entradas,
        saidas,
        fornecedores,
        produtos,
        categorias,
        turmas,
        alunos,
        mensalidades,
        ajustesSaldo,
        comandas_natal,
        movimentacoes_natal,
      }
    };
    const jsonStr = JSON.stringify(backupData, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup_financeiro_cepr_${new Date().toISOString().substring(0,10)}.json`;
    a.click();
  },

  async restoreBackupJSON(rawJsonText: string) {
    try {
      const data = JSON.parse(rawJsonText);
      if (!data.tabelas) throw new Error('Formato de backup inválido');

      if (firebaseApi.isConfigured()) {
        const t = data.tabelas;
        if (t.users) for (const item of t.users) await firebaseApi.setDocument('users', item.id, item);
        if (t.carteiras) for (const item of t.carteiras) await firebaseApi.setDocument('carteiras', item.id, item);
        if (t.entradas) for (const item of t.entradas) await firebaseApi.setDocument('entradas', item.id, item);
        if (t.saidas) for (const item of t.saidas) await firebaseApi.setDocument('saidas', item.id, item);
        if (t.fornecedores) for (const item of t.fornecedores) await firebaseApi.setDocument('fornecedores', item.id, item);
        if (t.produtos) for (const item of t.produtos) await firebaseApi.setDocument('produtos', item.id, item);
        if (t.categorias) for (const item of t.categorias) await firebaseApi.setDocument('categorias', item.id, item);
        if (t.turmas) for (const item of t.turmas) await firebaseApi.setDocument('turmas', item.id, item);
        if (t.alunos) for (const item of t.alunos) await firebaseApi.setDocument('alunos', item.id, item);
        if (t.mensalidades) for (const item of t.mensalidades) await firebaseApi.setDocument('mensalidades', item.id, item);
        if (t.ajustesSaldo) for (const item of t.ajustesSaldo) await firebaseApi.setDocument('ajustesSaldo', item.id, item);
        if (t.comandas_natal) for (const item of t.comandas_natal) await firebaseApi.setDocument('comandas_natal', item.id, item);
        if (t.movimentacoes_natal) for (const item of t.movimentacoes_natal) await firebaseApi.setDocument('movimentacoes_natal', item.id, item);
        return true;
      }

      if (data.tabelas.users) setStorage('users', data.tabelas.users);
      if (data.tabelas.carteiras) setStorage('carteiras', data.tabelas.carteiras);
      if (data.tabelas.entradas) setStorage('entradas', data.tabelas.entradas);
      if (data.tabelas.saidas) setStorage('saidas', data.tabelas.saidas);
      if (data.tabelas.fornecedores) setStorage('fornecedores', data.tabelas.fornecedores);
      if (data.tabelas.produtos) setStorage('produtos', data.tabelas.produtos);
      if (data.tabelas.categorias) setStorage('categorias', data.tabelas.categorias);
      if (data.tabelas.turmas) setStorage('turmas', data.tabelas.turmas);
      if (data.tabelas.alunos) setStorage('alunos', data.tabelas.alunos);
      if (data.tabelas.mensalidades) setStorage('mensalidades', data.tabelas.mensalidades);
      if (data.tabelas.ajustesSaldo) setStorage('ajustesSaldo', data.tabelas.ajustesSaldo);
      if (data.tabelas.comandas_natal) setStorage('comandas_natal', data.tabelas.comandas_natal);
      if (data.tabelas.movimentacoes_natal) setStorage('movimentacoes_natal', data.tabelas.movimentacoes_natal);

      return true;
    } catch (e: any) {
      console.error(e);
      return false;
    }
  },

  // ==========================================
  // MÓDULO NATAL LUZ (COMANDAS & VENDAS)
  // ==========================================

  async getNatalComandas() {
    const normalizarLista = (lista: any[]) =>
      (lista || []).map((c: any) => ({
        ...c,
        itens: Array.isArray(c?.itens) ? normalizarItensComanda(c.itens) : [],
      }));

    if (firebaseApi.isConfigured()) {
      const docs = await firebaseApi.getCollection('comandas_natal');
      return normalizarLista((docs as any[]).sort((a, b) => (b.id || 0) - (a.id || 0)));
    }
    if (!IS_STATIC) {
      try {
        const res = await fetch('/api/natal/comandas');
        if (res.ok) return normalizarLista(await res.json());
      } catch (e) {
        console.warn('Fallback para armazenamento local em comandas natal:', e);
      }
    }
    const stored = getStorage('comandas_natal', null);
    if (!stored || stored.length === 0) {
      setStorage('comandas_natal', MOCK_COMANDAS_NATAL);
      return normalizarLista(MOCK_COMANDAS_NATAL);
    }
    return normalizarLista(stored);
  },

  async createNatalComanda(comanda: any) {
    const id = comanda.id || Date.now();
    const codigoPedido = comanda.codigoPedido || `NL-${String(id).slice(-4)}`;
    const statusFinal = comanda.status || (comanda.formaPagamento === 'dinheiro' ? 'pago' : 'aguardando_comprovante');
    const payload = {
      ...comanda,
      itens: normalizarItensComanda(comanda.itens || []),
      id,
      codigoPedido,
      status: statusFinal,
      ticketEntregue: Boolean(comanda.ticketEntregue),
      criadaEm: comanda.criadaEm || new Date().toISOString()
    };

    if (firebaseApi.isConfigured()) {
      await firebaseApi.setDocument('comandas_natal', id, payload);
      return { success: true, id, comanda: payload, codigoPedido };
    }
    if (!IS_STATIC) {
      try {
        const res = await fetch('/api/natal/comandas', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (res.ok) return await res.json();
      } catch (e) {
        console.warn('Fallback para armazenamento local em criação de comanda natal:', e);
      }
    }
    const current = getStorage('comandas_natal', []);
    current.unshift(payload);
    setStorage('comandas_natal', current);
    return { success: true, id, comanda: payload, codigoPedido };
  },

  async updateNatalComprovante(id: number | string, comprovanteBase64: string) {
    if (firebaseApi.isConfigured()) {
      await firebaseApi.updateDocument('comandas_natal', id, {
        comprovante: comprovanteBase64,
        status: 'pendente_conferencia',
        atualizadaEm: new Date().toISOString()
      });
      return { success: true };
    }
    if (!IS_STATIC) {
      try {
        const res = await fetch(`/api/public/natal/pedidos/${id}/comprovante`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ comprovante: comprovanteBase64 })
        });
        if (res.ok) return await res.json();
      } catch (e) {
        console.warn('Fallback local para envio de comprovante:', e);
      }
    }
    const current = getStorage('comandas_natal', []);
    const updated = current.map((c: any) =>
      String(c.id) === String(id) || String(c.codigoPedido) === String(id)
        ? { ...c, comprovante: comprovanteBase64, status: 'pendente_conferencia', atualizadaEm: new Date().toISOString() }
        : c
    );
    setStorage('comandas_natal', updated);
    return { success: true };
  },

  async getNatalPedido(id: string | number) {
    if (firebaseApi.isConfigured()) {
      const doc = await firebaseApi.getDocument('comandas_natal', id);
      if (doc) return doc;
    }
    if (!IS_STATIC) {
      try {
        const res = await fetch(`/api/public/natal/pedidos/${id}`);
        if (res.ok) return await res.json();
      } catch (e) {}
    }
    const current = getStorage('comandas_natal', []);
    return current.find((c: any) => String(c.id) === String(id) || String(c.codigoPedido) === String(id)) || null;
  },

  async updateNatalTicket(id: number, ticketEntregue: boolean) {
    if (firebaseApi.isConfigured()) {
      await firebaseApi.updateDocument('comandas_natal', id, { ticketEntregue: Boolean(ticketEntregue) });
      return { success: true, id, ticketEntregue };
    }
    if (!IS_STATIC) {
      try {
        const res = await fetch(`/api/natal/comandas/${id}/ticket`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ticketEntregue })
        });
        if (res.ok) return await res.json();
      } catch (e) {
        console.warn('Fallback local para atualização de ticket:', e);
      }
    }
    const current = getStorage('comandas_natal', []);
    const updated = current.map((c: any) =>
      Number(c.id) === Number(id) ? { ...c, ticketEntregue: Boolean(ticketEntregue) } : c
    );
    setStorage('comandas_natal', updated);
    return { success: true, id, ticketEntregue };
  },

  async updateNatalStatus(id: number, status: string, motivoRecusa?: string) {
    if (firebaseApi.isConfigured()) {
      await firebaseApi.updateDocument('comandas_natal', id, { 
        status, 
        motivoRecusa: motivoRecusa || null,
        ticketEntregue: status === 'entregue'
      });
      return { success: true, id, status };
    }
    if (!IS_STATIC) {
      try {
        const res = await fetch(`/api/natal/comandas/${id}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status, motivoRecusa })
        });
        if (res.ok) return await res.json();
      } catch (e) {
        console.warn('Fallback local para atualização de status:', e);
      }
    }
    const current = getStorage('comandas_natal', []);
    const updated = current.map((c: any) =>
      Number(c.id) === Number(id) ? { ...c, status, motivoRecusa: motivoRecusa || null, ticketEntregue: status === 'entregue' } : c
    );
    setStorage('comandas_natal', updated);
    return { success: true, id, status };
  },

  async updateNatalComanda(id: number | string, dados: any) {
    const updatePayload: Record<string, any> = {
      atualizadaEm: new Date().toISOString()
    };
    const camposPermitidos = [
      'estudante',
      'turma',
      'professor',
      'responsavel',
      'telefone',
      'itens',
      'total',
      'formaPagamento',
      'status',
      'ticketEntregue',
      'pixPayload',
      'motivoRecusa'
    ];
    for (const campo of camposPermitidos) {
      if (dados[campo] !== undefined) {
        if (campo === 'ticketEntregue') {
          updatePayload[campo] = Boolean(dados[campo]);
        } else if (campo === 'total') {
          updatePayload[campo] = Number(dados[campo]) || 0;
        } else if (campo === 'formaPagamento') {
          updatePayload[campo] = String(dados[campo]).toLowerCase();
        } else if (campo === 'itens') {
          updatePayload[campo] = normalizarItensComanda(dados[campo]);
        } else {
          updatePayload[campo] = dados[campo];
        }
      }
    }

    if (firebaseApi.isConfigured()) {
      await firebaseApi.updateDocument('comandas_natal', id, updatePayload);
      return { success: true, id, comanda: { id, ...updatePayload } };
    }
    if (!IS_STATIC) {
      try {
        const res = await fetch(`/api/natal/comandas/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatePayload)
        });
        if (res.ok) return await res.json();
      } catch (e) {
        console.warn('Fallback local para atualização de comanda natal:', e);
      }
    }
    const current = getStorage('comandas_natal', []);
    let updatedItem: any = null;
    const updated = current.map((c: any) => {
      if (String(c.id) === String(id)) {
        updatedItem = { ...c, ...updatePayload };
        return updatedItem;
      }
      return c;
    });
    setStorage('comandas_natal', updated);
    return { success: true, id, comanda: updatedItem };
  },

  async updateMultipleNatalTickets(ids: number[], ticketEntregue: boolean) {
    const idList = ids.map(Number);
    if (firebaseApi.isConfigured()) {
      await Promise.all(
        idList.map((id) =>
          firebaseApi.updateDocument('comandas_natal', id, { ticketEntregue: Boolean(ticketEntregue) })
        )
      );
      return { success: true, count: idList.length };
    }
    if (!IS_STATIC) {
      try {
        await Promise.all(
          idList.map((id) =>
            fetch(`/api/natal/comandas/${id}/ticket`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ ticketEntregue })
            })
          )
        );
      } catch (e) {
        console.warn('Fallback local para atualização múltipla de tickets:', e);
      }
    }
    const current = getStorage('comandas_natal', []);
    const idSet = new Set(idList);
    const updated = current.map((c: any) =>
      idSet.has(Number(c.id)) ? { ...c, ticketEntregue: Boolean(ticketEntregue) } : c
    );
    setStorage('comandas_natal', updated);
    return { success: true, count: idList.length };
  },

  async deleteNatalComanda(id: number) {
    if (firebaseApi.isConfigured()) {
      await firebaseApi.deleteDocument('comandas_natal', id);
      return { success: true };
    }
    if (!IS_STATIC) {
      try {
        const res = await fetch(`/api/natal/comandas/${id}`, { method: 'DELETE' });
        if (res.ok) return await res.json();
      } catch (e) {
        console.warn('Fallback local para exclusão de comanda:', e);
      }
    }
    const current = getStorage('comandas_natal', []);
    const filtered = current.filter((c: any) => Number(c.id) !== Number(id));
    setStorage('comandas_natal', filtered);
    return { success: true };
  },

  async getNatalResumo() {
    const comandas = await this.getNatalComandas();
    let faturamentoTotal = 0;
    let totalPix = 0;
    let totalDinheiro = 0;
    let ticketsEntregues = 0;
    let ticketsPendentes = 0;
    let pedidosAguardandoComprovante = 0;
    let pedidosPendentesConferencia = 0;
    let pedidosPagos = 0;
    let pedidosRecusados = 0;

    const produtosContagem: Record<string, { id: string; nome: string; quantidade: number; valorTotal: number }> = {};

    for (const c of comandas) {
      const status = c.status || (c.ticketEntregue ? 'entregue' : 'pago');
      const val = parseFloat(c.total) || 0;

      if (status === 'aguardando_comprovante') {
        pedidosAguardandoComprovante++;
      } else if (status === 'pendente_conferencia') {
        pedidosPendentesConferencia++;
      } else if (status === 'recusado') {
        pedidosRecusados++;
      } else if (status === 'pago' || status === 'entregue') {
        pedidosPagos++;
        faturamentoTotal += val;
        if (c.formaPagamento === 'dinheiro') {
          totalDinheiro += val;
        } else {
          totalPix += val;
        }
      }

      if (c.ticketEntregue || status === 'entregue') {
        ticketsEntregues++;
      } else if (status !== 'recusado') {
        ticketsPendentes++;
      }

      if (status === 'pago' || status === 'entregue' || status === 'pendente_conferencia') {
        const itens = Array.isArray(c.itens) ? c.itens : [];
        for (const item of itens) {
          const prodNorm = normalizarProdutoNatal(item);
          const qtd = parseInt(item.quantidade) || 0;
          const subtotal = parseFloat(item.subtotal || item.total) || 0;
          if (!produtosContagem[prodNorm.id]) {
            produtosContagem[prodNorm.id] = { id: prodNorm.id, nome: prodNorm.nome, quantidade: 0, valorTotal: 0 };
          }
          produtosContagem[prodNorm.id].quantidade += qtd;
          produtosContagem[prodNorm.id].valorTotal += subtotal;
        }
      }
    }

    return {
      totalComandas: comandas.length,
      faturamentoTotal,
      totalPix,
      totalDinheiro,
      ticketsEntregues,
      ticketsPendentes,
      pedidosAguardandoComprovante,
      pedidosPendentesConferencia,
      pedidosPagos,
      pedidosRecusados,
      produtos: Object.values(produtosContagem)
    };
  },

  // ==========================================
  // MÓDULO NATAL LUZ - MOVIMENTAÇÕES FINANCEIRAS ISOLADAS
  // ==========================================

  async getNatalMovimentacoes() {
    const ordenar = (lista: any[]) =>
      [...lista]
        .map((m) => {
          const tipo = m.tipo || 'despesa';
          const formaBruta = String(m.formaPagamento || 'pix').toLowerCase();
          const formaPagamento =
            tipo === 'devolucao'
              ? 'dinheiro'
              : tipo === 'receita_extra' && formaBruta === 'maquininha'
              ? 'maquininha'
              : formaBruta === 'dinheiro'
              ? 'dinheiro'
              : 'pix';
          const repasseStatus =
            tipo === 'receita_extra' && formaPagamento === 'maquininha'
              ? m.repasseStatus === 'transferido'
                ? 'transferido'
                : 'pendente'
              : null;

          return {
            ...m,
            valor: Number(m.valor) || 0,
            formaPagamento,
            status: tipo === 'despesa' && m.status === 'pendente' ? 'pendente' : 'pago',
            isReembolso: tipo === 'despesa' ? Boolean(m.isReembolso) : false,
            repasseStatus,
            repasseData: m.repasseData || null,
            repasseEntradaGeralId: m.repasseEntradaGeralId || null,
            loteImportacao: m.loteImportacao || null
          };
        })
        .sort((a, b) => {
          const cmpData = String(b.data || '').localeCompare(String(a.data || ''));
          if (cmpData !== 0) return cmpData;
          return (Number(b.id) || 0) - (Number(a.id) || 0);
        });

    if (firebaseApi.isConfigured()) {
      const docs = await firebaseApi.getCollection('movimentacoes_natal');
      return ordenar(docs as any[]);
    }
    if (!IS_STATIC) {
      try {
        const res = await fetch('/api/natal/movimentacoes');
        if (res.ok) return ordenar(await res.json());
      } catch (e) {
        console.warn('Fallback para armazenamento local em movimentacoes natal:', e);
      }
    }
    return ordenar(getStorage('movimentacoes_natal', []));
  },

  async createNatalMovimentacao(dados: any) {
    const id = dados.id || Date.now();
    const tipo = dados.tipo || 'despesa';
    // REGRA INVIOLÁVEL: Devolução de ticket sai SEMPRE em dinheiro
    const formaBruta = String(dados.formaPagamento || 'pix').toLowerCase();
    const formaPagamento =
      tipo === 'devolucao'
        ? 'dinheiro'
        : tipo === 'receita_extra' && formaBruta === 'maquininha'
        ? 'maquininha'
        : formaBruta === 'dinheiro'
        ? 'dinheiro'
        : 'pix';
    const status = tipo === 'despesa' && dados.status === 'pendente' ? 'pendente' : 'pago';
    const repasseStatus =
      tipo === 'receita_extra' && formaPagamento === 'maquininha'
        ? dados.repasseStatus === 'transferido'
          ? 'transferido'
          : 'pendente'
        : null;
    const agora = new Date().toISOString();

    const payload = {
      ...dados,
      id,
      tipo,
      valor: Math.round(((Number(dados.valor) || 0) + Number.EPSILON) * 100) / 100,
      formaPagamento,
      status,
      isReembolso: tipo === 'despesa' ? Boolean(dados.isReembolso) : false,
      beneficiarioReembolso:
        tipo === 'despesa' && dados.isReembolso ? (dados.beneficiarioReembolso || '').trim() || null : null,
      repasseStatus,
      repasseData: repasseStatus ? dados.repasseData || null : null,
      repasseEntradaGeralId: repasseStatus ? dados.repasseEntradaGeralId || null : null,
      loteImportacao: dados.loteImportacao || null,
      criadaEm: dados.criadaEm || agora,
      atualizadaEm: agora
    };

    if (firebaseApi.isConfigured()) {
      await firebaseApi.setDocument('movimentacoes_natal', id, payload);
      return { success: true, id, movimentacao: payload };
    }
    if (!IS_STATIC) {
      try {
        const res = await fetch('/api/natal/movimentacoes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (res.ok) return await res.json();
        const errBody = await res.json().catch(() => ({}));
        if (res.status >= 400 && res.status < 500) {
          throw new Error(errBody.error || 'Dados inválidos na movimentação.');
        }
      } catch (e: any) {
        if (/inválid|obrigatóri|maior que zero|Dados inválidos/i.test(e?.message || '')) {
          throw e;
        }
        console.warn('Fallback local para criação de movimentação natal:', e);
      }
    }
    const current = getStorage('movimentacoes_natal', []);
    current.unshift(payload);
    setStorage('movimentacoes_natal', current);
    return { success: true, id, movimentacao: payload };
  },

  async updateNatalMovimentacao(id: number | string, dados: any) {
    const tipo = dados.tipo || 'despesa';
    const formaBruta = String(dados.formaPagamento || 'pix').toLowerCase();
    const formaPagamento =
      tipo === 'devolucao'
        ? 'dinheiro'
        : tipo === 'receita_extra' && formaBruta === 'maquininha'
        ? 'maquininha'
        : formaBruta === 'dinheiro'
        ? 'dinheiro'
        : 'pix';
    const status = tipo === 'despesa' && dados.status === 'pendente' ? 'pendente' : 'pago';
    const repasseStatus =
      tipo === 'receita_extra' && formaPagamento === 'maquininha'
        ? dados.repasseStatus === 'transferido'
          ? 'transferido'
          : 'pendente'
        : null;

    const updatePayload: Record<string, any> = {
      ...dados,
      tipo,
      valor: Math.round(((Number(dados.valor) || 0) + Number.EPSILON) * 100) / 100,
      formaPagamento,
      status,
      isReembolso: tipo === 'despesa' ? Boolean(dados.isReembolso) : false,
      beneficiarioReembolso:
        tipo === 'despesa' && dados.isReembolso ? (dados.beneficiarioReembolso || '').trim() || null : null,
      repasseStatus,
      repasseData: repasseStatus ? dados.repasseData || null : null,
      repasseEntradaGeralId: repasseStatus ? dados.repasseEntradaGeralId || null : null,
      atualizadaEm: new Date().toISOString()
    };

    if (firebaseApi.isConfigured()) {
      await firebaseApi.updateDocument('movimentacoes_natal', id, updatePayload);
      return { success: true, id, movimentacao: { id, ...updatePayload } };
    }
    if (!IS_STATIC) {
      try {
        const res = await fetch(`/api/natal/movimentacoes/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatePayload)
        });
        if (res.ok) return await res.json();
      } catch (e) {
        console.warn('Fallback local para atualização de movimentação natal:', e);
      }
    }
    const current = getStorage('movimentacoes_natal', []);
    let updatedItem: any = null;
    const updated = current.map((m: any) => {
      if (String(m.id) === String(id)) {
        updatedItem = { ...m, ...updatePayload };
        return updatedItem;
      }
      return m;
    });
    setStorage('movimentacoes_natal', updated);
    return { success: true, id, movimentacao: updatedItem };
  },

  async updateNatalMovimentacaoStatus(
    id: number | string,
    status: 'pago' | 'pendente',
    formaPagamento?: 'pix' | 'dinheiro'
  ) {
    const updatePayload: Record<string, any> = {
      status,
      atualizadaEm: new Date().toISOString()
    };
    if (formaPagamento) {
      updatePayload.formaPagamento = formaPagamento;
    }

    if (firebaseApi.isConfigured()) {
      const existing: any = await firebaseApi.getDocument('movimentacoes_natal', id);
      if (existing?.tipo === 'devolucao') {
        updatePayload.formaPagamento = 'dinheiro';
        updatePayload.status = 'pago';
      }
      await firebaseApi.updateDocument('movimentacoes_natal', id, updatePayload);
      return { success: true, id, status: updatePayload.status };
    }
    if (!IS_STATIC) {
      try {
        const res = await fetch(`/api/natal/movimentacoes/${id}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status, formaPagamento })
        });
        if (res.ok) return await res.json();
      } catch (e) {
        console.warn('Fallback local para status de movimentação natal:', e);
      }
    }
    const current = getStorage('movimentacoes_natal', []);
    const updated = current.map((m: any) => {
      if (String(m.id) === String(id)) {
        const isDev = m.tipo === 'devolucao';
        return {
          ...m,
          ...updatePayload,
          status: isDev ? 'pago' : status,
          formaPagamento: isDev ? 'dinheiro' : formaPagamento || m.formaPagamento
        };
      }
      return m;
    });
    setStorage('movimentacoes_natal', updated);
    return { success: true, id, status };
  },

  async deleteNatalMovimentacao(id: number | string) {
    if (firebaseApi.isConfigured()) {
      await firebaseApi.deleteDocument('movimentacoes_natal', id);
      return { success: true };
    }
    if (!IS_STATIC) {
      try {
        const res = await fetch(`/api/natal/movimentacoes/${id}`, { method: 'DELETE' });
        if (res.ok) return await res.json();
      } catch (e) {
        console.warn('Fallback local para exclusão de movimentação natal:', e);
      }
    }
    const current = getStorage('movimentacoes_natal', []);
    const filtered = current.filter((m: any) => String(m.id) !== String(id));
    setStorage('movimentacoes_natal', filtered);
    return { success: true };
  },

  async updateNatalMovimentacaoRepasse(
    id: number | string,
    repasseStatus: StatusRepasseNatal,
    repasseData?: string | null,
    repasseEntradaGeralId?: number | string | null
  ) {
    const updatePayload: Record<string, any> = {
      repasseStatus,
      repasseData: repasseStatus === 'transferido' ? repasseData || new Date().toISOString().slice(0, 10) : null,
      repasseEntradaGeralId: repasseStatus === 'transferido' ? repasseEntradaGeralId || null : null,
      atualizadaEm: new Date().toISOString()
    };

    if (firebaseApi.isConfigured()) {
      await firebaseApi.updateDocument('movimentacoes_natal', id, updatePayload);
      return { success: true, id, ...updatePayload };
    }
    if (!IS_STATIC) {
      try {
        const res = await fetch(`/api/natal/movimentacoes/${id}/repasse`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatePayload)
        });
        if (res.ok) return await res.json();
      } catch (e) {
        console.warn('Fallback local para repasse de movimentação natal:', e);
      }
    }
    const current = getStorage('movimentacoes_natal', []);
    const updated = current.map((m: any) =>
      String(m.id) === String(id) ? { ...m, ...updatePayload } : m
    );
    setStorage('movimentacoes_natal', updated);
    return { success: true, id, ...updatePayload };
  },

  // ==========================================
  // MÓDULO EVENTOS - FECHAMENTO & INTEGRAÇÃO AO SALDO GERAL
  // ==========================================

  async getEventoFechamento(eventoId: string): Promise<FechamentoEvento | null> {
    if (firebaseApi.isConfigured()) {
      const docData = await firebaseApi.getDocument('fechamentos_eventos', eventoId);
      return (docData as unknown as FechamentoEvento) || null;
    }
    if (!IS_STATIC) {
      try {
        const res = await fetch(`/api/eventos/${encodeURIComponent(eventoId)}/fechamento`);
        if (res.ok) return await res.json();
      } catch (e) {
        console.warn('Fallback local para getEventoFechamento:', e);
      }
    }
    const mapa = getStorage('fechamentos_eventos', {});
    return mapa[eventoId] || null;
  },

  async saveEventoFechamento(eventoId: string, dados: FechamentoEvento): Promise<FechamentoEvento> {
    const payload: FechamentoEvento = { ...dados, eventoId };
    if (firebaseApi.isConfigured()) {
      await firebaseApi.setDocument('fechamentos_eventos', eventoId, payload);
      return payload;
    }
    if (!IS_STATIC) {
      const res = await fetch(`/api/eventos/${encodeURIComponent(eventoId)}/fechamento`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const json = await res.json();
        return json.fechamento || payload;
      }
    }
    const mapa = getStorage('fechamentos_eventos', {});
    mapa[eventoId] = payload;
    setStorage('fechamentos_eventos', mapa);
    return payload;
  },

  async deleteEventoFechamento(eventoId: string) {
    if (firebaseApi.isConfigured()) {
      await firebaseApi.deleteDocument('fechamentos_eventos', eventoId);
      return { success: true };
    }
    if (!IS_STATIC) {
      await fetch(`/api/eventos/${encodeURIComponent(eventoId)}/fechamento`, {
        method: 'DELETE'
      });
      return { success: true };
    }
    const mapa = getStorage('fechamentos_eventos', {});
    delete mapa[eventoId];
    setStorage('fechamentos_eventos', mapa);
    return { success: true };
  },

  async fecharEventoNatalEIntegrarSaldo(params: {
    balancete: BalanceteNatalCalculado;
    carteiraBancoId: number | string;
    carteiraBancoNome: string;
    carteiraCaixaId: number | string;
    carteiraCaixaNome: string;
    categoriaEntradaId?: number | string | null;
    categoriaSaidaId?: number | string | null;
    dataFechamento: string;
    observacoes?: string;
  }): Promise<FechamentoEvento> {
    const {
      balancete,
      carteiraBancoId,
      carteiraBancoNome,
      carteiraCaixaId,
      carteiraCaixaNome,
      categoriaEntradaId,
      categoriaSaidaId,
      dataFechamento,
      observacoes
    } = params;

    const existente = await this.getEventoFechamento(EVENTO_NATAL_LUZ_ID);
    if (existente?.fechado) {
      throw new Error('Este evento já está fechado e integrado ao Saldo Geral.');
    }

    const baseId = Date.now();
    let offset = 1;
    const entradasGeradasIds: Array<number | string> = [];
    const saidasGeradasIds: Array<number | string> = [];

    const saldoCaixa = arredondarMoeda(balancete.saldoCaixaFisicoDinheiro);
    const saldoBanco = arredondarMoeda(balancete.saldoContaAppPix);

    // 1. Integração do Caixa Físico (Dinheiro)
    if (Math.abs(saldoCaixa) >= 0.01) {
      if (saldoCaixa > 0) {
        const criada = await this.createEntrada({
          id: baseId + offset++,
          carteiraId: carteiraCaixaId,
          categoriaId: categoriaEntradaId || null,
          valor: saldoCaixa,
          descricao: 'Natal Luz - Fechamento de Evento (Saldo Líquido Dinheiro / Caixa Físico)',
          formaRecebimento: 'dinheiro',
          turno: 'Noturno',
          data: dataFechamento,
          eventoOrigem: EVENTO_NATAL_LUZ_ID
        });
        if (criada?.id) entradasGeradasIds.push(criada.id);
      } else {
        const criada = await this.createSaida({
          id: baseId + offset++,
          carteiraId: carteiraCaixaId,
          categoriaId: categoriaSaidaId || null,
          valor: Math.abs(saldoCaixa),
          descricao: 'Natal Luz - Fechamento de Evento (Diferença Caixa Físico)',
          formaPagamento: 'dinheiro',
          data: dataFechamento,
          eventoOrigem: EVENTO_NATAL_LUZ_ID
        });
        if (criada?.id) saidasGeradasIds.push(criada.id);
      }
    }

    // 2. Integração da Conta Bancária APP (PIX já realizado, descontadas as despesas PIX)
    if (Math.abs(saldoBanco) >= 0.01) {
      if (saldoBanco > 0) {
        const criada = await this.createEntrada({
          id: baseId + offset++,
          carteiraId: carteiraBancoId,
          categoriaId: categoriaEntradaId || null,
          valor: saldoBanco,
          descricao: 'Natal Luz - Fechamento de Evento (Saldo Líquido PIX / Conta APP)',
          formaRecebimento: 'pix',
          turno: 'Noturno',
          data: dataFechamento,
          eventoOrigem: EVENTO_NATAL_LUZ_ID
        });
        if (criada?.id) entradasGeradasIds.push(criada.id);
      } else {
        const criada = await this.createSaida({
          id: baseId + offset++,
          carteiraId: carteiraBancoId,
          categoriaId: categoriaSaidaId || null,
          valor: Math.abs(saldoBanco),
          descricao: 'Natal Luz - Fechamento de Evento (Diferença Despesas PIX > Receitas PIX)',
          formaPagamento: 'pix',
          data: dataFechamento,
          eventoOrigem: EVENTO_NATAL_LUZ_ID
        });
        if (criada?.id) saidasGeradasIds.push(criada.id);
      }
    }

    const fechamento: FechamentoEvento = {
      eventoId: EVENTO_NATAL_LUZ_ID,
      eventoNome: EVENTO_NATAL_LUZ_NOME,
      fechado: true,
      fechadoEm: new Date().toISOString(),
      dataFechamento,
      carteiraBancoId,
      carteiraBancoNome,
      carteiraCaixaId,
      carteiraCaixaNome,
      categoriaEntradaId: categoriaEntradaId || null,
      entradasGeradasIds,
      saidasGeradasIds,
      repasseEntradasIds: [],
      observacoes: observacoes?.trim() || null,
      snapshotBalancete: {
        receitaBrutaTotal: balancete.receitaBrutaTotal,
        receitaLiquidaTotal: balancete.receitaLiquidaTotal,
        totalDespesas: balancete.totalDespesas,
        lucroLiquidoCompetencia: balancete.lucroLiquidoCompetencia,
        saldoContaAppPix: balancete.saldoContaAppPix,
        saldoCaixaFisicoDinheiro: balancete.saldoCaixaFisicoDinheiro,
        saldoMaquininhaPendente: balancete.saldoMaquininhaPendente,
        saldoEmCaixaRealizado: balancete.saldoEmCaixaRealizado
      }
    };

    return await this.saveEventoFechamento(EVENTO_NATAL_LUZ_ID, fechamento);
  },

  async confirmarRepasseMaquininhaNatal(params: {
    movimentacao: MovimentacaoNatal;
    carteiraBancoId: number | string;
    categoriaEntradaId?: number | string | null;
    dataTransferencia: string;
    fechamento?: FechamentoEvento | null;
  }) {
    const { movimentacao, carteiraBancoId, categoriaEntradaId, dataTransferencia, fechamento } = params;
    let repasseEntradaGeralId: number | string | null = null;

    if (fechamento?.fechado) {
      const entradaCriada = await this.createEntrada({
        id: Date.now() + 1,
        carteiraId: carteiraBancoId,
        categoriaId: categoriaEntradaId || fechamento.categoriaEntradaId || null,
        valor: arredondarMoeda(movimentacao.valor),
        descricao: 'Natal Luz - Transferência Maquininha (Repasse para Conta APP)',
        formaRecebimento: 'pix',
        turno: 'Noturno',
        data: dataTransferencia,
        eventoOrigem: EVENTO_NATAL_LUZ_ID
      });
      repasseEntradaGeralId = entradaCriada?.id || null;

      if (repasseEntradaGeralId) {
        const atualizadas = [...(fechamento.repasseEntradasIds || []), repasseEntradaGeralId];
        await this.saveEventoFechamento(EVENTO_NATAL_LUZ_ID, {
          ...fechamento,
          repasseEntradasIds: atualizadas
        });
      }
    }

    await this.updateNatalMovimentacaoRepasse(
      movimentacao.id,
      'transferido',
      dataTransferencia,
      repasseEntradaGeralId
    );

    return { success: true, repasseEntradaGeralId };
  },

  async reabrirEventoNatalEstornar(fechamento: FechamentoEvento, movimentacoes: MovimentacaoNatal[]) {
    const idsEntradas = [
      ...(fechamento.entradasGeradasIds || []),
      ...(fechamento.repasseEntradasIds || [])
    ];
    for (const entId of idsEntradas) {
      await this.deleteEntrada(Number(entId));
    }

    for (const saiId of fechamento.saidasGeradasIds || []) {
      await this.deleteSaida(Number(saiId));
    }

    const repasseSet = new Set((fechamento.repasseEntradasIds || []).map(String));
    for (const mov of movimentacoes) {
      if (
        mov.formaPagamento === 'maquininha' &&
        mov.repasseEntradaGeralId &&
        repasseSet.has(String(mov.repasseEntradaGeralId))
      ) {
        await this.updateNatalMovimentacaoRepasse(mov.id, 'pendente', null, null);
      }
    }

    await this.deleteEventoFechamento(fechamento.eventoId || EVENTO_NATAL_LUZ_ID);
    return { success: true };
  }
};
