import mammoth from "mammoth";
import { PDFParse } from "pdf-parse";
import { GoogleGenAI, Type } from "@google/genai";
import { cleanAndParseJsonString } from "../utils/jsonArticleParser";

export interface ParsedArticleSection {
  id: string;
  type: "hero" | "text" | "catalog";
  title: string;
  subtitle?: string;
  content?: string;
  imageUrl?: string;
  backgroundColor?: string;
  textColor?: string;
}

export interface ParsedArticleResult {
  id: string;
  title: string;
  excerpt: string;
  category: string;
  author: string;
  readTime: string;
  coverImage: string;
  tags: string[];
  status: "draft" | "published";
  date: string;
  createdAt: string;
  updatedAt: string;
  sections: ParsedArticleSection[];
  likes: number;
  views: number;
}

function resolveThematicImage(text: string): string {
  if (!text || typeof text !== "string") {
    return "https://images.unsplash.com/photo-1548345680-f5475ea5df84?w=1200&auto=format&fit=crop&q=80";
  }
  const clean = text.trim();
  if (
    (clean.startsWith("http://") ||
     clean.startsWith("https://") ||
     clean.startsWith("//") ||
     clean.startsWith("/") ||
     clean.startsWith("./") ||
     clean.startsWith("uploads/") ||
     clean.startsWith("data:image/") ||
     clean.startsWith("blob:") ||
     clean.startsWith("www.") ||
     /\.(jpe?g|png|webp|gif|svg|avif|bmp)(\?.*)?$/i.test(clean)) &&
    !clean.includes("YOUR_") &&
    !clean.includes("PLACEHOLDER") &&
    !clean.includes("_HERE") &&
    clean !== "#"
  ) {
    if (clean.startsWith("www.")) return `https://${clean}`;
    if (clean.startsWith("uploads/")) return `/${clean}`;
    return clean;
  }
  const lower = clean.toLowerCase();
  if (lower.includes("dune") || lower.includes("desert") || lower.includes("sand") || lower.includes("wastes") || lower.includes("oasis")) {
    return "https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?w=1200&auto=format&fit=crop&q=80";
  }
  if (lower.includes("sphinx") || lower.includes("pyramid") || lower.includes("pharaoh") || lower.includes("temple") || lower.includes("sanctum")) {
    return "https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=1200&auto=format&fit=crop&q=80";
  }
  if (lower.includes("water") || lower.includes("font") || lower.includes("spring") || lower.includes("pool") || lower.includes("river") || lower.includes("ocean")) {
    return "https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1200&auto=format&fit=crop&q=80";
  }
  if (lower.includes("prism") || lower.includes("sun") || lower.includes("solar") || lower.includes("crystal") || lower.includes("light") || lower.includes("gem")) {
    return "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1200&auto=format&fit=crop&q=80";
  }
  if (lower.includes("dungeon") || lower.includes("dragon") || lower.includes("d&d") || lower.includes("ttrpg") || lower.includes("dice") || lower.includes("pathfinder")) {
    return "https://images.unsplash.com/photo-1618336753974-aae8e04506aa?w=1200&auto=format&fit=crop&q=80";
  }
  if (lower.includes("blacksmith") || lower.includes("forge") || lower.includes("anvil") || lower.includes("blade") || lower.includes("hammer") || lower.includes("metal")) {
    return "https://images.unsplash.com/photo-1504917599217-d4dc5ebe6122?w=1200&auto=format&fit=crop&q=80";
  }
  if (lower.includes("hoodie") || lower.includes("apparel") || lower.includes("shirt") || lower.includes("clothing") || lower.includes("cotton") || lower.includes("fleece")) {
    return "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=1200&auto=format&fit=crop&q=80";
  }
  return "https://images.unsplash.com/photo-1548345680-f5475ea5df84?w=1200&auto=format&fit=crop&q=80";
}

/**
 * Extracts raw text and structure from a PDF Buffer
 */
