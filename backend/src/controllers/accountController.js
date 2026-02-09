const Account = require('../models/Account');
const Transaction = require('../models/Transaction');
const PaymentIdentifier = require('../models/PaymentIdentifier');

// @desc    Obtener información de cuenta
// @route   GET /api/account
// @access  Private
const getAccount = async (req, res) => {
  try {
    const account = await Account.findOne({ userId: req.user._id })
      .populate('bankId')
      .populate('userId', '-password');

    if (!account) {
      return res.status(404).json({ message: 'Cuenta no encontrada' });
    }

    const paymentIdentifier = await PaymentIdentifier.findOne({ 
      userId: req.user._id 
    });

    res.json({
      account,
      paymentIdentifier
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ 
      message: 'Error al obtener cuenta', 
      error: error.message 
    });
  }
};

// @desc    Obtener balance de cuenta
// @route   GET /api/account/balance
// @access  Private
const getBalance = async (req, res) => {
  try {
    const account = await Account.findOne({ userId: req.user._id });

    if (!account) {
      return res.status(404).json({ message: 'Cuenta no encontrada' });
    }

    res.json({
      balance: account.balance,
      currency: account.currency,
      dailyLimit: account.dailyLimit,
      dailyUsed: account.dailyUsed,
      dailyAvailable: account.dailyLimit - account.dailyUsed
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ 
      message: 'Error al obtener balance', 
      error: error.message 
    });
  }
};

// @desc    Obtener todas las transacciones (transferencias + recargas)
// @route   GET /api/account/transactions
// @access  Private
const getAllTransactions = async (req, res) => {
  try {
    const { status, type, startDate, endDate, limit = 50 } = req.query;

    // Obtener cuenta del usuario
    const account = await Account.findOne({ userId: req.user._id });

    if (!account) {
      return res.status(404).json({ message: 'Cuenta no encontrada' });
    }

    // Construir query
    const query = {
      $or: [
        { originAccountId: account._id },
        { destinationAccountId: account._id }
      ]
    };

    if (status) {
      query.status = status.toUpperCase();
    }

    if (type) {
      query.type = type.toUpperCase();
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
      .populate('cardId')
      .populate('originBankId')
      .populate('destinationBankId')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit));

    // Estadísticas
    const stats = {
      total: transactions.length,
      transferencias: transactions.filter(t => t.type === 'TRANSFERENCIA').length,
      recargas: transactions.filter(t => t.type === 'RECARGA').length,
      confirmadas: transactions.filter(t => t.status === 'CONFIRMADA').length,
      pendientes: transactions.filter(t => t.status === 'PENDIENTE').length,
      fallidas: transactions.filter(t => t.status === 'FALLIDA').length
    };

    res.json({
      stats,
      transactions
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ 
      message: 'Error al obtener transacciones', 
      error: error.message 
    });
  }
};

// @desc    Buscar usuario por email Deuna
// @route   GET /api/account/search/:email
// @access  Private
const searchByEmail = async (req, res) => {
  try {
    const { email } = req.params;

    const paymentIdentifier = await PaymentIdentifier.findOne({ 
      identifierValue: email.toLowerCase(),
      isActive: true
    }).populate({
      path: 'userId',
      select: 'firstName lastName email'
    }).populate({
      path: 'accountId',
      select: 'accountNumber accountType',
      populate: {
        path: 'bankId',
        select: 'name code'
      }
    });

    if (!paymentIdentifier) {
      return res.status(404).json({ 
        message: 'Usuario no encontrado en Deuna' 
      });
    }

    // No devolver información completa por seguridad
    res.json({
      found: true,
      recipient: {
        name: `${paymentIdentifier.userId.firstName} ${paymentIdentifier.userId.lastName}`,
        email: paymentIdentifier.identifierValue,
        bank: paymentIdentifier.accountId.bankId.name
      }
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ 
      message: 'Error al buscar usuario', 
      error: error.message 
    });
  }
};

module.exports = {
  getAccount,
  getBalance,
  getAllTransactions,
  searchByEmail
};