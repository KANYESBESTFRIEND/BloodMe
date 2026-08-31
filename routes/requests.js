// routes/requestRoutes.js
const express = require('express');
const router = express.Router();
const { requireAuth, authorizeRole } = require('../middleware/authMiddleware');

// Public route: None
// Protected: Only Hospitals can post new blood requests
router.post(
  '/requests', 
  requireAuth, 
  authorizeRole(['hospital']), 
  async (req, res) => {
    // Logic to create blood request
  }
);

// Protected: KNBTS and Red Cross can view and process requests
router.get(
  '/requests', 
  requireAuth, 
  authorizeRole(['knbts', 'red_cross']), 
  async (req, res) => {
    // Logic to list incoming blood requests
  }
);

module.exports = router;