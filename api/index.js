require('dotenv').config();
const express = require('express');
const cors = require('cors');
const pool = require('../db');

const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));

function inferFileName(row) {
  const raw = String((row && (row.file_path || row.file_url)) || '').trim();
  const clean = raw.split('?')[0].split('/').pop() || '';
  return clean || 'berkas-tugas';
}

const verifyAdminPin = (req, res, next) => {
  const clientPin = req.headers['x-admin-pin'];
  const serverPin = process.env.ADMIN_PIN;

  if (!serverPin || !clientPin || String(clientPin).trim() !== String(serverPin).trim()) {
    return res.status(403).json({ error: 'Akses ditolak. PIN Admin tidak valid.' });
  }
  next();
};

app.post('/api/admin/verify', (req, res) => {
  const { pin } = req.body || {};
  const serverPin = process.env.ADMIN_PIN;

  if (!serverPin || !pin || String(pin).trim() !== String(serverPin).trim()) {
    return res.status(401).json({ error: 'PIN Admin salah. Akses ditolak.' });
  }

  res.json({ success: true });
});

app.get('/api/tasks', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const course = String(req.query.course || '').trim();

    const conditions = [];
    const params = [];

    if (course && course !== 'ALL') {
      params.push(course);
      conditions.push(`course = $${params.length}`);
    }

    if (q) {
      params.push(`%${q}%`);
      const idx = params.length;
      conditions.push(
        `(LOWER(title) LIKE $${idx} OR LOWER(course) LIKE $${idx} OR LOWER(COALESCE(description, '')) LIKE $${idx} OR LOWER(COALESCE(file_path, '')) LIKE $${idx} OR LOWER(COALESCE(file_url, '')) LIKE $${idx})`
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await pool.query(
      `SELECT id, title, course, description, file_url, file_path, created_at
       FROM tasks
       ${whereClause}
       ORDER BY created_at DESC`,
      params
    );

    const formatted = rows.map((row) => ({
      ...row,
      file_name: inferFileName(row),
      file_size: 0
    }));

    res.json(formatted);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/tasks', verifyAdminPin, async (req, res) => {
  try {
    const title = String(req.body.title || '').trim();
    const course = String(req.body.course || '').trim();
    const description = String(req.body.description || '').trim();
    const fileName = String(req.body.file_name || '').trim();
    const fileSize = Number(req.body.file_size || 0);
    const fileUrl = String(req.body.file_url || '').trim();
    const filePath = String(req.body.file_path || '').trim();

    if (!title || !course || !fileUrl || !filePath) {
      return res.status(400).json({ error: 'Judul, mata kuliah, dan informasi berkas wajib diisi.' });
    }

    if (fileName) {
      const dupResult = await pool.query(
        'SELECT id FROM tasks WHERE LOWER(file_path) LIKE LOWER($1) LIMIT 1',
        [`%${fileName}`]
      );

      if (dupResult.rows.length > 0) {
        return res.status(400).json({
          error: `Berkas "${fileName}" sudah terdaftar. Ganti nama berkas sebelum mengunggah.`
        });
      }
    }

    const { rows } = await pool.query(
      `INSERT INTO tasks (title, course, description, file_url, file_path)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, title, course, description, file_url, file_path, created_at`,
      [title, course, description, fileUrl, filePath]
    );

    res.status(201).json({
      message: 'Tugas berhasil disimpan.',
      task: {
        ...rows[0],
        file_name: fileName || inferFileName(rows[0]),
        file_size: fileSize
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/tasks/:id', verifyAdminPin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'ID tugas tidak valid.' });
    }

    const currentRes = await pool.query('SELECT * FROM tasks WHERE id = $1', [id]);
    if (currentRes.rows.length === 0) {
      return res.status(404).json({ error: 'Tugas tidak ditemukan.' });
    }

    const currentTask = currentRes.rows[0];
    const title = String(req.body.title || '').trim();
    const course = String(req.body.course || '').trim();
    const description = String(req.body.description || '').trim();

    if (!title || !course) {
      return res.status(400).json({ error: 'Judul dan mata kuliah wajib diisi.' });
    }

    const hasNewFile = Boolean(req.body.file_url && req.body.file_path);
    const nextFileUrl = hasNewFile ? String(req.body.file_url).trim() : currentTask.file_url;
    const nextFilePath = hasNewFile ? String(req.body.file_path).trim() : currentTask.file_path;
    const nextFileName =
      String(req.body.file_name || '').trim() ||
      inferFileName({ file_path: nextFilePath, file_url: nextFileUrl });
    const nextFileSize = Number(req.body.file_size || 0);

    const { rows } = await pool.query(
      `UPDATE tasks
       SET title = $1, course = $2, description = $3, file_url = $4, file_path = $5
       WHERE id = $6
       RETURNING id, title, course, description, file_url, file_path, created_at`,
      [title, course, description, nextFileUrl, nextFilePath, id]
    );

    res.json({
      message: 'Tugas berhasil diperbarui.',
      task: {
        ...rows[0],
        file_name: nextFileName,
        file_size: nextFileSize
      },
      previousFilePath: hasNewFile ? currentTask.file_path : null
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/tasks/:id', verifyAdminPin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'ID tugas tidak valid.' });
    }

    const taskRes = await pool.query('SELECT file_path FROM tasks WHERE id = $1', [id]);
    if (taskRes.rows.length === 0) {
      return res.status(404).json({ error: 'Tugas tidak ditemukan.' });
    }

    const { file_path: filePath } = taskRes.rows[0];
    await pool.query('DELETE FROM tasks WHERE id = $1', [id]);

    res.json({ message: 'Tugas berhasil dihapus.', file_path: filePath });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/tasks/:id/comments', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'ID tugas tidak valid.' });
    }

    const { rows } = await pool.query(
      'SELECT id, task_id, author_name, body, created_at FROM comments WHERE task_id = $1 ORDER BY created_at DESC',
      [id]
    );
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/tasks/:id/comments', async (req, res) => {
  try {
    const taskId = Number(req.params.id);
    const authorName = String(req.body.author_name || '').trim();
    const body = String(req.body.body || '').trim();

    if (!Number.isInteger(taskId)) {
      return res.status(400).json({ error: 'ID tugas tidak valid.' });
    }
    if (!authorName || authorName.length > 80) {
      return res.status(400).json({ error: 'Nama pengirim wajib diisi (maksimal 80 karakter).' });
    }
    if (!body || body.length > 1000) {
      return res.status(400).json({ error: 'Isi komentar wajib diisi (maksimal 1000 karakter).' });
    }

    const taskExists = await pool.query('SELECT id FROM tasks WHERE id = $1', [taskId]);
    if (taskExists.rows.length === 0) {
      return res.status(404).json({ error: 'Tugas tidak ditemukan.' });
    }

    const { rows } = await pool.query(
      `INSERT INTO comments (task_id, author_name, body)
       VALUES ($1, $2, $3)
       RETURNING id, task_id, author_name, body, created_at`,
      [taskId, authorName, body]
    );

    res.status(201).json({ message: 'Komentar terkirim.', comment: rows[0] });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/comments/:commentId', verifyAdminPin, async (req, res) => {
  try {
    const commentId = Number(req.params.commentId);
    if (!Number.isInteger(commentId)) {
      return res.status(400).json({ error: 'ID komentar tidak valid.' });
    }

    const deleted = await pool.query('DELETE FROM comments WHERE id = $1 RETURNING id', [commentId]);
    if (deleted.rows.length === 0) {
      return res.status(404).json({ error: 'Komentar tidak ditemukan.' });
    }

    res.json({ message: 'Komentar dihapus.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = app;