const { Schema, model } = require('mongoose');

const PedidoSchema = new Schema(
  {
    email: { type: String, required: true, trim: true, lowercase: true },
    address: {
      rua: String,
      cidade: String,
      estado: String,
      cep: String
    },
    cartItems: [
      {
        nome: { type: String, required: true },
        preco: { type: Number, required: true },
        quantidade: { type: Number, required: true }
      }
    ],
    valor: { type: Number, required: true },
    status: { 
      type: String, 
      enum: ['pendente', 'aprovado', 'rejeitado', 'finalizado'], // Adicionado 'finalizado'
      default: 'pendente' 
    },
    paymentMethod: { type: String, enum: ['loja', 'cartao', 'pix'], default: 'loja' },
    orderType: { type: String, enum: ['entrega', 'retirada'], default: 'entrega' }
  },
  { timestamps: true }
);

module.exports = model('Pedido', PedidoSchema);