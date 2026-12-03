import assert from 'node:assert/strict';
import { initDb } from '../server/db.js';
import db from '../server/db.js';
import { calcularBalanceteNatal } from '../src/utils/natalFinanceiro.js';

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

  console.log('✅ Endpoints HTTP (/api/dashboard, /api/carteiras, /api/natal/comandas, /api/natal/movimentacoes) testados com sucesso.');
} finally {
  server.close();
}

console.log('\n🎉 Todos os testes de integridade do Contábil CEPR passaram com 100% de sucesso!');
