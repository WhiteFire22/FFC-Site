import React, { useRef, useEffect, useState } from 'react';
import { 
  Bold, 
  Italic, 
  Underline, 
  List, 
  ListOrdered, 
  AlignLeft, 
  AlignCenter, 
  AlignRight, 
  Eraser, 
  Quote, 
  Image as ImageIcon, 
  Upload, 
  X, 
  Link as LinkIcon,
  Table as TableIcon,
  Minus,
  Code,
  ChevronDown,
  Palette,
  Sparkles
} from 'lucide-react';
import { compressImage } from '../utils/imageCompressor';
import { 
  fetchSavedMedia, 
  uploadMediaAsset, 
  ensureImageSavedToLibrary, 
  SavedMediaItem 
} from '../lib/mediaStorage';
import { sanitizeEmailHtml } from '../lib/sanitize';

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  id?: string;
  products?: any[];
}

export function RichTextEditor({ value, onChange, placeholder, id, products }: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const isUpdating = useRef(false);
  const savedRangeRef = useRef<Range | null>(null);

  // Core visual state
  const [isHtmlMode, setIsHtmlMode] = useState(false);
  const [showHeadingMenu, setShowHeadingMenu] = useState(false);
  
  // Showcase Modal State
  const [showShowcaseModal, setShowShowcaseModal] = useState(false);
  const [showcaseTab, setShowcaseTab] = useState<'product' | 'relic'>('product');
  
  // Product Showcase values
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [selectedProductId2, setSelectedProductId2] = useState<string>('');
  const [selectedProductId3, setSelectedProductId3] = useState<string>('');
  const [customShowcaseTitle, setCustomShowcaseTitle] = useState('');
  const [customShowcaseSubtitle, setCustomShowcaseSubtitle] = useState('');

  // Relic Showcase values
  const [relicName, setRelicName] = useState('');
  const [relicRarity, setRelicRarity] = useState('Legendary Item');
  const [relicLevel, setRelicLevel] = useState('85');
  const [relicDurability, setRelicDurability] = useState('100%');
  const [relicImgUrl, setRelicImgUrl] = useState('');
  const [relicAttributes, setRelicAttributes] = useState('+45 Attack Rating, +15 All Resistances');

  // Link Modal
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkText, setLinkText] = useState('');

  // Table Modal
  const [showTableModal, setShowTableModal] = useState(false);
  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);

  // Image Modal
  const [showImageModal, setShowImageModal] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const [imageAlt, setImageAlt] = useState('');
  const [imageLayout, setImageLayout] = useState<'full' | 'center' | 'left' | 'right'>('full');
  const [isUploading, setIsUploading] = useState(false);
  const [imageTab, setImageTab] = useState<'library' | 'upload' | 'url'>('library');
  const [uploadError, setUploadError] = useState('');
  const [savedMediaList, setSavedMediaList] = useState<SavedMediaItem[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(false);

  // Horizontal Rule (Line) Modal
  const [showLineModal, setShowLineModal] = useState(false);
  const [lineColor, setLineColor] = useState('#d6d3d1');
  const [lineThickness, setLineThickness] = useState(2);
  const [lineStyle, setLineStyle] = useState<'solid' | 'dashed' | 'dotted'>('solid');
  const [lineMargin, setLineMargin] = useState(24);

  // Text Color Dropdown state
  const [showColorMenu, setShowColorMenu] = useState(false);
  const [selectedColor, setSelectedColor] = useState('#000000');

  // Sync value from prop to editor, but avoid cursor resets
  useEffect(() => {
    if (editorRef.current && !isUpdating.current && !isHtmlMode) {
      const safeHtml = sanitizeEmailHtml(value || '');
      if (editorRef.current.innerHTML !== safeHtml) {
        editorRef.current.innerHTML = safeHtml;
      }
    }
  }, [value, isHtmlMode]);

  const handleInput = () => {
    if (editorRef.current) {
      isUpdating.current = true;
      const html = editorRef.current.innerHTML;
      // If it's just an empty break or placeholder noise, treat as empty
      if (html === '<br>' || html === '<div><br></div>') {
        onChange('');
      } else {
        onChange(html);
      }
      // Reset after tiny tick
      setTimeout(() => {
        isUpdating.current = false;
      }, 10);
    }
  };

  const saveSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      savedRangeRef.current = sel.getRangeAt(0);
    }
  };

  const restoreSelection = () => {
    if (savedRangeRef.current) {
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(savedRangeRef.current);
      }
    }
  };

  const executeCommand = (command: string, valueStr: string = '') => {
    if (isHtmlMode) return;
    document.execCommand(command, false, valueStr);
    handleInput();
    if (editorRef.current) {
      editorRef.current.focus();
    }
  };

  // Heading styles mapping
  const headingOptions = [
    { value: '<p>', label: 'Normal Text' },
    { value: '<h1>', label: 'Heading 1 (Giant)' },
    { value: '<h2>', label: 'Heading 2 (Large)' },
    { value: '<h3>', label: 'Heading 3 (Medium)' },
    { value: '<h4>', label: 'Heading 4 (Regular)' },
    { value: '<h5>', label: 'Heading 5 (Small)' },
  ];

  const handleHeadingSelect = (tag: string) => {
    executeCommand('formatBlock', tag);
  };

  // Blockquote
  const handleInsertBlockquote = () => {
    executeCommand('formatBlock', '<blockquote>');
  };

  // Horizontal Rule / Line Modal logic
  const openLineModal = () => {
    saveSelection();
    setShowLineModal(true);
  };

  const handleInsertLineSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    restoreSelection();
    // Use an inline style with !important to ensure custom thickness and color render beautifully regardless of tailwind theme overrides.
    const lineHtml = `<hr style="border: none !important; border-top: ${lineThickness}px ${lineStyle} ${lineColor} !important; margin: ${lineMargin}px 0 !important; height: 0 !important; opacity: 1 !important; display: block !important;" />&nbsp;`;
    executeCommand('insertHTML', lineHtml);
    setShowLineModal(false);
  };

  // Link Modal logic
  const openLinkModal = () => {
    saveSelection();
    const sel = window.getSelection();
    if (sel) {
      setLinkText(sel.toString());
    } else {
      setLinkText('');
    }
    setLinkUrl('');
    setShowLinkModal(true);
  };

  const handleInsertLinkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkUrl.trim()) return;

    restoreSelection();
    const display = linkText.trim() || linkUrl;
    const isInternal = !linkUrl.includes('://') || linkUrl.startsWith('?view=') || linkUrl.startsWith('#');
    const targetAttr = isInternal ? '' : 'target="_blank" rel="noopener noreferrer"';
    const linkHtml = `<a href="${linkUrl}" ${targetAttr} class="text-amber-600 underline font-semibold hover:text-amber-700">${display}</a>&nbsp;`;
    executeCommand('insertHTML', linkHtml);
    setShowLinkModal(false);
  };

  // Showcase Modal logic
  const openShowcaseModal = () => {
    saveSelection();
    if (products && products.length > 0 && !selectedProductId) {
      setSelectedProductId(products[0].id.toString());
    }
    setShowShowcaseModal(true);
  };

  const handleInsertShowcaseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    restoreSelection();

    let tag = '';
    if (showcaseTab === 'product') {
      const ids = [selectedProductId, selectedProductId2, selectedProductId3].filter(Boolean);
      if (ids.length === 0) return;

      if (ids.length === 1) {
        tag = `[showcase productId="${ids[0]}"`;
      } else {
        tag = `[showcase productIds="${ids.join(',')}"`;
      }
      if (customShowcaseTitle.trim()) {
        tag += ` title="${customShowcaseTitle.trim()}"`;
      }
      if (customShowcaseSubtitle.trim()) {
        tag += ` subtitle="${customShowcaseSubtitle.trim()}"`;
      }
      tag += `]`;
      
      // Reset product slot inputs
      setSelectedProductId('');
      setSelectedProductId2('');
      setSelectedProductId3('');
      setCustomShowcaseTitle('');
      setCustomShowcaseSubtitle('');
    } else {
      if (!relicName.trim()) return;
      tag = `[relic name="${relicName.trim()}" rarity="${relicRarity}" level="${relicLevel}" durability="${relicDurability}"`;
      if (relicImgUrl.trim()) {
        tag += ` imageUrl="${relicImgUrl.trim()}"`;
      }
      if (relicAttributes.trim()) {
        tag += ` attributes="${relicAttributes.trim()}"`;
      }
      tag += `]`;
    }

    executeCommand('insertHTML', `${tag}&nbsp;`);
    setShowShowcaseModal(false);
  };

  // Table Modal logic
  const openTableModal = () => {
    saveSelection();
    setShowTableModal(true);
  };

  const handleInsertTableSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    restoreSelection();

    let tableHtml = `<table class="w-full border-collapse border border-stone-200 rounded-xl my-6 text-xs text-left">`;
    tableHtml += `<thead><tr class="bg-stone-50">`;
    for (let c = 0; c < tableCols; c++) {
      tableHtml += `<th class="border border-stone-200 px-4 py-2 font-bold text-stone-800">Header ${c + 1}</th>`;
    }
    tableHtml += `</tr></thead><tbody>`;
    for (let r = 0; r < tableRows - 1; r++) {
      tableHtml += `<tr>`;
      for (let c = 0; c < tableCols; c++) {
        tableHtml += `<td class="border border-stone-200 px-4 py-2 text-stone-600">Row ${r + 1} Col ${c + 1}</td>`;
      }
      tableHtml += `</tr>`;
    }
    tableHtml += `</tbody></table>&nbsp;`;

    executeCommand('insertHTML', tableHtml);
    setShowTableModal(false);
  };

  // Image Modal logic
  const openImageModal = () => {
    saveSelection();
    setShowImageModal(true);
    setUploadError('');
    setLoadingLibrary(true);
    fetchSavedMedia()
      .then((items) => {
        const imgs = items.filter(
          (m) =>
            m.mediaType === 'image' ||
            !m.mediaType ||
            /\.(webp|png|jpe?g|svg|gif|avif)$/i.test(m.url)
        );
        setSavedMediaList(imgs);
        if (imgs.length === 0 && imageTab === 'library') {
          setImageTab('upload');
        }
      })
      .catch(() => {})
      .finally(() => setLoadingLibrary(false));
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadError('');
    try {
      let finalUrl = '';
      try {
        const item = await uploadMediaAsset(file, {
          category: 'blog_covers',
          tags: ['blog-inline'],
          title: imageAlt.trim() || file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ')
        });
        if (item && item.url) {
          finalUrl = item.url;
          setSavedMediaList((prev) => [item, ...prev.filter((m) => m.fileName !== item.fileName)]);
          if (!imageAlt.trim() && item.title) {
            setImageAlt(item.title);
          }
        }
      } catch (uploadErr) {
        console.warn('Media storage upload fallback:', uploadErr);
        finalUrl = await compressImage(file, 1400, 1400, 0.88);
      }
      setImageUrl(finalUrl);
      setImageTab('library');
    } catch (err) {
      console.error(err);
      setUploadError('Failed to process image. Please try another file.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleInsertImageSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageUrl.trim()) return;

    setIsUploading(true);
    let finalSrc = imageUrl.trim();
    try {
      const { url: savedUrl } = await ensureImageSavedToLibrary(finalSrc, {
        title: imageAlt.trim() || 'Story Illustration',
        category: 'blog_covers',
        tags: ['blog-inline'],
        altText: imageAlt.trim() || 'Story Illustration'
      });
      if (savedUrl) {
        finalSrc = savedUrl;
      }
    } catch (e) {
      console.warn('Inline image library sync note:', e);
    } finally {
      setIsUploading(false);
    }

    restoreSelection();

    let alignmentClasses = 'w-full max-h-[500px] object-cover rounded-2xl my-6 border border-stone-200/60 shadow-md block';
    if (imageLayout === 'center') {
      alignmentClasses = 'mx-auto max-w-[80%] max-h-[400px] object-cover rounded-xl my-6 border border-stone-200/60 shadow-md block';
    } else if (imageLayout === 'left') {
      alignmentClasses = 'md:float-left md:mr-6 md:mb-4 max-w-[50%] max-h-[300px] object-cover rounded-xl my-4 border border-stone-200/60 shadow-md block';
    } else if (imageLayout === 'right') {
      alignmentClasses = 'md:float-right md:ml-6 md:mb-4 max-w-[50%] max-h-[300px] object-cover rounded-xl my-4 border border-stone-200/60 shadow-md block';
    }

    const imgHtml = `<img src="${finalSrc}" alt="${imageAlt || 'Story illustration'}" class="${alignmentClasses}" referrerPolicy="no-referrer" />&nbsp;`;
    executeCommand('insertHTML', imgHtml);
    
    setImageUrl('');
    setImageAlt('');
    setImageLayout('full');
    setShowImageModal(false);
  };

  return (
    <div id={id || "rich-editor-wrapper"} className="relative border border-gray-200 rounded-2xl overflow-hidden bg-white shadow-sm focus-within:ring-2 focus-within:ring-amber-500/20 focus-within:border-amber-500 transition-all text-left">
      {/* Toolbar */}
      <div className="sticky top-0 z-20 flex flex-wrap items-center gap-1 bg-stone-50 border-b border-gray-150 p-2 select-none shadow-xs">
        
        {/* Paragraph / Heading Dropdown Selector */}
        <div className="relative">
          <button
            type="button"
            disabled={isHtmlMode}
            onClick={() => setShowHeadingMenu(!showHeadingMenu)}
            className="px-2.5 py-1.5 hover:bg-stone-200/60 disabled:opacity-40 disabled:hover:bg-transparent active:bg-stone-200 rounded-lg text-stone-700 font-bold text-[10px] uppercase tracking-wider transition-colors flex items-center gap-1.5 cursor-pointer"
            title="Text Formatting Style"
          >
            <span>Formatting</span>
            <ChevronDown size={11} className="text-stone-500" />
          </button>
          {showHeadingMenu && !isHtmlMode && (
            <div className="absolute left-0 mt-1.5 bg-white border border-stone-200 rounded-xl shadow-lg p-1.5 z-50 min-w-[155px] animate-fadeIn">
              {headingOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    handleHeadingSelect(opt.value);
                    setShowHeadingMenu(false);
                  }}
                  className="w-full text-left px-2.5 py-1.5 text-[9px] font-black uppercase tracking-wider hover:bg-amber-50 hover:text-amber-900 rounded-lg text-stone-800 transition-all cursor-pointer"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="w-px h-4 bg-stone-300 mx-1" />

        {/* Basic styles */}
        <button
          type="button"
          disabled={isHtmlMode}
          onClick={() => executeCommand('bold')}
          className="p-2 hover:bg-stone-200/60 disabled:opacity-40 active:bg-stone-200 rounded-lg text-stone-700 transition-colors cursor-pointer"
          title="Bold"
        >
          <Bold size={13} className="stroke-[2.5]" />
        </button>
        <button
          type="button"
          disabled={isHtmlMode}
          onClick={() => executeCommand('italic')}
          className="p-2 hover:bg-stone-200/60 disabled:opacity-40 active:bg-stone-200 rounded-lg text-stone-700 transition-colors cursor-pointer"
          title="Italic"
        >
          <Italic size={13} className="stroke-[2.5]" />
        </button>
        <button
          type="button"
          disabled={isHtmlMode}
          onClick={() => executeCommand('underline')}
          className="p-2 hover:bg-stone-200/60 disabled:opacity-40 active:bg-stone-200 rounded-lg text-stone-700 transition-colors cursor-pointer"
          title="Underline"
        >
          <Underline size={13} className="stroke-[2.5]" />
        </button>

        {/* Font Color Picker Dropdown */}
        <div className="relative inline-block">
          <button
            type="button"
            disabled={isHtmlMode}
            onClick={() => {
              saveSelection();
              setShowColorMenu(!showColorMenu);
            }}
            className="p-2 hover:bg-stone-200/60 disabled:opacity-40 active:bg-stone-200 rounded-lg text-stone-700 transition-colors cursor-pointer flex items-center gap-1"
            title="Text Color"
          >
            <Palette size={13} className="stroke-[2.5]" style={{ color: selectedColor }} />
            <ChevronDown size={10} className="text-stone-500" />
          </button>
          {showColorMenu && !isHtmlMode && (
            <div className="absolute left-0 mt-1.5 bg-white border border-stone-200 rounded-xl shadow-lg p-2.5 z-50 min-w-[210px] animate-fadeIn space-y-2">
              <span className="block text-[8px] font-black uppercase text-stone-400 font-mono tracking-wider">Select Text Color</span>
              <div className="grid grid-cols-5 gap-1.5">
                {[
                  { hex: '#000000', name: 'Black' },
                  { hex: '#4b5563', name: 'Gray' },
                  { hex: '#dc2626', name: 'Red' },
                  { hex: '#ea580c', name: 'Orange' },
                  { hex: '#d97706', name: 'Amber' },
                  { hex: '#16a34a', name: 'Green' },
                  { hex: '#059669', name: 'Emerald' },
                  { hex: '#2563eb', name: 'Blue' },
                  { hex: '#4f46e5', name: 'Indigo' },
                  { hex: '#7c3aed', name: 'Purple' },
                  { hex: '#db2777', name: 'Pink' },
                  { hex: '#ca8a04', name: 'Yellow' },
                  { hex: '#0891b2', name: 'Cyan' },
                  { hex: '#0d9488', name: 'Teal' },
                  { hex: '#ffffff', name: 'White' },
                ].map((col) => (
                  <button
                    key={col.hex}
                    type="button"
                    onClick={() => {
                      restoreSelection();
                      executeCommand('foreColor', col.hex);
                      setSelectedColor(col.hex);
                      setShowColorMenu(false);
                    }}
                    title={col.name}
                    style={{ backgroundColor: col.hex }}
                    className={`w-5 h-5 rounded-md border transition-all cursor-pointer ${
                      col.hex === '#ffffff' ? 'border-stone-300' : 'border-transparent'
                    } hover:scale-110 shadow-xs`}
                  />
                ))}
              </div>
              <div className="border-t border-stone-100 pt-2 flex items-center gap-1.5 justify-between">
                <span className="text-[8px] font-black uppercase text-stone-400 font-mono">Custom</span>
                <div className="flex items-center gap-1 border border-stone-200 rounded-lg p-0.5 bg-stone-50 shrink-0">
                  <input
                    type="color"
                    value={selectedColor}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedColor(val);
                      restoreSelection();
                      executeCommand('foreColor', val);
                    }}
                    className="w-4 h-4 rounded border border-stone-250 cursor-pointer overflow-hidden p-0 bg-transparent shrink-0"
                  />
                  <input
                    type="text"
                    value={selectedColor}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedColor(val);
                      restoreSelection();
                      executeCommand('foreColor', val);
                    }}
                    placeholder="#000000"
                    className="w-12 text-[8px] font-mono border-none bg-transparent focus:outline-none uppercase text-stone-600 animate-none p-0"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="w-px h-4 bg-stone-300 mx-1" />

        {/* Block quote */}
        <button
          type="button"
          disabled={isHtmlMode}
          onClick={handleInsertBlockquote}
          className="p-2 hover:bg-stone-200/60 disabled:opacity-40 active:bg-stone-200 rounded-lg text-stone-700 transition-colors cursor-pointer"
          title="Block Quote"
        >
          <Quote size={13} className="stroke-[2.5]" />
        </button>

        {/* Horizontal Line / Rule */}
        <button
          type="button"
          disabled={isHtmlMode}
          onClick={openLineModal}
          className="p-2 hover:bg-stone-200/60 disabled:opacity-40 active:bg-stone-200 rounded-lg text-stone-700 transition-colors cursor-pointer"
          title="Horizontal Line"
        >
          <Minus size={13} className="stroke-[2.5]" />
        </button>
        
        <div className="w-px h-4 bg-stone-300 mx-1" />

        {/* Lists */}
        <button
          type="button"
          disabled={isHtmlMode}
          onClick={() => executeCommand('insertUnorderedList')}
          className="p-2 hover:bg-stone-200/60 disabled:opacity-40 active:bg-stone-200 rounded-lg text-stone-700 transition-colors cursor-pointer"
          title="Bullet List"
        >
          <List size={13} className="stroke-[2.5]" />
        </button>
        <button
          type="button"
          disabled={isHtmlMode}
          onClick={() => executeCommand('insertOrderedList')}
          className="p-2 hover:bg-stone-200/60 disabled:opacity-40 active:bg-stone-200 rounded-lg text-stone-700 transition-colors cursor-pointer"
          title="Numbered List"
        >
          <ListOrdered size={13} className="stroke-[2.5]" />
        </button>

        <div className="w-px h-4 bg-stone-300 mx-1" />

        {/* Alignment */}
        <button
          type="button"
          disabled={isHtmlMode}
          onClick={() => executeCommand('justifyLeft')}
          className="p-2 hover:bg-stone-200/60 disabled:opacity-40 active:bg-stone-200 rounded-lg text-stone-700 transition-colors cursor-pointer"
          title="Align Left"
        >
          <AlignLeft size={13} />
        </button>
        <button
          type="button"
          disabled={isHtmlMode}
          onClick={() => executeCommand('justifyCenter')}
          className="p-2 hover:bg-stone-200/60 disabled:opacity-40 active:bg-stone-200 rounded-lg text-stone-700 transition-colors cursor-pointer"
          title="Align Center"
        >
          <AlignCenter size={13} />
        </button>
        <button
          type="button"
          disabled={isHtmlMode}
          onClick={() => executeCommand('justifyRight')}
          className="p-2 hover:bg-stone-200/60 disabled:opacity-40 active:bg-stone-200 rounded-lg text-stone-700 transition-colors cursor-pointer"
          title="Align Right"
        >
          <AlignRight size={13} />
        </button>

        <div className="w-px h-4 bg-stone-300 mx-1" />

        {/* Link creation */}
        <button
          type="button"
          disabled={isHtmlMode}
          onClick={openLinkModal}
          className="p-2 hover:bg-amber-50 hover:text-amber-800 disabled:opacity-40 active:bg-amber-100 rounded-lg text-stone-700 transition-colors cursor-pointer flex items-center gap-1"
          title="Insert Link"
        >
          <LinkIcon size={13} className="text-amber-600 stroke-[2.2]" />
          <span className="text-[9px] font-bold text-amber-700 font-mono">+ Link</span>
        </button>

        {/* Table creation */}
        <button
          type="button"
          disabled={isHtmlMode}
          onClick={openTableModal}
          className="p-2 hover:bg-amber-50 hover:text-amber-800 disabled:opacity-40 active:bg-amber-100 rounded-lg text-stone-700 transition-colors cursor-pointer flex items-center gap-1"
          title="Insert Table"
        >
          <TableIcon size={13} className="text-amber-600 stroke-[2.2]" />
          <span className="text-[9px] font-bold text-amber-700 font-mono">+ Table</span>
        </button>

        {/* Dynamic Image Inserter Button */}
        <button
          type="button"
          disabled={isHtmlMode}
          onClick={openImageModal}
          className="p-2 hover:bg-amber-50 hover:text-amber-800 disabled:opacity-40 active:bg-amber-100 rounded-lg text-stone-700 transition-colors cursor-pointer flex items-center gap-1"
          title="Insert Image"
        >
          <ImageIcon size={13} className="text-amber-600 font-bold stroke-[2.2]" />
          <span className="text-[9px] font-bold text-amber-700 font-mono">+ Image</span>
        </button>

        {/* Loot Showcase / Relic Inserter Button */}
        <button
          type="button"
          disabled={isHtmlMode}
          onClick={openShowcaseModal}
          className="p-2 hover:bg-amber-50 hover:text-amber-850 disabled:opacity-40 active:bg-amber-100 rounded-lg text-stone-700 transition-colors cursor-pointer flex items-center gap-1"
          title="Insert Loot Showcase or Relic Card"
        >
          <Sparkles size={13} className="text-amber-600 font-bold stroke-[2.2] animate-pulse" />
          <span className="text-[9px] font-bold text-amber-700 font-mono">+ Showcase</span>
        </button>

        <div className="w-px h-4 bg-stone-300 mx-1" />

        {/* Clear formatting */}
        <button
          type="button"
          disabled={isHtmlMode}
          onClick={() => executeCommand('removeFormat')}
          className="p-2 hover:bg-red-50 hover:text-red-700 disabled:opacity-40 active:bg-red-100 rounded-lg text-stone-500 transition-colors cursor-pointer"
          title="Clear Formatting"
        >
          <Eraser size={13} />
        </button>

        <div className="w-px h-4 bg-stone-300 mx-1" />

        {/* Custom HTML editor Toggle </> */}
        <button
          type="button"
          onClick={() => setIsHtmlMode(!isHtmlMode)}
          className={`px-2.5 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer font-bold font-mono text-[9px] uppercase tracking-wider ${
            isHtmlMode 
              ? 'bg-amber-600 text-white shadow-xs' 
              : 'hover:bg-stone-200/60 active:bg-stone-200 text-stone-700'
          }`}
          title="Toggle Raw HTML Editor Code Mode"
        >
          <Code size={13} className="stroke-[2.5]" />
          <span>{isHtmlMode ? 'Visual Editor' : 'Raw HTML (</>)'}</span>
        </button>
      </div>

      {/* Editor Content Area */}
      {isHtmlMode ? (
        <textarea
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          className="w-full min-h-[250px] max-h-[450px] px-4 py-3 text-xs font-mono text-stone-100 bg-stone-900 focus:outline-none overflow-y-auto leading-relaxed border-t border-stone-200"
          style={{ minHeight: '250px', maxHeight: '450px', fontFamily: 'JetBrains Mono, Courier New, monospace' }}
          placeholder="<!-- Feel free to inject custom HTML, embeds, styling blocks, and templates here! -->"
        />
      ) : (
        <div
          ref={editorRef}
          contentEditable
          onInput={handleInput}
          className="w-full min-h-[250px] max-h-[450px] px-4 py-3 text-xs text-stone-900 focus:outline-none overflow-y-auto font-medium text-left prose max-w-none prose-stone [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-1 [&_blockquote]:border-l-4 [&_blockquote]:border-amber-500 [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:my-4 [&_blockquote]:text-stone-600 [&_blockquote]:font-serif [&_img]:shadow-md [&_img]:border [&_img]:border-stone-150 [&_table]:w-full [&_table]:border-collapse [&_table]:my-6 [&_th]:border [&_th]:border-stone-200 [&_th]:px-4 [&_th]:py-2 [&_th]:bg-stone-50 [&_td]:border [&_td]:border-stone-200 [&_td]:px-4 [&_td]:py-2 [&_hr]:border-t [&_hr]:border-stone-200 [&_hr]:my-6 empty:before:content-[attr(data-placeholder)] empty:before:text-stone-400 empty:before:pointer-events-none"
          style={{ minHeight: '250px', maxHeight: '450px' }}
          data-placeholder={placeholder}
        />
      )}

      {/* Insert Link Modal */}
      {showLinkModal && (
        <div className="absolute inset-0 bg-stone-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white rounded-2xl border border-stone-200 shadow-2xl w-full max-w-sm overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 bg-stone-50 border-b border-stone-100">
              <h4 className="text-[11px] font-black uppercase text-stone-800 tracking-wider font-heading flex items-center gap-1.5">
                <LinkIcon size={14} className="text-amber-600" /> Insert Hyperlink
              </h4>
              <button 
                type="button"
                onClick={() => setShowLinkModal(false)}
                className="text-stone-400 hover:text-stone-700 p-1 rounded-lg transition-colors cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
            <form onSubmit={handleInsertLinkSubmit} className="p-4 space-y-3">
              <div>
                <label className="block text-[8.5px] font-black uppercase text-stone-400 font-mono mb-1">Destination Type (Choose One)</label>
                <div className="space-y-2 bg-stone-50 p-2.5 rounded-xl border border-stone-200">
                  <div>
                    <label className="block text-[7.5px] font-bold text-stone-500 font-mono mb-0.5">A. Link to Internal Guild Page</label>
                    <select
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val) {
                          setLinkUrl(`?view=${val}`);
                          const optText = e.target.options[e.target.selectedIndex].text;
                          setLinkText(optText.split(' (')[0]);
                        }
                      }}
                      className="w-full bg-white border border-stone-200 rounded-lg px-2 py-1 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-800"
                    >
                      <option value="">-- Choose Internal Page --</option>
                      <option value="home">Homepage / Guild Hearth</option>
                      <option value="catalog">Armory Catalog (Shop)</option>
                      <option value="gallery">Forge Legends Gallery</option>
                      <option value="blog">Guild Chronicles (Blog)</option>
                      <option value="story">Our Legend (Story Page)</option>
                      <option value="account">Hero Profile (My Account)</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-2 py-1">
                    <span className="h-px bg-stone-200 flex-1"></span>
                    <span className="text-[7.5px] font-black text-stone-400 uppercase font-mono">OR</span>
                    <span className="h-px bg-stone-200 flex-1"></span>
                  </div>
                  <div>
                    <label className="block text-[7.5px] font-bold text-stone-500 font-mono mb-0.5">B. Custom Web URL / Relative Path</label>
                    <input
                      type="text"
                      placeholder="e.g. https://example.com or ?view=catalog"
                      value={linkUrl}
                      onChange={(e) => setLinkUrl(e.target.value)}
                      className="w-full px-2 py-1 bg-white text-xs rounded-lg border border-stone-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600"
                    />
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-[8.5px] font-black uppercase text-stone-400 font-mono mb-1">Display Text</label>
                <input
                  type="text"
                  placeholder="e.g. Read the Full Chronicles"
                  value={linkText}
                  onChange={(e) => setLinkText(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600"
                />
              </div>
              <div className="flex items-center gap-2 pt-2 justify-end">
                <button
                  type="button"
                  onClick={() => setShowLinkModal(false)}
                  className="px-3.5 py-1.5 text-[9.5px] font-black uppercase tracking-wider rounded-xl border border-stone-250 text-stone-600 hover:bg-stone-50 transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-[9.5px] font-black uppercase tracking-wider rounded-xl bg-amber-600 text-white hover:bg-amber-700 transition-all cursor-pointer"
                >
                  Insert Link
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Insert Custom Line Modal */}
      {showLineModal && (
        <div className="absolute inset-0 bg-stone-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white rounded-2xl border border-stone-200 shadow-2xl w-full max-w-sm overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 bg-stone-50 border-b border-stone-100">
              <h4 className="text-[11px] font-black uppercase text-stone-800 tracking-wider font-heading flex items-center gap-1.5">
                <Minus size={14} className="text-amber-600 stroke-[2.5]" /> Configure Divider Line
              </h4>
              <button 
                type="button"
                onClick={() => setShowLineModal(false)}
                className="text-stone-400 hover:text-stone-700 p-1 rounded-lg transition-colors cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
            <form onSubmit={handleInsertLineSubmit} className="p-4 space-y-4">
              
              {/* Color picker preset & custom */}
              <div>
                <label className="block text-[8.5px] font-black uppercase text-stone-400 font-mono mb-2">Line Color</label>
                <div className="flex items-center gap-2">
                  <div className="flex flex-wrap gap-1.5 flex-1">
                    {[
                      { hex: '#d6d3d1', name: 'Stone' },
                      { hex: '#d97706', name: 'Amber' },
                      { hex: '#ea580c', name: 'Orange' },
                      { hex: '#dc2626', name: 'Red' },
                      { hex: '#10b981', name: 'Emerald' },
                      { hex: '#2563eb', name: 'Blue' },
                      { hex: '#4f46e5', name: 'Indigo' },
                      { hex: '#000000', name: 'Black' }
                    ].map((col) => (
                      <button
                        key={col.hex}
                        type="button"
                        onClick={() => setLineColor(col.hex)}
                        title={col.name}
                        style={{ backgroundColor: col.hex }}
                        className={`w-5 h-5 rounded-full border transition-all cursor-pointer ${
                          lineColor.toLowerCase() === col.hex.toLowerCase()
                            ? 'ring-2 ring-offset-2 ring-amber-600 border-white scale-110 shadow-sm'
                            : 'border-stone-200 hover:scale-105'
                        }`}
                      />
                    ))}
                  </div>
                  
                  {/* Custom color input */}
                  <div className="flex items-center gap-1 border border-stone-200 rounded-xl p-1 bg-stone-50 shrink-0">
                    <input
                      type="color"
                      value={lineColor}
                      onChange={(e) => setLineColor(e.target.value)}
                      className="w-5 h-5 rounded-md border border-stone-250 cursor-pointer overflow-hidden p-0 bg-transparent shrink-0"
                    />
                    <input
                      type="text"
                      value={lineColor}
                      onChange={(e) => setLineColor(e.target.value)}
                      placeholder="#000000"
                      className="w-14 text-[9px] font-mono border-none bg-transparent focus:outline-none uppercase text-stone-600"
                    />
                  </div>
                </div>
              </div>

              {/* Thickness & Spacing in Grid */}
              <div className="grid grid-cols-2 gap-3.5">
                {/* Thickness slider */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-[8.5px] font-black uppercase text-stone-400 font-mono">Thickness</label>
                    <span className="text-[9px] font-mono font-bold text-stone-600 bg-stone-100 px-1.5 py-0.5 rounded">{lineThickness}px</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="12"
                    step="1"
                    value={lineThickness}
                    onChange={(e) => setLineThickness(parseInt(e.target.value) || 2)}
                    className="w-full h-1 bg-stone-100 rounded-lg appearance-none cursor-pointer accent-amber-600"
                  />
                </div>

                {/* Vertical Margin spacing */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-[8.5px] font-black uppercase text-stone-400 font-mono">Vertical Margin</label>
                    <span className="text-[9px] font-mono font-bold text-stone-600 bg-stone-100 px-1.5 py-0.5 rounded">{lineMargin}px</span>
                  </div>
                  <input
                    type="range"
                    min="8"
                    max="64"
                    step="4"
                    value={lineMargin}
                    onChange={(e) => setLineMargin(parseInt(e.target.value) || 24)}
                    className="w-full h-1 bg-stone-100 rounded-lg appearance-none cursor-pointer accent-amber-600"
                  />
                </div>
              </div>

              {/* Line Style options */}
              <div>
                <label className="block text-[8.5px] font-black uppercase text-stone-400 font-mono mb-1.5">Line Style Pattern</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['solid', 'dashed', 'dotted'] as const).map((style) => (
                    <button
                      key={style}
                      type="button"
                      onClick={() => setLineStyle(style)}
                      className={`py-1.5 text-[8.5px] font-black uppercase tracking-wider rounded-xl border cursor-pointer select-none transition-all ${
                        lineStyle === style
                          ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                          : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
                      }`}
                    >
                      {style}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Preview Box */}
              <div className="p-3 border border-stone-150 rounded-2xl bg-stone-50/50 flex flex-col justify-center text-left">
                <span className="block text-[7.5px] font-black uppercase text-stone-400 font-mono mb-2">Live Line Preview</span>
                <div className="py-2 flex items-center justify-center">
                  <div className="w-full">
                    <hr 
                      style={{ 
                        border: 'none', 
                        borderTop: `${lineThickness}px ${lineStyle} ${lineColor}`, 
                        width: '100%',
                        opacity: 1,
                        margin: 0,
                        padding: 0
                      }} 
                    />
                  </div>
                </div>
              </div>

              {/* Submit / Cancel Actions */}
              <div className="flex items-center gap-2 pt-2 justify-end">
                <button
                  type="button"
                  onClick={() => setShowLineModal(false)}
                  className="px-3.5 py-1.5 text-[9.5px] font-black uppercase tracking-wider rounded-xl border border-stone-250 text-stone-600 hover:bg-stone-50 transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-[9.5px] font-black uppercase tracking-wider rounded-xl bg-amber-600 text-white hover:bg-amber-700 transition-all cursor-pointer shadow-sm"
                >
                  Insert Line
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Insert Table Modal */}
      {showTableModal && (
        <div className="absolute inset-0 bg-stone-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white rounded-2xl border border-stone-200 shadow-2xl w-full max-w-sm overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 bg-stone-50 border-b border-stone-100">
              <h4 className="text-[11px] font-black uppercase text-stone-800 tracking-wider font-heading flex items-center gap-1.5">
                <TableIcon size={14} className="text-amber-600" /> Construct Data Table
              </h4>
              <button 
                type="button"
                onClick={() => setShowTableModal(false)}
                className="text-stone-400 hover:text-stone-700 p-1 rounded-lg transition-colors cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
            <form onSubmit={handleInsertTableSubmit} className="p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[8.5px] font-black uppercase text-stone-400 font-mono mb-1">Rows (Incl. Header)</label>
                  <input
                    type="number"
                    min="2"
                    max="10"
                    required
                    value={tableRows}
                    onChange={(e) => setTableRows(parseInt(e.target.value) || 3)}
                    className="w-full px-3 py-1.5 text-xs rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600"
                  />
                </div>
                <div>
                  <label className="block text-[8.5px] font-black uppercase text-stone-400 font-mono mb-1">Columns</label>
                  <input
                    type="number"
                    min="1"
                    max="8"
                    required
                    value={tableCols}
                    onChange={(e) => setTableCols(parseInt(e.target.value) || 3)}
                    className="w-full px-3 py-1.5 text-xs rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2 pt-2 justify-end">
                <button
                  type="button"
                  onClick={() => setShowTableModal(false)}
                  className="px-3.5 py-1.5 text-[9.5px] font-black uppercase tracking-wider rounded-xl border border-stone-250 text-stone-600 hover:bg-stone-50 transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-[9.5px] font-black uppercase tracking-wider rounded-xl bg-amber-600 text-white hover:bg-amber-700 transition-all cursor-pointer"
                >
                  Insert Table
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Image Insertion Inline Dialog */}
      {showImageModal && (
        <div className="absolute inset-0 bg-stone-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white rounded-2xl border border-stone-200/80 shadow-2xl w-full max-w-md overflow-hidden flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 bg-stone-50 border-b border-stone-100">
              <h4 className="text-[11px] font-black uppercase text-stone-800 tracking-wider font-heading flex items-center gap-1.5">
                <ImageIcon size={14} className="text-amber-600" /> Insert Story Image
              </h4>
              <button 
                type="button"
                onClick={() => setShowImageModal(false)}
                className="text-stone-400 hover:text-stone-700 p-1 rounded-lg transition-colors cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            {/* Tab selector */}
            <div className="flex border-b border-stone-100 bg-stone-50/50">
              <button
                type="button"
                onClick={() => setImageTab('library')}
                className={`flex-1 py-2 text-[9.5px] font-black uppercase tracking-wider transition-colors border-b-2 cursor-pointer ${
                  imageTab === 'library' 
                    ? 'border-amber-600 text-amber-900 bg-white' 
                    : 'border-transparent text-stone-500 hover:text-stone-800'
                }`}
              >
                Saved Media ({savedMediaList.length})
              </button>
              <button
                type="button"
                onClick={() => setImageTab('upload')}
                className={`flex-1 py-2 text-[9.5px] font-black uppercase tracking-wider transition-colors border-b-2 cursor-pointer ${
                  imageTab === 'upload' 
                    ? 'border-amber-600 text-amber-900 bg-white' 
                    : 'border-transparent text-stone-500 hover:text-stone-800'
                }`}
              >
                Upload File
              </button>
              <button
                type="button"
                onClick={() => setImageTab('url')}
                className={`flex-1 py-2 text-[9.5px] font-black uppercase tracking-wider transition-colors border-b-2 cursor-pointer ${
                  imageTab === 'url' 
                    ? 'border-amber-600 text-amber-900 bg-white' 
                    : 'border-transparent text-stone-500 hover:text-stone-800'
                }`}
              >
                Image URL
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleInsertImageSubmit} className="p-4 space-y-3 text-left">
              {imageTab === 'library' ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-[8.5px] font-black uppercase text-stone-400 font-mono">
                      Choose from Saved Media Library
                    </label>
                    <button
                      type="button"
                      onClick={() => setImageTab('upload')}
                      className="text-[9px] font-bold text-amber-700 hover:underline cursor-pointer"
                    >
                      + Upload New
                    </button>
                  </div>
                  {loadingLibrary ? (
                    <div className="py-6 text-center text-[10px] font-mono text-stone-400">
                      Loading saved media assets...
                    </div>
                  ) : savedMediaList.length === 0 ? (
                    <div className="py-5 text-center text-[10px] text-stone-500 bg-stone-50 rounded-xl border border-dashed border-stone-200">
                      No saved media yet. Switch to "Upload File" to add one!
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 max-h-40 overflow-y-auto p-1 border border-stone-100 rounded-xl bg-stone-50/50">
                      {savedMediaList.map((m) => {
                        const isSel = imageUrl === m.url;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              setImageUrl(m.url);
                              if (!imageAlt.trim() && m.title) {
                                setImageAlt(m.title);
                              }
                            }}
                            className={`rounded-lg overflow-hidden border text-left p-1 transition-all cursor-pointer ${
                              isSel
                                ? 'border-amber-600 ring-2 ring-amber-500/30 bg-amber-50'
                                : 'border-stone-200 hover:border-amber-400 bg-white'
                            }`}
                          >
                            <div className="aspect-video w-full rounded overflow-hidden bg-stone-900 mb-1">
                              <img src={m.url} alt={m.title} className="w-full h-full object-cover" />
                            </div>
                            <div className="text-[8.5px] font-bold text-stone-700 truncate">{m.title}</div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : imageTab === 'url' ? (
                <div className="space-y-2.5">
                  <div>
                    <label className="block text-[8.5px] font-black uppercase text-stone-400 font-mono mb-1">Image URL Address (Auto-Saved to Media Library)</label>
                    <div className="relative">
                      <LinkIcon size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                      <input
                        type="url"
                        required={imageTab === 'url'}
                        placeholder="https://images.unsplash.com/photo-..."
                        value={imageUrl}
                        onChange={(e) => setImageUrl(e.target.value)}
                        className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div>
                    <label className="block text-[8.5px] font-black uppercase text-stone-400 font-mono mb-1">Upload Device Photo (Saves to Media Library)</label>
                    <label className="flex flex-col items-center justify-center border-2 border-dashed border-stone-200 hover:border-amber-500/80 rounded-2xl p-5 bg-stone-50/50 hover:bg-amber-50/5 transition-all cursor-pointer">
                      <Upload size={20} className="text-stone-400 mb-2" />
                      <span className="text-[10px] font-bold text-stone-700">Choose an image file</span>
                      <span className="text-[8px] text-stone-400 font-mono mt-1">PNG, JPG, WEBP &bull; Saved to /uploads/ &amp; Media Library</span>
                      <input
                        type="file"
                        accept=".jpeg,.jpg,.png,.webp,image/jpeg,image/png,image/webp,image/*"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                    </label>
                  </div>
                  {isUploading && (
                    <div className="text-[9px] font-mono font-bold text-amber-700 animate-pulse text-center">
                      ⚡ Saving to Media Library, please wait...
                    </div>
                  )}
                  {uploadError && (
                    <div className="text-[9px] font-mono font-bold text-red-600 text-center">
                      ❌ {uploadError}
                    </div>
                  )}
                </div>
              )}

              {/* Alt Text and Alignment choices */}
              {imageUrl && (
                <div className="pt-2 border-t border-stone-100 space-y-3 animate-fadeIn">
                  <div>
                    <label className="block text-[8.5px] font-black uppercase text-stone-400 font-mono mb-1">Image Description (Alt Tag)</label>
                    <input
                      type="text"
                      placeholder="e.g. Masterful hand-stitched leather tunic"
                      value={imageAlt}
                      onChange={(e) => setImageAlt(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600"
                    />
                  </div>

                  <div>
                    <label className="block text-[8.5px] font-black uppercase text-stone-400 font-mono mb-1">Layout Placement Alignment</label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(['full', 'center', 'left', 'right'] as const).map((pos) => (
                        <button
                          key={pos}
                          type="button"
                          onClick={() => setImageLayout(pos)}
                          className={`py-1 text-[8.5px] font-black uppercase tracking-wider rounded-lg border cursor-pointer select-none transition-all ${
                            imageLayout === pos
                              ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                              : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
                          }`}
                        >
                          {pos}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Thumbnail Preview */}
                  <div className="p-2 border border-stone-150 rounded-xl bg-stone-50">
                    <span className="block text-[7.5px] font-black uppercase text-stone-400 font-mono mb-1">Live Preview</span>
                    <img src={imageUrl} alt="preview" className="h-20 w-full object-cover rounded-lg border border-stone-200" />
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center gap-2 pt-3 border-t border-stone-100 justify-end">
                <button
                  type="button"
                  onClick={() => setShowImageModal(false)}
                  className="px-3.5 py-1.5 text-[9.5px] font-black uppercase tracking-wider rounded-xl border border-stone-250 text-stone-600 hover:bg-stone-50 transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!imageUrl.trim() || isUploading}
                  className="px-4 py-1.5 text-[9.5px] font-black uppercase tracking-wider rounded-xl bg-amber-600 text-white hover:bg-amber-700 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
                >
                  ⚡ Insert Image
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Insert Loot Showcase Modal */}
      {showShowcaseModal && (
        <div className="absolute inset-0 bg-stone-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn text-left">
          <div className="bg-white rounded-2xl border border-stone-200 shadow-2xl w-full max-w-md overflow-hidden flex flex-col">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-4 py-3 bg-stone-50 border-b border-stone-100">
              <h4 className="text-[11px] font-black uppercase text-stone-800 tracking-wider font-heading flex items-center gap-1.5">
                <Sparkles size={14} className="text-amber-600 animate-pulse" /> Insert Inline Showcase
              </h4>
              <button 
                type="button"
                onClick={() => setShowShowcaseModal(false)}
                className="text-stone-400 hover:text-stone-700 p-1 rounded-lg transition-colors cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            {/* Tab Switches */}
            <div className="grid grid-cols-2 bg-stone-100 border-b border-stone-250">
              <button
                type="button"
                onClick={() => setShowcaseTab('product')}
                className={`py-2.5 text-[9.5px] font-black uppercase tracking-wider text-center transition-all cursor-pointer ${
                  showcaseTab === 'product'
                    ? 'bg-white text-stone-950 font-black shadow-2xs border-b-2 border-amber-600'
                    : 'text-stone-500 hover:text-stone-850'
                }`}
              >
                🎒 Armory Product
              </button>
              <button
                type="button"
                onClick={() => setShowcaseTab('relic')}
                className={`py-2.5 text-[9.5px] font-black uppercase tracking-wider text-center transition-all cursor-pointer ${
                  showcaseTab === 'relic'
                    ? 'bg-white text-stone-950 font-black shadow-2xs border-b-2 border-amber-600'
                    : 'text-stone-500 hover:text-stone-850'
                }`}
              >
                ⚔️ Legendary Relic
              </button>
            </div>

            {/* Modal Content */}
            <form onSubmit={handleInsertShowcaseSubmit} className="p-4 space-y-3 overflow-y-auto max-h-[380px]">
              {showcaseTab === 'product' ? (
                <div className="space-y-3 text-left">
                  <div className="space-y-3">
                    <div>
                      <label className="block text-[8.5px] font-black uppercase text-stone-400 font-mono mb-1">Item 1 (Primary Product)</label>
                      {products && products.length > 0 ? (
                        <select
                          required
                          value={selectedProductId}
                          onChange={(e) => setSelectedProductId(e.target.value)}
                          className="w-full bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-800"
                        >
                          <option value="">-- Choose Primary Product --</option>
                          {products.map(p => (
                            <option key={p.id} value={p.id}>{p.name} (ID: {p.id})</option>
                          ))}
                        </select>
                      ) : (
                        <div className="p-3 bg-amber-50 border border-amber-200/55 rounded-xl text-center">
                          <p className="text-[10px] text-amber-800 font-bold leading-normal">No shop products found in current catalog.</p>
                          <p className="text-[9px] text-stone-400 mt-1">Make sure you have synchronized items in the main console first.</p>
                        </div>
                      )}
                    </div>

                    {products && products.length > 0 && (
                      <>
                        <div>
                          <label className="block text-[8.5px] font-black uppercase text-stone-400 font-mono mb-1">Item 2 (Optional)</label>
                          <select
                            value={selectedProductId2}
                            onChange={(e) => setSelectedProductId2(e.target.value)}
                            className="w-full bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-800"
                          >
                            <option value="">-- None --</option>
                            {products.map(p => (
                              <option key={p.id} value={p.id}>{p.name} (ID: {p.id})</option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[8.5px] font-black uppercase text-stone-400 font-mono mb-1">Item 3 (Optional)</label>
                          <select
                            value={selectedProductId3}
                            onChange={(e) => setSelectedProductId3(e.target.value)}
                            className="w-full bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-800"
                          >
                            <option value="">-- None --</option>
                            {products.map(p => (
                              <option key={p.id} value={p.id}>{p.name} (ID: {p.id})</option>
                            ))}
                          </select>
                        </div>
                      </>
                    )}
                  </div>

                  <div>
                    <label className="block text-[8.5px] font-black uppercase text-stone-400 font-mono mb-1">Custom Title (Optional)</label>
                    <input
                      type="text"
                      placeholder="e.g. Rare Hearth Hooded Cloak"
                      value={customShowcaseTitle}
                      onChange={(e) => setCustomShowcaseTitle(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600"
                    />
                  </div>

                  <div>
                    <label className="block text-[8.5px] font-black uppercase text-stone-400 font-mono mb-1">Custom Description (Optional)</label>
                    <textarea
                      placeholder="Override description with custom narrative..."
                      value={customShowcaseSubtitle}
                      onChange={(e) => setCustomShowcaseSubtitle(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 min-h-[60px]"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3 text-left">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[8.5px] font-black uppercase text-stone-400 font-mono mb-1">Relic Name</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Phoenix Hearthblade"
                        value={relicName}
                        onChange={(e) => setRelicName(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600"
                      />
                    </div>
                    <div>
                      <label className="block text-[8.5px] font-black uppercase text-stone-400 font-mono mb-1">Rarity Class</label>
                      <select
                        value={relicRarity}
                        onChange={(e) => setRelicRarity(e.target.value)}
                        className="w-full bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-800"
                      >
                        <option value="Legendary Item">Legendary Item</option>
                        <option value="Mythic Relic">Mythic Relic</option>
                        <option value="Epic Drop">Epic Drop</option>
                        <option value="Crested Heirloom">Crested Heirloom</option>
                        <option value="Uncommon Loot">Uncommon Loot</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[8.5px] font-black uppercase text-stone-400 font-mono mb-1">Item Level</label>
                      <input
                        type="text"
                        placeholder="e.g. 90"
                        value={relicLevel}
                        onChange={(e) => setRelicLevel(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600"
                      />
                    </div>
                    <div>
                      <label className="block text-[8.5px] font-black uppercase text-stone-400 font-mono mb-1">Durability</label>
                      <input
                        type="text"
                        placeholder="e.g. 100% or INDESTRUCTIBLE"
                        value={relicDurability}
                        onChange={(e) => setRelicDurability(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[8.5px] font-black uppercase text-stone-400 font-mono mb-1">Relic Image URL (Optional)</label>
                    <input
                      type="text"
                      placeholder="https://images.unsplash.com/... or relative image"
                      value={relicImgUrl}
                      onChange={(e) => setRelicImgUrl(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600"
                    />
                  </div>

                  <div>
                    <label className="block text-[8.5px] font-black uppercase text-stone-400 font-mono mb-1">Mythic Attributes (comma separated)</label>
                    <input
                      type="text"
                      placeholder="e.g. +45 Fire Attack, +15 Stamina, +12% Crit"
                      value={relicAttributes}
                      onChange={(e) => setRelicAttributes(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600"
                    />
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center gap-2 pt-3 border-t border-stone-100 justify-end">
                <button
                  type="button"
                  onClick={() => setShowShowcaseModal(false)}
                  className="px-3.5 py-1.5 text-[9.5px] font-black uppercase tracking-wider rounded-xl border border-stone-250 text-stone-600 hover:bg-stone-50 transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-[9.5px] font-black uppercase tracking-wider rounded-xl bg-amber-600 text-white hover:bg-amber-700 transition-all cursor-pointer flex items-center gap-1.5"
                >
                  ⚡ Insert Tag
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
