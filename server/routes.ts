import { Router } from 'express';
import db from './db.js';
import { importData } from './import-data.js';

const router = Router();

// Re-run import
router.post('/importar', (req, res) => {
  try {
    const success = importData();
    res.json({ success, message: 'Dados reimportados com sucesso!' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Backup Export Endpoint
router.get('/backup/export', (req, res) => {
  try {
    const users = db.prepare('SELECT * FROM users').all();
    const carteiras = db.prepare('SELECT * FROM carteiras').all();
    const entradas = db.prepare('SELECT * FROM entradas').all();
    const saidas = db.prepare('SELECT * FROM saidas').all();
    const fornecedores = db.prepare('SELECT * FROM fornecedores').all();
    const produtos = db.prepare('SELECT * FROM produtos').all();
    const categorias = db.prepare('SELECT * FROM categorias').all();
    const turmas = db.prepare('SELECT * FROM turmas').all();
    const alunos = db.prepare('SELECT * FROM alunos').all();
    const mensalidades = db.prepare('SELECT * FROM mensalidades').all();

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
        mensalidades
      }
    };

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename=backup_financeiro_cepr.json');
    res.send(JSON.stringify(backupData, null, 2));
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Categorias
router.get('/categorias', (req, res) => {
  try {
    const categorias = db.prepare('SELECT * FROM categorias ORDER BY nome ASC').all();
    res.json(categorias);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/categorias', (req, res) => {
  try {
    const { nome, tipo, cor } = req.body;
    const result = db.prepare('INSERT INTO categorias (nome, tipo, cor) VALUES (?, ?, ?)').run(nome, tipo || 'entrada', cor || '#6366f1');
    res.json({ id: result.lastInsertRowid, message: 'Categoria criada com sucesso!' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/categorias/:id', (req, res) => {
  try {
    db.prepare('DELETE FROM categorias WHERE id = ?').run(req.params.id);
    res.json({ message: 'Categoria excluída com sucesso!' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Turmas & Alunos
router.get('/turmas', (req, res) => {
  try {
    const turmas = db.prepare('SELECT * FROM turmas ORDER BY nome ASC').all();
    res.json(turmas);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/turmas', (req, res) => {
  try {
    const { nome, anoLetivo, turno } = req.body;
    const result = db.prepare('INSERT INTO turmas (nome, anoLetivo, turno) VALUES (?, ?, ?)').run(nome, anoLetivo || '2026', turno || 'Matutino');
    res.json({ id: result.lastInsertRowid, message: 'Turma cadastrada com sucesso!' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/alunos', (req, res) => {
  try {
    const alunos = db.prepare(`
      SELECT a.*, t.nome as turmaNome
      FROM alunos a
      LEFT JOIN turmas t ON a.turmaId = t.id
      ORDER BY a.nome ASC
    `).all();
    res.json(alunos);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/alunos', (req, res) => {
  try {
    const { nome, turmaId, responsavel, contato } = req.body;
    const result = db.prepare('INSERT INTO alunos (nome, turmaId, responsavel, contato, status) VALUES (?, ?, ?, ?, "ativo")')
      .run(nome, turmaId || null, responsavel || '', contato || '');
    res.json({ id: result.lastInsertRowid, message: 'Aluno cadastrado com sucesso!' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Mensalidades
router.get('/mensalidades', (req, res) => {
  try {
    const mensalidades = db.prepare(`
      SELECT m.*, a.nome as alunoNome, a.responsavel, t.nome as turmaNome
      FROM mensalidades m
      JOIN alunos a ON m.alunoId = a.id
      LEFT JOIN turmas t ON a.turmaId = t.id
      ORDER BY m.vencimento DESC, m.id DESC
    `).all();
    res.json(mensalidades);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/mensalidades', (req, res) => {
  try {
    const { alunoId, mesReferencia, valor, vencimento } = req.body;
    const result = db.prepare('INSERT INTO mensalidades (alunoId, mesReferencia, valor, vencimento, status) VALUES (?, ?, ?, ?, "pendente")')
      .run(alunoId, mesReferencia, parseFloat(valor), vencimento);
    res.json({ id: result.lastInsertRowid, message: 'Mensalidade gerada com sucesso!' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/mensalidades/:id/pagar', (req, res) => {
  try {
    const { carteiraId, formaRecebimento } = req.body;
    const mensId = parseInt(req.params.id);
    const now = new Date().toISOString();

    const mens = db.prepare('SELECT m.*, a.nome as alunoNome FROM mensalidades m JOIN alunos a ON m.alunoId = a.id WHERE m.id = ?').get(mensId) as any;
    if (!mens) return res.status(404).json({ error: 'Mensalidade não encontrada' });

    const transaction = db.transaction(() => {
      // Registra a entrada na carteira
      const entradaResult = db.prepare(`
        INSERT INTO entradas (userId, carteiraId, valor, descricao, formaRecebimento, turno, data, criadaEm, atualizadaEm)
        VALUES (1, ?, ?, ?, ?, 'Matutino', ?, ?, ?)
      `).run(carteiraId, mens.valor, `Mensalidade ${mens.mesReferencia} - Aluno: ${mens.alunoNome}`, formaRecebimento || 'pix', now, now, now);

      // Credita na carteira
      db.prepare('UPDATE carteiras SET saldoAtual = saldoAtual + ? WHERE id = ?').run(mens.valor, carteiraId);

      // Marca mensalidade como paga
      db.prepare('UPDATE mensalidades SET status = "pago", entradaId = ? WHERE id = ?').run(entradaResult.lastInsertRowid, mensId);
    });

    transaction();
    res.json({ message: 'Mensalidade quitada e valor creditado na carteira com sucesso!' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Auth & Login Endpoint
router.post('/auth/login', (req, res) => {
  try {
    const { email, name } = req.body;
    if (!email) return res.status(400).json({ error: 'E-mail é obrigatório' });

    let user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as any;

    if (!user) {
      const now = new Date().toISOString();
      const openId = Math.random().toString(36).substring(2, 15);
      const result = db.prepare(`
        INSERT INTO users (openId, name, email, loginMethod, role, status, createdAt, updatedAt, lastSignedIn)
        VALUES (?, ?, ?, 'google', 'user', 'pending', ?, ?, ?)
      `).run(openId, name || email.split('@')[0], email, now, now, now);

      user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
    } else {
      const now = new Date().toISOString();
      db.prepare('UPDATE users SET lastSignedIn = ? WHERE id = ?').run(now, user.id);
    }

    res.json(user);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Users Management (Admin)
router.get('/users', (req, res) => {
  try {
    const users = db.prepare('SELECT * FROM users ORDER BY role DESC, id ASC').all();
    res.json(users);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/users/:id/approve', (req, res) => {
  try {
    const now = new Date().toISOString();
    db.prepare('UPDATE users SET status = "approved", updatedAt = ? WHERE id = ?').run(now, req.params.id);
    res.json({ message: 'Acesso do usuário aprovado com sucesso!' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/users/:id/block', (req, res) => {
  try {
    const now = new Date().toISOString();
    db.prepare('UPDATE users SET status = "blocked", updatedAt = ? WHERE id = ?').run(now, req.params.id);
    res.json({ message: 'Acesso do usuário bloqueado com sucesso!' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/users/:id/role', (req, res) => {
  try {
    const { role } = req.body;
    const now = new Date().toISOString();
    db.prepare('UPDATE users SET role = ?, updatedAt = ? WHERE id = ?').run(role, now, req.params.id);
    res.json({ message: 'Função do usuário atualizada!' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Dashboard metrics & charts data
router.get('/dashboard', (req, res) => {
  try {
    const carteiras = db.prepare('SELECT * FROM carteiras WHERE ativa = 1').all() as any[];
    const saldoTotal = carteiras.reduce((acc, c) => acc + (c.saldoAtual || 0), 0);

    const totalEntradas = db.prepare('SELECT COALESCE(SUM(valor), 0) as total FROM entradas').get() as any;
    const totalSaidas = db.prepare('SELECT COALESCE(SUM(valor), 0) as total FROM saidas').get() as any;
    const pendenteFornecedores = db.prepare('SELECT COALESCE(SUM(saldoPendente), 0) as total FROM fornecedores').get() as any;

    // Monthly cashflow data
    const entradasPorMes = db.prepare(`
      SELECT strftime('%Y-%m', data) as mes, SUM(valor) as entradas, COUNT(id) as qtdEntradas
      FROM entradas
      GROUP BY strftime('%Y-%m', data)
    `).all() as any[];

    const saidasPorMes = db.prepare(`
      SELECT strftime('%Y-%m', data) as mes, SUM(valor) as saidas, COUNT(id) as qtdSaidas
      FROM saidas
      GROUP BY strftime('%Y-%m', data)
    `).all() as any[];

    const mesesMap = new Map<string, { mes: string; entradas: number; saidas: number; liquido: number; qtdEntradas: number; qtdSaidas: number }>();

    for (const e of entradasPorMes) {
      if (!e.mes) continue;
      mesesMap.set(e.mes, { mes: e.mes, entradas: e.entradas || 0, saidas: 0, liquido: e.entradas || 0, qtdEntradas: e.qtdEntradas || 0, qtdSaidas: 0 });
    }

    for (const s of saidasPorMes) {
      if (!s.mes) continue;
      const existing = mesesMap.get(s.mes) || { mes: s.mes, entradas: 0, saidas: 0, liquido: 0, qtdEntradas: 0, qtdSaidas: 0 };
      existing.saidas = s.saidas || 0;
      existing.qtdSaidas = s.qtdSaidas || 0;
      existing.liquido = existing.entradas - existing.saidas;
      mesesMap.set(s.mes, existing);
    }

    const fluxoCaixa = Array.from(mesesMap.values()).sort((a, b) => a.mes.localeCompare(b.mes));

    // Distribution by wallet
    const distribuicaoCarteiras = carteiras.map(c => ({
      id: c.id,
      nome: c.nome,
      saldo: c.saldoAtual,
      tipo: c.tipo
    }));

    // Recent transactions (top 10)
    const entradasRecentes = db.prepare(`
      SELECT e.id, 'entrada' as tipo, e.data, e.valor, e.descricao, e.formaRecebimento as forma, e.turno, c.nome as carteiraNome
      FROM entradas e
      JOIN carteiras c ON e.carteiraId = c.id
      ORDER BY e.data DESC LIMIT 10
    `).all();

    const saidasRecentes = db.prepare(`
      SELECT s.id, 'saida' as tipo, s.data, s.valor, s.descricao, s.formaPagamento as forma, 'Geral' as turno, c.nome as carteiraNome
      FROM saidas s
      JOIN carteiras c ON s.carteiraId = c.id
      ORDER BY s.data DESC LIMIT 10
    `).all();

    const ultimasMovimentacoes = [...entradasRecentes, ...saidasRecentes]
      .sort((a: any, b: any) => new Date(b.data).getTime() - new Date(a.data).getTime())
      .slice(0, 10);

    // Alerts
    const produtosEstoqueBaixo = db.prepare('SELECT * FROM produtos WHERE quantidade <= 5').all();
    const fornecedoresPendentes = db.prepare('SELECT * FROM fornecedores WHERE saldoPendente > 0').all();

    res.json({
      saldoTotal,
      totalEntradas: totalEntradas.total,
      totalSaidas: totalSaidas.total,
      pendenteFornecedores: pendenteFornecedores.total,
      fluxoCaixa,
      distribuicaoCarteiras,
      ultimasMovimentacoes,
      alertas: {
        produtosEstoqueBaixo,
        fornecedoresPendentes
      }
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Carteiras CRUD
router.get('/carteiras', (req, res) => {
  try {
    const carteiras = db.prepare(`
      SELECT c.*,
        (SELECT COALESCE(SUM(valor), 0) FROM entradas WHERE carteiraId = c.id) as totalEntradas,
        (SELECT COALESCE(SUM(valor), 0) FROM saidas WHERE carteiraId = c.id) as totalSaidas
      FROM carteiras c
      ORDER BY c.nome ASC
    `).all();
    res.json(carteiras);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/carteiras', (req, res) => {
  try {
    const { nome, descricao, tipo, saldoAtual } = req.body;
    const now = new Date().toISOString();
    const result = db.prepare(`
      INSERT INTO carteiras (userId, nome, descricao, saldoAtual, tipo, ativa, criadaEm, atualizadaEm)
      VALUES (1, ?, ?, ?, ?, 1, ?, ?)
    `).run(nome, descricao || '', parseFloat(saldoAtual || 0), tipo || 'dinheiro', now, now);

    res.json({ id: result.lastInsertRowid, message: 'Carteira criada com sucesso!' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/carteiras/:id', (req, res) => {
  try {
    const { nome, descricao, tipo, ativa } = req.body;
    const now = new Date().toISOString();
    db.prepare(`
      UPDATE carteiras
      SET nome = ?, descricao = ?, tipo = ?, ativa = ?, atualizadaEm = ?
      WHERE id = ?
    `).run(nome, descricao, tipo, ativa ? 1 : 0, now, req.params.id);

    res.json({ message: 'Carteira atualizada com sucesso!' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Entradas CRUD & PUT
router.get('/entradas', (req, res) => {
  try {
    const { carteiraId, inicio, fim, turno } = req.query;
    let query = `
      SELECT e.*, c.nome as carteiraNome, cat.nome as categoriaNome, cat.cor as categoriaCor
      FROM entradas e
      JOIN carteiras c ON e.carteiraId = c.id
      LEFT JOIN categorias cat ON e.categoriaId = cat.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (carteiraId) {
      query += ` AND e.carteiraId = ?`;
      params.push(carteiraId);
    }
    if (turno) {
      query += ` AND e.turno = ?`;
      params.push(turno);
    }
    if (inicio) {
      query += ` AND e.data >= ?`;
      params.push(inicio);
    }
    if (fim) {
      query += ` AND e.data <= ?`;
      params.push(fim);
    }

    query += ` ORDER BY e.data DESC, e.id DESC`;
    const entradas = db.prepare(query).all(...params);
    res.json(entradas);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/entradas', (req, res) => {
  try {
    const { carteiraId, categoriaId, valor, descricao, formaRecebimento, turno, data } = req.body;
    const now = new Date().toISOString();
    const val = parseFloat(valor);

    const transaction = db.transaction(() => {
      const result = db.prepare(`
        INSERT INTO entradas (userId, carteiraId, categoriaId, valor, descricao, formaRecebimento, turno, data, criadaEm, atualizadaEm)
        VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(carteiraId, categoriaId || null, val, descricao || '', formaRecebimento || 'dinheiro', turno || 'Matutino', data || now, now, now);

      db.prepare('UPDATE carteiras SET saldoAtual = saldoAtual + ? WHERE id = ?').run(val, carteiraId);
      return result.lastInsertRowid;
    });

    const id = transaction();
    res.json({ id, message: 'Receita registrada com sucesso!' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/entradas/:id', (req, res) => {
  try {
    const id = req.params.id;
    const { carteiraId, categoriaId, valor, descricao, formaRecebimento, turno, data } = req.body;
    const newValor = parseFloat(valor);
    const now = new Date().toISOString();

    const oldEntrada = db.prepare('SELECT * FROM entradas WHERE id = ?').get(id) as any;
    if (!oldEntrada) return res.status(404).json({ error: 'Entrada não encontrada' });

    const transaction = db.transaction(() => {
      // Reverter valor antigo da carteira antiga
      db.prepare('UPDATE carteiras SET saldoAtual = saldoAtual - ? WHERE id = ?').run(oldEntrada.valor, oldEntrada.carteiraId);

      // Adicionar novo valor na nova carteira
      db.prepare('UPDATE carteiras SET saldoAtual = saldoAtual + ? WHERE id = ?').run(newValor, carteiraId);

      // Atualizar registro da entrada
      db.prepare(`
        UPDATE entradas
        SET carteiraId = ?, categoriaId = ?, valor = ?, descricao = ?, formaRecebimento = ?, turno = ?, data = ?, atualizadaEm = ?
        WHERE id = ?
      `).run(carteiraId, categoriaId || null, newValor, descricao || '', formaRecebimento || 'dinheiro', turno || 'Matutino', data, now, id);
    });

    transaction();
    res.json({ message: 'Entrada atualizada com sucesso!' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/entradas/:id', (req, res) => {
  try {
    const entrada = db.prepare('SELECT * FROM entradas WHERE id = ?').get(req.params.id) as any;
    if (!entrada) return res.status(404).json({ error: 'Entrada não encontrada' });

    const transaction = db.transaction(() => {
      db.prepare('DELETE FROM entradas WHERE id = ?').run(req.params.id);
      db.prepare('UPDATE carteiras SET saldoAtual = saldoAtual - ? WHERE id = ?').run(entrada.valor, entrada.carteiraId);
    });

    transaction();
    res.json({ message: 'Entrada removida e saldo da carteira atualizado!' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Saidas CRUD & PUT
router.get('/saidas', (req, res) => {
  try {
    const { carteiraId, inicio, fim } = req.query;
    let query = `
      SELECT s.*, c.nome as carteiraNome, f.nome as fornecedorNome, cat.nome as categoriaNome, cat.cor as categoriaCor
      FROM saidas s
      JOIN carteiras c ON s.carteiraId = c.id
      LEFT JOIN fornecedores f ON s.fornecedorId = f.id
      LEFT JOIN categorias cat ON s.categoriaId = cat.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (carteiraId) {
      query += ` AND s.carteiraId = ?`;
      params.push(carteiraId);
    }
    if (inicio) {
      query += ` AND s.data >= ?`;
      params.push(inicio);
    }
    if (fim) {
      query += ` AND s.data <= ?`;
      params.push(fim);
    }

    query += ` ORDER BY s.data DESC, s.id DESC`;
    const saidas = db.prepare(query).all(...params);
    res.json(saidas);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/saidas', (req, res) => {
  try {
    const { carteiraId, categoriaId, valor, descricao, formaPagamento, fornecedorId, data } = req.body;
    const now = new Date().toISOString();
    const val = parseFloat(valor);

    const transaction = db.transaction(() => {
      const result = db.prepare(`
        INSERT INTO saidas (userId, carteiraId, categoriaId, valor, descricao, formaPagamento, fornecedorId, data, criadaEm, atualizadaEm)
        VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(carteiraId, categoriaId || null, val, descricao || '', formaPagamento || 'dinheiro', fornecedorId || null, data || now, now, now);

      db.prepare('UPDATE carteiras SET saldoAtual = saldoAtual - ? WHERE id = ?').run(val, carteiraId);
      return result.lastInsertRowid;
    });

    const id = transaction();
    res.json({ id, message: 'Despesa registrada com sucesso!' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/saidas/:id', (req, res) => {
  try {
    const id = req.params.id;
    const { carteiraId, categoriaId, valor, descricao, formaPagamento, fornecedorId, data } = req.body;
    const newValor = parseFloat(valor);
    const now = new Date().toISOString();

    const oldSaida = db.prepare('SELECT * FROM saidas WHERE id = ?').get(id) as any;
    if (!oldSaida) return res.status(404).json({ error: 'Saída não encontrada' });

    const transaction = db.transaction(() => {
      // Reverter estorno antigo da carteira antiga
      db.prepare('UPDATE carteiras SET saldoAtual = saldoAtual + ? WHERE id = ?').run(oldSaida.valor, oldSaida.carteiraId);

      // Debitar novo valor da nova carteira
      db.prepare('UPDATE carteiras SET saldoAtual = saldoAtual - ? WHERE id = ?').run(newValor, carteiraId);

      // Atualizar registro da saída
      db.prepare(`
        UPDATE saidas
        SET carteiraId = ?, categoriaId = ?, valor = ?, descricao = ?, formaPagamento = ?, fornecedorId = ?, data = ?, atualizadaEm = ?
        WHERE id = ?
      `).run(carteiraId, categoriaId || null, newValor, descricao || '', formaPagamento || 'dinheiro', fornecedorId || null, data, now, id);
    });

    transaction();
    res.json({ message: 'Saída atualizada com sucesso!' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/saidas/:id', (req, res) => {
  try {
    const saida = db.prepare('SELECT * FROM saidas WHERE id = ?').get(req.params.id) as any;
    if (!saida) return res.status(404).json({ error: 'Saída não encontrada' });

    const transaction = db.transaction(() => {
      db.prepare('DELETE FROM saidas WHERE id = ?').run(req.params.id);
      db.prepare('UPDATE carteiras SET saldoAtual = saldoAtual + ? WHERE id = ?').run(saida.valor, saida.carteiraId);
    });

    transaction();
    res.json({ message: 'Saída removida e saldo estornado para a carteira!' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Fornecedores
router.get('/fornecedores', (req, res) => {
  try {
    const fornecedores = db.prepare('SELECT * FROM fornecedores ORDER BY nome ASC').all();
    res.json(fornecedores);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/fornecedores', (req, res) => {
  try {
    const { nome, contato, endereco, observacoes, saldoPendente } = req.body;
    const now = new Date().toISOString();
    const result = db.prepare(`
      INSERT INTO fornecedores (userId, nome, contato, endereco, observacoes, saldoPendente, criadaEm, atualizadaEm)
      VALUES (1, ?, ?, ?, ?, ?, ?, ?)
    `).run(nome, contato || '', endereco || '', observacoes || '', parseFloat(saldoPendente || 0), now, now);

    res.json({ id: result.lastInsertRowid, message: 'Fornecedor cadastrado com sucesso!' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/fornecedores/:id/pagar', (req, res) => {
  try {
    const { carteiraId, valor, formaPagamento } = req.body;
    const fornecedorId = parseInt(req.params.id);
    const val = parseFloat(valor);
    const now = new Date().toISOString();

    const fornecedor = db.prepare('SELECT * FROM fornecedores WHERE id = ?').get(fornecedorId) as any;
    if (!fornecedor) return res.status(404).json({ error: 'Fornecedor não encontrado' });

    const transaction = db.transaction(() => {
      db.prepare(`
        INSERT INTO saidas (userId, carteiraId, fornecedorId, valor, descricao, formaPagamento, data, criadaEm, atualizadaEm)
        VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(carteiraId, fornecedorId, val, `Pagamento a Fornecedor: ${fornecedor.nome}`, formaPagamento || 'dinheiro', now, now, now);

      db.prepare('UPDATE carteiras SET saldoAtual = saldoAtual - ? WHERE id = ?').run(val, carteiraId);

      const novoPendente = Math.max(0, (fornecedor.saldoPendente || 0) - val);
      db.prepare('UPDATE fornecedores SET saldoPendente = ?, atualizadaEm = ? WHERE id = ?').run(novoPendente, now, fornecedorId);
    });

    transaction();
    res.json({ message: 'Pagamento efetuado e debitado da carteira com sucesso!' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Produtos & Estoque
router.get('/produtos', (req, res) => {
  try {
    const produtos = db.prepare(`
      SELECT p.*, f.nome as fornecedorNome,
        (p.quantidade * p.custoUnitario) as custoTotalEstoque,
        (p.quantidade * p.precoUnitario) as valorTotalVenda,
        ((p.quantidade * p.precoUnitario) - (p.quantidade * p.custoUnitario)) as lucroBruto
      FROM produtos p
      LEFT JOIN fornecedores f ON p.fornecedorId = f.id
      ORDER BY p.nome ASC
    `).all();
    res.json(produtos);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/produtos', (req, res) => {
  try {
    const { nome, descricao, fornecedorId, quantidade, precoUnitario, custoUnitario } = req.body;
    const now = new Date().toISOString();
    const result = db.prepare(`
      INSERT INTO produtos (userId, fornecedorId, nome, descricao, quantidade, precoUnitario, custoUnitario, criadaEm, atualizadaEm)
      VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      fornecedorId || null,
      nome,
      descricao || '',
      parseInt(quantidade || 0),
      parseFloat(precoUnitario || 0),
      parseFloat(custoUnitario || 0),
      now,
      now
    );

    res.json({ id: result.lastInsertRowid, message: 'Produto cadastrado com sucesso!' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Relatório Comparativo por Turnos (Matutino vs Vespertino)
router.get('/relatorios/comparativo-turnos', (req, res) => {
  try {
    const { inicio, fim } = req.query;
    let query = `
      SELECT COALESCE(e.turno, 'Matutino') as turno, SUM(e.valor) as total, COUNT(e.id) as qtd
      FROM entradas e
      WHERE 1=1
    `;
    const params: any[] = [];

    if (inicio) {
      query += ` AND e.data >= ?`;
      params.push(inicio);
    }
    if (fim) {
      query += ` AND e.data <= ?`;
      params.push(fim);
    }

    query += ` GROUP BY COALESCE(e.turno, 'Matutino')`;
    const rows = db.prepare(query).all(...params) as any[];

    const result = {
      matutino: { total: 0, qtd: 0 },
      vespertino: { total: 0, qtd: 0 },
      noturno: { total: 0, qtd: 0 },
      geral: { total: 0, qtd: 0 }
    };

    for (const r of rows) {
      const tKey = (r.turno || 'matutino').toLowerCase() as keyof typeof result;
      if (result[tKey]) {
        result[tKey].total = r.total || 0;
        result[tKey].qtd = r.qtd || 0;
      }
    }

    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Export CSV report
router.get('/relatorios/export-csv', (req, res) => {
  try {
    const entradas = db.prepare(`
      SELECT 'Entrada' as tipo, e.id, e.data, c.nome as carteira, e.valor, e.formaRecebimento as forma, COALESCE(e.turno, 'Matutino') as turno, e.descricao
      FROM entradas e JOIN carteiras c ON e.carteiraId = c.id
    `).all();

    const saidas = db.prepare(`
      SELECT 'Saida' as tipo, s.id, s.data, c.nome as carteira, s.valor, s.formaPagamento as forma, 'Geral' as turno, s.descricao
      FROM saidas s JOIN carteiras c ON s.carteiraId = c.id
    `).all();

    const all = [...entradas, ...saidas].sort((a: any, b: any) => new Date(b.data).getTime() - new Date(a.data).getTime());

    let csv = 'Tipo;ID;Data;Carteira;Turno;Valor (R$);Forma;Descrição\n';
    for (const row of all as any[]) {
      const dataFmt = row.data ? new Date(row.data).toLocaleDateString('pt-BR') : '';
      const descClean = (row.descricao || '').replace(/;/g, ',').replace(/\n/g, ' ');
      csv += `${row.tipo};${row.id};${dataFmt};${row.carteira};${row.turno};${row.valor.toFixed(2)};${row.forma};"${descClean}"\n`;
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename=relatorio_financeiro_cepr.csv');
    res.send('\uFEFF' + csv);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// MÓDULO NATAL LUZ - ROTAS PÚBLICAS (PAIS)
// ==========================================

const VENDAS_ONLINE_NATAL_ENCERRADAS = true;

// Listar turmas para o formulário público dos pais
router.get('/public/turmas', (req, res) => {
  try {
    const turmas = db.prepare('SELECT id, nome, anoLetivo, turno FROM turmas ORDER BY nome ASC').all();
    res.json(turmas);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Listar alunos apenas da turma selecionada (leve para não travar com 1000 alunos)
router.get('/public/turmas/:turma/alunos', (req, res) => {
  try {
    const { turma } = req.params;
    const alunos = db.prepare(`
      SELECT a.id, a.nome, a.responsavel, a.contato, t.nome as turmaNome
      FROM alunos a
      JOIN turmas t ON a.turmaId = t.id
      WHERE t.id = ? OR t.nome = ?
      ORDER BY a.nome ASC
    `).all(turma, turma);
    res.json(alunos);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Criar pedido vindo do formulário público dos pais
router.post('/public/natal/pedidos', (req, res) => {
  if (VENDAS_ONLINE_NATAL_ENCERRADAS) {
    return res.status(403).json({
      error: 'As vendas online do Natal Luz foram encerradas. Agora os tickets estarão disponíveis para venda apenas no dia da festa.',
      vendasEncerradas: true
    });
  }

  try {
    const {
      estudante,
      turma,
      professor,
      responsavel,
      telefone,
      itens,
      total,
      formaPagamento,
      pixPayload,
      comprovante
    } = req.body;

    const agora = new Date().toISOString();
    const statusInicial = req.body.status || (formaPagamento === 'dinheiro' ? 'pago' : (comprovante ? 'pendente_conferencia' : 'aguardando_comprovante'));

    // Inserir primeiro para obter o ID único
    const stmt = db.prepare(`
      INSERT INTO comandas_natal (
        estudante, turma, professor, responsavel, telefone,
        itensJson, total, formaPagamento, status, ticketEntregue,
        comprovante, pixPayload, criadaEm, atualizadaEm
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      estudante || '',
      turma || '',
      professor || '',
      responsavel || '',
      telefone || '',
      JSON.stringify(itens || []),
      parseFloat(total) || 0,
      formaPagamento || 'pix',
      statusInicial,
      comprovante || null,
      pixPayload || '',
      agora,
      agora
    );

    const id = result.lastInsertRowid;
    // Formatar código amigável: NL-0001, NL-0042 etc.
    const codigoPedido = `NL-${String(id).padStart(4, '0')}`;
    
    // Atualizar o pedido com o código gerado
    db.prepare('UPDATE comandas_natal SET codigoPedido = ? WHERE id = ?').run(codigoPedido, id);

    res.json({
      success: true,
      id,
      codigoPedido,
      status: statusInicial,
      message: 'Pedido criado com sucesso!',
      pedido: {
        id,
        codigoPedido,
        estudante,
        turma,
        responsavel,
        telefone,
        itens,
        total: parseFloat(total) || 0,
        status: statusInicial,
        comprovante: Boolean(comprovante),
        criadaEm: agora
      }
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Anexar ou atualizar comprovante de um pedido existente
router.post('/public/natal/pedidos/:id/comprovante', (req, res) => {
  try {
    const { id } = req.params;
    const { comprovante } = req.body;
    const agora = new Date().toISOString();

    if (!comprovante) {
      return res.status(400).json({ error: 'Nenhum comprovante foi enviado.' });
    }

    db.prepare(`
      UPDATE comandas_natal
      SET comprovante = ?, status = 'pendente_conferencia', atualizadaEm = ?
      WHERE id = ? OR codigoPedido = ?
    `).run(comprovante, agora, id, id);

    res.json({
      success: true,
      message: 'Comprovante recebido com sucesso! Pedido aguardando conferência.'
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Consultar status de um pedido pelo ID ou código (ex: NL-0042)
router.get('/public/natal/pedidos/:identificador', (req, res) => {
  try {
    const { identificador } = req.params;
    const cleanId = identificador.trim().toUpperCase();
    const pedido = db.prepare(`
      SELECT id, codigoPedido, estudante, turma, responsavel, total, status, ticketEntregue, criadaEm, motivoRecusa,
             CASE WHEN comprovante IS NOT NULL AND comprovante != '' THEN 1 ELSE 0 END as temComprovante
      FROM comandas_natal
      WHERE id = ? OR codigoPedido = ?
    `).get(identificador, cleanId);

    if (!pedido) {
      return res.status(404).json({ error: 'Pedido não encontrado.' });
    }

    res.json(pedido);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// MÓDULO NATAL LUZ - GESTÃO ESCOLAR
// ==========================================

const NATAL_CANONICAL_POR_ID: Record<string, string> = {
  hotdog: 'Cachorro-quente',
  pastel: 'Pastel',
  refri: 'Refrigerante',
  agua: 'Água',
  pipoca_doce: 'Pipoca doce',
  pipoca_salgada: 'Pipoca salgada',
  bolo: 'Bolo',
};

const NATAL_ALIAS_POR_NOME: Record<string, string> = {
  'cachorro-quente': 'hotdog',
  'cachorro quente': 'hotdog',
  cachorroquente: 'hotdog',
  hotdog: 'hotdog',
  'hot dog': 'hotdog',
  'hot-dog': 'hotdog',
  pastel: 'pastel',
  'pastel frito': 'pastel',
  'pastel assado': 'pastel',
  refrigerante: 'refri',
  'refrigerante lata': 'refri',
  refri: 'refri',
  agua: 'agua',
  'agua mineral': 'agua',
  'agua com gas': 'agua',
  'agua sem gas': 'agua',
  'agua s/ gas': 'agua',
  'agua c/ gas': 'agua',
  'agua garrafa': 'agua',
  'pipoca doce': 'pipoca_doce',
  'pipoca salgada': 'pipoca_salgada',
  pipoca: 'pipoca_salgada',
  bolo: 'bolo',
  'bolo caseiro': 'bolo',
  'fatia de bolo': 'bolo',
  'bolo fatia': 'bolo',
};

function normalizarItemNatalServer(item: { id?: string; nome?: string }) {
  const idLimpo = String(item?.id || '').trim().toLowerCase();
  if (idLimpo && NATAL_CANONICAL_POR_ID[idLimpo]) {
    return { id: idLimpo, nome: NATAL_CANONICAL_POR_ID[idLimpo] };
  }
  const nomeLimpo = String(item?.nome || '').trim();
  const nomeSemAcento = nomeLimpo
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
  const idMapeado = NATAL_ALIAS_POR_NOME[nomeSemAcento];
  if (idMapeado) {
    return { id: idMapeado, nome: NATAL_CANONICAL_POR_ID[idMapeado] };
  }
  if (nomeSemAcento.includes('pipoca')) {
    if (nomeSemAcento.includes('doce') || nomeSemAcento.includes('caramel')) {
      return { id: 'pipoca_doce', nome: NATAL_CANONICAL_POR_ID.pipoca_doce };
    }
    if (nomeSemAcento.includes('salgad') || nomeSemAcento.includes('tradicional')) {
      return { id: 'pipoca_salgada', nome: NATAL_CANONICAL_POR_ID.pipoca_salgada };
    }
  }
  if (
    nomeSemAcento.includes('cachorro') ||
    nomeSemAcento.includes('hot dog') ||
    nomeSemAcento.includes('hotdog') ||
    nomeSemAcento.includes('hot-dog')
  ) {
    return { id: 'hotdog', nome: NATAL_CANONICAL_POR_ID.hotdog };
  }
  if (nomeSemAcento.startsWith('pastel ') || nomeSemAcento.includes('pastel')) {
    return { id: 'pastel', nome: NATAL_CANONICAL_POR_ID.pastel };
  }
  if (nomeSemAcento.includes('refrigerante') || nomeSemAcento.startsWith('refri')) {
    return { id: 'refri', nome: NATAL_CANONICAL_POR_ID.refri };
  }
  if (nomeSemAcento.startsWith('agua ') || nomeSemAcento.includes('agua')) {
    return { id: 'agua', nome: NATAL_CANONICAL_POR_ID.agua };
  }
  if (nomeSemAcento.startsWith('bolo ') || nomeSemAcento.includes('bolo')) {
    return { id: 'bolo', nome: NATAL_CANONICAL_POR_ID.bolo };
  }
  return { id: idLimpo || nomeSemAcento || 'item', nome: nomeLimpo || 'Item' };
}

function normalizarItensComandaServer(itens: any[]): any[] {
  if (!Array.isArray(itens)) return [];
  const mapa = new Map<string, any>();
  for (const it of itens) {
    if (!it || typeof it !== 'object') continue;
    const norm = normalizarItemNatalServer(it);
    const qtd = parseInt(String(it.quantidade), 10) || 0;
    const unit = Number(it.valorUnitario) || 0;
    const sub = Math.round(((parseFloat(String(it.subtotal ?? it.total ?? qtd * unit)) || 0) + Number.EPSILON) * 100) / 100;
    const existente = mapa.get(norm.id);
    if (existente) {
      existente.quantidade += qtd;
      const novoSub = Math.round(((Number(existente.subtotal) || 0) + sub + Number.EPSILON) * 100) / 100;
      existente.subtotal = novoSub;
      existente.total = novoSub;
    } else {
      mapa.set(norm.id, { ...it, id: norm.id, nome: norm.nome, quantidade: qtd, valorUnitario: unit, subtotal: sub, total: sub });
    }
  }
  return Array.from(mapa.values());
}

// Listar todas as comandas (com suporte a busca por código, filtro de status e turma)
router.get('/natal/comandas', (req, res) => {
  try {
    const { status, turma, search } = req.query;
    let query = 'SELECT * FROM comandas_natal WHERE 1=1';
    const params: any[] = [];

    if (status && status !== 'todos') {
      query += ' AND status = ?';
      params.push(status);
    }

    if (turma && turma !== 'todas') {
      query += ' AND turma = ?';
      params.push(turma);
    }

    if (search) {
      query += ' AND (codigoPedido LIKE ? OR estudante LIKE ? OR responsavel LIKE ? OR telefone LIKE ?)';
      const term = `%${search}%`;
      params.push(term, term, term, term);
    }

    query += ' ORDER BY id DESC';

    const comandas = db.prepare(query).all(...params);
    const parsed = (comandas as any[]).map(c => ({
      ...c,
      codigoPedido: c.codigoPedido || `NL-${String(c.id).padStart(4, '0')}`,
      status: c.status || (c.ticketEntregue ? 'entregue' : 'pago'),
      itens: normalizarItensComandaServer(JSON.parse(c.itensJson || '[]')),
      ticketEntregue: Boolean(c.ticketEntregue)
    }));
    res.json(parsed);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Criar nova comanda pela gestão da escola (manual)
router.post('/natal/comandas', (req, res) => {
  try {
    const {
      estudante,
      turma,
      professor,
      responsavel,
      telefone,
      itens,
      total,
      formaPagamento,
      ticketEntregue,
      status,
      pixPayload
    } = req.body;

    const itensNormalizados = normalizarItensComandaServer(itens || []);
    const agora = new Date().toISOString();
    const statusFinal = status || (formaPagamento === 'dinheiro' ? 'pago' : 'aguardando_comprovante');

    const stmt = db.prepare(`
      INSERT INTO comandas_natal (
        estudante, turma, professor, responsavel, telefone,
        itensJson, total, formaPagamento, status, ticketEntregue,
        pixPayload, criadaEm, atualizadaEm
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      estudante || '',
      turma || '',
      professor || '',
      responsavel || '',
      telefone || '',
      JSON.stringify(itensNormalizados),
      parseFloat(total) || 0,
      formaPagamento || 'pix',
      statusFinal,
      ticketEntregue ? 1 : 0,
      pixPayload || '',
      agora,
      agora
    );

    const id = result.lastInsertRowid;
    const codigoPedido = `NL-${String(id).padStart(4, '0')}`;
    db.prepare('UPDATE comandas_natal SET codigoPedido = ? WHERE id = ?').run(codigoPedido, id);

    res.json({
      id,
      codigoPedido,
      message: 'Comanda registrada com sucesso!',
      comanda: {
        id,
        codigoPedido,
        estudante,
        turma,
        professor,
        responsavel,
        telefone,
        itens: itensNormalizados,
        total: parseFloat(total) || 0,
        formaPagamento,
        status: statusFinal,
        ticketEntregue: Boolean(ticketEntregue),
        pixPayload,
        criadaEm: agora
      }
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Editar comanda existente (forma de pagamento, status, ticket e identificação)
router.put('/natal/comandas/:id', (req, res) => {
  try {
    const { id } = req.params;
    const existente = db.prepare('SELECT * FROM comandas_natal WHERE id = ?').get(id) as any;

    if (!existente) {
      return res.status(404).json({ error: 'Comanda não encontrada' });
    }

    const {
      estudante,
      turma,
      professor,
      responsavel,
      telefone,
      itens,
      total,
      formaPagamento,
      status,
      ticketEntregue,
      pixPayload,
      motivoRecusa
    } = req.body;

    const agora = new Date().toISOString();
    const formaFinal = String(formaPagamento || existente.formaPagamento || 'pix').toLowerCase();

    let statusFinal = existente.status || 'aguardando_comprovante';
    if (status !== undefined && status !== null && status !== '') {
      statusFinal = status;
    } else if (formaFinal === 'dinheiro' && existente.status !== 'entregue') {
      statusFinal = 'pago';
    }

    let ticketFinal = existente.ticketEntregue ? 1 : 0;
    if (statusFinal === 'entregue') {
      ticketFinal = 1;
    } else if (ticketEntregue !== undefined) {
      ticketFinal = ticketEntregue ? 1 : 0;
    }

    const motivoRecusaFinal =
      statusFinal === 'pago' || statusFinal === 'entregue'
        ? (motivoRecusa !== undefined ? motivoRecusa : null)
        : (motivoRecusa !== undefined ? motivoRecusa : existente.motivoRecusa);

    const estudanteFinal = estudante !== undefined ? estudante : existente.estudante;
    const turmaFinal = turma !== undefined ? turma : existente.turma;
    const professorFinal = professor !== undefined ? professor : existente.professor;
    const responsavelFinal = responsavel !== undefined ? responsavel : existente.responsavel;
    const telefoneFinal = telefone !== undefined ? telefone : existente.telefone;
    const itensJsonFinal = itens !== undefined ? JSON.stringify(normalizarItensComandaServer(itens || [])) : existente.itensJson;
    const totalFinal = total !== undefined ? (parseFloat(total) || 0) : existente.total;
    const pixPayloadFinal = pixPayload !== undefined ? pixPayload : existente.pixPayload;

    db.prepare(`
      UPDATE comandas_natal
      SET estudante = ?, turma = ?, professor = ?, responsavel = ?, telefone = ?,
          itensJson = ?, total = ?, formaPagamento = ?, status = ?, ticketEntregue = ?,
          pixPayload = ?, motivoRecusa = ?, atualizadaEm = ?
      WHERE id = ?
    `).run(
      estudanteFinal,
      turmaFinal,
      professorFinal,
      responsavelFinal,
      telefoneFinal,
      itensJsonFinal,
      totalFinal,
      formaFinal,
      statusFinal,
      ticketFinal,
      pixPayloadFinal,
      motivoRecusaFinal,
      agora,
      id
    );

    const codigoPedido = existente.codigoPedido || `NL-${String(id).padStart(4, '0')}`;

    res.json({
      success: true,
      id: Number(id),
      comanda: {
        id: Number(id),
        codigoPedido,
        estudante: estudanteFinal,
        turma: turmaFinal,
        professor: professorFinal,
        responsavel: responsavelFinal,
        telefone: telefoneFinal,
        itens: JSON.parse(itensJsonFinal || '[]'),
        total: totalFinal,
        formaPagamento: formaFinal,
        status: statusFinal,
        ticketEntregue: Boolean(ticketFinal),
        pixPayload: pixPayloadFinal,
        motivoRecusa: motivoRecusaFinal,
        comprovante: existente.comprovante,
        criadaEm: existente.criadaEm,
        atualizadaEm: agora
      }
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Alterar Status da Comanda (Aprovar, Recusar, Marcar Entregue)
router.patch('/natal/comandas/:id/status', (req, res) => {
  try {
    const { id } = req.params;
    const { status, motivoRecusa } = req.body;
    const agora = new Date().toISOString();

    const ticketEntregue = status === 'entregue' ? 1 : 0;

    db.prepare(`
      UPDATE comandas_natal
      SET status = ?, motivoRecusa = ?, ticketEntregue = CASE WHEN ? = 1 THEN 1 ELSE ticketEntregue END, atualizadaEm = ?
      WHERE id = ?
    `).run(status, motivoRecusa || null, ticketEntregue, agora, id);

    res.json({ success: true, id, status, motivoRecusa });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Atualizar status do ticket entregue (Sim ou Não)
router.patch('/natal/comandas/:id/ticket', (req, res) => {
  try {
    const { id } = req.params;
    const { ticketEntregue } = req.body;
    const agora = new Date().toISOString();
    const novoStatus = ticketEntregue ? 'entregue' : 'pago';

    db.prepare(`
      UPDATE comandas_natal
      SET ticketEntregue = ?, status = ?, atualizadaEm = ?
      WHERE id = ?
    `).run(ticketEntregue ? 1 : 0, novoStatus, agora, id);

    res.json({ success: true, id, ticketEntregue: Boolean(ticketEntregue), status: novoStatus });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Excluir comanda
router.delete('/natal/comandas/:id', (req, res) => {
  try {
    const { id } = req.params;
    db.prepare('DELETE FROM comandas_natal WHERE id = ?').run(id);
    res.json({ success: true, message: 'Comanda excluída com sucesso!' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Relatório / Resumo de produção da cozinha e financeiro
router.get('/natal/resumo', (req, res) => {
  try {
    const comandas = db.prepare('SELECT * FROM comandas_natal').all() as any[];
    
    let faturamentoTotal = 0;
    let totalPix = 0;
    let totalDinheiro = 0;
    let ticketsEntregues = 0;
    let ticketsPendentes = 0;
    let pedidosAguardandoComprovante = 0;
    let pedidosPendentesConferencia = 0;
    let pedidosPagos = 0;

    const produtosContagem: Record<string, { id: string; nome: string; quantidade: number; valorTotal: number }> = {};

    for (const c of comandas) {
      const status = c.status || (c.ticketEntregue ? 'entregue' : 'pago');
      const val = parseFloat(c.total) || 0;

      if (status === 'aguardando_comprovante') {
        pedidosAguardandoComprovante++;
      } else if (status === 'pendente_conferencia') {
        pedidosPendentesConferencia++;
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
      } else {
        ticketsPendentes++;
      }

      // Contabiliza produtos de pedidos confirmados (pagos ou entregues) ou em conferência
      if (status === 'pago' || status === 'entregue' || status === 'pendente_conferencia') {
        try {
          const itens = JSON.parse(c.itensJson || '[]');
          for (const item of itens) {
            const prodNorm = normalizarItemNatalServer(item);
            const qtd = parseInt(item.quantidade) || 0;
            const subtotal = parseFloat(item.subtotal || item.total) || 0;
            if (!produtosContagem[prodNorm.id]) {
              produtosContagem[prodNorm.id] = { id: prodNorm.id, nome: prodNorm.nome, quantidade: 0, valorTotal: 0 };
            }
            produtosContagem[prodNorm.id].quantidade += qtd;
            produtosContagem[prodNorm.id].valorTotal += subtotal;
          }
        } catch (e) {
          // Ignora item com json corrompido
        }
      }
    }

    res.json({
      totalComandas: comandas.length,
      faturamentoTotal,
      totalPix,
      totalDinheiro,
      ticketsEntregues,
      ticketsPendentes,
      pedidosAguardandoComprovante,
      pedidosPendentesConferencia,
      pedidosPagos,
      produtos: Object.values(produtosContagem)
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// MÓDULO NATAL LUZ - MOVIMENTAÇÕES FINANCEIRAS (DESPESAS, RECEITAS EXTRAS, DEVOLUÇÕES)
// ==========================================

function normalizarMovimentacaoNatalRow(row: any) {
  if (!row) return null;
  const tipo = row.tipo || 'despesa';
  const formaBruta = String(row.formaPagamento || 'pix').toLowerCase();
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
      ? row.repasseStatus === 'transferido'
        ? 'transferido'
        : 'pendente'
      : null;

  return {
    ...row,
    tipo,
    valor: Number(row.valor) || 0,
    formaPagamento,
    status: tipo === 'despesa' && row.status === 'pendente' ? 'pendente' : 'pago',
    isReembolso: tipo === 'despesa' ? Boolean(row.isReembolso) : false,
    repasseStatus,
    repasseData: row.repasseData || null,
    repasseEntradaGeralId: row.repasseEntradaGeralId || null,
    loteImportacao: row.loteImportacao || null
  };
}

function sanitizarPayloadMovimentacaoNatal(body: any) {
  const tipo = body?.tipo;
  if (!['despesa', 'receita_extra', 'devolucao'].includes(tipo)) {
    throw new Error('Tipo de movimentação inválido. Use despesa, receita_extra ou devolucao.');
  }
  const descricao = String(body?.descricao || '').trim();
  if (!descricao) {
    throw new Error('Descrição é obrigatória.');
  }
  const valor = Number(body?.valor);
  if (!Number.isFinite(valor) || valor <= 0) {
    throw new Error('O valor deve ser maior que zero.');
  }

  const data = String(body?.data || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const categoria = String(body?.categoria || (tipo === 'devolucao' ? 'Devolução de Ticket' : 'Outros')).trim() || 'Outros';
  // REGRA INVIOLÁVEL: Devolução de ticket é sempre paga em dinheiro (caixa físico), mesmo se a comanda foi PIX
  const formaBruta = String(body?.formaPagamento || 'pix').toLowerCase();
  const formaPagamento = tipo === 'devolucao'
    ? 'dinheiro'
    : tipo === 'receita_extra' && formaBruta === 'maquininha'
    ? 'maquininha'
    : formaBruta === 'dinheiro'
    ? 'dinheiro'
    : 'pix';
  const status = tipo === 'despesa' && body?.status === 'pendente' ? 'pendente' : 'pago';
  const isReembolso = tipo === 'despesa' && Boolean(body?.isReembolso) ? 1 : 0;
  const beneficiarioReembolso = isReembolso ? String(body?.beneficiarioReembolso || '').trim() || null : null;
  const repasseStatus =
    tipo === 'receita_extra' && formaPagamento === 'maquininha'
      ? body?.repasseStatus === 'transferido'
        ? 'transferido'
        : 'pendente'
      : null;

  return {
    tipo,
    descricao,
    categoria,
    fornecedor: body?.fornecedor ? String(body.fornecedor).trim() : null,
    valor: Math.round((valor + Number.EPSILON) * 100) / 100,
    data,
    formaPagamento,
    status,
    isReembolso,
    beneficiarioReembolso,
    comandaId: body?.comandaId !== undefined && body?.comandaId !== null && String(body.comandaId).trim() !== '' ? Number(body.comandaId) : null,
    comandaCodigo: body?.comandaCodigo ? String(body.comandaCodigo).trim() : null,
    formaOriginalComanda: body?.formaOriginalComanda ? String(body.formaOriginalComanda).trim().toLowerCase() : null,
    observacoes: body?.observacoes ? String(body.observacoes).trim() : null,
    comprovante: body?.comprovante || null,
    repasseStatus,
    repasseData: repasseStatus ? (body?.repasseData ? String(body.repasseData).slice(0, 10) : null) : null,
    repasseEntradaGeralId: repasseStatus && body?.repasseEntradaGeralId ? String(body.repasseEntradaGeralId) : null,
    loteImportacao: body?.loteImportacao ? String(body.loteImportacao).trim() : null
  };
}

router.get('/natal/movimentacoes', (req, res) => {
  try {
    const rows = db.prepare('SELECT * FROM movimentacoes_natal ORDER BY data DESC, id DESC').all() as any[];
    res.json(rows.map(normalizarMovimentacaoNatalRow));
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/natal/movimentacoes', (req, res) => {
  try {
    const dados = sanitizarPayloadMovimentacaoNatal(req.body);
    const agora = new Date().toISOString();

    const stmt = db.prepare(`
      INSERT INTO movimentacoes_natal (
        tipo, descricao, categoria, fornecedor, valor, data, formaPagamento, status,
        isReembolso, beneficiarioReembolso, comandaId, comandaCodigo, formaOriginalComanda,
        observacoes, comprovante, repasseStatus, repasseData, repasseEntradaGeralId, loteImportacao,
        criadaEm, atualizadaEm
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const info = stmt.run(
      dados.tipo,
      dados.descricao,
      dados.categoria,
      dados.fornecedor,
      dados.valor,
      dados.data,
      dados.formaPagamento,
      dados.status,
      dados.isReembolso,
      dados.beneficiarioReembolso,
      dados.comandaId,
      dados.comandaCodigo,
      dados.formaOriginalComanda,
      dados.observacoes,
      dados.comprovante,
      dados.repasseStatus,
      dados.repasseData,
      dados.repasseEntradaGeralId,
      dados.loteImportacao,
      req.body?.criadaEm || agora,
      agora
    );

    const id = Number(info.lastInsertRowid);
    const created = db.prepare('SELECT * FROM movimentacoes_natal WHERE id = ?').get(id);
    res.status(201).json({
      success: true,
      id,
      movimentacao: normalizarMovimentacaoNatalRow(created)
    });
  } catch (error: any) {
    const isValidation = /inválid|obrigatóri|maior que zero/i.test(error?.message || '');
    res.status(isValidation ? 400 : 500).json({ error: error.message });
  }
});

router.put('/natal/movimentacoes/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    const existente = db.prepare('SELECT * FROM movimentacoes_natal WHERE id = ?').get(id) as any;
    if (!existente) {
      return res.status(404).json({ error: 'Movimentação não encontrada.' });
    }

    const dados = sanitizarPayloadMovimentacaoNatal({
      ...existente,
      ...req.body,
      tipo: req.body?.tipo || existente.tipo
    });
    const agora = new Date().toISOString();

    db.prepare(`
      UPDATE movimentacoes_natal SET
        tipo = ?,
        descricao = ?,
        categoria = ?,
        fornecedor = ?,
        valor = ?,
        data = ?,
        formaPagamento = ?,
        status = ?,
        isReembolso = ?,
        beneficiarioReembolso = ?,
        comandaId = ?,
        comandaCodigo = ?,
        formaOriginalComanda = ?,
        observacoes = ?,
        comprovante = ?,
        repasseStatus = ?,
        repasseData = ?,
        repasseEntradaGeralId = ?,
        loteImportacao = ?,
        atualizadaEm = ?
      WHERE id = ?
    `).run(
      dados.tipo,
      dados.descricao,
      dados.categoria,
      dados.fornecedor,
      dados.valor,
      dados.data,
      dados.formaPagamento,
      dados.status,
      dados.isReembolso,
      dados.beneficiarioReembolso,
      dados.comandaId,
      dados.comandaCodigo,
      dados.formaOriginalComanda,
      dados.observacoes,
      req.body?.comprovante === undefined ? existente.comprovante : dados.comprovante,
      dados.repasseStatus,
      dados.repasseData,
      dados.repasseEntradaGeralId,
      dados.loteImportacao ?? existente.loteImportacao ?? null,
      agora,
      id
    );

    const updated = db.prepare('SELECT * FROM movimentacoes_natal WHERE id = ?').get(id);
    res.json({
      success: true,
      id,
      movimentacao: normalizarMovimentacaoNatalRow(updated)
    });
  } catch (error: any) {
    const isValidation = /inválid|obrigatóri|maior que zero/i.test(error?.message || '');
    res.status(isValidation ? 400 : 500).json({ error: error.message });
  }
});

router.patch('/natal/movimentacoes/:id/status', (req, res) => {
  try {
    const id = Number(req.params.id);
    const existente = db.prepare('SELECT * FROM movimentacoes_natal WHERE id = ?').get(id) as any;
    if (!existente) {
      return res.status(404).json({ error: 'Movimentação não encontrada.' });
    }

    const novoStatus = req.body?.status === 'pendente' ? 'pendente' : 'pago';
    const formaFinal =
      existente.tipo === 'devolucao'
        ? 'dinheiro'
        : req.body?.formaPagamento
        ? String(req.body.formaPagamento).toLowerCase() === 'dinheiro'
          ? 'dinheiro'
          : 'pix'
        : existente.formaPagamento;

    db.prepare(`
      UPDATE movimentacoes_natal
      SET status = ?, formaPagamento = ?, atualizadaEm = ?
      WHERE id = ?
    `).run(novoStatus, formaFinal, new Date().toISOString(), id);

    const updated = db.prepare('SELECT * FROM movimentacoes_natal WHERE id = ?').get(id);
    res.json({
      success: true,
      id,
      movimentacao: normalizarMovimentacaoNatalRow(updated)
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.patch('/natal/movimentacoes/:id/repasse', (req, res) => {
  try {
    const id = Number(req.params.id);
    const existente = db.prepare('SELECT * FROM movimentacoes_natal WHERE id = ?').get(id) as any;
    if (!existente) {
      return res.status(404).json({ error: 'Movimentação não encontrada.' });
    }

    const repasseStatus = req.body?.repasseStatus === 'transferido' ? 'transferido' : 'pendente';
    const repasseData =
      repasseStatus === 'transferido'
        ? String(req.body?.repasseData || new Date().toISOString().slice(0, 10)).slice(0, 10)
        : null;
    const repasseEntradaGeralId =
      repasseStatus === 'transferido' && req.body?.repasseEntradaGeralId
        ? String(req.body.repasseEntradaGeralId)
        : null;

    db.prepare(`
      UPDATE movimentacoes_natal
      SET repasseStatus = ?, repasseData = ?, repasseEntradaGeralId = ?, atualizadaEm = ?
      WHERE id = ?
    `).run(repasseStatus, repasseData, repasseEntradaGeralId, new Date().toISOString(), id);

    const updated = db.prepare('SELECT * FROM movimentacoes_natal WHERE id = ?').get(id);
    res.json({
      success: true,
      id,
      movimentacao: normalizarMovimentacaoNatalRow(updated)
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/natal/movimentacoes/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    db.prepare('DELETE FROM movimentacoes_natal WHERE id = ?').run(id);
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// MÓDULO EVENTOS - FECHAMENTO & INTEGRAÇÃO AO SALDO GERAL
// ==========================================

router.get('/eventos/:eventoId/fechamento', (req, res) => {
  try {
    const { eventoId } = req.params;
    const row = db.prepare('SELECT * FROM fechamentos_eventos WHERE eventoId = ?').get(eventoId) as any;
    if (!row) {
      return res.json(null);
    }
    res.json(JSON.parse(row.dadosJson));
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/eventos/:eventoId/fechamento', (req, res) => {
  try {
    const { eventoId } = req.params;
    const agora = new Date().toISOString();
    const dados = {
      ...req.body,
      eventoId,
      atualizadaEm: agora
    };
    db.prepare(`
      INSERT INTO fechamentos_eventos (eventoId, dadosJson, atualizadaEm)
      VALUES (?, ?, ?)
      ON CONFLICT(eventoId) DO UPDATE SET dadosJson = excluded.dadosJson, atualizadaEm = excluded.atualizadaEm
    `).run(eventoId, JSON.stringify(dados), agora);
    res.json({ success: true, fechamento: dados });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/eventos/:eventoId/fechamento', (req, res) => {
  try {
    const { eventoId } = req.params;
    db.prepare('DELETE FROM fechamentos_eventos WHERE eventoId = ?').run(eventoId);
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
