const express = require('express');
const router = express.Router();
const Pedido = require('../models/Pedido');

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

    // Atualiza apenas o campo status
    const pedido = await Pedido.findByIdAndUpdate(
      req.params.id,
      { $set: { status } }, // Usa $set para atualizar apenas o status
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

module.exports = router;