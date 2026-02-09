const User = require('../models/User');
const Account = require('../models/Account');
const Bank = require('../models/Bank');
const PaymentIdentifier = require('../models/PaymentIdentifier');
const generateToken = require('../utils/generateToken');

// @desc    Registrar usuario
// @route   POST /api/auth/register
// @access  Public
const register = async (req, res) => {
  try {
    const { firstName, lastName, documentType, documentNumber, email, phone, password, dateOfBirth } = req.body;

    // Validar campos requeridos
    if (!firstName || !lastName || !documentType || !documentNumber || !email || !phone || !password || !dateOfBirth) {
      return res.status(400).json({ message: 'Por favor complete todos los campos requeridos' });
    }

    // Verificar si el usuario ya existe
    const userExists = await User.findOne({ 
      $or: [{ email }, { documentNumber }] 
    });

    if (userExists) {
      return res.status(400).json({ message: 'El usuario ya existe con ese email o documento' });
    }

    // Crear usuario
    const user = await User.create({
      firstName,
      lastName,
      documentType,
      documentNumber,
      email,
      phone,
      password,
      dateOfBirth,
      status: 'ACTIVE'
    });

    if (user) {
      res.status(201).json({
        _id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        token: generateToken(user._id)
      });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error al registrar usuario', error: error.message });
  }
};

// @desc    Login de usuario
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validar campos
    if (!email || !password) {
      return res.status(400).json({ message: 'Por favor proporcione email y contraseña' });
    }

    // Buscar usuario
    const user = await User.findOne({ email });

    if (!user) {
      return res.status(401).json({ message: 'Credenciales inválidas' });
    }

    // Verificar contraseña
    const isMatch = await user.comparePassword(password);

    if (!isMatch) {
      return res.status(401).json({ message: 'Credenciales inválidas' });
    }

    // Verificar estado del usuario
    if (user.status !== 'ACTIVE') {
      return res.status(401).json({ message: 'Usuario inactivo o bloqueado' });
    }

    // Obtener cuenta y payment identifier del usuario
    const account = await Account.findOne({ userId: user._id }).populate('bankId');
    const paymentIdentifier = await PaymentIdentifier.findOne({ userId: user._id });

    res.json({
      _id: user._id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      phone: user.phone,
      documentType: user.documentType,
      documentNumber: user.documentNumber,
      account: account ? {
        _id: account._id,
        accountNumber: account.accountNumber,
        accountType: account.accountType,
        balance: account.balance,
        bank: account.bankId
      } : null,
      paymentIdentifier: paymentIdentifier ? {
        identifierValue: paymentIdentifier.identifierValue,
        identifierType: paymentIdentifier.identifierType
      } : null,
      token: generateToken(user._id)
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error al iniciar sesión', error: error.message });
  }
};

// @desc    Obtener perfil de usuario
// @route   GET /api/auth/profile
// @access  Private
const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    const account = await Account.findOne({ userId: user._id }).populate('bankId');
    const paymentIdentifier = await PaymentIdentifier.findOne({ userId: user._id });

    res.json({
      user,
      account,
      paymentIdentifier
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error al obtener perfil', error: error.message });
  }
};

module.exports = { register, login, getProfile };