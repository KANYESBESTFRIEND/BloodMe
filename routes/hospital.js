const express = require('express');
const { supabase } = require('../lib/supabase');

const router = express.Router();

// Endpoint to update inventory (Used by Hospital Staff)
router.patch('/inventory/:id', async (req, res) => {
  const { id } = req.params;
  const { units_available } = req.body;

  const units = Number(units_available);

  // Determine status automatically
  let status = 'Normal';
  if (units === 0) status = 'Out of Stock';
  else if (units <= 5) status = 'Critical';

  try {
    const { data, error } = await supabase
      .from('blood_units')
      .update({ units_available: units, status })
      .eq('id', id)
      .select();

    if (error) throw error;
    if (!data || data.length === 0) {
      return res.status(404).json({ message: 'Inventory item not found' });
    }

    res.json({ message: 'Inventory updated by Hospital', item: data[0] });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;