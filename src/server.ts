import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import sharp from 'sharp';

const app = express();
const PORT = 4000;

const IMAGES_DIR = path.join(__dirname, '..', 'images');

const MAX_DIMENSION = 4000;
const DEFAULT_QUALITY = 80;
const ALLOWED_FORMATS = ['jpeg', 'jpg', 'webp', 'png'];

app.get('/', (req: Request, res: Response) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Image API</title>
      <style>
        body {
          font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
          background: linear-gradient(to bottom right, #f0f4ff, #e0eaff);
          color: #333;
          margin: 0;
          padding: 40px;
          line-height: 1.6;
        }
        h1 { color: #1e40af; text-align: center; margin-bottom: 10px; }
        .rocket { font-size: 2.5rem; }
        .container {
          max-width: 900px;
          margin: 0 auto;
          background: white;
          padding: 40px;
          border-radius: 16px;
          box-shadow: 0 10px 30px rgba(0,0,0,0.1);
        }
        ul { list-style: none; padding: 0; }
        li { margin: 12px 0; font-size: 1.1rem; }
        a {
          color: #2563eb;
          text-decoration: none;
          font-weight: 500;
        }
        a:hover { text-decoration: underline; color: #1d4ed8; }
        code {
          background: #f1f5f9;
          padding: 3px 8px;
          border-radius: 6px;
          font-family: 'Consolas', monospace;
        }
        .params {
          margin-top: 30px;
          padding: 20px;
          background: #f8fafc;
          border-radius: 12px;
        }
      </style>
    </head>
    <body>
      <div class="container">
        <h1>Image API is running!</h1>
        <p>Try the following links with the image <strong>is.jpg</strong> (or any image in the <code>images</code> folder):</p>
        <ul>
          <li><a href="/images/is.jpg">Original image</a></li>
          <li><a href="/images/is.jpg?w=300">Width 300 (preserves aspect ratio)</a></li>
          <li><a href="/images/is.jpg?w=400&h=200">400×200</a></li>
          <li><a href="/images/is.jpg?w=500&q=50">Low quality</a></li>
          <li><a href="/images/is.jpg?w=300&fm=webp">WebP format (smaller size)</a></li>
          <li><a href="/images/is.jpg?w=600&h=400&fm=webp&q=75">Combined options</a></li>
        </ul>

        <div class="params">
          <p><strong>Available query parameters:</strong></p>
          <ul>
            <li><code>w</code> = width (in pixels)</li>
            <li><code>h</code> = height (in pixels)</li>
            <li><code>q</code> = quality (1–100, default: 80)</li>
            <li><code>fm</code> = format (jpeg | webp | png)</li>
          </ul>
        </div>
      </div>
    </body>
    </html>
  `);
});

app.get('/images/:filename', async (req: Request, res: Response) => {
  const filename = req.params.filename;

  if (!filename || typeof filename !== 'string') {
    return res.status(400).send('Filename is required');
  }

  const filePath = path.join(IMAGES_DIR, filename);

  if (!fs.existsSync(filePath)) {
    return res.status(404).send('Image not found');
  }

  try {
    let width: number | undefined;
    if (req.query.w) {
      width = parseInt(req.query.w as string, 10);
      if (isNaN(width) || width <= 0) {
        return res.status(400).send('Width must be a positive number');
      }
      if (width > MAX_DIMENSION) {
        return res.status(400).send(`Maximum width is ${MAX_DIMENSION}px`);
      }
    }

    let height: number | undefined;
    if (req.query.h) {
      height = parseInt(req.query.h as string, 10);
      if (isNaN(height) || height <= 0) {
        return res.status(400).send('Height must be a positive number');
      }
      if (height > MAX_DIMENSION) {
        return res.status(400).send(`Maximum height is ${MAX_DIMENSION}px`);
      }
    }

    let quality = DEFAULT_QUALITY;
    if (req.query.q) {
      quality = parseInt(req.query.q as string, 10);
      if (isNaN(quality) || quality < 1 || quality > 100) {
        return res.status(400).send('Quality must be between 1 and 100');
      }
    }

    let format = (req.query.fm as string)?.toLowerCase() || 'jpeg';
    if (!ALLOWED_FORMATS.includes(format)) {
      return res.status(400).send('Supported formats: jpeg, webp, png');
    }

    let image = sharp(filePath);

    if (width !== undefined || height !== undefined) {
      image = image.resize(width, height, {
        fit: 'contain',
        background: { r: 255, g: 255, b: 255, alpha: 1 }
      });
    }

    if (format === 'webp') {
      image = image.webp({ quality });
    } else if (format === 'png') {
      image = image.png({ quality });
    } else {
      image = image.jpeg({ quality, mozjpeg: true });
    }

    const buffer = await image.toBuffer();

    const contentType = `image/${format === 'jpg' ? 'jpeg' : format}`;

    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=3600');

    res.send(buffer);
  } catch (err) {
    console.error(`[${new Date().toISOString()}] Error processing ${filename}:`, err);
    if (!res.headersSent) {
      res.status(500).send('Error processing the image');
    }
  }
});

app.listen(PORT, () => {
  console.log(`Server is listening on http://localhost:${PORT}`);
});