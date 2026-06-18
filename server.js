// BOHOSTYLE Backend Server
// Complete Working Version

const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');
const bcryptjs = require('bcryptjs');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Supabase Configuration (Hardcoded)
const SUPABASE_URL = 'https://pgdhvrqefbvhtaabmcco.supabase.co';
const SUPABASE_SERVICE_KEY = 'sb_secret_tzKU422Bnd0Af6Ht7T4wlw_xH-rwWas';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

// ============================================
// TEST ROUTE
// ============================================

app.get('/api/config', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('system_config')
      .select('*')
      .single();

    if (error) throw error;
    res.json(data || { site_title: 'BOHOSTYLE', site_description: 'Toptan Yazlık Kıyafetler' });
  } catch (err) {
    console.error('Error:', err.message);
    res.status(400).json({ error: err.message });
  }
});

// ============================================
// 1. AUTHENTICATION ROUTES
// ============================================

// Register
app.post('/api/auth/register', async (req, res) => {
  try {
    const { email, password, first_name, last_name, phone, company_name, tax_number } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ error: 'Email ve şifre gerekli' });
    }

    const password_hash = await bcryptjs.hash(password, 10);

    const { data, error } = await supabase
      .from('users')
      .insert([{
        email,
        password_hash,
        first_name,
        last_name,
        phone,
        company_name,
        tax_number,
        is_approved: false
      }])
      .select();

    if (error) throw error;

    res.status(201).json({ 
      message: 'Kayıt başarılı. Onay bekleniyor.',
      user: data[0] 
    });
  } catch (err) {
    console.error('Register Error:', err.message);
    res.status(400).json({ error: err.message });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email ve şifre gerekli' });
    }

    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('email', email)
      .single();

    if (error || !data) {
      return res.status(401).json({ error: 'Email veya şifre yanlış' });
    }

    const passwordMatch = await bcryptjs.compare(password, data.password_hash);
    if (!passwordMatch) {
      return res.status(401).json({ error: 'Email veya şifre yanlış' });
    }

    if (!data.is_approved) {
      return res.status(403).json({ error: 'Hesap henüz onaylanmamış' });
    }

    res.json({ 
      message: 'Giriş başarılı',
      user: { id: data.id, email: data.email, company_name: data.company_name }
    });
  } catch (err) {
    console.error('Login Error:', err.message);
    res.status(400).json({ error: err.message });
  }
});

// ============================================
// 2. PRODUCT ROUTES
// ============================================

// Get All Products
app.get('/api/products', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('products')
      .select(`
        *,
        category:categories(*),
        images:product_images(*)
      `)
      .eq('is_active', true);

    if (error) throw error;
    res.json(data || []);
  } catch (err) {
    console.error('Get Products Error:', err.message);
    res.status(400).json({ error: err.message });
  }
});

// Get Product by ID
app.get('/api/products/:id', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('products')
      .select(`
        *,
        category:categories(*),
        images:product_images(*),
        variants:product_variants(
          *,
          color:product_colors(*)
        )
      `)
      .eq('id', req.params.id)
      .single();

    if (error) throw error;
    res.json(data);
  } catch (err) {
    console.error('Get Product Error:', err.message);
    res.status(400).json({ error: err.message });
  }
});

// ============================================
// 3. CATEGORY ROUTES
// ============================================

app.get('/api/categories', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .eq('is_active', true)
      .order('display_order');

    if (error) throw error;
    res.json(data || []);
  } catch (err) {
    console.error('Get Categories Error:', err.message);
    res.status(400).json({ error: err.message });
  }
});

// ============================================
// 4. COLORS ROUTES
// ============================================

app.get('/api/colors', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('product_colors')
      .select('*')
      .order('display_order');

    if (error) throw error;
    res.json(data || []);
  } catch (err) {
    console.error('Get Colors Error:', err.message);
    res.status(400).json({ error: err.message });
  }
});

// ============================================
// 5. OFFER ROUTES
// ============================================

