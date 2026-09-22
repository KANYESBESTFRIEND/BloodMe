const express = require('express');
const { supabase } = require('../lib/supabase');

const router = express.Router();

// Smart Waitlist / Request Route
router.post('/request', async (req, res) => {
  const { name, blood_type, units_needed, patient_type, hospital_id } = req.body;
  const priority = patient_type === 'In-Patient' ? 'High' : 'Medium';

  try {
    const { data, error } = await supabase
      .from('blood_requests')
      .insert([
        {
          patient_name: name,
          blood_type,
          units_needed: Number(units_needed),
          patient_type,
          priority,
          hospital_id,
          status: 'Waitlist: Request Approved'
        }
      ])
      .select();

    if (error) throw error;

    res.json({
      message: 'Patient added to waitlist successfully!',
      patient: data[0]
    });
  } catch (err) {
    console.error("ERROR in /request:", err); // <--- Added for debugging
    res.status(500).json({ message: err.message });
  }
});

// Fetch Waitlist Route (For populating the table queue)
router.get('/waitlist', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('blood_requests')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json(data);
  } catch (err) {
    console.error("ERROR in GET /waitlist:", err); // <--- Added for debugging
    res.status(500).json({ message: err.message });
  }
});

// Approve & Allocate Units Route
router.post('/allocate', async (req, res) => {
  const { patient_id, inventory_id } = req.body;

  try {
    const { data: patient, error: pErr } = await supabase
      .from('blood_requests')
      .select('*')
      .eq('id', patient_id)
      .single();

    const { data: stock, error: sErr } = await supabase
      .from('blood_units')
      .select('*')
      .eq('id', inventory_id)
      .single();

    if (pErr || sErr || !patient || !stock) {
      return res.status(404).json({ message: 'Patient or Inventory record not found' });
    }

    if (stock.units_available < patient.units_needed) {
      return res.status(400).json({ message: 'Not enough blood units in inventory!' });
    }

    const newUnits = stock.units_available - patient.units_needed;
    let newStatus = 'Normal';
    if (newUnits === 0) newStatus = 'Out of Stock';
    else if (newUnits <= 5) newStatus = 'Critical';

    const { data: updatedStock, error: stockUpErr } = await supabase
      .from('blood_units')
      .update({ units_available: newUnits, status: newStatus })
      .eq('id', inventory_id)
      .select();

    if (stockUpErr) throw stockUpErr;

    const { data: updatedPatient, error: patUpErr } = await supabase
      .from('blood_requests')
      .update({ status: 'Approved: Blood Ready for Collection' })
      .eq('id', patient_id)
      .select();

    if (patUpErr) throw patUpErr;

    res.json({
      message: 'Blood units allocated successfully!',
      patient: updatedPatient[0],
      updated_stock: updatedStock[0]
    });
  } catch (err) {
    console.error("ERROR in /allocate:", err); // <--- Added for debugging
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;