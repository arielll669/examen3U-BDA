const Transaction = require('../models/Transaction');
const Account = require('../models/Account');
const PaymentIdentifier = require('../models/PaymentIdentifier');
const Commission = require('../models/Commission');
const mongoose = require('mongoose');

// @desc    Realizar transferencia
// @route   POST /api/transfer
// @access  Private
const createTransfer = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { destinationEmail, amount, description } = req.body;

    // Validaciones
    if (!destinationEmail || !amount) {
      await session.abortTransaction();
      return res.status(400).json({ message: 'Email destino y monto son requeridos' });
    }

    if (amount <= 0) {
      await session.abortTransaction();
      return res.status(400).json({ message: 'El monto debe ser mayor a 0' });
    }

    // Obtener cuenta origen
    const originAccount = await Account.findOne({ userId: req.user._id })
      .populate('bankId')
      .session(session);

    if (!originAccount) {
      await session.abortTransaction();
      return res.status(404).json({ message: 'Cuenta origen no encontrada' });
    }

    // Verificar estado de cuenta origen
    if (originAccount.status !== 'ACTIVE') {
      await session.abortTransaction();
      return res.status(400).json({ message: 'Cuenta origen no está activa' });
    }

    // Buscar destinatario por email Deuna
    const destinationIdentifier = await PaymentIdentifier.findOne({ 
      identifierValue: destinationEmail.toLowerCase(),
      isActive: true 
    }).session(session);

    if (!destinationIdentifier) {
      await session.abortTransaction();
      return res.status(404).json({ message: 'Destinatario no encontrado en Deuna' });
    }

    // Obtener cuenta destino
    const destinationAccount = await Account.findById(destinationIdentifier.accountId)
      .populate('bankId')
      .session(session);

    if (!destinationAccount) {
      await session.abortTransaction();
      return res.status(404).json({ message: 'Cuenta destino no encontrada' });
    }

    // Verificar que no sea la misma cuenta
    if (originAccount._id.toString() === destinationAccount._id.toString()) {
      await session.abortTransaction();
      return res.status(400).json({ message: 'No puede transferir a su propia cuenta' });
    }

    // Verificar si es transferencia interbancaria
    const isInterbank = originAccount.bankId._id.toString() !== destinationAccount.bankId._id.toString();

    // Calcular comisión
    let commission = 0;
    if (isInterbank) {
      commission = amount * parseFloat(process.env.INTERBANK_COMMISSION_RATE);
      commission = Math.round(commission * 100) / 100; // Redondear a 2 decimales
    }

    const totalAmount = amount + commission;

    // Verificar saldo suficiente
    if (originAccount.balance < totalAmount) {
      await session.abortTransaction();
      return res.status(400).json({ 
        message: 'Saldo insuficiente',
        required: totalAmount,
        available: originAccount.balance
      });
    }

    // Verificar límite diario
    if (originAccount.dailyUsed + totalAmount > originAccount.dailyLimit) {
      await session.abortTransaction();
      return res.status(400).json({ 
        message: 'Límite diario excedido',
        dailyLimit: originAccount.dailyLimit,
        dailyUsed: originAccount.dailyUsed
      });
    }

    // Generar código de transacción único
    const transactionCode = 'TXN' + Date.now() + Math.floor(Math.random() * 1000);

    // Crear transacción
    const transaction = await Transaction.create([{
      transactionCode,
      type: 'TRANSFERENCIA',
      originAccountId: originAccount._id,
      destinationAccountId: destinationAccount._id,
      amount,
      commission,
      totalAmount,
      currency: 'USD',
      description: description || `Transferencia a ${destinationEmail}`,
      status: 'PENDIENTE',
      isInterbank,
      originBankId: originAccount.bankId._id,
      destinationBankId: destinationAccount.bankId._id
    }], { session });

    // Actualizar saldos
    originAccount.balance -= totalAmount;
    originAccount.dailyUsed += totalAmount;
    await originAccount.save({ session });

    destinationAccount.balance += amount;
    await destinationAccount.save({ session });

    // Registrar comisión si existe
    if (commission > 0) {
      await Commission.create([{
        transactionId: transaction[0]._id,
        accountId: originAccount._id,
        commissionType: 'INTERBANCARIA',
        baseAmount: amount,
        commissionRate: parseFloat(process.env.INTERBANK_COMMISSION_RATE),
        commissionAmount: commission
      }], { session });
    }

    // Confirmar transacción
    transaction[0].status = 'CONFIRMADA';
    transaction[0].confirmedAt = new Date();
    await transaction[0].save({ session });

    // Commit de la transacción
    await session.commitTransaction();

    // Poblar datos para respuesta
    const populatedTransaction = await Transaction.findById(transaction[0]._id)
      .populate('originAccountId')
      .populate('destinationAccountId')
      .populate('originBankId')
      .populate('destinationBankId');

    res.status(201).json({
      message: 'Transferencia realizada exitosamente',
      transaction: populatedTransaction,
      newBalance: originAccount.balance
    });

  } catch (error) {
    await session.abortTransaction();
    console.error(error);
    res.status(500).json({ 
      message: 'Error al realizar transferencia', 
      error: error.message 
    });
  } finally {
    session.endSession();
  }
};

// @desc    Obtener historial de transferencias
// @route   GET /api/transfer/history
// @access  Private
const getTransferHistory = async (req, res) => {
  try {
    const { status, startDate, endDate, limit = 50 } = req.query;

    const account = await Account.findOne({ userId: req.user._id });

    if (!account) {
      return res.status(404).json({ message: 'Cuenta no encontrada' });
    }

    // Construir query
    const query = {
      $or: [
        { originAccountId: account._id },
        { destinationAccountId: account._id }
      ],
      type: 'TRANSFERENCIA'
    };

    if (status) {
      query.status = status.toUpperCase();
    }

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    // Buscar transacciones
    const transactions = await Transaction.find(query)
      .populate('originAccountId')
      .populate('destinationAccountId')
      .populate('originBankId')
      .populate('destinationBankId')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit));

    res.json({
      count: transactions.length,
      transactions
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ 
      message: 'Error al obtener historial', 
      error: error.message 
    });
  }
};

// @desc    Obtener detalles de una transferencia
// @route   GET /api/transfer/:id
// @access  Private
const getTransferById = async (req, res) => {
  try {
    const transaction = await Transaction.findById(req.params.id)
      .populate('originAccountId')
      .populate('destinationAccountId')
      .populate('originBankId')
      .populate('destinationBankId');

    if (!transaction) {
      return res.status(404).json({ message: 'Transacción no encontrada' });
    }

    // Verificar que el usuario tenga acceso a esta transacción
    const account = await Account.findOne({ userId: req.user._id });
    
    const hasAccess = 
      transaction.originAccountId._id.toString() === account._id.toString() ||
      transaction.destinationAccountId._id.toString() === account._id.toString();

    if (!hasAccess) {
      return res.status(403).json({ message: 'No tiene acceso a esta transacción' });
    }

    res.json(transaction);

  } catch (error) {
    console.error(error);
    res.status(500).json({ 
      message: 'Error al obtener transacción', 
      error: error.message 
    });
  }
};

module.exports = {
  createTransfer,
  getTransferHistory,
  getTransferById
};