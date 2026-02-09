const express = require('express');
const router = express.Router();
const { 
  createRecharge, 
  getRechargeHistory, 
  getSavedCards 
} = require('../controllers/rechargeController');
const { protect } = require('../middleware/auth');

// Todas las rutas requieren autenticación
router.use(protect);

router.post('/', createRecharge);
router.get('/history', getRechargeHistory);
router.get('/cards', getSavedCards);

module.exports = router;