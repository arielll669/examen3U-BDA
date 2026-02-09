const Transaction = require('../models/Transaction');
const Account = require('../models/Account');
const Card = require('../models/Card');
const Commission = require('../models/Commission');
const mongoose = require('mongoose');

// @desc    Realizar recarga
// @route   POST /api/recharge
// @access  Private
const createRecharge = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { 
      cardNumber, 
      cardHolderName, 
      expirationDate, 
      cvv, 
      amount, 
      description 
    } = req.body;

    // Validaciones
    if (!cardNumber || !cardHolderName || !expirationDate || !cvv || !amount) {
      await session.abortTransaction();
      return res.status(400).json({ 
        message: 'Todos los datos de la tarjeta y monto son requeridos' 
      });
    }

    if (amount <= 0) {
      await session.abortTransaction();
      return res.status(400).json({ message: 'El monto debe ser mayor a 0' });
    }

    if (amount < 10) {
      await session.abortTransaction();
      return res.status(400).json({ message: 'El monto mínimo de recarga es $10' });
    }

    if (amount > 1000) {
      await session.abortTransaction();
      return res.status(400).json({ message: 'El monto máximo de recarga es $1000' });
    }

    // Validar formato de tarjeta
    const cardNumberClean = cardNumber.replace(/\s/g, '');
    if (!/^\d{15,16}$/.test(cardNumberClean)) {
      await session.abortTransaction();
      return res.status(400).json({ message: 'Número de tarjeta inválido' });
    }

    // Validar formato de fecha de expiración
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expirationDate)) {
      await session.abortTransaction();
      return res.status(400).json({ 
        message: 'Formato de fecha de expiración inválido (MM/YY)' 
      });
    }

    // Validar CVV
    if (!/^\d{3,4}$/.test(cvv)) {
      await session.abortTransaction();
      return res.status(400).json({ message: 'CVV inválido' });
    }

    // Validar fecha de expiración no esté vencida
    const [expMonth, expYear] = expirationDate.split('/');
    const expDate = new Date(2000 + parseInt(expYear), parseInt(expMonth) - 1);
    const now = new Date();
    
    if (expDate < now) {
      await session.abortTransaction();
      return res.status(400).json({ message: 'La tarjeta está vencida' });
    }

    // Obtener cuenta del usuario
    const account = await Account.findOne({ userId: req.user._id })
      .populate('bankId')
      .session(session);

    if (!account) {
      await session.abortTransaction();
      return res.status(404).json({ message: 'Cuenta no encontrada' });
    }

    // Verificar estado de cuenta
    if (account.status !== 'ACTIVE') {
      await session.abortTransaction();
      return res.status(400).json({ message: 'Cuenta no está activa' });
    }

    // Buscar o crear tarjeta
    let card = await Card.findOne({ 
      cardNumber: cardNumberClean,
      userId: req.user._id 
    }).session(session);

    if (!card) {
      // Determinar marca de tarjeta
      let cardBrand = 'VISA';
      if (cardNumberClean.startsWith('5')) cardBrand = 'MASTERCARD';
      else if (cardNumberClean.startsWith('3')) cardBrand = 'AMERICAN_EXPRESS';

      // Crear nueva tarjeta
      card = await Card.create([{
        userId: req.user._id,
        cardNumber: cardNumberClean,
        cardHolderName: cardHolderName.toUpperCase(),
        expirationDate,
        cvv,
        cardType: 'DEBITO',
        cardBrand,
        issuerBank: 'Banco Externo',
        status: 'ACTIVE'
      }], { session });
      card = card[0];
    } else {
      // Validar datos de tarjeta existente
      if (card.cvv !== cvv || card.expirationDate !== expirationDate) {
        await session.abortTransaction();
        return res.status(400).json({ message: 'Datos de tarjeta incorrectos' });
      }

      if (card.status !== 'ACTIVE') {
        await session.abortTransaction();
        return res.status(400).json({ message: 'La tarjeta no está activa' });
      }
    }

    // Calcular comisión fija
    const commission = parseFloat(process.env.RECHARGE_COMMISSION_FEE);
    const totalAmount = amount + commission;

    // Generar código de transacción único
    const transactionCode = 'RCG' + Date.now() + Math.floor(Math.random() * 1000);

    // Crear transacción de recarga
    const transaction = await Transaction.create([{
      transactionCode,
      type: 'RECARGA',
      originAccountId: account._id,
      cardId: card._id,
      amount,
      commission,
      totalAmount,
      currency: 'USD',
      description: description || 'Recarga desde tarjeta externa',
      status: 'PENDIENTE',
      isInterbank: false,
      originBankId: account.bankId._id
    }], { session });

    // Simular validación de tarjeta externa (en producción sería una API real)
    const isCardValid = Math.random() > 0.1; // 90% de éxito

    if (!isCardValid) {
      transaction[0].status = 'FALLIDA';
      transaction[0].failureReason = 'Tarjeta rechazada por el emisor';
      await transaction[0].save({ session });
      await session.commitTransaction();
      
      return res.status(400).json({
        message: 'Recarga fallida',
        reason: 'Tarjeta rechazada por el emisor',
        transaction: transaction[0]
      });
    }

    // Acreditar saldo a la cuenta
    account.balance += amount;
    await account.save({ session });

    // Registrar comisión
    await Commission.create([{
      transactionId: transaction[0]._id,
      accountId: account._id,
      commissionType: 'RECARGA',
      baseAmount: amount,
      commissionRate: null,
      commissionAmount: commission
    }], { session });

    // Confirmar transacción
    transaction[0].status = 'CONFIRMADA';
    transaction[0].confirmedAt = new Date();
    await transaction[0].save({ session });

    // Commit de la transacción
    await session.commitTransaction();

    // Poblar datos para respuesta
    const populatedTransaction = await Transaction.findById(transaction[0]._id)
      .populate('originAccountId')
      .populate('cardId')
      .populate('originBankId');

    res.status(201).json({
      message: 'Recarga realizada exitosamente',
      transaction: populatedTransaction,
      newBalance: account.balance
    });

  } catch (error) {
    await session.abortTransaction();
    console.error(error);
    res.status(500).json({ 
      message: 'Error al realizar recarga', 
      error: error.message 
    });
  } finally {
    session.endSession();
  }
};

// @desc    Obtener historial de recargas
// @route   GET /api/recharge/history
// @access  Private
const getRechargeHistory = async (req, res) => {
  try {
    const { status, startDate, endDate, limit = 50 } = req.query;

    // Obtener cuenta del usuario
    const account = await Account.findOne({ userId: req.user._id });

    if (!account) {
      return res.status(404).json({ message: 'Cuenta no encontrada' });
    }

    // Construir query
    const query = {
      originAccountId: account._id,
      type: 'RECARGA'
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
      .populate('cardId')
      .populate('originBankId')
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

// @desc    Obtener tarjetas guardadas del usuario
// @route   GET /api/recharge/cards
// @access  Private
const getSavedCards = async (req, res) => {
  try {
    const cards = await Card.find({ 
      userId: req.user._id,
      status: 'ACTIVE'
    }).select('-cvv'); // No devolver CVV por seguridad

    res.json({
      count: cards.length,
      cards
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ 
      message: 'Error al obtener tarjetas', 
      error: error.message 
    });
  }
};

module.exports = {
  createRecharge,
  getRechargeHistory,
  getSavedCards
};