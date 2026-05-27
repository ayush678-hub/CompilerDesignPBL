const fs = require('fs');

const content = fs.readFileSync('c:/Users/HP/Downloads/overleaf-main/overleaf-main/latex-generator/server.js', 'utf8');

const replacement = `function generateResumeLatex(name, contactInfo, lines) {
  let latex = String.raw\`%-------------------------
% Resume in Latex
% Author : AlgoUniversity
%------------------------

\\documentclass[letterpaper,11pt]{article}

\\usepackage{latexsym}
\\usepackage[empty]{fullpage}
\\usepackage{titlesec}
\\usepackage{marvosym}
\\usepackage[usenames,dvipsnames]{color}
\\usepackage{verbatim}
\\usepackage{enumitem}
\\usepackage[hidelinks]{hyperref}
\\usepackage{fancyhdr}
\\usepackage[english]{babel}
\\usepackage{tabularx}
\\usepackage{fontawesome5}
\\usepackage{multicol}
\\usepackage[dvipsnames]{xcolor}
\\setlength{\\multicolsep}{-3.0pt}
\\setlength{\\columnsep}{-1pt}
\\input{glyphtounicode}

%----------FONT OPTIONS----------
% sans-serif
% \\usepackage[sfdefault]{FiraSans}
% \\usepackage[sfdefault]{roboto}
% \\usepackage[sfdefault]{noto-sans}
% \\usepackage[default]{sourcesanspro}

% serif
% \\usepackage{CormorantGaramond}
% \\usepackage{charter}

\\pagestyle{fancy}
\\fancyhf{} % clear all header and footer fields
\\fancyfoot{}
\\renewcommand{\\headrulewidth}{0pt}
\\renewcommand{\\footrulewidth}{0pt}

% Adjust margins
\\addtolength{\\oddsidemargin}{-0.6in}
\\addtolength{\\evensidemargin}{-0.5in}
\\addtolength{\\textwidth}{1.19in}
\\addtolength{\\topmargin}{-.7in}
\\addtolength{\\textheight}{1.4in}

\\urlstyle{same}

\\raggedbottom
\\raggedright
\\setlength{\\tabcolsep}{0in}

% Sections formatting
\\titleformat{\\section}{
  \\vspace{-4pt}\\color{BrickRed}\\scshape\\raggedright\\large\\bfseries
}{}{0em}{}[\\color{BrickRed}\\titlerule \\vspace{-5pt}]

% Ensure that generate pdf is machine readable/ATS parsable
\\pdfgentounicode=1

%-------------------------
% Custom commands
\\newcommand{\\resumeItem}[1]{
  \\item\\small{
    {#1 \\vspace{-2pt}}
  }
}

\\newcommand{\\classesList}[4]{
    \\item\\small{
        {#1 #2 #3 #4 \\vspace{-2pt}}
  }
}

\\newcommand{\\resumeSubheading}[4]{
  \\vspace{-2pt}\\item
    \\begin{tabular*}{1.0\\textwidth}[t]{l@{\\extracolsep{\\fill}}r}
      \\textbf{#1} & \\textbf{\\small #2} \\\\
      \\textit{\\small#3} & \\textit{\\small #4} \\\\
    \\end{tabular*}\\vspace{-7pt}
}

\\newcommand{\\resumeSubSubheading}[2]{
    \\item
    \\begin{tabular*}{0.97\\textwidth}{l@{\\extracolsep{\\fill}}r}
      \\textit{\\small#1} & \\textit{\\small #2} \\\\
    \\end{tabular*}\\vspace{-7pt}
}

\\newcommand{\\resumeProjectHeading}[2]{
    \\item
    \\begin{tabular*}{1.001\\textwidth}{l@{\\extracolsep{\\fill}}r}
      \\small#1 & \\textbf{\\small #2}\\\\
    \\end{tabular*}\\vspace{-7pt}
}

\\newcommand{\\resumeSubItem}[1]{\\resumeItem{#1}\\vspace{-4pt}}

\\renewcommand\\labelitemi{$\\vcenter{\\hbox{\\tiny$\\bullet$}}$}
\\renewcommand\\labelitemii{$\\vcenter{\\hbox{\\tiny$\\bullet$}}$}

\\newcommand{\\resumeSubHeadingListStart}{\\begin{itemize}[leftmargin=0.0in, label={}]}
\\newcommand{\\resumeSubHeadingListEnd}{\\end{itemize}}
\\newcommand{\\resumeItemListStart}{\\begin{itemize}}
\\newcommand{\\resumeItemListEnd}{\\end{itemize}\\vspace{-5pt}}

%-------------------------------------------
%%%%%%  RESUME STARTS HERE  %%%%%%%%%%%%%%%%%%%%%%%%%%%%


\\begin{document}
\`;

  // --- Dynamic Generation ---
  // Header
  latex += \`\\\\begin{center}\\n\`;
  latex += \`  {\\\\Huge \\\\scshape \${escapeLatex(name)}} \\\\\\\\ \\\\vspace{5pt}\\n\`;

  if (contactInfo.length > 0) {
    let formattedContacts = [];
    for (const info of contactInfo) {
      if (info.includes('@')) {
        formattedContacts.push(\`\\\\href{mailto:\${escapeLatex(info)}}{\\\\raisebox{-0.2\\\\height}\\\\faEnvelope\\\\ \\\\underline{\${escapeLatex(info)}}}\`);
      } else if (info.toLowerCase().includes('linkedin')) {
        formattedContacts.push(\`\\\\href{\${escapeLatex(info)}}{\\\\raisebox{-0.2\\\\height}\\\\faLinkedin\\\\ \\\\underline{LinkedIn}}\`);
      } else if (info.toLowerCase().includes('github')) {
        formattedContacts.push(\`\\\\href{\${escapeLatex(info)}}{\\\\raisebox{-0.2\\\\height}\\\\faGithub\\\\ \\\\underline{Github}}\`);
      } else if (info.match(/\\d{10}/) || info.match(/^\\+?\\d[\\d\\s\\-\\(\\)]{7,}/)) {
        formattedContacts.push(\`\\\\raisebox{-0.1\\\\height}\\\\faPhone\\\\ \${escapeLatex(info)}\`);
      } else {
        formattedContacts.push(escapeLatex(info));
      }
    }
    latex += \`  \\\\small \${formattedContacts.join(' ~ ')}\\\\vspace{-8pt}\\n\`;
  }
  latex += \`\\\\end{center}\\n\\\\vspace{-10pt}\\n\\n\`;

  let currentSection = null;
  let inItemize = false;
  let inSubHeadingList = false;
  let skipLines = new Set([name.trim()]);
  contactInfo.forEach(c => skipLines.add(c.trim()));

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      if (inItemize) { latex += \`\\\\resumeItemListEnd\\n\`; inItemize = false; }
      continue;
    }

    if (skipLines.has(trimmed)) continue;

    const section = detectResumeSection(trimmed);
    if (section) {
      if (inItemize) { latex += \`\\\\resumeItemListEnd\\n\`; inItemize = false; }
      if (inSubHeadingList) { latex += \`\\\\resumeSubHeadingListEnd\\n\`; inSubHeadingList = false; }
      
      currentSection = section;
      latex += \`\\\\section{\${escapeLatex(trimmed)}}\\n\`;
      
      if (section !== 'skills' && section !== 'summary') {
        latex += \`\\\\resumeSubHeadingListStart\\n\`;
        inSubHeadingList = true;
      } else if (section === 'skills') {
        latex += \`\\\\begin{itemize}[leftmargin=0.15in, label={}]\\n\`;
        inSubHeadingList = true; // reusing state to close the list later
      }
      continue;
    }

    const dateRange = detectDateRange(trimmed);
    if (dateRange && !detectBulletPoint(trimmed)) {
      if (inItemize) { latex += \`\\\\resumeItemListEnd\\n\`; inItemize = false; }
      
      if (!inSubHeadingList && currentSection !== 'skills' && currentSection !== 'summary') {
        latex += \`\\\\resumeSubHeadingListStart\\n\`;
        inSubHeadingList = true;
      }
      
      const parts = trimmed.split(/\\s*[-–—|]\\s*/);
      let title = trimmed.replace(dateRange, '').trim();
      let subtitle = '';
      if (parts.length >= 2) {
         title = parts[0].trim();
         subtitle = parts[1].replace(dateRange, '').trim();
      }
      
      if (currentSection === 'projects') {
        latex += \`\\\\resumeProjectHeading{\\\\textbf{\${escapeLatex(title)}}}{\${escapeLatex(dateRange)}}\\n\`;
      } else {
        latex += \`\\\\resumeSubheading{\${escapeLatex(title)}}{\${escapeLatex(dateRange)}}{\${escapeLatex(subtitle)}}{}\\n\`;
      }
      continue;
    }

    if (detectBulletPoint(trimmed)) {
      const content = cleanBulletPoint(trimmed);
      if (currentSection === 'skills') {
        latex += \`\\\\item{\\n\\\\textbf{\${escapeLatex(content.split(':')[0] || '')}}\`;
        if (content.includes(':')) {
          latex += \`:{ \${escapeLatex(content.split(':').slice(1).join(':').trim())} }\\n}\`;
        }
        latex += \` \\\\\\\\\\n\`;
      } else {
        if (!inItemize) { latex += \`\\\\resumeItemListStart\\n\`; inItemize = true; }
        latex += \`  \\\\resumeItem{\${escapeLatex(content)}}\\n\`;
      }
      continue;
    }

    // Regular text
    if (currentSection === 'skills') {
      latex += \`  \\\\item{\\n        \\\\textbf{\${escapeLatex(trimmed.split(':')[0] || '')}}\`;
      if (trimmed.includes(':')) {
        latex += \`{: \${escapeLatex(trimmed.split(':').slice(1).join(':').trim())}}\`;
      }
      latex += \` \\\\\\\\\\n        }\\n\`;
    } else {
      if (trimmed.length < 80 && !trimmed.endsWith('.')) {
        if (inItemize) { latex += \`\\\\resumeItemListEnd\\n\`; inItemize = false; }
        
        if (currentSection === 'projects') {
          latex += \`\\\\resumeProjectHeading{\\\\textbf{\${escapeLatex(trimmed)}}}{}\\n\`;
        } else {
          latex += \`\\\\resumeSubheading{\${escapeLatex(trimmed)}}{}{}{}\\n\`;
        }
      } else {
        latex += \`\${escapeLatex(trimmed)}\\n\\n\`;
      }
    }
  }

  if (inItemize) { latex += \`\\\\resumeItemListEnd\\n\`; }
  if (inSubHeadingList) { 
    if (currentSection === 'skills') {
        latex += \`\\\\end{itemize}\\n\`;
    } else {
        latex += \`\\\\resumeSubHeadingListEnd\\n\`; 
    }
  }

  latex += \`\\n\\\\end{document}\\n\`;
  return latex;
}
`;

const newContent = content.replace(/function generateResumeLatex\(name, contactInfo, lines\) \{[\s\S]*?\\end\{document\}[\s\S]*?\n\}/, replacement);

fs.writeFileSync('c:/Users/HP/Downloads/overleaf-main/overleaf-main/latex-generator/server.js', newContent);
console.log('Replaced dynamically');
