const Groq = require('groq-sdk');
const PDFDocument = require('pdfkit');
const dotenv = require('dotenv');
dotenv.config();

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// Smart sample for long videos (fits comfortably within Groq context limits)
function smartSample(transcript, maxChars = 12000) {
  if (!transcript || transcript.length <= maxChars) return transcript;

  const start = transcript.slice(0, Math.floor(maxChars * 0.45));
  const middle = transcript.slice(
    Math.floor(transcript.length / 2) - Math.floor(maxChars * 0.15),
    Math.floor(transcript.length / 2) + Math.floor(maxChars * 0.15)
  );
  const end = transcript.slice(-Math.floor(maxChars * 0.3));

  return start + '\n[...middle of video...]\n' + middle + '\n[...end of video...]\n' + end;
}

// Notes prompt
function buildPrompt(transcript) {
  return `You are an expert college professor creating comprehensive study notes from a YouTube video transcript.

Create COMPLETE, DETAILED college-style study notes covering ALL topics in this transcript.

Rules:
- Cover every topic and subtopic discussed
- Use your knowledge to fill any gaps
- No duplicate sections
- Each section needs 4-6 detailed bullet points
- Include real examples from the transcript

Return ONLY valid JSON (no markdown, no backticks, no extra text):
{
  "chapterTitle": "Specific chapter or topic title",
  "subject": "Subject area",
  "sections": [
    {
      "title": "Section title",
      "content": [
        "Detailed point 1",
        "Detailed point 2",
        "Detailed point 3",
        "Detailed point 4"
      ],
      "keyFormulas": ["Formula: explanation"],
      "examples": ["Step by step example"]
    }
  ],
  "keyTerms": [
    {"term": "Term", "definition": "Definition"}
  ],
  "quickRevision": [
    "Point 1", "Point 2", "Point 3",
    "Point 4", "Point 5", "Point 6", "Point 7"
  ],
  "practiceQuestions": [
    "Question 1?", "Question 2?", "Question 3?",
    "Question 4?", "Question 5?"
  ]
}

TRANSCRIPT:
${transcript}`;
}

// Parse JSON from response
function parseJSON(text) {
  const cleaned = text.replace(/```json/g, '').replace(/```/g, '').trim();
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('Could not extract JSON from response');
  return JSON.parse(jsonMatch[0]);
}

// MAIN NOTES FUNCTION — powered exclusively by Groq
async function generateStructuredNotes(transcript) {
  console.log(`Transcript length: ${transcript.length} chars`);
  const sampled = smartSample(transcript, 9000);
  console.log(`Using Groq (openai/gpt-oss-120b) with ${sampled.length} chars...`);

  const prompt = buildPrompt(sampled);

  const completion = await groq.chat.completions.create({
    messages: [{ role: 'user', content: prompt }],
    model: 'openai/gpt-oss-120b',
    temperature: 0.3,
    max_tokens: 4096,
    response_format: { type: "json_object" }
  });

  const text = completion.choices[0].message.content.trim();
  const parsed = parseJSON(text);
  console.log(`Groq notes generated: ${parsed.sections?.length || 0} sections`);
  return parsed;
}

// SUMMARY FUNCTION — fixes "summarizeVideo is not a function"
async function summarizeVideo(transcript) {
  const sampled = smartSample(transcript, 9000);
  console.log(`Generating summary via Groq (${sampled.length} chars)...`);


  const completion = await groq.chat.completions.create({
    messages: [
      {
        role: 'system',
        content: 'You are an expert educational assistant. Summarize YouTube video transcripts clearly with a concise overview, key takeaways in bullet points, and important concepts covered.'
      },
      {
        role: 'user',
        content: `Summarize this video transcript in clean, well-structured Markdown:\n\n${sampled}`
      }
    ],
    model: 'openai/gpt-oss-120b',
    temperature: 0.3,
    max_tokens: 1500
  });

  return completion.choices[0]?.message?.content?.trim() || 'Summary generated.';
}