async function extractTextFromPdf(buffer: Buffer): Promise<string> {
  try {
    const ParserClass = (PDFParse as any)?.PDFParse || (PDFParse as any)?.default || PDFParse;
    if (typeof ParserClass === "function") {
      const parser = new ParserClass({ data: buffer });
      const textResult = await parser.getText();
      if (textResult?.text) return textResult.text;
      if (typeof textResult === "string") return textResult;
      if (Array.isArray(textResult?.pages)) {
        return textResult.pages.map((p: any) => p?.text || "").join("\n\n");
      }
    }
  } catch (err: any) {
    console.warn("[PDFParse Warning]:", err?.message || err);
  }
  // Fallback: extract ASCII strings from buffer
  const str = buffer.toString("binary");
  const extracted: string[] = [];
  const matches = str.match(/\(([^()]{3,})\)Tj/g) || str.match(/\[([^\]]{3,})\]TJ/g);
  if (matches) {
    matches.forEach(m => {
      const clean = m.replace(/[()[\]TjTJ]/g, "").trim();
      if (clean.length > 2) extracted.push(clean);
    });
  }
  return extracted.length > 5 ? extracted.join(" ") : buffer.toString("utf-8").replace(/[\x00-\x08\x0B-\x0C\x0E-\x1F]/g, " ");
}

/**
 * Extracts text and HTML from a Word DOCX Buffer
 */
async function extractTextFromDocx(buffer: Buffer): Promise<{ rawText: string; html: string }> {
  try {
    const textResult = await mammoth.extractRawText({ buffer });
    const htmlResult = await mammoth.convertToHtml({ buffer });
    return {
      rawText: textResult.value || "",
      html: htmlResult.value || ""
    };
  } catch (err: any) {
    console.warn("[Mammoth Warning]:", err?.message || err);
    return {
      rawText: buffer.toString("utf-8").replace(/[\x00-\x08\x0B-\x0C\x0E-\x1F]/g, " "),
      html: ""
    };
  }
}

/**
 * Fetches Google Doc content by doc ID or public link
 */
async function extractTextFromGoogleDoc(urlOrId: string): Promise<string> {
  const match = urlOrId.match(/\/document\/d\/([a-zA-Z0-9_-]+)/);
  const docId = match ? match[1] : urlOrId.trim();

  // Try text export first
  try {
    const exportUrl = `https://docs.google.com/document/d/${docId}/export?format=txt`;
    const res = await fetch(exportUrl);
    if (res.ok) {
      const text = await res.text();
      if (text && text.length > 50 && !text.includes("<!DOCTYPE html>")) {
        return text;
      }
    }
  } catch {}

  // Try HTML export
  try {
    const pubUrl = `https://docs.google.com/document/d/${docId}/pub`;
    const res = await fetch(pubUrl);
    if (res.ok) {
      const html = await res.text();
      // Simple HTML to text converter
      const clean = html
        .replace(/<style[\s\S]*?<\/style>/gi, "")
        .replace(/<script[\s\S]*?<\/script>/gi, "")
        .replace(/<h[1-6][^>]*>(.*?)<\/h[1-6]>/gi, "\n\n## $1\n\n")
        .replace(/<p[^>]*>(.*?)<\/p>/gi, "\n\n$1\n\n")
        .replace(/<li[^>]*>(.*?)<\/li>/gi, "\n* $1")
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">");
      if (clean.length > 50) return clean;
    }
  } catch {}

  throw new Error("Unable to read Google Doc. Please ensure the document's link sharing is set to 'Anyone with the link can view', or download it as Word (.docx) or PDF and upload the file directly.");
}

/**
 * Deterministically constructs a structured article from plain text without AI
 */
