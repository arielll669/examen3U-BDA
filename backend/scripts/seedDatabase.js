require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const connectDB = require('../src/config/database');

// Importar modelos
const User = require('../src/models/User');
const Bank = require('../src/models/Bank');
const Account = require('../src/models/Account');
const Card = require('../src/models/Card');
const PaymentIdentifier = require('../src/models/PaymentIdentifier');
const Transaction = require('../src/models/Transaction');
const Commission = require('../src/models/Commission');

// Datos de bancos
const banks = [
  { code: 'PICHINCHA', name: 'Banco Pichincha', country: 'Ecuador' },
  { code: 'GUAYAQUIL', name: 'Banco de Guayaquil', country: 'Ecuador' },
  { code: 'PACIFICO', name: 'Banco del Pacífico', country: 'Ecuador' },
  { code: 'PRODUBANCO', name: 'Produbanco', country: 'Ecuador' },
  { code: 'BOLIVARIANO', name: 'Banco Bolivariano', country: 'Ecuador' },
  { code: 'INTERNACIONAL', name: 'Banco Internacional', country: 'Ecuador' },
  { code: 'AUSTRO', name: 'Banco del Austro', country: 'Ecuador' },
  { code: 'MACHALA', name: 'Banco de Machala', country: 'Ecuador' },
  { code: 'LOJA', name: 'Banco de Loja', country: 'Ecuador' },
  { code: 'SOLIDARIO', name: 'Banco Solidario', country: 'Ecuador' }
];

// Datos de usuarios
const users = [
  {
    firstName: 'Carlos',
    lastName: 'Morales',
    documentType: 'CEDULA',
    documentNumber: '1720345678',
    email: 'carlos.morales@email.com',
    phone: '0987654321',
    password: 'Password123',
    dateOfBirth: new Date('1990-05-15'),
    address: { street: 'Av. 10 de Agosto', city: 'Quito', province: 'Pichincha', postalCode: '170150' }
  },
  {
    firstName: 'María',
    lastName: 'Rodríguez',
    documentType: 'CEDULA',
    documentNumber: '0923456789',
    email: 'maria.rodriguez@email.com',
    phone: '0998765432',
    password: 'Password123',
    dateOfBirth: new Date('1988-08-22'),
    address: { street: 'Malecón 2000', city: 'Guayaquil', province: 'Guayas', postalCode: '090150' }
  },
  {
    firstName: 'Juan',
    lastName: 'Pérez',
    documentType: 'CEDULA',
    documentNumber: '1804567890',
    email: 'juan.perez@email.com',
    phone: '0976543210',
    password: 'Password123',
    dateOfBirth: new Date('1992-03-10'),
    address: { street: 'Av. de las Américas', city: 'Cuenca', province: 'Azuay', postalCode: '010150' }
  },
  {
    firstName: 'Ana',
    lastName: 'López',
    documentType: 'CEDULA',
    documentNumber: '1105678901',
    email: 'ana.lopez@email.com',
    phone: '0965432109',
    password: 'Password123',
    dateOfBirth: new Date('1995-11-30'),
    address: { street: 'Calle Larga', city: 'Loja', province: 'Loja', postalCode: '110150' }
  },
  {
    firstName: 'Pedro',
    lastName: 'García',
    documentType: 'CEDULA',
    documentNumber: '0706789012',
    email: 'pedro.garcia@email.com',
    phone: '0954321098',
    password: 'Password123',
    dateOfBirth: new Date('1987-07-18'),
    address: { street: 'Av. Juan Tanca Marengo', city: 'Machala', province: 'El Oro', postalCode: '070150' }
  },
  {
    firstName: 'Laura',
    lastName: 'Martínez',
    documentType: 'CEDULA',
    documentNumber: '1607890123',
    email: 'laura.martinez@email.com',
    phone: '0943210987',
    password: 'Password123',
    dateOfBirth: new Date('1993-12-25'),
    address: { street: 'Av. Los Shyris', city: 'Quito', province: 'Pichincha', postalCode: '170151' }
  },
  {
    firstName: 'Diego',
    lastName: 'Sánchez',
    documentType: 'CEDULA',
    documentNumber: '0908901234',
    email: 'diego.sanchez@email.com',
    phone: '0932109876',
    password: 'Password123',
    dateOfBirth: new Date('1991-04-05'),
    address: { street: 'Av. Francisco de Orellana', city: 'Guayaquil', province: 'Guayas', postalCode: '090151' }
  },
  {
    firstName: 'Sofía',
    lastName: 'Ramírez',
    documentType: 'CEDULA',
    documentNumber: '1809012345',
    email: 'sofia.ramirez@email.com',
    phone: '0921098765',
    password: 'Password123',
    dateOfBirth: new Date('1994-09-14'),
    address: { street: 'Calle Bolívar', city: 'Cuenca', province: 'Azuay', postalCode: '010151' }
  },
  {
    firstName: 'Miguel',
    lastName: 'Torres',
    documentType: 'CEDULA',
    documentNumber: '1310123456',
    email: 'miguel.torres@email.com',
    phone: '0910987654',
    password: 'Password123',
    dateOfBirth: new Date('1989-02-28'),
    address: { street: 'Av. Universitaria', city: 'Ambato', province: 'Tungurahua', postalCode: '180150' }
  },
  {
    firstName: 'Valentina',
    lastName: 'Flores',
    documentType: 'CEDULA',
    documentNumber: '1501234567',
    email: 'valentina.flores@email.com',
    phone: '0909876543',
    password: 'Password123',
    dateOfBirth: new Date('1996-06-20'),
    address: { street: 'Av. Cevallos', city: 'Ambato', province: 'Tungurahua', postalCode: '180151' }
  }
];

