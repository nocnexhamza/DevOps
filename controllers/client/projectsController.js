// controllers/client/projectsController.js
const db = require('../../config/database');

// GET /client/projects - List all projects for logged-in client
exports.listProjects = async (req, res) => {
  try {
    const clientId = req.session.clientId;
    
    const [projects] = await db.execute(
      `SELECT p.*, 
              COUNT(DISTINCT t.id) as task_count,
              SUM(CASE WHEN t.status = 'completed' THEN 1 ELSE 0 END) as completed_tasks
       FROM projects p
       LEFT JOIN tasks t ON p.id = t.project_id
       WHERE p.client_id = ?
       GROUP BY p.id
       ORDER BY p.created_at DESC`,
      [clientId]
    );

    res.render('client/projects/list', {
      title: 'My Projects',
      projects,
      clientName: req.session.clientName
    });
  } catch (error) {
    console.error('Error fetching projects:', error);
    res.status(500).render('error', { 
      message: 'Error loading projects',
      error: process.env.NODE_ENV === 'development' ? error : {}
    });
  }
};

// GET /client/projects/:id - View single project details
exports.viewProject = async (req, res) => {
  try {
    const { id } = req.params;
    const clientId = req.session.clientId;

    // Get project details
    const [projects] = await db.execute(
      `SELECT * FROM projects 
       WHERE id = ? AND client_id = ?`,
      [id, clientId]
    );

    if (projects.length === 0) {
      return res.status(404).render('error', {
        message: 'Project not found'
      });
    }

    // Get project tasks
    const [tasks] = await db.execute(
      `SELECT * FROM tasks 
       WHERE project_id = ?
       ORDER BY created_at DESC`,
      [id]
    );

    // Get project milestones
    const [milestones] = await db.execute(
      `SELECT * FROM milestones 
       WHERE project_id = ?
       ORDER BY due_date ASC`,
      [id]
    );

    res.render('client/projects/view', {
      title: projects[0].name,
      project: projects[0],
      tasks,
      milestones,
      clientName: req.session.clientName
    });
  } catch (error) {
    console.error('Error fetching project:', error);
    res.status(500).render('error', {
      message: 'Error loading project details',
      error: process.env.NODE_ENV === 'development' ? error : {}
    });
  }
};

// GET /client/projects/:id/files - Get project files
exports.getProjectFiles = async (req, res) => {
  try {
    const { id } = req.params;
    const clientId = req.session.clientId;

    // Verify project belongs to client
    const [projects] = await db.execute(
      'SELECT id FROM projects WHERE id = ? AND client_id = ?',
      [id, clientId]
    );

    if (projects.length === 0) {
      return res.status(404).json({ error: 'Project not found' });
    }

    const [files] = await db.execute(
      `SELECT * FROM project_files 
       WHERE project_id = ?
       ORDER BY uploaded_at DESC`,
      [id]
    );

    res.json({ files });
  } catch (error) {
    console.error('Error fetching files:', error);
    res.status(500).json({ error: 'Error loading files' });
  }
};