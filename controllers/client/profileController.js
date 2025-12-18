// controllers/client/profileController.js
const db = require('../../config/database');
const bcrypt = require('bcrypt');

// GET /client/profile - View profile
exports.viewProfile = async (req, res) => {
  try {
    const clientId = req.session.clientId;

    const [clients] = await db.execute(
      'SELECT id, name, email, phone, address, company, created_at FROM clients WHERE id = ?',
      [clientId]
    );

    if (clients.length === 0) {
      return res.redirect('/client/login');
    }

    res.render('client/profile/view', {
      title: 'My Profile',
      client: clients[0],
      clientName: req.session.clientName
    });
  } catch (error) {
    console.error('Error fetching profile:', error);
    res.status(500).render('error', {
      message: 'Error loading profile',
      error: process.env.NODE_ENV === 'development' ? error : {}
    });
  }
};

// POST /client/profile/update - Update profile
exports.updateProfile = async (req, res) => {
  try {
    const clientId = req.session.clientId;
    const { name, email, phone, address, company } = req.body;

    // Check if email is already used by another client
    const [existingClients] = await db.execute(
      'SELECT id FROM clients WHERE email = ? AND id != ?',
      [email, clientId]
    );

    if (existingClients.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Email is already in use'
      });
    }

    await db.execute(
      `UPDATE clients 
       SET name = ?, email = ?, phone = ?, address = ?, company = ?
       WHERE id = ?`,
      [name, email, phone, address, company, clientId]
    );

    // Update session
    req.session.clientName = name;

    res.json({
      success: true,
      message: 'Profile updated successfully'
    });
  } catch (error) {
    console.error('Error updating profile:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating profile'
    });
  }
};

// POST /client/profile/change-password - Change password
exports.changePassword = async (req, res) => {
  try {
    const clientId = req.session.clientId;
    const { currentPassword, newPassword, confirmPassword } = req.body;

    // Validate passwords
    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'New passwords do not match'
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long'
      });
    }

    // Get current password hash
    const [clients] = await db.execute(
      'SELECT password FROM clients WHERE id = ?',
      [clientId]
    );

    // Verify current password
    const isValid = await bcrypt.compare(currentPassword, clients[0].password);
    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update password
    await db.execute(
      'UPDATE clients SET password = ? WHERE id = ?',
      [hashedPassword, clientId]
    );

    res.json({
      success: true,
      message: 'Password changed successfully'
    });
  } catch (error) {
    console.error('Error changing password:', error);
    res.status(500).json({
      success: false,
      message: 'Error changing password'
    });
  }
};