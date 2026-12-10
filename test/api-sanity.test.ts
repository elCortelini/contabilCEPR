import assert from 'node:assert/strict';
import { initDb } from '../server/db.js';
import db from '../server/db.js';
import {
  LANCAMENTOS_BALANCETE_NATAL_2026,
  calcularBalanceteNatal
} from '../src/utils/natalFinanceiro.js';
import { isSaidaCantina } from '../src/utils/ataGenerator.js';

console.log('🧪 Iniciando testes de integridade e cálculos do Contábil CEPR...');

// 1. Inicialização do Banco
initDb();
assert.ok(db, 'Instância do banco SQLite deve estar ativa');

// 2. Integridade das Tabelas Principais
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[];
const tableNames = tables.map(t => t.name);

const requiredTables = [
  'users',
  'carteiras',
  'entradas',
  'saidas',
  'fornecedores',
  'produtos',
  'categorias',
  'turmas',
  'alunos',
  'mensalidades',
  'comandas_natal',
  'movimentacoes_natal'
];

for (const reqTable of requiredTables) {
  assert.ok(tableNames.includes(reqTable), `Tabela obrigatória '${reqTable}' deve existir no SQLite`);
}
console.log('✅ Estrutura de tabelas verificada com sucesso.');

// 3. Validação dos Registros de Carteiras e Saldos
const carteiras = db.prepare('SELECT * FROM carteiras').all() as any[];
assert.ok(carteiras.length > 0, 'Deve haver ao menos uma carteira cadastrada');

// 4. Verificação de Integridade dos Lançamentos (Entradas vs Saídas)
const totalEntradas = db.prepare('SELECT COALESCE(SUM(valor), 0) as total FROM entradas').get() as { total: number };
const totalSaidas = db.prepare('SELECT COALESCE(SUM(valor), 0) as total FROM saidas').get() as { total: number };

assert.ok(typeof totalEntradas.total === 'number' && totalEntradas.total >= 0, 'Total de entradas deve ser número positivo');
assert.ok(typeof totalSaidas.total === 'number' && totalSaidas.total >= 0, 'Total de saídas deve ser número positivo');

console.log(`✅ Lançamentos verificados: Entradas (R$ ${totalEntradas.total.toFixed(2)}) | Saídas (R$ ${totalSaidas.total.toFixed(2)})`);

// 5. Teste de Consistência de Turnos nas Entradas
const entradasComTurno = db.prepare("SELECT COUNT(*) as count FROM entradas WHERE turno IS NOT NULL").get() as { count: number };
const totalEntradasCount = db.prepare("SELECT COUNT(*) as count FROM entradas").get() as { count: number };
assert.strictEqual(entradasComTurno.count, totalEntradasCount.count, 'Todas as entradas devem ter campo turno preenchido');

console.log('✅ Verificação de integridade dos turnos validada.');

// 6. Teste de Módulos Escolares (Turmas, Alunos, Mensalidades)
const turmasCount = db.prepare("SELECT COUNT(*) as count FROM turmas").get() as { count: number };
const alunosCount = db.prepare("SELECT COUNT(*) as count FROM alunos").get() as { count: number };
console.log(`✅ Módulo escolar: ${turmasCount.count} turmas e ${alunosCount.count} alunos registrados.`);

// 7. Teste de Requisições HTTP da API Express
process.env.NODE_ENV = 'test';
const { app } = await import('../server/index.js');
const server = app.listen(0);
const port = (server.address() as any).port;

