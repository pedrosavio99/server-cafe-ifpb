require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const pedidoRoutes = require('./routes/pedido.routes');

const app = express();

app.use(cors());
app.use(express.json()); // Middleware para parsear JSON

// Log para depuração
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  console.log('Cabeçalhos:', req.headers);
  console.log('Corpo:', req.body);
  next();
});

app.use('/api/pedidos', pedidoRoutes);

mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log('MongoDB conectado');
    app.listen(process.env.PORT || 3333, () =>
      console.log(`Servidor na porta ${process.env.PORT || 3333}`)
    );
  })
  .catch(err => console.error('Erro ao conectar no MongoDB:', err));