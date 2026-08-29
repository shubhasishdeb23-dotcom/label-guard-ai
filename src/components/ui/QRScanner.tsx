import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Html5Qrcode } from 'html5-qrcode';
import { X, Keyboard, Link2, Camera, CameraOff } from 'lucide-react';

interface QRScannerProps {
  onScan: (data: string) => void;
  onClose: () => void;
}

const SCANNER_ID = 'labelguard-qr-scanner';

export const QRScanner = ({ onScan, onClose }: QRScannerProps) => {
  const [manualInput, setManualInput] = useState('');
  const [showManual, setShowManual] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const handledRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let disposed = false;
    const start = async () => {
      const scanner = new Html5Qrcode(SCANNER_ID);
      scannerRef.current = scanner;
      setScanning(true);
      try {
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 260, height: 260 } },
          (decodedText) => {
            if (handledRef.current) return;
            handledRef.current = true;
            onScan(decodedText);
            onClose();
          },
          () => { /* frames processed without a decode */ },
        );
      } catch {
        if (!disposed) {
          setCameraError('Camera unavailable. Use manual entry or demo scan instead.');
          setScanning(false);
        }
      }
    };
    start();

    return () => {
      disposed = true;
      if (scannerRef.current?.isScanning) {
        scannerRef.current.stop().then(() => {
          if (!disposed && !handledRef.current) setScanning(false);
        }).catch(() => undefined);
      }
    };
  }, [onScan, onClose]);

  const handleManualSubmit = () => {
    if (manualInput.trim()) {
      onScan(manualInput.trim());
      onClose();
    }
  };

  const handleDemoScan = () => {
    const demoData = `PROD-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
    onScan(demoData);
    onClose();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black flex flex-col"
    >
      <div className="relative flex-1 flex items-center justify-center">
        <div className="w-full max-w-md aspect-square relative bg-gradient-to-br from-teal-500/10 to-cyan-500/10 rounded-3xl border border-white/10 flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0">
            {!cameraError ? (
              <>
                <div id={SCANNER_ID} className="w-full h-full" />
                {scanning && (
                  <motion.div
                    animate={{ y: [0, 200, 0] }}
                    transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
                    className="absolute left-4 right-4 top-4 h-1 bg-gradient-to-r from-transparent via-teal-400 to-transparent rounded-full pointer-events-none"
                  />
                )}
              </>
            ) : (
              <div className="flex flex-col items-center justify-center text-center p-8 h-full">
                <CameraOff className="w-12 h-12 text-gray-600 mb-4" />
                <p className="text-gray-400 text-sm">{cameraError}</p>
              </div>
            )}
          </div>

          {/* Corner guides */}
          <div className="absolute top-4 left-4 w-12 h-12 border-t-4 border-l-4 border-teal-400 rounded-tl-xl pointer-events-none" />
          <div className="absolute top-4 right-4 w-12 h-12 border-t-4 border-r-4 border-teal-400 rounded-tr-xl pointer-events-none" />
          <div className="absolute bottom-4 left-4 w-12 h-12 border-b-4 border-l-4 border-teal-400 rounded-bl-xl pointer-events-none" />
          <div className="absolute bottom-4 right-4 w-12 h-12 border-b-4 border-r-4 border-teal-400 rounded-br-xl pointer-events-none" />
        </div>
      </div>

      {/* Manual Input Panel */}
      {showManual && (
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 100, opacity: 0 }}
          className="absolute bottom-0 left-0 right-0 p-6 bg-[#0a0a0a] border-t border-white/10"
        >
          <h3 className="text-white font-semibold mb-3">Enter Barcode/Product ID</h3>
          <div className="flex gap-3">
            <input
              ref={inputRef}
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder="Enter barcode number or product ID..."
              className="flex-1 px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-gray-500 focus:border-teal-500/50 outline-none"
              onKeyDown={(e) => e.key === 'Enter' && handleManualSubmit()}
            />
            <button
              onClick={handleManualSubmit}
              disabled={!manualInput.trim()}
              className="px-6 py-3 rounded-xl bg-teal-500 text-white font-medium disabled:opacity-50 hover:bg-teal-400 transition-colors"
            >
              Submit
            </button>
          </div>
        </motion.div>
      )}

      {/* Controls */}
      <div className="absolute top-0 left-0 right-0 p-4 flex justify-between items-center bg-gradient-to-b from-black/80 to-transparent">
        <h2 className="text-white font-semibold flex items-center gap-2">
          <Camera className="w-5 h-5 text-teal-400" />
          Scan QR Code
        </h2>
        <button
          onClick={onClose}
          className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white hover:bg-white/20 transition-colors"
          aria-label="Close QR scanner"
        >
          <X size={20} />
        </button>
      </div>

      <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black/80 to-transparent">
        <div className="flex justify-center gap-4">
          <button
            onClick={() => setShowManual(!showManual)}
            className={`flex items-center gap-2 px-6 py-3 rounded-xl ${showManual ? 'bg-teal-500' : 'bg-white/10'} text-white font-medium hover:bg-teal-400 transition-colors`}
          >
            <Keyboard size={20} />
            Manual Entry
          </button>
          <button
            onClick={handleDemoScan}
            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-teal-500 to-cyan-500 text-white font-medium hover:from-teal-400 hover:to-cyan-400 transition-all"
          >
            <Link2 size={20} />
            Demo Scan
          </button>
        </div>
      </div>
    </motion.div>
  );
};

export default QRScanner;