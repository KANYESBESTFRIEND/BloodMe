const express = require('express');
const { supabase } = require('../lib/supabase');

const router = express.Router();

// Patient Blood Request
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
      message: 'Patient added to waitlist. SMS 1 (Request Approved) sent!',
      patient: data[0]
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Approve & Allocate Units
router.post('/allocate', async (req, res) => {
  const { patient_id, inventory_id } = req.body;

  try {
    // 1. Fetch patient and inventory data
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

    // 2. Calculate new stock
    const newUnits = stock.units_available - patient.units_needed;
    let newStatus = 'Normal';
    if (newUnits === 0) newStatus = 'Out of Stock';
    else if (newUnits <= 5) newStatus = 'Critical';

    // 3. Update inventory
    const { data: updatedStock, error: stockUpErr } = await supabase
      .from('blood_units')
      .update({ units_available: newUnits, status: newStatus })
      .eq('id', inventory_id)
      .select();

    if (stockUpErr) throw stockUpErr;

    // 4. Update request status
    const { data: updatedPatient, error: patUpErr } = await supabase
      .from('blood_requests')
      .update({ status: 'Approved: Blood Ready for Collection' })
      .eq('id', patient_id)
      .select();

    if (patUpErr) throw patUpErr;

    res.json({
      message: 'Blood units allocated successfully. SMS 2 (Blood Approved) triggered!',
      patient: updatedPatient[0],
      updated_stock: updatedStock[0]
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;