// Create Offer/Quote
app.post('/api/offers', async (req, res) => {
  try {
    const { user_id, product_id, quantity, color_id, size, special_notes } = req.body;

    if (!user_id || !product_id || !quantity) {
      return res.status(400).json({ error: 'Gerekli alanlar eksik' });
    }

    const { data, error } = await supabase
      .from('offers')
      .insert([{
        user_id,
        product_id,
        quantity,
        color_id,
        size,
        special_notes,
        status: 'pending'
      }])
      .select();

    if (error) throw error;

    res.status(201).json({ 
      message: 'Teklifiniz gönderildi. WhatsApp\'tan bizimle iletişime geçin.',
      offer: data[0]
    });
  } catch (err) {
    console.error('Create Offer Error:', err.message);
    res.status(400).json({ error: err.message });
  }
});

// Get User's Offers
app.get('/api/users/:userId/offers', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('offers')
      .select(`
        *,
        product:products(*),
        color:product_colors(*)
      `)
      .eq('user_id', req.params.userId);

    if (error) throw error;
    res.json(data || []);
  } catch (err) {
    console.error('Get Offers Error:', err.message);
    res.status(400).json({ error: err.message });
  }
});

// ============================================
// 6. ADMIN ROUTES
// ============================================

// Admin Login
app.post('/api/admin/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email ve şifre gerekli' });
    }

    const { data, error } = await supabase
      .from('admin_users')
      .select('*')
      .eq('email', email)
      .single();

    if (error || !data) {
      return res.status(401).json({ error: 'Admin bulunamadı' });
    }

    const passwordMatch = await bcryptjs.compare(password, data.password_hash);
    if (!passwordMatch) {
      return res.status(401).json({ error: 'Şifre yanlış' });
    }

    res.json({ 
      message: 'Admin girişi başarılı',
      admin: { id: data.id, email: data.email, role: data.role }
    });
  } catch (err) {
    console.error('Admin Login Error:', err.message);
    res.status(400).json({ error: err.message });
  }
});

// Get Pending Users
app.get('/api/admin/users/pending', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('is_approved', false);

    if (error) throw error;
    res.json(data || []);
  } catch (err) {
    console.error('Get Pending Users Error:', err.message);
    res.status(400).json({ error: err.message });
  }
});

// Approve User
app.post('/api/admin/users/:userId/approve', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('users')
      .update({ is_approved: true })
      .eq('id', req.params.userId)
      .select();

    if (error) throw error;
    res.json({ message: 'Kullanıcı onaylandı', user: data[0] });
  } catch (err) {
    console.error('Approve User Error:', err.message);
    res.status(400).json({ error: err.message });
  }
});

// Create Product (Admin)
app.post('/api/admin/products', async (req, res) => {
  try {
    const { name, description, category_id, price, price_with_tax, discount_percentage } = req.body;
    const slug = name.toLowerCase().replace(/\s+/g, '-');

    const { data, error } = await supabase
      .from('products')
      .insert([{
        name,
        slug,
        description,
        category_id,
        price,
        price_with_tax,
        discount_percentage,
        is_active: true
      }])
      .select();

    if (error) throw error;
    res.status(201).json({ message: 'Ürün oluşturuldu', product: data[0] });
  } catch (err) {
    console.error('Create Product Error:', err.message);
    res.status(400).json({ error: err.message });
  }
});

// Update System Config (Admin)
app.post('/api/admin/config', async (req, res) => {
  try {
    const { whatsapp_number, email_contact, logo_url } = req.body;

    const { data, error } = await supabase
      .from('system_config')
      .update({ whatsapp_number, email_contact, logo_url })
      .eq('id', 1)
      .select();

    if (error) throw error;
    res.json({ message: 'Ayarlar güncellendi', config: data[0] });
  } catch (err) {
    console.error('Update Config Error:', err.message);
    res.status(400).json({ error: err.message });
  }
});

// ============================================
// 7. ERROR HANDLING
// ============================================

app.use((err, req, res, next) => {
  console.error('Global Error:', err.stack);
  res.status(500).json({ error: 'Server hatası: ' + err.message });
});

app.get('/', (req, res) => {
  res.json({ 
    message: 'BOHOSTYLE Backend API',
    status: 'running',
    version: '1.0.0'
  });
});

// ============================================
// 8. START SERVER
// ============================================

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📍 http://localhost:${PORT}`);
  console.log(`✅ Supabase Connected: ${SUPABASE_URL}`);
});