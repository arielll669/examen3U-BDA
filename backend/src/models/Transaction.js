const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
  transactionCode: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  type: {
    type: String,
    enum: ['TRANSFERENCIA', 'RECARGA'],
    required: true
  },
  originAccountId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Account',
    required: true
  },
  destinationAccountId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Account'
  },
  cardId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Card'
  },
  amount: {
    type: Number,
    required: true,
    min: 0.01
  },
  commission: {
    type: Number,
    default: 0,
    min: 0
  },
  totalAmount: {
    type: Number,
    required: true
  },
  currency: {
    type: String,
    default: 'USD'
  },
  description: {
    type: String,
    trim: true
  },
  status: {
    type: String,
    enum: ['PENDIENTE', 'CONFIRMADA', 'FALLIDA', 'REVERSADA'],
    default: 'PENDIENTE'
  },
  isInterbank: {
    type: Boolean,
    default: false
  },
  originBankId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Bank'
  },
  destinationBankId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Bank'
  },
  failureReason: {
    type: String,
    trim: true
  },
  confirmedAt: {
    type: Date
  },
  reversedAt: {
    type: Date
  }
}, {
  timestamps: true
});

transactionSchema.index({ originAccountId: 1, createdAt: -1 });
transactionSchema.index({ destinationAccountId: 1, createdAt: -1 });
transactionSchema.index({ status: 1 });
transactionSchema.index({ transactionCode: 1 });

module.exports = mongoose.model('Transaction', transactionSchema);