function buildDeterministicArticle(rawText: string, fileName?: string, preferredCategory?: string): ParsedArticleResult {
  const now = new Date();
  const displayDate = now.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  const lines = rawText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

  let title = fileName ? fileName.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ") : "Uploaded Chronicle";
  let excerpt = "";
  const remainingLines: string[] = [];

  let titleFound = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!titleFound) {
      const cleanLine = line.replace(/^[#*>\s]+/, "").replace(/[*_#]+$/, "").trim();
      if (cleanLine.length > 3 && cleanLine.length < 120 && !cleanLine.startsWith("http")) {
        title = cleanLine;
        titleFound = true;
        continue;
      }
    } else if (!excerpt) {
      const cleanLine = line.replace(/^[#*>\s]+/, "").trim();
      if (cleanLine.length > 20) {
        excerpt = cleanLine.slice(0, 180);
        continue;
      }
    }
    remainingLines.push(line);
  }

  if (!excerpt) {
    excerpt = remainingLines[0]?.slice(0, 160) || "An artisan chronicle uploaded directly to the guild scrolls.";
  }

  const slug = title.toLowerCase().replace(/[^a-z0-9]/g, "-").replace(/-+/g, "-").slice(0, 40);
  const docId = `upload-${slug}-${Date.now().toString(36)}`;
  const category = preferredCategory || "Guild Guides";

  // Check if rawText contains an image markdown or image URL
  const firstImageMatch = rawText.match(/!\[.*?\]\((.*?)\)/);
  const coverCandidate = firstImageMatch ? firstImageMatch[1] : (title + " " + rawText.slice(0, 500));
  const coverImage = resolveThematicImage(coverCandidate);

  // Chunk remaining text into sections by headings or groups of paragraphs
  const sections: ParsedArticleSection[] = [
    {
      id: `hero-${docId}`,
      type: "hero",
      title,
      subtitle: excerpt,
      imageUrl: coverImage,
      backgroundColor: "#1E1B18",
      textColor: "#FFFFFF"
    }
  ];

  let currentHeading = "Chronicle Insights";
  let currentParagraphs: string[] = [];

  for (const line of remainingLines) {
    if (line.startsWith("#") || line.startsWith("Chapter") || line.startsWith("Part") || line.startsWith("Section") || line.endsWith(":")) {
      if (currentParagraphs.length > 0) {
        sections.push({
          id: `sec-${sections.length}-${Date.now().toString(36)}`,
          type: "text",
          title: currentHeading,
          content: currentParagraphs.join("\n\n")
        });
        currentParagraphs = [];
      }
      currentHeading = line.replace(/^[#\s]+/, "").trim();
    } else {
      currentParagraphs.push(line);
    }
  }

  if (currentParagraphs.length > 0 || sections.length === 1) {
    sections.push({
      id: `sec-${sections.length}-${Date.now().toString(36)}`,
      type: "text",
      title: currentHeading,
      content: currentParagraphs.length > 0 ? currentParagraphs.join("\n\n") : rawText.slice(0, 1500)
    });
  }

  return {
    id: docId,
    title,
    excerpt,
    category,
    author: "Guild Chronicler",
    readTime: `${Math.max(3, Math.ceil(rawText.split(/\s+/).length / 200))} min read`,
    coverImage,
    tags: ["Uploaded Article", "Guild Chronicle", category],
    status: "draft",
    date: displayDate,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    sections,
    likes: 0,
    views: 0
  };
}

/**
 * Uses Gemini AI to intelligently organize unstructured documents into an epic blog post
 */
async function formatWithGemini(
  rawText: string,
  fileName: string,
  preferredCategory: string,
  apiKey: string
): Promise<ParsedArticleResult> {
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      }
    }
  });

  const truncated = rawText.slice(0, 18000);
  const prompt = `You are an expert editorial scribe and layout architect for an artisan fantasy shop and TTRPG publishing guild.
Convert the following uploaded document into a beautifully formatted, publication-ready blog post.
Original File: ${fileName || "Uploaded Document"}
Preferred Category: ${preferredCategory || "Guild Guides"}

DOCUMENT TEXT:
${truncated}

Output a strictly valid JSON object matching the schema:
- title: Captivating, clean title
- excerpt: 1-2 sentence compelling summary
- category: Appropriate category (e.g. "TTRPG One-Shots", "Guild Guides", "Artisan Crafts", "Quest Lore")
- author: Detected author or "Guild Chronicler"
- readTime: Estimated read time (e.g. "12 min read")
- tags: Array of 3 to 6 descriptive tags
- sections: Array of 3 to 7 structured sections. The first section should be a "hero" section. Subsequent sections should be "text" sections containing rich Markdown with subheadings, bullet points, blockquotes (>), tables, or monospace text (for maps/stats) where relevant.`;

  const response = await ai.models.generateContent({
    model: "gemini-3.8-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          excerpt: { type: Type.STRING },
          category: { type: Type.STRING },
          author: { type: Type.STRING },
          readTime: { type: Type.STRING },
          tags: {
            type: Type.ARRAY,
            items: { type: Type.STRING }
          },
          sections: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                type: { type: Type.STRING, enum: ["hero", "text", "catalog"] },
                title: { type: Type.STRING },
                subtitle: { type: Type.STRING },
                content: { type: Type.STRING },
                imageUrl: { type: Type.STRING }
              },
              required: ["type", "title"]
            }
          }
        },
        required: ["title", "excerpt", "sections"]
      }
    }
  });

  const parsed = JSON.parse(response.text || "{}");
  const now = new Date();
  const slug = (parsed.title || "article").toLowerCase().replace(/[^a-z0-9]/g, "-").replace(/-+/g, "-").slice(0, 40);
  const docId = `upload-${slug}-${Date.now().toString(36)}`;
  const coverImage = resolveThematicImage(parsed.title + " " + (parsed.excerpt || ""));

  const sections: ParsedArticleSection[] = (parsed.sections || []).map((sec: any, idx: number) => ({
    id: `sec-${idx}-${docId}`,
    type: sec.type || (idx === 0 ? "hero" : "text"),
    title: sec.title || (idx === 0 ? parsed.title : `Chapter ${idx}`),
    subtitle: sec.subtitle || "",
    content: sec.content || "",
    imageUrl: sec.imageUrl || (idx === 0 ? coverImage : undefined),
    backgroundColor: idx === 0 ? "#1E1B18" : "#FFFFFF",
    textColor: idx === 0 ? "#FFFFFF" : "#1F2937"
  }));

  if (sections.length > 0 && sections[0].type === "hero") {
    sections[0].imageUrl = coverImage;
  }

  return {
    id: docId,
    title: parsed.title || "Uploaded Article",
    excerpt: parsed.excerpt || "An epic chronicle converted and imported directly to the guild blog.",
    category: parsed.category || preferredCategory || "Guild Guides",
    author: parsed.author || "Guild Chronicler",
    readTime: parsed.readTime || "5 min read",
    coverImage,
    tags: Array.isArray(parsed.tags) ? parsed.tags : ["Imported Article", "Guild Chronicle"],
    status: "draft",
    date: now.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    sections,
    likes: 0,
    views: 0
  };
}