// Función para generar número de cuenta
const generateAccountNumber = (bankCode, index) => {
  return `${bankCode}${String(index).padStart(10, '0')}`;
};

// Función para generar número de tarjeta
const generateCardNumber = (index) => {
  const prefix = ['4', '5', '3'][index % 3]; // Visa, Mastercard, Amex
  return prefix + String(Math.floor(Math.random() * 1e15)).padStart(15, '0');
};

// Función para generar código de transacción
const generateTransactionCode = () => {
  return 'TXN' + Date.now() + Math.floor(Math.random() * 1000);
};

// Función principal de seed
const seedDatabase = async () => {
  try {
    await connectDB();
    
    console.log('  Limpiando base de datos...');
    await User.deleteMany({});
    await Bank.deleteMany({});
    await Account.deleteMany({});
    await Card.deleteMany({});
    await PaymentIdentifier.deleteMany({});
    await Transaction.deleteMany({});
    await Commission.deleteMany({});
    
    console.log('🏦 Insertando bancos...');
    const createdBanks = await Bank.insertMany(banks);
    console.log(`✅ ${createdBanks.length} bancos creados`);
    
    console.log('👤 Insertando usuarios...');
    // Hashear contraseñas antes de insertar (insertMany no ejecuta pre-save hooks)
    const salt = await bcrypt.genSalt(10);
    const usersWithHashedPasswords = await Promise.all(
      users.map(async (user) => ({
        ...user,
        password: await bcrypt.hash(user.password, salt)
      }))
    );
    const createdUsers = await User.insertMany(usersWithHashedPasswords);
    console.log(`✅ ${createdUsers.length} usuarios creados`);
    
    console.log('💳 Creando cuentas bancarias...');
    const accounts = [];
    for (let i = 0; i < createdUsers.length; i++) {
      const user = createdUsers[i];
      const bank = createdBanks[i % createdBanks.length];
      
      accounts.push({
        accountNumber: generateAccountNumber(bank.code.substring(0, 3), i + 1),
        userId: user._id,
        bankId: bank._id,
        accountType: i % 2 === 0 ? 'AHORROS' : 'CORRIENTE',
        balance: Math.floor(Math.random() * 5000) + 1000,
        currency: 'USD',
        status: 'ACTIVE',
        dailyLimit: 5000,
        dailyUsed: 0
      });
    }
    const createdAccounts = await Account.insertMany(accounts);
    console.log(`✅ ${createdAccounts.length} cuentas creadas`);
    
    console.log('💳 Creando tarjetas...');
    const cards = [];
    const cardBrands = ['VISA', 'MASTERCARD', 'AMERICAN_EXPRESS'];
    const cardTypes = ['DEBITO', 'CREDITO'];
    
    for (let i = 0; i < createdUsers.length; i++) {
      const user = createdUsers[i];
      const currentDate = new Date();
      const expirationYear = (currentDate.getFullYear() + 2).toString().slice(-2);
      const expirationMonth = String(Math.floor(Math.random() * 12) + 1).padStart(2, '0');
      
      cards.push({
        userId: user._id,
        cardNumber: generateCardNumber(i),
        cardHolderName: `${user.firstName} ${user.lastName}`.toUpperCase(),
        expirationDate: `${expirationMonth}/${expirationYear}`,
        cvv: String(Math.floor(Math.random() * 900) + 100),
        cardType: cardTypes[i % 2],
        cardBrand: cardBrands[i % 3],
        issuerBank: createdBanks[i % createdBanks.length].name,
        status: 'ACTIVE'
      });
    }
    const createdCards = await Card.insertMany(cards);
    console.log(`✅ ${createdCards.length} tarjetas creadas`);
    
    console.log('🔗 Creando identificadores de pago Deuna...');
    const paymentIdentifiers = [];
    for (let i = 0; i < createdUsers.length; i++) {
      paymentIdentifiers.push({
        userId: createdUsers[i]._id,
        accountId: createdAccounts[i]._id,
        identifierType: 'EMAIL',
        identifierValue: createdUsers[i].email,
        isActive: true,
        verifiedAt: new Date()
      });
    }
    const createdIdentifiers = await PaymentIdentifier.insertMany(paymentIdentifiers);
    console.log(`✅ ${createdIdentifiers.length} identificadores creados`);
    
    console.log('💸 Creando transacciones...');
    const transactions = [];
    const commissions = [];
    
    // Crear 5 transferencias y 5 recargas
    for (let i = 0; i < 10; i++) {
      if (i < 5) {
        // TRANSFERENCIAS
        const originAccount = createdAccounts[i];
        const destinationAccount = createdAccounts[(i + 1) % createdAccounts.length];
        const isInterbank = originAccount.bankId.toString() !== destinationAccount.bankId.toString();
        const amount = Math.floor(Math.random() * 500) + 50;
        const commission = isInterbank ? amount * 0.005 : 0;
        const totalAmount = amount + commission;
        
        const transactionCode = generateTransactionCode();
        
        const transaction = {
          transactionCode,
          type: 'TRANSFERENCIA',
          originAccountId: originAccount._id,
          destinationAccountId: destinationAccount._id,
          amount,
          commission,
          totalAmount,
          currency: 'USD',
          description: `Transferencia ${isInterbank ? 'interbancaria' : 'mismo banco'}`,
          status: 'CONFIRMADA',
          isInterbank,
          originBankId: originAccount.bankId,
          destinationBankId: destinationAccount.bankId,
          confirmedAt: new Date()
        };
        
        transactions.push(transaction);
        
        if (commission > 0) {
          commissions.push({
            transactionId: null, // Se actualizará después
            accountId: originAccount._id,
            commissionType: 'INTERBANCARIA',
            baseAmount: amount,
            commissionRate: 0.005,
            commissionAmount: commission,
            appliedAt: new Date()
          });
        }
      } else {
        // RECARGAS
        const account = createdAccounts[i];
        const card = createdCards[i];
        const amount = Math.floor(Math.random() * 300) + 100;
        const commission = 2;
        const totalAmount = amount + commission;
        
        const transactionCode = generateTransactionCode();
        
        const transaction = {
          transactionCode,
          type: 'RECARGA',
          originAccountId: account._id,
          cardId: card._id,
          amount,
          commission,
          totalAmount,
          currency: 'USD',
          description: 'Recarga desde tarjeta externa',
          status: 'CONFIRMADA',
          isInterbank: false,
          originBankId: account.bankId,
          confirmedAt: new Date()
        };
        
        transactions.push(transaction);
        
        commissions.push({
          transactionId: null,
          accountId: account._id,
          commissionType: 'RECARGA',
          baseAmount: amount,
          commissionRate: null,
          commissionAmount: commission,
          appliedAt: new Date()
        });
      }
    }
    
    const createdTransactions = await Transaction.insertMany(transactions);
    console.log(`✅ ${createdTransactions.length} transacciones creadas`);
    
    // Actualizar IDs de transacciones en comisiones
    for (let i = 0; i < commissions.length; i++) {
      commissions[i].transactionId = createdTransactions[i < 5 ? i : i]._id;
    }
    
    const createdCommissions = await Commission.insertMany(commissions);
    console.log(`✅ ${createdCommissions.length} comisiones creadas`);
    
    console.log('\n🎉 ¡Base de datos poblada exitosamente!');
    console.log('\n📊 Resumen:');
    console.log(`   - Bancos: ${createdBanks.length}`);
    console.log(`   - Usuarios: ${createdUsers.length}`);
    console.log(`   - Cuentas: ${createdAccounts.length}`);
    console.log(`   - Tarjetas: ${createdCards.length}`);
    console.log(`   - Identificadores Deuna: ${createdIdentifiers.length}`);
    console.log(`   - Transacciones: ${createdTransactions.length}`);
    console.log(`   - Comisiones: ${createdCommissions.length}`);
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error al poblar la base de datos:', error);
    process.exit(1);
  }
};

seedDatabase();