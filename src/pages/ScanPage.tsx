import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, RotateCcw, ChevronDown, ChevronUp, Upload, Camera, QrCode, Image, Video, ArrowLeft, ArrowRight, Link2, Clipboard, Layers, Layout, Sparkles, Zap } from 'lucide-react';
import { useLabelGuard, type ScanResult } from '../context/LabelGuardContext';
import { UploadZone, type UploadZoneHandle } from '../components/ui/UploadZone';
import { ScanningProgress } from '../components/ui/ScanningProgress';
import { ScoreGauge } from '../components/ui/ScoreGauge';
import { RiskIndicator } from '../components/ui/RiskIndicator';
import { ComplianceCard } from '../components/ui/ComplianceCard';
import { ImageWithBoxes } from '../components/ui/ImageWithBoxes';
import { ExportButtons } from '../components/ui/ExportButtons';
import { ConfidenceBar } from '../components/ui/ConfidenceBar';
import { CameraCapture } from '../components/ui/CameraCapture';
import { QRScanner } from '../components/ui/QRScanner';
import { VideoScanner } from '../components/ui/VideoScanner';
import { GalleryPicker } from '../components/ui/GalleryPicker';
import { PDFReportModal } from '../components/ui/PDFReportModal';
import { BatchScanner } from '../components/ui/BatchScanner';
import { URLImport } from '../components/ui/URLImport';
import { ClipboardScanner } from '../components/ui/ClipboardScanner';
import { ComparisonView } from '../components/ui/ComparisonView';
import { TemplateScanner, TemplateType } from '../components/ui/TemplateScanner';

type ScanMode = 'upload' | 'camera' | 'qr' | 'gallery' | 'video' | 'batch' | 'url' | 'clipboard' | 'template' | null;

const FIELD_LABELS: Record<string, string> = {
  product_name: 'Product Name',
  manufacturer: 'Manufacturer',
  manufacturer_address: 'Address',
  net_quantity: 'Net Quantity',
  mrp: 'MRP',
  country_of_origin: 'Origin',
  manufacturing_date: 'Mfg Date',
  best_before: 'Best Before',
  consumer_care: 'Consumer Care',
  unit_sale_price: 'Unit Price',
};

const SCAN_OPTIONS = [
  { 
    id: 'upload' as const, 
    label: 'Upload Image', 
    icon: Upload, 
    description: 'Upload from device',
    color: 'from-teal-500 to-cyan-500',
    badge: null
  },
  { 
    id: 'camera' as const, 
    label: 'Take Photo', 
    icon: Camera, 
    description: 'Use camera',
    color: 'from-cyan-500 to-blue-500',
    badge: null
  },
  { 
    id: 'qr' as const, 
    label: 'Scan QR Code', 
    icon: QrCode, 
    description: 'Scan product QR',
    color: 'from-blue-500 to-indigo-500',
    badge: null
  },
  { 
    id: 'gallery' as const, 
    label: 'Gallery', 
    icon: Image, 
    description: 'Recent photos',
    color: 'from-indigo-500 to-purple-500',
    badge: null
  },
  { 
    id: 'video' as const, 
    label: 'Video Scan', 
    icon: Video, 
    description: 'Extract frames',
    color: 'from-purple-500 to-pink-500',
    badge: null
  },
];

const ADVANCED_OPTIONS = [
  { 
    id: 'batch' as const, 
    label: 'Batch Scan', 
    icon: Layers, 
    description: 'Multiple products',
    color: 'from-pink-500 to-rose-500',
    badge: 'Pro'
  },
  { 
    id: 'url' as const, 
    label: 'URL Import', 
    icon: Link2, 
    description: 'From web URL',
    color: 'from-amber-500 to-orange-500',
    badge: 'New'
  },
  { 
    id: 'clipboard' as const, 
    label: 'Clipboard', 
    icon: Clipboard, 
    description: 'From clipboard',
    color: 'from-orange-500 to-red-500',
    badge: null
  },
  { 
    id: 'template' as const, 
    label: 'Templates', 
    icon: Layout, 
    description: 'Product category',
    color: 'from-violet-500 to-purple-500',
    badge: 'New'
  },
];

