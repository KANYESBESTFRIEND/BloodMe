const express = require('express');
const { supabase } = require('../lib/supabase');

const router = express.Router();

// Fetch critical inventory needs across all hospitals
router.get('/critical', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('blood_units')
      .select(`
        id,
        blood_type,
        units_available,
        status,
        profiles:hospital_id ( full_name, location )
      `)
      .in('status', ['Critical', 'Out of Stock']);

    if (error) throw error;

    const dashboardView = data.map(stock => ({
      inventory_id: stock.id,
      hospital_name: stock.profiles?.full_name || 'Unknown',
      location: stock.profiles?.location || 'Unknown',
      blood_type: stock.blood_type,
      units_left: stock.units_available,
      status: stock.status
    }));

    res.json(dashboardView);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Mark emergency delivery as delivered
router.post('/deliver', async (req, res) => {
  const { inventory_id, units_delivered } = req.body;

  try {
    // 1. Fetch current units
    const { data: item, error: fetchErr } = await supabase
      .from('blood_units')
      .select('units_available')
      .eq('id', inventory_id)
      .single();

    if (fetchErr || !item) {
      return res.status(404).json({ message: 'Inventory target not found' });
    }

    const newUnits = item.units_available + Number(units_delivered);

    // 2. Update status and units
    const { data, error: updateErr } = await supabase
      .from('blood_units')
      .update({ units_available: newUnits, status: 'Normal' })
      .eq('id', inventory_id)
      .select();

    if (updateErr) throw updateErr;

    res.json({ message: 'Red Cross Delivery marked as Delivered!', item: data[0] });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;