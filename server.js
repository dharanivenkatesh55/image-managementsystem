const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const sharp = require('sharp');
const crypto = require('crypto');

const app = express();

// Configuration
const UPLOAD_DIR = 'uploads';
const THUMB_DIR = 'uploads/thumbnails';
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

// Ensure upload directories exist
[UPLOAD_DIR, THUMB_DIR].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Configure storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const uniqueName = crypto.randomBytes(16).toString('hex');
    const ext = path.extname(file.originalname);
    cb(null, `${uniqueName}${ext}`);
  }
});

// File filter
const fileFilter = (req, file, cb) => {
  if (ALLOWED_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only JPEG, PNG, GIF, and WEBP are allowed.'), false);
  }
};

// Multer configuration
const upload = multer({
  storage: storage,
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: fileFilter
}).array('images', 20);

// Middleware
app.use(express.json());
app.use(express.static('public'));
app.use('/uploads', express.static('uploads'));

// Single image upload
app.post('/api/upload/single', (req, res) => {
  upload(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ error: err.message });
    }
    
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No files uploaded' });
    }

    try {
      const file = req.files[0];
      
      // Create thumbnail
      const thumbnailPath = path.join(THUMB_DIR, `thumb_${file.filename}`);
      await sharp(file.path)
        .resize(300, 300, { fit: 'cover' })
        .toFile(thumbnailPath);

      res.json({
        success: true,
        file: {
          id: file.filename,
          originalName: file.originalname,
          filename: file.filename,
          path: `/uploads/${file.filename}`,
          thumbnail: `/uploads/thumbnails/thumb_${file.filename}`,
          size: file.size,
          mimetype: file.mimetype,
          uploaded: new Date()
        }
      });
    } catch (error) {
      res.status(500).json({ error: 'Error processing image' });
    }
  });
});

// Bulk upload
app.post('/api/upload/bulk', (req, res) => {
  upload(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ error: err.message });
    }
    
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No files uploaded' });
    }

    try {
      const uploadedFiles = [];
      
      for (const file of req.files) {
        const thumbnailPath = path.join(THUMB_DIR, `thumb_${file.filename}`);
        await sharp(file.path)
          .resize(300, 300, { fit: 'cover' })
          .toFile(thumbnailPath);

        uploadedFiles.push({
          id: file.filename,
          originalName: file.originalname,
          filename: file.filename,
          path: `/uploads/${file.filename}`,
          thumbnail: `/uploads/thumbnails/thumb_${file.filename}`,
          size: file.size,
          mimetype: file.mimetype,
          uploaded: new Date()
        });
      }

      res.json({
        success: true,
        files: uploadedFiles,
        count: uploadedFiles.length
      });
    } catch (error) {
      res.status(500).json({ error: 'Error processing images' });
    }
  });
});

// Get all images
app.get('/api/images', (req, res) => {
  try {
    const files = fs.readdirSync(UPLOAD_DIR)
      .filter(file => {
        const ext = path.extname(file).toLowerCase();
        return ['.jpg', '.jpeg', '.png', '.gif', '.webp'].includes(ext);
      })
      .map(file => {
        const stats = fs.statSync(path.join(UPLOAD_DIR, file));
        return {
          id: file,
          filename: file,
          path: `/uploads/${file}`,
          thumbnail: `/uploads/thumbnails/thumb_${file}`,
          size: stats.size,
          uploaded: stats.birthtime,
          mimetype: `image/${path.extname(file).slice(1)}`
        };
      })
      .sort((a, b) => b.uploaded - a.uploaded);

    res.json(files);
  } catch (error) {
    res.status(500).json({ error: 'Error reading images' });
  }
});

// Delete image
app.delete('/api/images/:id', (req, res) => {
  const { id } = req.params;
  
  try {
    const imagePath = path.join(UPLOAD_DIR, id);
    const thumbnailPath = path.join(THUMB_DIR, `thumb_${id}`);
    
    if (fs.existsSync(imagePath)) {
      fs.unlinkSync(imagePath);
    }
    
    if (fs.existsSync(thumbnailPath)) {
      fs.unlinkSync(thumbnailPath);
    }
    
    res.json({ success: true, message: 'Image deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Error deleting image' });
  }
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});