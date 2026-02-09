const express = require('express');
const router = express.Router();
const { 
  createTransfer, 
  getTransferHistory, 
  getTransferById 
} = require('../controllers/transferController');
const { protect } = require('../middleware/auth');

// Todas las rutas requieren autenticación
router.use(protect);

router.post('/', createTransfer);
router.get('/history', getTransferHistory);
router.get('/:id', getTransferById);

module.exports = router;