const mongoose = require('mongoose');

const cardSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  cardNumber: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  cardHolderName: {
    type: String,
    required: true,
    trim: true
  },
  expirationDate: {
    type: String,
    required: true,
    match: /^(0[1-9]|1[0-2])\/\d{2}$/
  },
  cvv: {
    type: String,
    required: true,
    minlength: 3,
    maxlength: 4
  },
  cardType: {
    type: String,
    enum: ['DEBITO', 'CREDITO'],
    required: true
  },
  cardBrand: {
    type: String,
    enum: ['VISA', 'MASTERCARD', 'AMERICAN_EXPRESS', 'DISCOVER'],
    required: true
  },
  issuerBank: {
    type: String,
    required: true,
    trim: true
  },
  status: {
    type: String,
    enum: ['ACTIVE', 'EXPIRED', 'BLOCKED'],
    default: 'ACTIVE'
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Card', cardSchema);