export const ScanPage = () => {
  const { currentScan, isScanning, scanProgress, scanStage, performScan, performQRScan, clearCurrentScan } = useLabelGuard();
  const navigate = useNavigate();
  const location = useLocation();
  const isResultsRoute = location.pathname === '/scan/results';
  const [files, setFiles] = useState<File[]>([]);
  const [showBoxes, setShowBoxes] = useState(true);
  const [showAllFields, setShowAllFields] = useState(false);
  const [activeScanMode, setActiveScanMode] = useState<ScanMode>(null);
  const [showPDFReport, setShowPDFReport] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateType | null>(null);
  const [scanResults, setScanResults] = useState<ScanResult[]>([]);
  const [showComparison, setShowComparison] = useState(false);
  const uploadZoneRef = useRef<UploadZoneHandle>(null);

  // Returning to the scan options should start fresh. This makes the browser
  // Back button from /scan/results land on the scan options instead of home.
  useEffect(() => {
    if (!isResultsRoute) {
      clearCurrentScan();
      setScanResults([]);
    }
  }, [isResultsRoute, clearCurrentScan]);

  // Safeguard: visiting /scan/results without an active scan (e.g. refresh)
  // bounces back to the scan options.
  useEffect(() => {
    if (isResultsRoute && !currentScan) {
      navigate('/scan', { replace: true });
    }
  }, [isResultsRoute, currentScan, navigate]);

  const handleAnalyze = async () => {
    if (files.length > 0) {
      navigate('/scan/results');
      const scanType = activeScanMode === 'template' || !activeScanMode ? 'upload' : activeScanMode;
      const results = await performScan(files, scanType, selectedTemplate ?? undefined);
      setScanResults(results);
    }
  };

  const handleReset = () => {
    setFiles([]);
    clearCurrentScan();
    setActiveScanMode(null);
    setScanResults([]);
    setSelectedTemplate(null);
    navigate('/scan');
  };

  const handleAnalyzeWithFiles = async (filesToScan: File[]) => {
    setFiles(filesToScan);
    navigate('/scan/results');
    const results = await performScan(filesToScan, 'batch', selectedTemplate ?? undefined);
    setScanResults(results);
  };

  const handleScanModeSelect = (mode: ScanMode) => {
    setActiveScanMode(mode);
    if (mode === 'upload') {
      uploadZoneRef.current?.openPicker();
    }
  };

  const handleCameraCapture = async (file: File) => {
    setFiles([file]);
    setActiveScanMode(null);
    navigate('/scan/results');
    const results = await performScan([file], 'camera', selectedTemplate ?? undefined);
    setScanResults(results);
  };

  const handleQRScan = async (data: string) => {
    setActiveScanMode(null);
    navigate('/scan/results');
    const result = await performQRScan(data);
    setScanResults([result]);
  };

  const handleVideoFrames = async (frames: File[]) => {
    setFiles(frames);
    setActiveScanMode(null);
    navigate('/scan/results');
    const results = await performScan(frames, 'video', selectedTemplate ?? undefined);
    setScanResults(results);
  };

  const handleGallerySelect = async (selectedFiles: File[]) => {
    setFiles(selectedFiles);
    setActiveScanMode(null);
    navigate('/scan/results');
    const results = await performScan(selectedFiles, 'gallery', selectedTemplate ?? undefined);
    setScanResults(results);
  };

  const handleBatchComplete = (batchFiles: File[]) => {
    setActiveScanMode(null);
    handleAnalyzeWithFiles(batchFiles);
  };

  const handleURLImport = async (file: File) => {
    setFiles([file]);
    navigate('/scan/results');
    const results = await performScan([file], 'url', selectedTemplate ?? undefined);
    setScanResults(results);
  };

  const handleClipboardScan = async (data: string) => {
    navigate('/scan/results');
    const result = await performQRScan(data);
    setScanResults([result]);
  };

  const handleClipboardImage = async (file: File) => {
    navigate('/scan/results');
    const results = await performScan([file], 'clipboard', selectedTemplate ?? undefined);
    setScanResults(results);
  };

  const handleTemplateSelect = (template: TemplateType) => {
    setSelectedTemplate(template);
    setActiveScanMode(null);
  };

  const closeAllModals = () => {
    setActiveScanMode(null);
  };

  return (
    <div className="relative z-10 min-h-screen pt-24 pb-20 px-6">
      <div className="max-w-7xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <div className="flex items-center justify-center gap-2 mb-4">
            <h1 className="text-4xl md:text-5xl font-bold text-white">
              Scan Product Label
            </h1>
            {selectedTemplate && (
              <span className="px-3 py-1 rounded-full bg-violet-500/20 text-violet-400 text-sm font-medium">
                {selectedTemplate}
              </span>
            )}
          </div>
          <p className="text-gray-400 text-lg max-w-2xl mx-auto">
            Choose your scan method to check compliance with Indian Legal Metrology Rules
          </p>
        </motion.div>

        <AnimatePresence mode="wait">
          {!isScanning && !isResultsRoute && (
            <motion.div
              key="scan-options"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="max-w-4xl mx-auto"
            >
              {/* Upload Zone */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-8"
              >
                <UploadZone ref={uploadZoneRef} onFilesSelected={(newFiles) => {
                  setFiles(newFiles);
                  setActiveScanMode('upload');
                }} maxFiles={3} />
              </motion.div>

              {files.length > 0 && activeScanMode === 'upload' && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-center mb-8"
                >
                  <button
                    onClick={handleAnalyze}
                    className="inline-flex items-center gap-3 px-10 py-4 rounded-2xl bg-gradient-to-r from-teal-500 to-cyan-500 text-white font-semibold text-lg hover:from-teal-400 hover:to-cyan-400 transition-all shadow-lg shadow-teal-500/20"
                  >
                    <Search className="w-5 h-5" />
                    Analyze {files.length} Image{files.length > 1 ? 's' : ''}
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </motion.div>
              )}

              {/* Divider */}
              <div className="flex items-center gap-4 my-10">
                <div className="flex-1 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                <span className="text-gray-500 text-sm font-medium px-4">or choose another method</span>
                <div className="flex-1 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
              </div>

              {/* Primary Scan Methods */}
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
                {SCAN_OPTIONS.map((option) => (
                  <motion.button
                    key={option.id}
                    whileHover={{ scale: 1.03, y: -4 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => handleScanModeSelect(option.id)}
                    className={`group flex flex-col items-center gap-3 p-6 rounded-2xl bg-white/[0.02] border border-white/5 hover:border-white/20 transition-all relative overflow-hidden`}
                  >
                    <div className={`absolute inset-0 bg-gradient-to-br ${option.color} opacity-0 group-hover:opacity-10 transition-opacity rounded-2xl`} />
                    <div className={`relative w-14 h-14 rounded-xl bg-gradient-to-br ${option.color} flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform`}>
                      <option.icon className="w-7 h-7 text-white" />
                    </div>
                    <div className="text-center relative z-10">
                      <span className="text-white font-semibold block mb-1">{option.label}</span>
                      <span className="text-gray-500 text-xs">{option.description}</span>
                    </div>
                  </motion.button>
                ))}
              </div>

              {/* Advanced Options Toggle */}
              <div className="text-center mb-6">
                <button
                  onClick={() => setShowAdvanced(!showAdvanced)}
                  className="inline-flex items-center gap-2 text-gray-400 hover:text-white transition-colors"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Advanced Options</span>
                  {showAdvanced ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
              </div>

              {/* Advanced Options */}
              <AnimatePresence>
                {showAdvanced && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8"
                  >
                    {ADVANCED_OPTIONS.map((option) => (
                      <motion.button
                        key={option.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => handleScanModeSelect(option.id)}
                        className={`group flex flex-col items-center gap-3 p-5 rounded-2xl bg-white/[0.02] border border-white/5 hover:border-white/20 transition-all relative overflow-hidden`}
                      >
                        {option.badge && (
                          <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-gradient-to-r from-teal-500 to-cyan-500 text-white text-[10px] font-bold">
                            {option.badge}
                          </span>
                        )}
                        <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${option.color} flex items-center justify-center group-hover:scale-110 transition-transform`}>
                          <option.icon className="w-6 h-6 text-white" />
                        </div>
                        <div className="text-center">
                          <span className="text-white font-medium block text-sm">{option.label}</span>
                          <span className="text-gray-500 text-xs">{option.description}</span>
                        </div>
                      </motion.button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Sample Images Section */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="p-6 rounded-2xl bg-white/[0.02] border border-white/5"
              >
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                    <Zap className="w-5 h-5 text-amber-400" />
                    Quick Demo
                  </h3>
                  <span className="text-gray-500 text-xs">No image? Try these!</span>
                </div>
                <div className="flex flex-wrap gap-3">
                  {['Food Label', 'Beverage', 'Cosmetic', 'Medicine', 'Electronics'].map((name, i) => (
                    <button
                      key={i}
                      onClick={async () => {
                        const colors = ['14b8a6', '06b6d4', '6366f1', '10b981', '8b5cf6'];
                        const response = await fetch(`https://placehold.co/400x500/1a1a1a/${colors[i]}?text=${encodeURIComponent(name)}`);
                        const blob = await response.blob();
                        const file = new File([blob], `sample-${name.toLowerCase().replace(' ', '-')}.jpg`, { type: 'image/jpeg' });
                        setFiles([file]);
                        setActiveScanMode('upload');
                      }}
                      className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-gray-300 text-sm font-medium hover:bg-white/10 hover:text-white transition-colors"
                    >
                      {name}
                    </button>
                  ))}
                </div>
              </motion.div>
            </motion.div>
          )}

          {isScanning && (
            <motion.div
              key="scanning"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center justify-center py-20"
            >
              <ScanningProgress progress={scanProgress} stage={scanStage} />
            </motion.div>
          )}

          {currentScan && !isScanning && isResultsRoute && (
            <motion.div
              key="results"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-8"
            >
              {/* Header with Reset */}
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-3">
                    <h2 className="text-2xl font-bold text-white">Scan Results</h2>
                    <span className="px-3 py-1 rounded-lg bg-teal-500/10 text-teal-400 text-xs font-medium uppercase tracking-wide">
                      {currentScan.scan_type || 'upload'}
                    </span>
                    {selectedTemplate && (
                      <span className="px-3 py-1 rounded-lg bg-violet-500/10 text-violet-400 text-xs font-medium uppercase tracking-wide">
                        {selectedTemplate}
                      </span>
                    )}
                  </div>
                  <p className="text-gray-500 text-sm mt-1">
                    {new Date(currentScan.timestamp).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={handleReset}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-white hover:bg-white/10 transition-colors"
                    title="Back to scan options"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back
                  </button>
                  {scanResults.length > 1 && (
                    <button
                      onClick={() => setShowComparison(true)}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-white hover:bg-white/10 transition-colors"
                    >
                      <Layers className="w-4 h-4" />
                      Compare
                    </button>
                  )}
                  <button
                    onClick={handleReset}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white hover:bg-white/10 transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                    New Scan
                  </button>
                </div>
              </div>

              {/* Main Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Left: Image */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-white">
                      {currentScan.scan_type === 'qr' ? 'QR Code Data' : 'Label Image'}
                    </h3>
                    {currentScan.scan_type !== 'qr' && (
                      <label className="flex items-center gap-2 text-sm text-gray-400 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={showBoxes}
                          onChange={(e) => setShowBoxes(e.target.checked)}
                          className="w-4 h-4 rounded border-white/20 bg-white/5 accent-teal-500"
                        />
                        Show detection boxes
                      </label>
                    )}
                  </div>
                  {currentScan.scan_type === 'qr' ? (
                    <div className="rounded-2xl bg-white/[0.02] border border-white/5 p-8 text-center">
                      <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-500 flex items-center justify-center mx-auto mb-4">
                        <QrCode className="w-12 h-12 text-white" />
                      </div>
                      <p className="text-gray-400 text-sm mb-2">Barcode / QR Data:</p>
                      <code className="text-teal-400 font-mono text-lg break-all">{currentScan.barcode || 'N/A'}</code>
                    </div>
                  ) : (
                    <ImageWithBoxes
                      src={currentScan.image_path}
                      boxes={currentScan.ocr_raw}
                      showBoxes={showBoxes}
                    />
                  )}
                </div>

                {/* Right: Score & Risk */}
                <div className="space-y-6">
                  <div className="flex flex-col items-center p-8 rounded-2xl bg-white/[0.02] border border-white/5">
                    <ScoreGauge score={currentScan.compliance.score} size={220} />
                    <div className="mt-6 w-full">
                      <RiskIndicator level={currentScan.compliance.risk_level} />
                    </div>
                    <p className="text-gray-400 text-sm text-center mt-4">
                      {currentScan.compliance.note}
                    </p>
                  </div>

                  {/* Extracted Fields Table */}
                  <div className="rounded-2xl bg-white/[0.02] border border-white/5 overflow-hidden">
                    <button
                      onClick={() => setShowAllFields(!showAllFields)}
                      className="w-full flex items-center justify-between p-4 hover:bg-white/[0.02] transition-colors"
                    >
                      <h3 className="text-lg font-semibold text-white">Extracted Fields</h3>
                      {showAllFields ? <ChevronUp className="w-5 h-5 text-gray-400" /> : <ChevronDown className="w-5 h-5 text-gray-400" />}
                    </button>
                    
                    <AnimatePresence>
                      {showAllFields && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="border-t border-white/5"
                        >
                          <div className="p-4 space-y-3">
                            {Object.entries(currentScan.product).map(([field, value]) => {
                              const check = currentScan.compliance.checks.find(c => c.field === field);
                              return (
                                <div key={field} className="flex items-center gap-4">
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1">
                                      <span className="text-xs text-gray-500 uppercase tracking-wide">{FIELD_LABELS[field]}</span>
                                      {check && (
                                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                                          check.status === 'PASS' ? 'bg-emerald-500/20 text-emerald-400' :
                                          check.status === 'FAIL' ? 'bg-red-500/20 text-red-400' :
                                          'bg-amber-500/20 text-amber-400'
                                        }`}>
                                          {check.status}
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-white text-sm truncate" title={value || ''}>
                                      {value || <span className="text-gray-600 italic">Not detected</span>}
                                    </p>
                                  </div>
                                  {check && (
                                    <div className="w-24 flex-shrink-0">
                                      <ConfidenceBar confidence={check.confidence} showLabel={false} />
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Export Buttons */}
                  <ExportButtons 
                    result={currentScan} 
                    onOpenPDFReport={() => setShowPDFReport(true)}
                  />
                </div>
              </div>

              {/* Compliance Checks */}
              <div className="mt-8">
                <h3 className="text-xl font-semibold text-white mb-4">
                  Compliance Checks ({currentScan.compliance.checks.filter(c => c.status === 'PASS').length}/{currentScan.compliance.checks.length} Passed)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {currentScan.compliance.checks.map((check, i) => (
                    <ComplianceCard key={check.field} check={check} index={i} />
                  ))}
                </div>
              </div>

              {/* Disclaimer */}
              <div className="p-5 rounded-xl bg-gradient-to-r from-amber-500/10 to-orange-500/5 border border-amber-500/20">
                <p className="text-amber-400 text-sm text-center leading-relaxed">
                  <strong>⚠️ Disclaimer:</strong> This is an AI-assisted compliance assessment for educational screening purposes. 
                  The final legal determination rests with an authorized officer under the Legal Metrology Act, 2009.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Modal Renders */}
        <AnimatePresence>
          {activeScanMode === 'camera' && (
            <CameraCapture onCapture={handleCameraCapture} onClose={closeAllModals} />
          )}
          {activeScanMode === 'qr' && (
            <QRScanner onScan={handleQRScan} onClose={closeAllModals} />
          )}
          {activeScanMode === 'video' && (
            <VideoScanner onFramesExtracted={handleVideoFrames} onClose={closeAllModals} />
          )}
          {activeScanMode === 'gallery' && (
            <GalleryPicker onSelect={handleGallerySelect} onClose={closeAllModals} />
          )}
          {activeScanMode === 'batch' && (
            <BatchScanner onBatchComplete={handleBatchComplete} onClose={closeAllModals} />
          )}
          {activeScanMode === 'url' && (
            <URLImport onImport={handleURLImport} onClose={closeAllModals} />
          )}
          {activeScanMode === 'clipboard' && (
            <ClipboardScanner onScan={handleClipboardScan} onImageScan={handleClipboardImage} onClose={closeAllModals} />
          )}
          {activeScanMode === 'template' && (
            <TemplateScanner onSelect={handleTemplateSelect} onClose={closeAllModals} />
          )}
          {showPDFReport && currentScan && (
            <PDFReportModal result={currentScan} onClose={() => setShowPDFReport(false)} />
          )}
          {showComparison && scanResults.length > 1 && (
            <ComparisonView results={scanResults} onClose={() => setShowComparison(false)} />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
