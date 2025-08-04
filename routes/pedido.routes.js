const express = require('express');
const router = express.Router();
const Pedido = require('../models/Pedido');
const ExcelJS = require('exceljs');

function parseAddress(addressString) {
  if (!addressString || typeof addressString !== 'string') return {};
  const parts = addressString.split(',').map(part => part.trim());
  return {
    rua: parts.slice(0, -2).join(', ') || '',
    cidade: parts[parts.length - 2] || '',
    estado: parts[parts.length - 1] || '',
    cep: parts.length > 3 ? parts[parts.length - 3] : ''
  };
}

router.post('/', async (req, res) => {
  console.log('POST /api/pedidos, Corpo:', req.body);

  if (!req.body.email) {
    return res.status(400).json({ message: 'Campo email é obrigatório' });
  }
  if (!req.body.valor) {
    return res.status(400).json({ message: 'Campo valor é obrigatório' });
  }

  try {
    const pedidoData = {
      email: req.body.email.trim().toLowerCase(),
      valor: parseFloat(req.body.valor),
      address: req.body.address ? parseAddress(req.body.address) : {},
      cartItems: Array.isArray(req.body.cartItems)
        ? req.body.cartItems.map(item => ({
            nome: item.name,
            preco: parseFloat(item.price),
            quantidade: parseInt(item.quantity, 10)
          }))
        : [],
      paymentMethod: req.body.paymentMethod || 'loja',
      orderType: req.body.orderType || 'entrega',
      status: 'pendente'
    };

    const pedido = new Pedido(pedidoData);
    await pedido.save();
    res.status(201).json(pedido);
  } catch (error) {
    console.error('Erro ao criar pedido:', error);
    res.status(500).json({ message: 'Erro ao criar pedido', error: error.message });
  }
});

router.get('/email/:email', async (req, res) => {
  try {
    const pedidos = await Pedido.find({ email: req.params.email });
    res.json(pedidos);
  } catch (error) {
    res.status(500).json({ message: 'Erro ao buscar pedidos', error: error.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const pedido = await Pedido.findById(req.params.id);
    if (!pedido) return res.status(404).json({ message: 'Pedido não encontrado' });
    res.json(pedido);
  } catch (error) {
    res.status(500).json({ message: 'Erro ao buscar pedido', error: error.message });
  }
});

router.get('/status/:status', async (req, res) => {
  try {
    const pedidos = await Pedido.find({ status: req.params.status });
    res.json(pedidos);
  } catch (error) {
    res.status(500).json({ message: 'Erro ao buscar pedidos por status', error: error.message });
  }
});

router.put('/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    console.log(`PUT /api/pedidos/${req.params.id}/status, Corpo:`, req.body);

    if (!status) {
      return res.status(400).json({ message: 'Campo status é obrigatório' });
    }

    const pedido = await Pedido.findByIdAndUpdate(
      req.params.id,
      { $set: { status } },
      { new: true, runValidators: true }
    );

    if (!pedido) {
      return res.status(404).json({ message: 'Pedido não encontrado' });
    }

    res.json(pedido);
  } catch (error) {
    console.error('Erro ao atualizar status:', error);
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: 'Status inválido', errors: error.errors });
    }
    res.status(500).json({ message: 'Erro ao atualizar status', error: error.message });
  }
});

router.delete('/clear-and-report', async (req, res) => {
  try {
    // Buscar todos os pedidos
    const pedidos = await Pedido.find();

    if (pedidos.length === 0) {
      return res.status(200).json({ message: 'Nenhum pedido encontrado para exportar' });
    }

    // Calcular estatísticas
    const totalPedidos = pedidos.length;
    const valorTotal = pedidos.reduce((sum, pedido) => sum + pedido.valor, 0);
    const pedidosRejeitados = pedidos.filter(p => p.status === 'rejeitado').length;
    const pedidosFinalizados = pedidos.filter(p => p.status === 'finalizado').length;
    
    const percentagemRejeitados = ((pedidosRejeitados / totalPedidos) * 100).toFixed(2);
    const percentagemFinalizados = ((pedidosFinalizados / totalPedidos) * 100).toFixed(2);

    // Criar workbook Excel
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Pedidos');

    // Definir cabeçalhos
    worksheet.columns = [
      { header: 'ID', key: '_id', width: 24 },
      { header: 'Email', key: 'email', width: 30 },
      { header: 'Valor', key: 'valor', width: 15 },
      { header: 'Status', key: 'status', width: 15 },
      { header: 'Método Pagamento', key: 'paymentMethod', width: 20 },
      { header: 'Tipo Pedido', key: 'orderType', width: 15 },
      { header: 'Data Criação', key: 'createdAt', width: 20 },
      { header: 'Endereço', key: 'address', width: 40 },
      { header: 'Itens', key: 'cartItems', width: 50 }
    ];

    // Adicionar dados dos pedidos
    pedidos.forEach(pedido => {
      worksheet.addRow({
        _id: pedido._id,
        email: pedido.email,
        valor: pedido.valor,
        status: pedido.status,
        paymentMethod: pedido.paymentMethod,
        orderType: pedido.orderType,
        createdAt: pedido.createdAt,
        address: `${pedido.address.rua}, ${pedido.address.cidade}, ${pedido.address.estado}, ${pedido.address.cep}`,
        cartItems: JSON.stringify(pedido.cartItems.map(item => ({
          nome: item.nome,
          preco: item.preco,
          quantidade: item.quantidade
        })))
      });
    });

    // Adicionar planilha de estatísticas
    const statsWorksheet = workbook.addWorksheet('Estatísticas');
    statsWorksheet.columns = [
      { header: 'Métrica', key: 'metrica', width: 30 },
      { header: 'Valor', key: 'valor', width: 20 }
    ];

    statsWorksheet.addRows([
      { metrica: 'Valor Total Ganho', valor: valorTotal.toFixed(2) },
      { metrica: 'Total de Pedidos', valor: totalPedidos },
      { metrica: 'Pedidos Rejeitados', valor: pedidosRejeitados },
      { metrica: 'Percentagem Rejeitados', valor: `${percentagemRejeitados}%` },
      { metrica: 'Pedidos Finalizados', valor: pedidosFinalizados },
      { metrica: 'Percentagem Finalizados', valor: `${percentagemFinalizados}%` }
    ]);

    // Gerar nome do arquivo com timestamp
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const fileName = `pedidos-report-${timestamp}.xlsx`;

    // Criar buffer do arquivo Excel
    const buffer = await workbook.xlsx.writeBuffer();

    // Limpar o banco de dados
    await Pedido.deleteMany({});

    // Configurar headers para download
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);

    // Enviar o arquivo Excel como resposta
    res.status(200).send(buffer);

  } catch (error) {
    console.error('Erro ao limpar banco e gerar relatório:', error);
    res.status(500).json({ message: 'Erro ao processar a solicitação', error: error.message });
  }
});

module.exports = router;