/**
 * Master parser entrypoint for all file types (.json, .pdf, .docx, .doc, .txt, .md, and Google Docs)
 */
export async function parseUploadedDocument(options: {
  buffer?: Buffer;
  fileName?: string;
  fileType?: string;
  googleDocUrl?: string;
  category?: string;
  geminiApiKey?: string;
}): Promise<ParsedArticleResult> {
  const { buffer, fileName = "document", fileType = "", googleDocUrl, category = "Guild Guides", geminiApiKey } = options;

  // 1. Google Doc URL Import
  if (googleDocUrl) {
    const rawText = await extractTextFromGoogleDoc(googleDocUrl);
    if (geminiApiKey) {
      try {
        return await formatWithGemini(rawText, "Google Doc Article", category, geminiApiKey);
      } catch (err: any) {
        console.warn("[Gemini Google Doc format fallback]:", err?.message);
      }
    }
    return buildDeterministicArticle(rawText, "Google Doc Article", category);
  }

  if (!buffer) {
    throw new Error("No file payload provided.");
  }

  const lowerName = fileName.toLowerCase();

  // 2. Direct JSON Upload (.json)
  if (lowerName.endsWith(".json") || fileType.includes("json")) {
    const rawString = buffer.toString("utf-8");
    const parsed = cleanAndParseJsonString(rawString);

    if (parsed) {
      // Unwrap if wrapped in article, post, blogPost, or array
      const target = parsed.article || parsed.post || parsed.data || parsed.blogPost || (Array.isArray(parsed) ? parsed[0] : parsed);
      if (target && typeof target === "object") {
        const title = String(target.title || target.heading || target.name || target.headline || target.articleTitle || "Imported Chronicle").trim();
        const now = new Date();
        const slug = title.toLowerCase().replace(/[^a-z0-9]/g, "-").replace(/-+/g, "-").slice(0, 40);
        const docId = target.id || `json-${slug}-${Date.now().toString(36)}`;
        const coverImage = resolveThematicImage(target.coverImage || target.imageUrl || target.image || title);

        const sections: ParsedArticleSection[] = Array.isArray(target.sections) && target.sections.length > 0
          ? target.sections.map((sec: any, idx: number) => ({
              id: sec.id || `sec-${idx}-${docId}`,
              type: sec.type || (idx === 0 ? "hero" : "text"),
              title: sec.title || title,
              subtitle: sec.subtitle || "",
              content: sec.content || sec.body || sec.text || "",
              imageUrl: sec.imageUrl || (idx === 0 ? coverImage : undefined),
              backgroundColor: sec.backgroundColor || (idx === 0 ? "#1E1B18" : "#FFFFFF"),
              textColor: sec.textColor || (idx === 0 ? "#FFFFFF" : "#1F2937")
            }))
          : [
              {
                id: `hero-${docId}`,
                type: "hero",
                title,
                subtitle: target.excerpt || target.summary || "",
                imageUrl: coverImage,
                backgroundColor: "#1E1B18",
                textColor: "#FFFFFF"
              },
              {
                id: `text-${docId}`,
                type: "text",
                title: "Article Content",
                content: target.content || target.body || target.articleBody || target.text || target.excerpt || "Imported content."
              }
            ];

        return {
          id: docId,
          title,
          excerpt: target.excerpt || target.summary || target.description || "Imported JSON Chronicle",
          category: target.category || target.topic || category,
          author: target.author || target.authorName || "Guild Chronicler",
          readTime: target.readTime || "5 min read",
          coverImage,
          tags: Array.isArray(target.tags) ? target.tags : ["Imported JSON", category],
          status: target.status === "published" ? "published" : "draft",
          date: target.date || now.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
          createdAt: target.createdAt || now.toISOString(),
          updatedAt: now.toISOString(),
          sections,
          likes: typeof target.likes === "number" ? target.likes : 0,
          views: typeof target.views === "number" ? target.views : 0
        };
      }
    }
  }

  // 3. Word Document (.docx / .doc)
  if (lowerName.endsWith(".docx") || lowerName.endsWith(".doc") || fileType.includes("word") || fileType.includes("officedocument")) {
    const { rawText } = await extractTextFromDocx(buffer);
    if (!rawText.trim()) throw new Error("The Word document appears empty or could not be read.");
    if (geminiApiKey) {
      try {
        return await formatWithGemini(rawText, fileName, category, geminiApiKey);
      } catch (err: any) {
        console.warn("[Gemini DOCX format fallback]:", err?.message);
      }
    }
    return buildDeterministicArticle(rawText, fileName, category);
  }

  // 4. PDF Document (.pdf)
  if (lowerName.endsWith(".pdf") || fileType.includes("pdf")) {
    const rawText = await extractTextFromPdf(buffer);
    if (!rawText.trim()) throw new Error("The PDF document contains no readable text or is an image-only scan.");
    if (geminiApiKey) {
      try {
        return await formatWithGemini(rawText, fileName, category, geminiApiKey);
      } catch (err: any) {
        console.warn("[Gemini PDF format fallback]:", err?.message);
      }
    }
    return buildDeterministicArticle(rawText, fileName, category);
  }

  // 5. Plain Text / Markdown (.txt, .md)
  const rawText = buffer.toString("utf-8");
  if (!rawText.trim()) throw new Error("The text file is empty.");
  if (geminiApiKey) {
    try {
      return await formatWithGemini(rawText, fileName, category, geminiApiKey);
    } catch (err: any) {
      console.warn("[Gemini Text format fallback]:", err?.message);
    }
  }
  return buildDeterministicArticle(rawText, fileName, category);
}