try {
  const dashRes = await fetch(`http://127.0.0.1:${port}/api/dashboard`);
  assert.strictEqual(dashRes.status, 200, 'GET /api/dashboard deve responder 200');
  const dashData = await dashRes.json();
  assert.ok(dashData.saldoTotal !== undefined, 'Dashboard deve conter saldoTotal');
  assert.ok(dashData.totalEntradas !== undefined, 'Dashboard deve conter totalEntradas');
  assert.ok(Array.isArray(dashData.distribuicaoCarteiras), 'Dashboard deve conter distribuicaoCarteiras como array');

  const carteirasRes = await fetch(`http://127.0.0.1:${port}/api/carteiras`);
  assert.strictEqual(carteirasRes.status, 200, 'GET /api/carteiras deve responder 200');

  // Garantir que criação pública de pedidos do Natal Luz esteja bloqueada (vendas online encerradas)
  const publicNatalRes = await fetch(`http://127.0.0.1:${port}/api/public/natal/pedidos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      estudante: 'Aluno Teste Publico',
      turma: '101',
      responsavel: 'Responsavel Teste',
      telefone: '(47) 99999-0000',
      itens: [{ id: 'hotdog', nome: 'Cachorro-quente', quantidade: 1, valorUnitario: 10, subtotal: 10 }],
      total: 10
    })
  });
  assert.strictEqual(publicNatalRes.status, 403, 'POST /api/public/natal/pedidos deve responder 403 com vendas encerradas');
  const publicNatalData = await publicNatalRes.json();
  assert.strictEqual(publicNatalData.vendasEncerradas, true, 'Resposta pública deve sinalizar vendasEncerradas: true');

  // Teste isolado e auto-limpante para edição de comanda do módulo Natal Luz
  let tempComandaId: number | string | null = null;
  try {
    const createRes = await fetch(`http://127.0.0.1:${port}/api/natal/comandas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        estudante: 'Aluno Teste Sanity',
        turma: '101',
        responsavel: 'Responsavel Teste',
        telefone: '(47) 99999-0000',
        itens: [{ id: 'hotdog', nome: 'Cachorro-quente', quantidade: 1, valorUnitario: 10, subtotal: 10 }],
        total: 10,
        formaPagamento: 'pix',
        ticketEntregue: false
      })
    });
    assert.strictEqual(createRes.status, 200, 'POST /api/natal/comandas deve responder 200');
    const createdData = await createRes.json();
    tempComandaId = createdData.id;
    assert.ok(tempComandaId, 'ID da comanda temporária deve ser retornado');

    const putRes = await fetch(`http://127.0.0.1:${port}/api/natal/comandas/${tempComandaId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        formaPagamento: 'dinheiro'
      })
    });
    assert.strictEqual(putRes.status, 200, 'PUT /api/natal/comandas/:id deve responder 200');
    const putData = await putRes.json();
    assert.strictEqual(putData.comanda?.formaPagamento, 'dinheiro', 'Forma de pagamento deve ser atualizada para dinheiro');
    assert.strictEqual(putData.comanda?.status, 'pago', 'Status deve ser promovido para pago ao mudar para dinheiro');
    console.log('✅ Endpoint PUT /api/natal/comandas/:id validado com sucesso.');
  } finally {
    if (tempComandaId) {
      await fetch(`http://127.0.0.1:${port}/api/natal/comandas/${tempComandaId}`, {
        method: 'DELETE'
      });
    }
  }

  // Teste isolado e auto-limpante para movimentações financeiras do Natal Luz
  const tempMovIds: number[] = [];
  try {
    const mov1Res = await fetch(`http://127.0.0.1:${port}/api/natal/movimentacoes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tipo: 'despesa',
        descricao: 'Salsichas Teste Sanity',
        categoria: 'Alimentos / Insumos',
        fornecedor: 'Atacado Teste',
        valor: 120.5,
        data: '2026-12-03',
        formaPagamento: 'pix',
        status: 'pago'
      })
    });
    assert.strictEqual(mov1Res.status, 201, 'POST /api/natal/movimentacoes (despesa) deve responder 201');
    const mov1Data = await mov1Res.json();
    tempMovIds.push(mov1Data.id);

    const mov2Res = await fetch(`http://127.0.0.1:${port}/api/natal/movimentacoes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tipo: 'despesa',
        descricao: 'Gelo Reembolso Teste',
        categoria: 'Bebidas',
        valor: 35,
        data: '2026-12-03',
        formaPagamento: 'pix',
        status: 'pendente',
        isReembolso: true,
        beneficiarioReembolso: 'Prof. Teste'
      })
    });
    assert.strictEqual(mov2Res.status, 201, 'POST /api/natal/movimentacoes (reembolso) deve responder 201');
    const mov2Data = await mov2Res.json();
    tempMovIds.push(mov2Data.id);
    assert.strictEqual(mov2Data.movimentacao?.isReembolso, true);

    const patchMovRes = await fetch(`http://127.0.0.1:${port}/api/natal/movimentacoes/${mov2Data.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'pago', formaPagamento: 'dinheiro' })
    });
    assert.strictEqual(patchMovRes.status, 200, 'PATCH status da movimentação deve responder 200');
    const patchMovData = await patchMovRes.json();
    assert.strictEqual(patchMovData.movimentacao?.status, 'pago');
    assert.strictEqual(patchMovData.movimentacao?.formaPagamento, 'dinheiro');

    // Regra inviolável: devolução enviada como 'pix' DEVE ser forçada para 'dinheiro'
    const devRes = await fetch(`http://127.0.0.1:${port}/api/natal/movimentacoes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tipo: 'devolucao',
        descricao: 'Devolução ticket teste',
        fornecedor: 'Responsável Teste',
        valor: 20,
        data: '2026-12-03',
        formaPagamento: 'pix',
        comandaCodigo: 'NL-9999',
        formaOriginalComanda: 'pix'
      })
    });
    assert.strictEqual(devRes.status, 201, 'POST /api/natal/movimentacoes (devolução) deve responder 201');
    const devData = await devRes.json();
    tempMovIds.push(devData.id);
    assert.strictEqual(
      devData.movimentacao?.formaPagamento,
      'dinheiro',
      'Devolução de ticket deve ser sempre forçada para dinheiro'
    );

    const listMovRes = await fetch(`http://127.0.0.1:${port}/api/natal/movimentacoes`);
    assert.strictEqual(listMovRes.status, 200);
    const listMov = await listMovRes.json();
    assert.ok(Array.isArray(listMov) && listMov.some((m: any) => m.id === devData.id));
    console.log('✅ Endpoints /api/natal/movimentacoes validados com sucesso.');
  } finally {
    for (const id of tempMovIds) {
      await fetch(`http://127.0.0.1:${port}/api/natal/movimentacoes/${id}`, { method: 'DELETE' });
    }
  }

  // Teste unitário do motor contábil do Natal Luz
  const balanceteTeste = calcularBalanceteNatal(
    [
      { id: 1, estudante: 'A', turma: '101', total: 100, formaPagamento: 'pix', status: 'pago', itens: [{ nome: 'Pastel', quantidade: 10, valorUnitario: 10, subtotal: 100 }] },
      { id: 2, estudante: 'B', turma: '101', total: 50, formaPagamento: 'dinheiro', status: 'entregue', itens: [{ nome: 'Água', quantidade: 10, valorUnitario: 5, subtotal: 50 }] },
      { id: 3, estudante: 'C', turma: '102', total: 80, formaPagamento: 'pix', status: 'pendente_conferencia', itens: [] },
      { id: 4, estudante: 'D', turma: '102', total: 40, formaPagamento: 'pix', status: 'aguardando_comprovante', itens: [] },
      { id: 5, estudante: 'E', turma: '102', total: 30, formaPagamento: 'pix', status: 'recusado', itens: [] }
    ],
    [
      { id: 10, tipo: 'receita_extra', descricao: 'Caixa Presencial', categoria: 'Caixa Presencial', valor: 40, data: '2026-12-03', formaPagamento: 'dinheiro', status: 'pago' },
      { id: 11, tipo: 'despesa', descricao: 'Salsicha', categoria: 'Alimentos / Insumos', valor: 60, data: '2026-12-03', formaPagamento: 'pix', status: 'pago' },
      { id: 12, tipo: 'despesa', descricao: 'Gelo', categoria: 'Bebidas', valor: 15, data: '2026-12-03', formaPagamento: 'dinheiro', status: 'pendente', isReembolso: true, beneficiarioReembolso: 'Ana' },
      { id: 13, tipo: 'devolucao', descricao: 'Devolução comanda #1', categoria: 'Devolução de Ticket', valor: 20, data: '2026-12-03', formaPagamento: 'pix', status: 'pago', comandaId: 1, comandaCodigo: 'NL-0001', formaOriginalComanda: 'pix' }
    ]
  );

  assert.strictEqual(balanceteTeste.comandasConfirmadas.length, 2, 'Apenas comandas pagas/entregues entram na receita');
  assert.strictEqual(balanceteTeste.comandasPendentes.length, 2, 'Pendentes ficam isoladas');
  assert.strictEqual(balanceteTeste.valorPendentes, 120);
  assert.strictEqual(balanceteTeste.receitaBrutaTotal, 190);
  assert.strictEqual(balanceteTeste.totalDevolucoes, 20);
  assert.strictEqual(balanceteTeste.receitaLiquidaTotal, 170);
  assert.strictEqual(balanceteTeste.saldoContaAppPix, 40, '100 PIX - 60 despesa PIX = 40');
  assert.strictEqual(balanceteTeste.saldoCaixaFisicoDinheiro, 70, '50 comanda + 40 extra - 20 devolução = 70');
  assert.strictEqual(balanceteTeste.saldoEmCaixaRealizado, 110, '40 + 70 = 110');
  assert.strictEqual(balanceteTeste.lucroLiquidoCompetencia, 95, '110 - 15 pendente = 95');
  assert.strictEqual(balanceteTeste.devolucoesPorComandaId['1'], 20);
  console.log('✅ Motor contábil calcularBalanceteNatal validado com todas as invariantes.');

  // Teste com o lote oficial Natal Luz (15 lançamentos: 4 receitas + 11 saídas PIX) + 2 saídas já lançadas em Dinheiro + R$ 2.997,00 em comandas do app
  assert.strictEqual(LANCAMENTOS_BALANCETE_NATAL_2026.length, 15, 'Lote deve conter 4 receitas extras + 11 saídas PIX');
  const movsJaLancadasEmDinheiro = [
    {
      id: 901,
      tipo: 'despesa' as const,
      descricao: 'Natal Luz - Mercado cachorro-quente/bolos',
      categoria: 'Alimentos / Insumos',
      valor: 402.44,
      data: '2026-12-03',
      formaPagamento: 'dinheiro' as const,
      status: 'pago' as const
    },
    {
      id: 902,
      tipo: 'despesa' as const,
      descricao: 'Natal Luz - Pães',
      categoria: 'Alimentos / Insumos',
      valor: 400.0,
      data: '2026-12-05',
      formaPagamento: 'dinheiro' as const,
      status: 'pago' as const
    }
  ];
  const movsLoteComId = [
    ...movsJaLancadasEmDinheiro,
    ...LANCAMENTOS_BALANCETE_NATAL_2026.map((m, idx) => ({ ...m, id: 1000 + idx }))
  ];
  const comandasSimuladas1 = [
    { id: 1, estudante: 'Aluno PIX', turma: '101', total: 2000, formaPagamento: 'pix', status: 'pago', itens: [] },
    { id: 2, estudante: 'Aluno Dinheiro', turma: '101', total: 997, formaPagamento: 'dinheiro', status: 'entregue', itens: [] }
  ];
  const balLote1 = calcularBalanceteNatal(comandasSimuladas1, movsLoteComId);
  assert.strictEqual(balLote1.receitaBrutaTotal, 15144.58, 'Receita bruta deve fechar em R$ 15.144,58');
  assert.strictEqual(balLote1.despesasPagasPix, 6690.98, '11 saídas PIX devem somar R$ 6.690,98');
  assert.strictEqual(balLote1.despesasPagasDinheiro, 802.44, '2 saídas em dinheiro já lançadas devem somar R$ 802,44');
  assert.strictEqual(balLote1.totalDespesas, 7493.42, 'Despesas totais devem fechar em R$ 7.493,42');
  assert.strictEqual(balLote1.lucroLiquidoCompetencia, 7651.16, 'Lucro líquido deve fechar em R$ 7.651,16');
  assert.strictEqual(balLote1.saldoMaquininhaPendente, 3667.0, 'Maquininha pendente deve ser R$ 3.667,00');
  assert.strictEqual(balLote1.saldoEmCaixaRealizado, 3984.16, 'Saldo realizado sem maquininha deve ser R$ 3.984,16');

  // Caso extremo: PIX das comandas menor que excesso de saídas PIX -> saldoContaAppPix negativo antes da maquininha
  const comandasSimuladas2 = [
    { id: 1, estudante: 'Aluno PIX', turma: '101', total: 500, formaPagamento: 'pix', status: 'pago', itens: [] },
    { id: 2, estudante: 'Aluno Dinheiro', turma: '101', total: 2497, formaPagamento: 'dinheiro', status: 'entregue', itens: [] }
  ];
  const balLote2 = calcularBalanceteNatal(comandasSimuladas2, movsLoteComId);
  assert.strictEqual(balLote2.saldoContaAppPix, -276.4, 'Saldo Conta APP antes da maquininha deve refletir déficit de PIX');
  assert.strictEqual(balLote2.saldoCaixaFisicoDinheiro, 4260.56, 'Caixa Físico deve somar 2497 + 2371 + 195 - 802,44');
  assert.strictEqual(balLote2.saldoEmCaixaRealizado, 3984.16);
  assert.strictEqual(balLote2.lucroLiquidoCompetencia, 7651.16);

  // Após confirmar transferência da maquininha
  const movsLoteTransferido = movsLoteComId.map((m) =>
    m.formaPagamento === 'maquininha' ? { ...m, repasseStatus: 'transferido' as const, repasseData: '2026-12-10' } : m
  );
  const balLoteTransferido = calcularBalanceteNatal(comandasSimuladas1, movsLoteTransferido);
  assert.strictEqual(balLoteTransferido.saldoMaquininhaPendente, 0);
  assert.strictEqual(balLoteTransferido.saldoEmCaixaRealizado, 7651.16);
  assert.strictEqual(balLoteTransferido.lucroLiquidoCompetencia, 7651.16);

  // Garantir que despesas do Natal Luz não sejam classificadas como Cantina na Ata Mensal
  assert.strictEqual(isSaidaCantina({ descricao: 'Natal Luz - Pastel' }), false);
  assert.strictEqual(isSaidaCantina({ descricao: 'Natal Luz - Mercado cachorro-quente/bolos' }), false);
  assert.strictEqual(isSaidaCantina({ descricao: 'Pastel Cantina Matutino' }), true);

  // Testar rotas Express de maquininha, repasse e fechamento de eventos
  let tempMaqId: number | null = null;
  try {
    const maqRes = await fetch(`http://127.0.0.1:${port}/api/natal/movimentacoes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tipo: 'receita_extra',
        descricao: 'Natal Luz - Maquininha Teste',
        categoria: 'Caixa Presencial',
        valor: 500,
        data: '2026-12-05',
        formaPagamento: 'maquininha'
      })
    });
    assert.strictEqual(maqRes.status, 201);
    const maqData = await maqRes.json();
    tempMaqId = maqData.id;
    assert.strictEqual(maqData.movimentacao?.formaPagamento, 'maquininha');
    assert.strictEqual(maqData.movimentacao?.repasseStatus, 'pendente');

    const repRes = await fetch(`http://127.0.0.1:${port}/api/natal/movimentacoes/${tempMaqId}/repasse`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repasseStatus: 'transferido', repasseData: '2026-12-10' })
    });
    assert.strictEqual(repRes.status, 200);
    const repData = await repRes.json();
    assert.strictEqual(repData.movimentacao?.repasseStatus, 'transferido');

    const fechPut = await fetch(`http://127.0.0.1:${port}/api/eventos/teste_natal_sanity/fechamento`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fechado: true, dataFechamento: '2026-12-10' })
    });
    assert.strictEqual(fechPut.status, 200);
    const fechGet = await fetch(`http://127.0.0.1:${port}/api/eventos/teste_natal_sanity/fechamento`);
    assert.strictEqual(fechGet.status, 200);
    const fechJson = await fechGet.json();
    assert.strictEqual(fechJson?.fechado, true);
  } finally {
    if (tempMaqId) {
      await fetch(`http://127.0.0.1:${port}/api/natal/movimentacoes/${tempMaqId}`, { method: 'DELETE' });
    }
    await fetch(`http://127.0.0.1:${port}/api/eventos/teste_natal_sanity/fechamento`, { method: 'DELETE' });
  }
  console.log('✅ Lote Natal Luz, proteção Ata Mensal, Maquininha e Fechamento de Evento validados.');

  console.log('✅ Endpoints HTTP (/api/dashboard, /api/carteiras, /api/natal/comandas, /api/natal/movimentacoes) testados com sucesso.');
} finally {
  server.close();
}

console.log('\n🎉 Todos os testes de integridade do Contábil CEPR passaram com 100% de sucesso!');
