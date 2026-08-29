import { useState, useCallback, useRef, useMemo, useEffect, forwardRef, useImperativeHandle } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, Check, X, Plus } from 'lucide-react';

interface UploadZoneProps {
  onFilesSelected: (files: File[]) => void;
  maxFiles?: number;
}

export interface UploadZoneHandle {
  openPicker: () => void;
}

export const UploadZone = forwardRef<UploadZoneHandle, UploadZoneProps>(({ onFilesSelected, maxFiles = 3 }, ref) => {
  const [files, setFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const previewUrls = useMemo(
    () => files.map(file => URL.createObjectURL(file)),
    [files],
  );

  useEffect(() => {
    return () => {
      previewUrls.forEach(url => URL.revokeObjectURL(url));
    };
  }, [previewUrls]);

  const addFiles = useCallback((incoming: FileList | File[]) => {
    const selected = Array.from(incoming).filter(file => file.type.startsWith('image/'));
    if (selected.length === 0) return;
    const next = [...files, ...selected].slice(0, maxFiles);
    setFiles(next);
    onFilesSelected(next);
  }, [files, maxFiles, onFilesSelected]);

  const openPicker = useCallback(() => {
    inputRef.current?.click();
  }, []);

  useImperativeHandle(ref, () => ({ openPicker }));

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    addFiles(e.dataTransfer.files);
  }, [addFiles]);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const target = e.target;
    if (target.files && target.files.length > 0) {
      addFiles(target.files);
      target.value = '';
    }
  };

  const removeFile = (index: number) => {
    const newFiles = files.filter((_, i) => i !== index);
    setFiles(newFiles);
    onFilesSelected(newFiles);
  };

  return (
    <div className="w-full">
      <div
        onClick={openPicker}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`relative border-2 border-dashed rounded-2xl p-8 cursor-pointer transition-all duration-300 ${
          isDragging
            ? 'border-teal-500 bg-teal-500/5'
            : files.length > 0
            ? 'border-emerald-500/50 bg-emerald-500/5'
            : 'border-white/10 hover:border-white/20 bg-white/[0.02]'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleFileInput}
          className="hidden"
        />

        <div className="flex flex-col items-center justify-center text-center">
          <motion.div
            animate={{
              scale: isDragging ? 1.1 : 1,
              y: isDragging ? -5 : 0,
            }}
            className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-4 ${
              files.length > 0
                ? 'bg-emerald-500/10'
                : 'bg-white/5'
            }`}
          >
            {files.length > 0 ? (
              <Check className="w-8 h-8 text-emerald-500" />
            ) : (
              <Upload className={`w-8 h-8 ${isDragging ? 'text-teal-500' : 'text-gray-400'}`} />
            )}
          </motion.div>

          <h3 className="text-lg font-medium text-white mb-2">
            {files.length > 0
              ? `${files.length} image${files.length > 1 ? 's' : ''} selected`
              : 'Drop product label images here'}
          </h3>
          <p className="text-gray-500 text-sm mb-5">
            {files.length > 0
              ? 'Click to add more or replace'
              : `or click to browse (max ${maxFiles} images)`}
          </p>

          <span className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-teal-500 to-cyan-500 text-white font-semibold text-sm shadow-lg shadow-teal-500/20">
            <Upload className="w-4 h-4" />
            {files.length > 0 ? 'Replace Images' : 'Browse Files'}
          </span>
        </div>
      </div>

      <AnimatePresence>
        {files.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="mt-4 grid grid-cols-2 md:grid-cols-3 gap-4"
          >
            {files.map((file, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                className="relative group rounded-xl overflow-hidden border border-white/10"
              >
                <img
                  src={previewUrls[index]}
                  alt={`Upload ${index + 1}`}
                  className="w-full h-32 object-cover"
                />
                <button
                  onClick={(e) => { e.stopPropagation(); removeFile(index); }}
                  className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <X className="w-4 h-4 text-white" />
                </button>
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-2">
                  <p className="text-xs text-white truncate">{file.name}</p>
                </div>
              </motion.div>
            ))}

            {files.length < maxFiles && (
              <label className="flex flex-col items-center justify-center h-32 rounded-xl border border-dashed border-white/10 hover:border-white/20 cursor-pointer transition-colors">
                <Plus className="w-6 h-6 text-gray-500" />
                <span className="text-xs text-gray-500 mt-1">Add more</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      addFiles(e.target.files);
                    }
                  }}
                />
              </label>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});