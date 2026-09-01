// middleware/authMiddleware.js
const { createClient } = require('@supabase/supabase-js');

// Single Supabase client initialization reading from environment variables
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY || process.env.SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

// Verify JWT token sent in Bearer Auth header
const requireAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Access denied. Missing or invalid Authorization header.' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error || !user) {
      return res.status(401).json({ error: 'Invalid or expired session token.' });
    }

    // Attach user payload to request object
    req.user = user;
    next();
  } catch (err) {
    return res.status(500).json({ error: 'Internal auth error.' });
  }
};

// Enforce specific portal roles
const authorizeRole = (allowedRoles = []) => {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized. User session missing.' });
    }

    // Fetch user profile from the database to check role
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', req.user.id)
      .single();

    if (error || !profile) {
      return res.status(403).json({ error: 'Access denied. Profile not found.' });
    }

    if (!allowedRoles.includes(profile.role)) {
      return res.status(403).json({ 
        error: `Forbidden: Restricted to [${allowedRoles.join(', ')}] roles.` 
      });
    }

    req.user.role = profile.role;
    next();
  };
};

module.exports = { requireAuth, authorizeRole };