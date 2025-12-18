// controllers/admin/clientsController.js
const db = require('../../config/database');
const bcrypt = require('bcrypt');

// GET /admin/clients - List all clients
exports.listClients = async (req, res) => {
  try {
    const [clients] = await db.execute(
      `SELECT c.*,
              COUNT(DISTINCT p.id) as project_count,
              COUNT(DISTINCT i.id) as invoice_count,
              COALESCE(SUM(i.total_amount), 0) as total_billed
       FROM clients c
       LEFT JOIN projects p ON c.id = p.client_id
       LEFT JOIN invoices i ON c.id = i.client_id
       GROUP BY c.id
       ORDER BY c.created_at DESC`
    );

    res.render('admin/clients/list', {
      title: 'Clients',
      clients,
      adminName: req.session.adminName
    });
  } catch (error) {
    console.error('Error fetching clients:', error);
    res.status(500).render('error', {
      message: 'Error loading clients',
      error: process.env.NODE_ENV === 'development' ? error : {}
    });
  }
};

// GET /admin/clients/create - Show create client form
exports.showCreateForm = (req, res) => {
  res.render('admin/clients/create', {
    title: 'Add New Client',
    adminName: req.session.adminName
  });
};

// POST /admin/clients - Create new client
exports.createClient = async (req, res) => {
  try {
    const { name, email, phone, address, company, password } = req.body;

    // Check if email already exists
    const [existing] = await db.execute(
      'SELECT id FROM clients WHERE email = ?',
      [email]
    );

    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Email already exists'
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Insert client
    const [result] = await db.execute(
      `INSERT INTO clients 
       (name, email, phone, address, company, password, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'active', NOW())`,
      [name, email, phone, address, company, hashedPassword]
    );

    res.json({
      success: true,
      message: 'Client created successfully',
      clientId: result.insertId
    });
  } catch (error) {
    console.error('Error creating client:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating client'
    });
  }
};

// GET /admin/clients/:id - View client details
exports.viewClient = async (req, res) => {
  try {
    const { id } = req.params;

    // Get client details
    const [clients] = await db.execute(
      'SELECT * FROM clients WHERE id = ?',
      [id]
    );

    if (clients.length === 0) {
      return res.status(404).render('error', {
        message: 'Client not found'
      });
    }

    // Get client projects
    const [projects] = await db.execute(
      'SELECT * FROM projects WHERE client_id = ? ORDER BY created_at DESC',
      [id]
    );

    // Get client invoices
    const [invoices] = await db.execute(
      'SELECT * FROM invoices WHERE client_id = ? ORDER BY created_at DESC',
      [id]
    );

    // Get client services
    const [services] = await db.execute(
      `SELECT s.*, p.name as product_name
       FROM client_services s
       JOIN products p ON s.product_id = p.id
       WHERE s.client_id = ?`,
      [id]
    );

    res.render('admin/clients/view', {
      title: clients[0].name,
      client: clients[0],
      projects,
      invoices,
      services,
      adminName: req.session.adminName
    });
  } catch (error) {
    console.error('Error fetching client:', error);
    res.status(500).render('error', {
      message: 'Error loading client',
      error: process.env.NODE_ENV === 'development' ? error : {}
    });
  }
};

// GET /admin/clients/:id/edit - Show edit client form
exports.showEditForm = async (req, res) => {
  try {
    const { id } = req.params;

    const [clients] = await db.execute(
      'SELECT * FROM clients WHERE id = ?',
      [id]
    );

    if (clients.length === 0) {
      return res.status(404).render('error', {
        message: 'Client not found'
      });
    }

    res.render('admin/clients/edit', {
      title: 'Edit Client',
      client: clients[0],
      adminName: req.session.adminName
    });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).render('error', {
      message: 'Error loading client',
      error: process.env.NODE_ENV === 'development' ? error : {}
    });
  }
};

// PUT /admin/clients/:id - Update client
exports.updateClient = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, phone, address, company, status } = req.body;

    // Check if email is used by another client
    const [existing] = await db.execute(
      'SELECT id FROM clients WHERE email = ? AND id != ?',
      [email, id]
    );

    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Email already in use'
      });
    }

    await db.execute(
      `UPDATE clients 
       SET name = ?, email = ?, phone = ?, address = ?, company = ?, status = ?
       WHERE id = ?`,
      [name, email, phone, address, company, status, id]
    );

    res.json({
      success: true,
      message: 'Client updated successfully'
    });
  } catch (error) {
    console.error('Error updating client:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating client'
    });
  }
};

// DELETE /admin/clients/:id - Delete client
exports.deleteClient = async (req, res) => {
  try {
    const { id } = req.params;

    // Check if client has active projects or invoices
    const [projects] = await db.execute(
      'SELECT COUNT(*) as count FROM projects WHERE client_id = ? AND status != "completed"',
      [id]
    );

    const [invoices] = await db.execute(
      'SELECT COUNT(*) as count FROM invoices WHERE client_id = ? AND status = "unpaid"',
      [id]
    );

    if (projects[0].count > 0 || invoices[0].count > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete client with active projects or unpaid invoices'
      });
    }

    await db.execute('DELETE FROM clients WHERE id = ?', [id]);

    res.json({
      success: true,
      message: 'Client deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting client:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting client'
    });
  }
};