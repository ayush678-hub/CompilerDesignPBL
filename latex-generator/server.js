const express = require('express');
const multer = require('multer');
const mammoth = require('mammoth');
const path = require('path');
const cors = require('cors');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const upload = multer({ dest: path.join(__dirname, 'uploads'), limits: { fileSize: 10 * 1024 * 1024 } });

if (!fs.existsSync(path.join(__dirname, 'uploads'))) {
  fs.mkdirSync(path.join(__dirname, 'uploads'), { recursive: true });
}

// Utilities
function escapeLatex(text) {
  if (!text) return '';
  return String(text)
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/&/g, '\\&')
    .replace(/%/g, '\\%')
    .replace(/\$/g, '\\$')
    .replace(/#/g, '\\#')
    .replace(/_/g, '\\_')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}')
    .replace(/~/g, '\\textasciitilde{}')
    .replace(/\^/g, '\\textasciicircum{}');
}

function detectResumeSection(line) {
  const lower = (line || '').toLowerCase().trim();
  const patterns = [
    ['education', /^(education|academic|qualification|degree)/i],
    ['experience', /^(experience|work|employment|professional)/i],
    ['skills', /^(skills|technical|competenc|proficienc)/i],
    ['projects', /^(projects|personal|academic)/i],
    ['summary', /^(summary|objective|profile)/i],
    ['contact', /^(contact|personal|address|phone|email)/i],
  ];
  for (const [name, re] of patterns) if (re.test(lower)) return name;
  return null;
}

function detectDateRange(line) {
  const m = line && line.match(/(\w+\s*\d{4}|\d{4})\s*[-–—to]+\s*(\w+\s*\d{4}|\d{4}|present|current|now)/i);
  return m ? m[0] : null;
}

function detectBulletPoint(line) {
  return /^\s*[•●○\-\*\u2022\d+]/.test(line) || /^\s*\d+[\.)]\s+/.test(line);
}

function cleanBulletPoint(line) {
  return (line || '').replace(/^\s*[•●○\-\*\u2022]\s*/, '').replace(/^\s*\d+[\.)]\s+/, '').trim();
}

function textToLatex(text, template = 'article') {
  const lines = (text || '').split('\n').map(l => l.replace(/\r$/, ''));
  if (template === 'iitb') return generateIITBLatex(lines);
  if (template === 'resume') return generateResumeLatex(lines);
  return generateArticleLatex(lines);
}

function generateResumeLatex(lines) {
  // Simple resume-ish LaTeX: delegate to article generator but with smaller margins
  const body = generateArticleLatex(lines);
  return body.replace('\\documentclass[12pt,a4paper]{article}', '\\documentclass[11pt,letterpaper]{article}');
}

function generateIITBLatex(lines) {
  // Minimal styled variant fallback to article
  return generateArticleLatex(lines);
}

function generateArticleLatex(lines) {
  const skip = new Set();
  let latex = `\\documentclass[12pt,a4paper]{article}\n\\usepackage[utf8]{inputenc}\\usepackage[T1]{fontenc}\\usepackage[margin=1in]{geometry}\\usepackage{enumitem}\\usepackage{hyperref}\\begin{document}\n`;
  let inItemize = false;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      if (inItemize) { latex += `\\end{itemize}\\n`; inItemize = false; }
      continue;
    }
    const section = detectResumeSection(line);
    if (section) {
      if (inItemize) { latex += `\\end{itemize}\\n`; inItemize = false; }
      latex += `\\section{${escapeLatex(line)}}\\n`;
      continue;
    }
    const dateRange = detectDateRange(line);
    if (dateRange && !detectBulletPoint(line)) {
      if (inItemize) { latex += `\\end{itemize}\\n`; inItemize = false; }
      latex += `\\subsection{${escapeLatex(line.replace(dateRange, '').trim())}}\\n`;
      latex += `\\hfill {\\small ${escapeLatex(dateRange)}}\\n\\n`;
      continue;
    }
    if (detectBulletPoint(line)) {
      const content = cleanBulletPoint(line);
      if (!inItemize) { latex += `\\begin{itemize}\\n`; inItemize = true; }
      latex += `  \\item ${escapeLatex(content)}\\n`;
      continue;
    }
    latex += `${escapeLatex(line)}\\n\\n`;
  }
  if (inItemize) latex += `\\end{itemize}\\n`;
  latex += `\\end{document}\\n`;
  return latex;
}

// API Routes
app.post('/api/convert', upload.single('file'), async (req, res) => {
  try {
    const template = req.body.template || 'resume';
    let text = '';

    if (req.file) {
      const ext = path.extname(req.file.originalname).toLowerCase();
      const filePath = req.file.path;
      if (ext === '.docx') {
        const result = await mammoth.extractRawText({ path: filePath });
        text = result.value || '';
      } else if (ext === '.txt') {
        text = fs.readFileSync(filePath, 'utf8');
      } else if (ext === '.pdf') {
        try {
          const pdfParse = require('pdf-parse');
          const dataBuffer = fs.readFileSync(filePath);
          const data = await pdfParse(dataBuffer);
          text = data.text || '';
        } catch (e) {
          return res.status(400).json({ error: 'PDF parsing failed. Upload .docx or .txt instead.' });
        }
      }
      try { fs.unlinkSync(filePath); } catch (e) {}
    } else if (req.body.text) {
      text = req.body.text;
    } else {
      return res.status(400).json({ error: 'No file or text provided' });
    }

    if (!text.trim()) return res.status(400).json({ error: 'The document appears to be empty' });

    const latex = textToLatex(text, template);
    res.json({ success: true, latex, extractedText: text.substring(0, 500) });
  } catch (error) {
    console.error('Conversion error:', error);
    res.status(500).json({ error: 'Conversion failed: ' + error.message });
  }
});

app.post('/api/convert-text', (req, res) => {
  try {
    const { text, template = 'resume' } = req.body;
    if (!text || !text.trim()) return res.status(400).json({ error: 'No text provided' });
    const latex = textToLatex(text, template);
    res.json({ success: true, latex });
  } catch (error) {
    console.error('Conversion error:', error);
    res.status(500).json({ error: 'Conversion failed: ' + error.message });
  }
});

app.get('/api/health', (req, res) => res.json({ status: 'ok', service: 'TexFlow LaTeX Generator' }));
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.listen(PORT, () => console.log(`TexFlow LaTeX Generator running at http://localhost:${PORT}`));
