const express = require('express');
const router = express.Router();
const { 
  getAccount, 
  getBalance, 
  getAllTransactions,
  searchByEmail 
} = require('../controllers/accountController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.get('/', getAccount);
router.get('/balance', getBalance);
router.get('/transactions', getAllTransactions);
router.get('/search/:email', searchByEmail);

module.exports = router;