// PDF GENERATION
function drawLearnexLogoMark(doc, x, y, size) {
  const radius = size * 0.22;
  doc.save();
  doc.roundedRect(x, y, size, size, radius).fillAndStroke('#0B1F3A', '#14B8A6');
  // White geometric "L"
  const lx = x + size * 0.28;
  const ly = y + size * 0.25;
  const lw = size * 0.14;
  const lh = size * 0.5;
  const lb = size * 0.44;
  doc.rect(lx, ly, lw, lh).fill('#FFFFFF');
  doc.rect(lx, ly + lh - lw, lb, lw).fill('#FFFFFF');
  // Teal dot
  doc.circle(x + size * 0.66, y + size * 0.37, size * 0.095).fill('#0EA59A');
  doc.restore();
}

function generatePDF(notes) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 50, bottom: 50, left: 55, right: 55 },
      info: {
        Title: notes.chapterTitle ? `${notes.chapterTitle} — LEARNEX-CORE` : 'LEARNEX-CORE Study Notes',
        Author: 'LEARNEX-CORE',
        Creator: 'LEARNEX-CORE AI Learning Studio'
      }
    });

    const buffers = [];
    doc.on('data', buffers.push.bind(buffers));
    doc.on('end', () => resolve(Buffer.concat(buffers)));
    doc.on('error', reject);

    const W = doc.page.width - 110;

    const C = {
      headerBg: '#091324',
      headerTxt: '#ffffff',
      headerSub: '#cbd5e1',
      accent: '#0EA59A',
      sectionBg: '#0B1F3A',
      formulaBg: '#ecfdf5',
      formulaTxt: '#0f766e',
      exTxt: '#2d5a3d',
      termKey: '#0f766e',
      bodyTxt: '#222222',
      revBg: '#f8fafc',
      revBorder: '#cbd5e1',
      divider: '#e2e8f0',
      bullet: '#0EA59A',
      termBg: '#134e4a',
      revHdrBg: '#1e293b',
      qHdrBg: '#312e81',
    };

    // HEADER WITH LEARNEX-CORE LOGO & NAME
    doc.rect(0, 0, doc.page.width, 114).fill(C.headerBg);
    doc.rect(0, 114, doc.page.width, 3).fill(C.accent);

    drawLearnexLogoMark(doc, 55, 18, 34);
    doc.fontSize(14).font('Helvetica-Bold').fillColor(C.headerTxt)
      .text('LEARNEX-CORE', 98, 20, { width: 240 });
    doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#2dd4bf')
      .text('AI STUDY NOTES', 98, 37, { width: 240, characterSpacing: 1.2 });

    doc.fontSize(9).font('Helvetica').fillColor('#94a3b8')
      .text(new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }), 55, 24, {
        align: 'right',
        width: W
      });

    doc.fontSize(16).font('Helvetica-Bold').fillColor(C.headerTxt)
      .text(notes.chapterTitle || 'Study Notes', 55, 64, { width: W });
    if (notes.subject) {
      doc.fontSize(9.5).font('Helvetica').fillColor(C.headerSub)
        .text(`Subject: ${notes.subject}`, 55, 89, { width: W });
    }
    doc.y = 132;
    doc.moveDown(0.6);

    // HELPERS
    const checkNewPage = (minSpace = 150) => {
      if (doc.y > doc.page.height - minSpace) {
        doc.addPage();
        doc.y = 40;
      }
    };

    const sectionHeading = (label, bgColor) => {
      checkNewPage(180);
      const y = doc.y;
      doc.rect(55, y, W, 28).fill(bgColor || C.sectionBg);
      doc.fontSize(11).font('Helvetica-Bold').fillColor(C.headerTxt)
        .text(label, 65, y + 8, { width: W - 20 });
      doc.y = y + 36;
    };

    const bulletPoint = (text) => {
      checkNewPage(80);
      const y = doc.y;
      doc.circle(64, y + 6, 2.5).fill(C.bullet);
      doc.fontSize(10.5).font('Helvetica').fillColor(C.bodyTxt)
        .text(text, 74, y, { width: W - 22, align: 'justify' });
      doc.moveDown(0.35);
    };

    const divider = () => {
      doc.moveDown(0.3);
      doc.rect(55, doc.y, W, 0.5).fill(C.divider);
      doc.moveDown(0.8);
    };

    // SECTIONS
    if (notes.sections && notes.sections.length > 0) {
      notes.sections.forEach((section, idx) => {
        sectionHeading(`${idx + 1}.  ${section.title.toUpperCase()}`);

        if (section.content && section.content.length > 0) {
          section.content.forEach(point => bulletPoint(point));
        }

        if (section.keyFormulas && section.keyFormulas.length > 0) {
          doc.moveDown(0.4);
          checkNewPage(100);
          const fy = doc.y;
          const fHeight = section.keyFormulas.length * 22 + 20;
          doc.rect(55, fy, W, fHeight).fill(C.formulaBg);
          doc.fontSize(9).font('Helvetica-Bold').fillColor(C.accent)
            .text('KEY FORMULAS & CONCEPTS', 63, fy + 7, { width: W - 16 });
          let lineY = fy + 20;
          section.keyFormulas.forEach(f => {
            doc.fontSize(9.5).font('Helvetica-Oblique').fillColor(C.formulaTxt)
              .text(`  ->  ${f}`, 63, lineY, { width: W - 16 });
            lineY += 20;
          });
          doc.y = fy + fHeight + 6;
        }

        if (section.examples && section.examples.length > 0) {
          doc.moveDown(0.3);
          doc.fontSize(9.5).font('Helvetica-Bold').fillColor(C.exTxt)
            .text('EXAMPLES:', 60, doc.y, { width: W });
          doc.moveDown(0.2);
          section.examples.forEach((ex, i) => {
            checkNewPage(80);
            doc.fontSize(9.5).font('Helvetica').fillColor(C.exTxt)
              .text(`  Eg.${i + 1}  ${ex}`, 60, doc.y, { width: W - 10 });
            doc.moveDown(0.4);
          });
        }

        divider();
      });
    }

    // KEY TERMS
    if (notes.keyTerms && notes.keyTerms.length > 0) {
      sectionHeading('KEY TERMS & DEFINITIONS', C.termBg);
      notes.keyTerms.forEach(item => {
        checkNewPage(70);
        const y = doc.y;
        doc.fontSize(10.5).font('Helvetica-Bold').fillColor(C.termKey)
          .text(`${item.term}:  `, 60, y, { continued: true });
        doc.fontSize(10.5).font('Helvetica').fillColor(C.bodyTxt)
          .text(item.definition, { width: W - 10 });
        doc.moveDown(0.45);
      });
      divider();
    }

    // QUICK REVISION
    if (notes.quickRevision && notes.quickRevision.length > 0) {
      sectionHeading('QUICK REVISION POINTS', C.revHdrBg);
      const ry = doc.y;
      const rHeight = notes.quickRevision.length * 24 + 16;
      doc.rect(55, ry, W, rHeight).fill(C.revBg).stroke(C.revBorder);
      let lineY = ry + 10;
      notes.quickRevision.forEach(point => {
        if (lineY > doc.page.height - 60) { doc.addPage(); lineY = 40; }
        doc.fontSize(10.5).font('Helvetica').fillColor(C.bodyTxt)
          .text(`  [OK]  ${point}`, 62, lineY, { width: W - 14 });
        lineY += 24;
      });
      doc.y = ry + rHeight + 10;
      divider();
    }

    // PRACTICE QUESTIONS
    if (notes.practiceQuestions && notes.practiceQuestions.length > 0) {
      sectionHeading('PRACTICE QUESTIONS', C.qHdrBg);
      notes.practiceQuestions.forEach((q, i) => {
        checkNewPage(90);
        doc.fontSize(10.5).font('Helvetica-Bold').fillColor(C.bodyTxt)
          .text(`Q${i + 1}.  ${q}`, 60, doc.y, { width: W - 10 });
        doc.moveDown(0.4);
        doc.rect(60, doc.y, W - 10, 0.5).fill(C.divider);
        doc.moveDown(0.9);
        doc.rect(60, doc.y, W - 10, 0.5).fill(C.divider);
        doc.moveDown(1.1);
      });
    }

    // FOOTER
    const fy = doc.page.height - 40;
    doc.rect(0, fy - 8, doc.page.width, 48).fill(C.headerBg);
    drawLearnexLogoMark(doc, 55, fy - 1, 18);
    doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#2dd4bf')
      .text('LEARNEX-CORE', 80, fy + 3, { continued: true })
      .font('Helvetica').fillColor('#94a3b8')
      .text('   |   Learn smarter. Skip the fluff. Keep the knowledge.');

    doc.end();
  });
}

module.exports = { generateStructuredNotes, summarizeVideo, generatePDF };