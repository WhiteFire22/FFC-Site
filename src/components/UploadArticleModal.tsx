import React, { useState, useRef, useEffect } from 'react';
import { 
  X, 
  Upload, 
  FileText, 
  FileCode, 
  File, 
  Image as ImageIcon,
  Link as LinkIcon, 
  Sparkles, 
  Loader2, 
  AlertCircle, 
  HelpCircle,
  FolderOpen,
  ClipboardPaste,
  Check
} from 'lucide-react';
import { BlogPost } from '../types';
import { parseAnyArticleInput } from '../utils/jsonArticleParser';
import { compressImage } from '../utils/imageCompressor';
import { useFirebase } from './FirebaseProvider';
import { 
  fetchSavedMedia, 
  uploadMediaAsset, 
  syncBlogPostImagesToMediaLibrary, 
  SavedMediaItem 
} from '../lib/mediaStorage';

interface UploadArticleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onArticleImported: (article: BlogPost) => void;
  availableCategories?: string[];
  initialTab?: 'file' | 'gdoc' | 'paste';
}

export default function UploadArticleModal({
  isOpen,
  onClose,
  onArticleImported,
  availableCategories = ['TTRPG One-Shots', 'Guild Guides', 'Blacksmithing', 'Tavern Life', 'Quest Lore'],
  initialTab = 'file'
}: UploadArticleModalProps) {
  const [activeTab, setActiveTab] = useState<'file' | 'gdoc' | 'paste'>(initialTab);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [googleDocUrl, setGoogleDocUrl] = useState('');
  const [category, setCategory] = useState(availableCategories[0] || 'Guild Guides');
  const [customCategory, setCustomCategory] = useState('');
  const [pastedContent, setPastedContent] = useState('');
  const [customCoverImage, setCustomCoverImage] = useState('');
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [copiedSample, setCopiedSample] = useState(false);
  const [showSavedMediaPicker, setShowSavedMediaPicker] = useState(false);
  const [savedMediaItems, setSavedMediaItems] = useState<SavedMediaItem[]>([]);
  const [loadingSavedMedia, setLoadingSavedMedia] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const coverFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setErrorMessage(null);
      setStatusMessage(null);
      setCustomCoverImage('');
      setShowSavedMediaPicker(false);
      setLoadingSavedMedia(true);
      fetchSavedMedia()
        .then((items) => {
          setSavedMediaItems(
            items.filter(
              (m) =>
                m.mediaType === 'image' ||
                !m.mediaType ||
                /\.(webp|png|jpe?g|svg|gif|avif)$/i.test(m.url)
            )
          );
        })
        .catch(() => {})
        .finally(() => setLoadingSavedMedia(false));
    }
  }, [isOpen, initialTab]);

  let fbCtx: any = null;
  try {
    fbCtx = useFirebase();
  } catch {
    fbCtx = null;
  }
  const user = fbCtx?.user;
  const profile = fbCtx?.profile;
  const isAdmin = Boolean(
    user && (
      user.email?.toLowerCase() === 'sithknight2@gmail.com' ||
      profile?.role === 'admin' ||
      profile?.role === 'superadmin' ||
      profile?.role === 'owner' ||
      profile?.isAdmin === true ||
      profile?.isSuperAdmin === true
    )
  );

  if (!isOpen) return null;

  if (!isAdmin) {
    return (
      <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="bg-stone-900 border border-stone-800 text-stone-100 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 text-center">
          <AlertCircle className="mx-auto text-amber-500" size={36} />
          <h3 className="font-heading font-black text-lg text-stone-100">Administrator Privileges Required</h3>
          <p className="text-xs text-stone-400">
            Only authenticated administrators with an 'admin' role in their Firestore profile can upload or edit chronicles.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold text-xs rounded-xl transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileSelected(e.dataTransfer.files[0]);
    }
  };

  const handleFileSelected = (file: File) => {
    setErrorMessage(null);
    setSelectedFile(file);
  };

  const readFileAsBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        resolve(result);
      };
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(file);
    });
  };

  const readFileAsText = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        resolve(result);
      };
      reader.onerror = (err) => reject(err);
      reader.readAsText(file);
    });
  };

  const handleCoverFileUpload = async (file: File) => {
    try {
      setIsUploadingCover(true);
      setErrorMessage(null);
      let finalUrl = '';
      try {
        const mediaItem = await uploadMediaAsset(file, {
          category: 'blog_covers',
          tags: ['blog-cover', (customCategory.trim() || category).toLowerCase()],
          title: file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ')
        });
        if (mediaItem && mediaItem.url) {
          finalUrl = mediaItem.url;
          setSavedMediaItems((prev) => [mediaItem, ...prev.filter((m) => m.fileName !== mediaItem.fileName)]);
        }
      } catch (e) {
        console.warn('Cover upload via mediaStorage fallback:', e);
        const compressed = await compressImage(file, 1600, 1600, 0.9);
        finalUrl = compressed;
      }
      setCustomCoverImage(finalUrl);
    } catch (err: any) {
      console.error('Error preparing cover image:', err);
      setErrorMessage(err.message || 'Failed to upload cover image.');
    } finally {
      setIsUploadingCover(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    setIsLoading(true);

    try {
      const chosenCategory = customCategory.trim() || category;

      // 1. Direct Image File Upload as Visual Story / Chronicle
      const isImg = selectedFile && (selectedFile.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg|avif)$/i.test(selectedFile.name));
      if (activeTab === 'file' && isImg && selectedFile) {
        setStatusMessage(`Saving image ${selectedFile.name} to Saved Media Library...`);
        const cleanTitle = selectedFile.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
        const canonicalSlug = cleanTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || `article-${Date.now().toString(36)}`;
        const docId = canonicalSlug;
        let finalImageUrl = '';
        try {
          const mediaItem = await uploadMediaAsset(selectedFile, {
            category: 'blog_covers',
            tags: ['blog-cover', chosenCategory.toLowerCase(), 'chronicle'],
            title: `${cleanTitle} - Cover`,
            postId: docId
          });
          finalImageUrl = mediaItem.url;
        } catch (uploadErr) {
          console.warn("Upload image fallback:", uploadErr);
          finalImageUrl = await compressImage(selectedFile, 1600, 1600, 0.9);
        }

        const imageArticle: BlogPost = {
          id: docId,
          slug: canonicalSlug,
          title: cleanTitle,
          excerpt: `A visual showcase and handcrafted chronicle: ${cleanTitle}.`,
          coverImage: finalImageUrl,
          author: 'Guild Chronicler',
          category: chosenCategory,
          date: new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
          readTime: '3 min read',
          status: 'published',
          sections: [
            {
              id: `sec-hero-${Date.now()}`,
              type: 'hero',
              title: cleanTitle,
              subtitle: `Handcrafted artisan photography and chronicle.`,
              imageUrl: finalImageUrl,
              backgroundColor: '#1E1B18',
              textColor: '#FFFFFF'
            },
            {
              id: `sec-lore-${Date.now()}`,
              type: 'text',
              title: 'Visual Chronicle & Details',
              content: `This chronicle was uploaded with a custom cover visual: ${cleanTitle}. Open this post in PageBuilder to expand the lore, adjust themes, or connect armory combinations.`
            }
          ],
          tags: [chosenCategory.toLowerCase(), 'gallery', 'chronicle'],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };

        onArticleImported(imageArticle);
        setSelectedFile(null);
        setCustomCoverImage('');
        onClose();
        return;
      }

      // 2. Client-Side Instant Parsing for Pasted JSON or Text
      if (activeTab === 'paste') {
        if (!pastedContent.trim()) {
          throw new Error('Please paste your article JSON or text content in the box.');
        }
        setStatusMessage('Parsing article and saving images to Media Library...');
        let parsedArticle = parseAnyArticleInput(pastedContent.trim(), chosenCategory);
        parsedArticle.updatedAt = new Date().toISOString();
        if (customCoverImage.trim()) {
          const cleanCover = customCoverImage.trim();
          parsedArticle.coverImage = cleanCover;
          parsedArticle.imageUrl = cleanCover;
          parsedArticle.image = cleanCover;
          parsedArticle.thumbnail = cleanCover;
          if (Array.isArray(parsedArticle.sections) && parsedArticle.sections.length > 0) {
            parsedArticle.sections = parsedArticle.sections.map((sec: any, idx: number) => {
              if (sec && (sec.type === 'hero' || (idx === 0 && !sec.type))) {
                return { ...sec, imageUrl: cleanCover };
              }
              return sec;
            });
          }
        }
        try {
          parsedArticle = await syncBlogPostImagesToMediaLibrary(parsedArticle);
        } catch (syncErr) {
          console.warn('Article media sync note:', syncErr);
        }
        onArticleImported(parsedArticle);
        setPastedContent('');
        setCustomCoverImage('');
        onClose();
        return;
      }

      // 3. Client-Side Instant Parsing for JSON files
      if (activeTab === 'file' && selectedFile && (selectedFile.name.toLowerCase().endsWith('.json') || selectedFile.type === 'application/json')) {
        setStatusMessage(`Reading ${selectedFile.name} and saving images to Media Library...`);
        const textContent = await readFileAsText(selectedFile);
        let parsedArticle = parseAnyArticleInput(textContent, chosenCategory);
        parsedArticle.updatedAt = new Date().toISOString();
        if (customCoverImage.trim()) {
          const cleanCover = customCoverImage.trim();
          parsedArticle.coverImage = cleanCover;
          parsedArticle.imageUrl = cleanCover;
          parsedArticle.image = cleanCover;
          parsedArticle.thumbnail = cleanCover;
          if (Array.isArray(parsedArticle.sections) && parsedArticle.sections.length > 0) {
            parsedArticle.sections = parsedArticle.sections.map((sec: any, idx: number) => {
              if (sec && (sec.type === 'hero' || (idx === 0 && !sec.type))) {
                return { ...sec, imageUrl: cleanCover };
              }
              return sec;
            });
          }
        }
        try {
          parsedArticle = await syncBlogPostImagesToMediaLibrary(parsedArticle);
        } catch (syncErr) {
          console.warn('Article media sync note:', syncErr);
        }
        onArticleImported(parsedArticle);
        setSelectedFile(null);
        setCustomCoverImage('');
        onClose();
        return;
      }

      // 4. Server Document Conversion (.pdf, .docx, .doc, .txt, Google Docs)
      let payload: any = { category: chosenCategory };

      if (activeTab === 'file') {
        if (!selectedFile) {
          throw new Error('Please select a file to upload (.json, .pdf, .docx, .doc, .txt, .md, or images).');
        }
        setStatusMessage(`Reading ${selectedFile.name}...`);
        const base64Data = await readFileAsBase64(selectedFile);
        payload.fileData = base64Data;
        payload.fileName = selectedFile.name;
        payload.fileType = selectedFile.type;
      } else if (activeTab === 'gdoc') {
        if (!googleDocUrl.trim()) {
          throw new Error('Please enter a valid Google Docs URL or document ID.');
        }
        setStatusMessage('Connecting to Google Docs...');
        payload.googleDocUrl = googleDocUrl.trim();
      }

      setStatusMessage('Converting document into publication-ready article sections...');
      const res = await fetch('/api/blog/upload-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok || !data.success || !data.article) {
        throw new Error(data.error || 'Failed to convert document.');
      }

      let importedPost: BlogPost = {
        ...data.article,
        status: data.article.status || 'draft'
      };

      if (customCoverImage.trim()) {
        const cleanCover = customCoverImage.trim();
        importedPost.coverImage = cleanCover;
        importedPost.imageUrl = cleanCover;
        importedPost.image = cleanCover;
        importedPost.thumbnail = cleanCover;
        if (Array.isArray(importedPost.sections) && importedPost.sections.length > 0) {
          importedPost.sections = importedPost.sections.map((sec: any, idx: number) => {
            if (sec && (sec.type === 'hero' || (idx === 0 && !sec.type))) {
              return { ...sec, imageUrl: cleanCover };
            }
            return sec;
          });
        }
      }

      setStatusMessage('Saving article images to Saved Media Library...');
      try {
        importedPost = await syncBlogPostImagesToMediaLibrary(importedPost);
      } catch (syncErr) {
        console.warn('Imported document media sync note:', syncErr);
      }

      onArticleImported(importedPost);
      setSelectedFile(null);
      setGoogleDocUrl('');
      setCustomCoverImage('');
      onClose();
    } catch (err: any) {
      console.error('Upload Error:', err);
      setErrorMessage(err.message || 'An error occurred while uploading the article.');
    } finally {
      setIsLoading(false);
      setStatusMessage(null);
    }
  };

  const insertSampleJson = () => {
    setPastedContent(JSON.stringify({
      title: "5 Legendary Maintenance Rituals for Heavyweight Apparel",
      excerpt: "Keep your guild apparel battle-ready with these ancient washing and care secrets.",
      category: "Guild Guides",
      author: "Gemini Spark AI",
      readTime: "4 min read",
      coverImage: "https://images.unsplash.com/photo-1548345680-f5475ea5df84?w=1200&q=80",
      tags: ["Apparel Care", "Guild Lore", "Maintenance", "Battlemap"],
      downloadAsset: {
        title: "The Gilded Sphinx Sanctum - 4K Battlemap",
        description: "Predetermined 4K UHD map with 30x30 square tactical grid. Free for personal & campaign use.",
        url: "https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=1600&q=80",
        downloadUrl: "https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=1600&q=80",
        filename: "sphinx-sanctum-4k-battlemap.png",
        buttonText: "Download Battlemap (Free PNG)",
        assetType: "battlemap",
        resolution: "4096 × 4096 UHD",
        gridInfo: "30 × 30 Square Grid",
        licenseNote: "Free for personal and TTRPG campaign use."
      },
      sections: [
        {
          type: "hero",
          title: "5 Legendary Maintenance Rituals for Heavyweight Apparel",
          subtitle: "Keep your guild apparel battle-ready with these ancient washing and care secrets.",
          imageUrl: "https://images.unsplash.com/photo-1548345680-f5475ea5df84?w=1200&q=80",
          backgroundColor: "#1E1B18",
          textColor: "#FFFFFF"
        },
        {
          type: "download",
          title: "Download Free Tactical Dungeon Battlemap",
          subtitle: "A 4K resolution hand-crafted battlemap ready for your Roll20 or Foundry VTT game session.",
          imageUrl: "https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=1600&q=80",
          downloadUrl: "https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=1600&q=80",
          downloadFileName: "sphinx-sanctum-4k-battlemap.png",
          buttonText: "Download Battlemap (PNG)",
          assetType: "battlemap",
          resolution: "4096 × 4096 UHD",
          gridInfo: "30 × 30 Grid",
          licenseNote: "Free for personal and TTRPG campaign use."
        },
        {
          type: "text",
          title: "Chapter 1: Cold Water Incantation",
          subtitle: "Preserving heavy fleece and insignia threadwork",
          content: "Always turn your heavy fleece inside out before cold washing.\n\n> **Guild Master Tip:** Avoid abrasive powders to preserve rich garment dyes.\n\n### Core Care Rules:\n- Wash inside out in cold water\n- Air dry flat on standard racks\n- Store folded to maintain fleece shape"
        },
        {
          type: "catalog",
          title: "Featured Heavyweight Apparel",
          subtitle: "Gear up for your next raid with our artisan fleece items",
          curationMode: "all"
        }
      ]
    }, null, 2));
    setCopiedSample(true);
    setTimeout(() => setCopiedSample(false), 3000);
  };

  const getFileIcon = (fileName: string) => {
    const ext = fileName.split('.').pop()?.toLowerCase();
    if (ext === 'json') return <FileCode className="text-amber-400" size={24} />;
    if (ext === 'pdf') return <File className="text-rose-400" size={24} />;
    if (ext === 'docx' || ext === 'doc') return <FileText className="text-blue-400" size={24} />;
    if (['png', 'jpg', 'jpeg', 'webp', 'svg', 'gif'].includes(ext || '')) return <ImageIcon className="text-purple-400" size={24} />;
    return <FileText className="text-emerald-400" size={24} />;
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-stone-900 border border-amber-600/40 text-stone-100 rounded-3xl max-w-xl w-full p-6 shadow-2xl space-y-4 max-h-[92vh] flex flex-col animate-fadeIn">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400">
              <Upload size={20} />
            </div>
            <div>
              <h3 className="text-base font-black text-amber-200">Upload & Import Article</h3>
              <p className="text-[11px] text-stone-400">
                Import from .JSON, .PDF, Word (.docx), Images, Google Docs, or Paste Code
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-stone-400 hover:text-white p-1 rounded-lg cursor-pointer transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="grid grid-cols-3 gap-1 bg-stone-950 p-1 rounded-2xl border border-stone-800 text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('file')}
            className={`py-2 px-3 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'file'
                ? 'bg-amber-500 text-stone-950 shadow-md font-black'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            <FolderOpen size={14} />
            <span>Upload File</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('paste')}
            className={`py-2 px-3 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'paste'
                ? 'bg-amber-500 text-stone-950 shadow-md font-black'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            <ClipboardPaste size={14} />
            <span>Paste JSON / Text</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('gdoc')}
            className={`py-2 px-3 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'gdoc'
                ? 'bg-amber-500 text-stone-950 shadow-md font-black'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            <LinkIcon size={14} />
            <span>Google Docs</span>
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="space-y-4 flex-1 overflow-y-auto pr-1">
          {/* File Upload Tab */}
          {activeTab === 'file' && (
            <div className="space-y-3">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.pdf,.docx,.doc,.txt,.md,.png,.jpg,.jpeg,.webp,.svg,image/*,application/json,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword,text/plain,text/markdown"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    handleFileSelected(e.target.files[0]);
                  }
                }}
                className="hidden"
              />

              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-2 ${
                  isDragging
                    ? 'border-amber-400 bg-amber-500/10'
                    : selectedFile
                    ? 'border-emerald-500/50 bg-emerald-950/20'
                    : 'border-stone-700 hover:border-amber-500/50 hover:bg-stone-950/60'
                }`}
              >
                {selectedFile ? (
                  <div className="flex items-center gap-3">
                    {getFileIcon(selectedFile.name)}
                    <div className="text-left">
                      <p className="text-xs font-bold text-amber-200 truncate max-w-[280px]">
                        {selectedFile.name}
                      </p>
                      <p className="text-[10px] text-stone-400">
                        {(selectedFile.size / 1024).toFixed(1)} KB • Click to change file
                      </p>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="p-3 rounded-full bg-stone-800 text-amber-400">
                      <Upload size={22} />
                    </div>
                    <p className="text-xs font-black text-stone-200">
                      Drag & Drop your article or image file here, or <span className="text-amber-400 underline">Browse</span>
                    </p>
                    <p className="text-[11px] text-stone-400">
                      Supports <span className="text-amber-300 font-mono font-bold">.json</span>, <span className="text-purple-300 font-mono font-bold">images (.png, .jpg, .webp)</span>, <span className="text-rose-300 font-mono font-bold">.pdf</span>, <span className="text-blue-300 font-mono font-bold">.docx</span>, <span className="text-emerald-300 font-mono font-bold">.txt</span>, <span className="text-stone-300 font-mono font-bold">.md</span>
                    </p>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Paste JSON / Text Tab */}
          {activeTab === 'paste' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-stone-300">
                  Paste JSON Code or Article Text:
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={insertSampleJson}
                    className="text-[10px] bg-stone-800 hover:bg-stone-700 text-amber-400 font-mono px-2.5 py-1 rounded-lg border border-amber-500/20 whitespace-nowrap cursor-pointer transition-all flex items-center gap-1"
                  >
                    {copiedSample ? <Check size={11} className="text-emerald-400" /> : <Sparkles size={11} />}
                    <span>{copiedSample ? 'Inserted!' : 'Insert Sample JSON'}</span>
                  </button>
                  {pastedContent && (
                    <button
                      type="button"
                      onClick={() => setPastedContent('')}
                      className="text-[10px] text-stone-400 hover:text-stone-200 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <textarea
                rows={7}
                value={pastedContent}
                onChange={(e) => setPastedContent(e.target.value)}
                placeholder='Paste your JSON code here... e.g. {"title": "My Article", "excerpt": "...", "sections": [...] } or paste Markdown/plain text'
                className="w-full bg-stone-950 border border-stone-700 rounded-xl p-3 text-xs text-amber-100 font-mono placeholder-stone-600 focus:outline-none focus:border-amber-500 resize-none leading-relaxed"
              />
              <p className="text-[10px] text-stone-400 italic">
                💡 Auto-repairs unescaped characters, smart quotes, code fences, and relaxes strict JSON formatting.
              </p>
            </div>
          )}

          {/* Google Docs Tab */}
          {activeTab === 'gdoc' && (
            <div className="space-y-2 bg-stone-950 p-4 rounded-2xl border border-stone-800">
              <label className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                <LinkIcon size={14} />
                <span>Google Docs Link or Document ID</span>
              </label>
              <input
                type="text"
                placeholder="https://docs.google.com/document/d/1A2B3C.../edit"
                value={googleDocUrl}
                onChange={(e) => setGoogleDocUrl(e.target.value)}
                className="w-full bg-stone-900 border border-stone-700 rounded-xl px-3 py-2 text-xs text-amber-100 font-mono placeholder-stone-600 focus:outline-none focus:border-amber-500"
              />
              <div className="text-[11px] text-stone-400 leading-relaxed bg-stone-900/60 p-2.5 rounded-xl border border-stone-800 flex items-start gap-2">
                <HelpCircle size={14} className="text-amber-400 shrink-0 mt-0.5" />
                <span>
                  Tip: In Google Docs, click <strong>Share</strong> and set to <em>"Anyone with the link can view"</em>. You can also download as <strong>.docx</strong> or <strong>.pdf</strong> and use the File Upload tab!
                </span>
              </div>
            </div>
          )}

          {/* Custom Cover Image Option */}
          <div className="space-y-2 bg-stone-950/70 p-3 rounded-2xl border border-stone-800">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                <ImageIcon size={13} className="text-amber-400" />
                <span>Article Cover Image (Auto-Saved to Media Library)</span>
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowSavedMediaPicker((prev) => !prev)}
                  className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-amber-300 border border-amber-500/30 cursor-pointer"
                >
                  {showSavedMediaPicker ? 'Hide Saved Media' : `Pick from Saved Media (${savedMediaItems.length})`}
                </button>
                {customCoverImage && (
                  <button
                    type="button"
                    onClick={() => setCustomCoverImage('')}
                    className="text-[10px] text-stone-400 hover:text-rose-400 cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={customCoverImage}
                onChange={(e) => setCustomCoverImage(e.target.value)}
                placeholder="Paste cover image URL or upload/pick from library"
                className="flex-1 bg-stone-900 border border-stone-700 rounded-xl px-3 py-2 text-xs text-amber-100 placeholder-stone-500 focus:outline-none focus:border-amber-500"
              />
              <label 
                className="px-3 py-2 rounded-xl border border-stone-700 bg-stone-800 hover:bg-stone-700 text-stone-200 cursor-pointer flex items-center justify-center gap-1.5 shrink-0 text-xs font-bold"
                title="Upload an image file to Saved Media Library and set as cover"
              >
                {isUploadingCover ? (
                  <Loader2 size={14} className="animate-spin text-amber-400" />
                ) : (
                  <Upload size={14} className="text-amber-400" />
                )}
                <span>{isUploadingCover ? 'Saving...' : 'Upload Image'}</span>
                <input
                  type="file"
                  accept=".jpeg,.jpg,.png,.webp,image/jpeg,image/png,image/webp,image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      handleCoverFileUpload(file);
                    }
                  }}
                />
              </label>
            </div>

            {showSavedMediaPicker && (
              <div className="p-2.5 rounded-xl bg-stone-900 border border-stone-800 space-y-2">
                <div className="text-[10px] font-mono text-stone-400 flex items-center justify-between">
                  <span>Select an image from your Saved Media Library:</span>
                  <span>{savedMediaItems.length} available</span>
                </div>
                {loadingSavedMedia ? (
                  <div className="py-4 text-center text-xs text-stone-400">
                    <Loader2 size={14} className="animate-spin inline mr-1.5 text-amber-400" />
                    Loading saved media...
                  </div>
                ) : savedMediaItems.length === 0 ? (
                  <div className="py-3 text-center text-[11px] text-stone-500">
                    No saved media yet. Click "Upload Image" above to add one!
                  </div>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-36 overflow-y-auto pr-1">
                    {savedMediaItems.map((m) => {
                      const isSel = customCoverImage === m.url;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setCustomCoverImage(m.url);
                            setShowSavedMediaPicker(false);
                          }}
                          className={`relative rounded-lg overflow-hidden border text-left p-1 transition-all cursor-pointer ${
                            isSel
                              ? 'border-amber-500 ring-2 ring-amber-500/40 bg-amber-500/10'
                              : 'border-stone-800 hover:border-amber-400 bg-stone-950'
                          }`}
                        >
                          <div className="aspect-video w-full rounded overflow-hidden bg-stone-900 mb-1">
                            <img src={m.url} alt={m.title} className="w-full h-full object-cover" />
                          </div>
                          <div className="text-[9px] font-bold text-stone-200 truncate">{m.title}</div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {customCoverImage && (
              <div className="relative mt-2 rounded-xl overflow-hidden border border-stone-700 h-28 bg-stone-900">
                <img
                  src={customCoverImage}
                  alt="Cover preview"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>

          {/* Category Configuration */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="text-xs font-bold text-stone-300 mb-1 block">
                Assign Category:
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-stone-950 border border-stone-700 text-amber-200 rounded-xl px-3 py-2 text-xs font-bold focus:outline-none focus:border-amber-500"
              >
                {availableCategories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-stone-300 mb-1 block">
                Or Custom Category:
              </label>
              <input
                type="text"
                placeholder="e.g. Campaign Lore"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                className="w-full bg-stone-950 border border-stone-700 text-stone-100 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          {/* Status Message */}
          {statusMessage && (
            <div className="bg-amber-950/60 border border-amber-500/40 text-amber-200 p-2.5 rounded-xl text-xs flex items-center gap-2 animate-fadeIn">
              <Loader2 size={14} className="animate-spin text-amber-400 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}

          {/* Error Message */}
          {errorMessage && (
            <div className="bg-rose-950/80 border border-rose-500/50 text-rose-300 p-2.5 rounded-xl text-xs flex items-start gap-2 animate-fadeIn">
              <AlertCircle size={15} className="text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-between pt-3 border-t border-stone-800">
            <span className="text-[10px] text-stone-400">
              Drafts will be saved with full styling & formatting
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isLoading}
                className="px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-bold rounded-xl transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isLoading || (activeTab === 'file' && !selectedFile) || (activeTab === 'gdoc' && !googleDocUrl.trim()) || (activeTab === 'paste' && !pastedContent.trim())}
                className="px-5 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 disabled:opacity-50 text-stone-950 text-xs font-black rounded-xl transition-all cursor-pointer shadow-md flex items-center gap-1.5"
              >
                {isLoading ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={14} />
                    <span>Import Article</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
