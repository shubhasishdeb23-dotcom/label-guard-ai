import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';

export interface OCRResult {
  text: string;
  bbox: [number, number, number, number];
  confidence: number;
}

export interface ProductFields {
  product_name: string | null;
  manufacturer: string | null;
  manufacturer_address: string | null;
  net_quantity: string | null;
  mrp: string | null;
  country_of_origin: string | null;
  manufacturing_date: string | null;
  best_before: string | null;
  consumer_care: string | null;
  unit_sale_price: string | null;
}

export interface ComplianceCheck {
  field: string;
  status: 'PASS' | 'FAIL' | 'REVIEW';
  value: string | null;
  confidence: number;
  rule_citation: string;
  explanation: string;
}

export interface ScanResult {
  id: string;
  image_path: string;
  ocr_raw: OCRResult[];
  product: ProductFields;
  compliance: {
    checks: ComplianceCheck[];
    score: number;
    risk_level: 'LOW' | 'MEDIUM' | 'HIGH';
    note: string;
  };
  timestamp: string;
  report_path?: string;
  scan_type?: 'upload' | 'camera' | 'qr' | 'gallery' | 'video' | 'batch' | 'url' | 'clipboard';
  barcode?: string;
  template?: string;
}

type ScanType = 'upload' | 'camera' | 'qr' | 'gallery' | 'video' | 'batch' | 'url' | 'clipboard';

export type ScanTemplate = 'food' | 'beverage' | 'cosmetic' | 'pharma' | 'electronics' | 'custom';

const TEMPLATE_FIELD_SUBSETS: Record<string, string[]> = {
  food: ['product_name', 'manufacturer', 'manufacturer_address', 'net_quantity', 'mrp', 'country_of_origin', 'manufacturing_date', 'best_before', 'consumer_care'],
  beverage: ['product_name', 'manufacturer', 'net_quantity', 'mrp', 'country_of_origin', 'manufacturing_date', 'best_before'],
  cosmetic: ['product_name', 'manufacturer', 'net_quantity', 'mrp', 'manufacturing_date', 'country_of_origin'],
  pharma: ['product_name', 'manufacturer', 'manufacturer_address', 'net_quantity', 'mrp', 'manufacturing_date', 'best_before', 'consumer_care'],
  electronics: ['product_name', 'manufacturer', 'manufacturer_address', 'mrp', 'country_of_origin', 'manufacturing_date', 'consumer_care'],
  custom: ['product_name', 'manufacturer', 'manufacturer_address', 'net_quantity', 'mrp', 'country_of_origin', 'manufacturing_date', 'best_before', 'consumer_care', 'unit_sale_price'],
};

interface LabelGuardContextType {
  scanHistory: ScanResult[];
  currentScan: ScanResult | null;
  isScanning: boolean;
  scanProgress: number;
  scanStage: string;
  performScan: (files: File[], scanType?: ScanType, template?: ScanTemplate) => Promise<ScanResult[]>;
  performQRScan: (qrData: string) => Promise<ScanResult>;
  getHistory: () => void;
  loadScan: (id: string) => void;
  deleteScan: (id: string) => void;
  clearCurrentScan: () => void;
}

const LabelGuardContext = createContext<LabelGuardContextType | undefined>(undefined);

export const useLabelGuard = () => {
  const context = useContext(LabelGuardContext);
  if (!context) throw new Error('useLabelGuard must be used within LabelGuardProvider');
  return context;
};

const RULE_CITATIONS: Record<string, string> = {
  product_name: 'Legal Metrology Rule 6(1)(a)',
  manufacturer: 'Legal Metrology Rule 6(1)(b)',
  manufacturer_address: 'Legal Metrology Rule 6(1)(b)',
  net_quantity: 'Legal Metrology Rule 6(1)(c)',
  mrp: 'Legal Metrology Rule 6(1)(d)',
  country_of_origin: 'Legal Metrology Rule 6(1)(i)',
  manufacturing_date: 'Legal Metrology Rule 6(1)(e)',
  best_before: 'Legal Metrology Rule 6(1)(f)',
  consumer_care: 'Legal Metrology Rule 6(1)(j)',
  unit_sale_price: 'Legal Metrology Rule 6(1)(d)',
};

const FIELD_LABELS: Record<string, string> = {
  product_name: 'Product Name',
  manufacturer: 'Manufacturer',
  manufacturer_address: 'Manufacturer Address',
  net_quantity: 'Net Quantity',
  mrp: 'MRP (Maximum Retail Price)',
  country_of_origin: 'Country of Origin',
  manufacturing_date: 'Manufacturing Date',
  best_before: 'Best Before / Expiry',
  consumer_care: 'Consumer Care Contact',
  unit_sale_price: 'Unit Sale Price',
};

const HISTORY_KEY = 'labelguard_scan_history_v1';

function loadHistory(): ScanResult[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveHistory(history: ScanResult[]) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  } catch {
    // Quota exceeded or storage unavailable - scans still work in-memory
  }
}

async function fileToDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.readAsDataURL(file);
  });
}

async function fileToCompressedDataURL(file: File, maxDim = 1200): Promise<string> {
  const raw = await fileToDataURL(file);
  if (file.size < 300 * 1024) return raw;

  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image'));
    img.src = raw;
  });

  const scale = Math.min(1, maxDim / Math.max(image.width, image.height));
  if (scale === 1) return raw;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return raw;
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.72);
}

async function getFaker() {
  const { faker } = await import('@faker-js/faker');
  return faker;
}

export const LabelGuardProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [scanHistory, setScanHistory] = useState<ScanResult[]>(() => loadHistory());
  const [currentScan, setCurrentScan] = useState<ScanResult | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [scanStage, setScanStage] = useState('');

  useEffect(() => {
    saveHistory(scanHistory);
  }, [scanHistory]);

  const generateMockScan = useCallback(async (file: File, scanType: ScanType = 'upload', template?: ScanTemplate): Promise<ScanResult> => {
    const faker = await getFaker();
    const id = faker.string.uuid();
    const imageUrl = await fileToCompressedDataURL(file);

    const ocrRaw: OCRResult[] = [
      { text: faker.commerce.productName(), bbox: [50, 30, 300, 60], confidence: 0.95 },
      { text: faker.company.name(), bbox: [50, 70, 250, 100], confidence: 0.88 },
      { text: `${faker.location.streetAddress()}, ${faker.location.city()}`, bbox: [50, 110, 350, 140], confidence: 0.82 },
      { text: `${faker.number.int({ min: 100, max: 1000 })} ${faker.helpers.arrayElement(['g', 'kg', 'ml', 'L'])}`, bbox: [50, 150, 150, 180], confidence: 0.91 },
      { text: `₹${faker.number.int({ min: 10, max: 500 })}`, bbox: [200, 150, 300, 180], confidence: 0.93 },
      { text: `Mfd: ${faker.date.recent().toLocaleDateString()}`, bbox: [50, 190, 200, 220], confidence: 0.75 },
      { text: `Best Before: ${faker.number.int({ min: 6, max: 24 })} months`, bbox: [50, 230, 250, 260], confidence: 0.68 },
      { text: `Origin: ${faker.location.country()}`, bbox: [50, 270, 180, 300], confidence: 0.85 },
      { text: `Customer Care: ${faker.phone.number()}`, bbox: [50, 310, 280, 340], confidence: 0.72 },
    ];

    const product: ProductFields = {
      product_name: faker.commerce.productName(),
      manufacturer: faker.company.name(),
      manufacturer_address: `${faker.location.streetAddress()}, ${faker.location.city()}`,
      net_quantity: `${faker.number.int({ min: 100, max: 1000 })} ${faker.helpers.arrayElement(['g', 'kg', 'ml', 'L'])}`,
      mrp: `₹${faker.number.int({ min: 10, max: 500 })}`,
      country_of_origin: faker.location.country(),
      manufacturing_date: faker.date.recent().toLocaleDateString(),
      best_before: `${faker.number.int({ min: 6, max: 24 })} months`,
      consumer_care: faker.phone.number(),
      unit_sale_price: `₹${faker.number.int({ min: 5, max: 100 })}/${faker.helpers.arrayElement(['g', 'ml'])}`,
    };

    const fieldsToCheck = template && TEMPLATE_FIELD_SUBSETS[template]
      ? Object.keys(product).filter(f => TEMPLATE_FIELD_SUBSETS[template].includes(f))
      : Object.keys(product);

    const checks: ComplianceCheck[] = fieldsToCheck.map((field) => {
      const value = product[field as keyof ProductFields];
      const ocrItem = ocrRaw.find(o => o.text.includes(value || ''));
      const confidence = ocrItem?.confidence ?? Math.random() * 0.4 + 0.6;

      let status: 'PASS' | 'FAIL' | 'REVIEW';
      if (!value) {
        status = confidence >= 0.7 ? 'FAIL' : 'REVIEW';
      } else if (confidence < 0.7) {
        status = 'REVIEW';
      } else {
        status = 'PASS';
      }

      return {
        field,
        status,
        value,
        confidence,
        rule_citation: RULE_CITATIONS[field] || 'Legal Metrology Rules',
        explanation: status === 'PASS'
          ? `${FIELD_LABELS[field]} clearly visible and readable.`
          : status === 'REVIEW'
          ? `Low OCR confidence (${(confidence * 100).toFixed(0)}%) - manual verification recommended.`
          : `${FIELD_LABELS[field]} not detected on label.`,
      };
    });

    const passedCount = checks.filter(c => c.status === 'PASS').length;
    const score = Math.round((passedCount / checks.length) * 100);
    const riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' = score >= 80 ? 'LOW' : score >= 50 ? 'MEDIUM' : 'HIGH';
    const hasReview = checks.some(c => c.status === 'REVIEW');

    return {
      id,
      image_path: imageUrl,
      ocr_raw: ocrRaw,
      product,
      compliance: {
        checks,
        score,
        risk_level: hasReview ? 'MEDIUM' : riskLevel,
        note: hasReview
          ? 'Manual inspection recommended due to low OCR confidence on some fields.'
          : score >= 80
          ? 'All critical label requirements appear to be met.'
          : 'Some required label elements may be missing. Review recommended.',
      },
      timestamp: new Date().toISOString(),
      scan_type: scanType,
      template,
    };
  }, []);

  const performScan = useCallback(async (files: File[], scanType: ScanType = 'upload', template?: ScanTemplate): Promise<ScanResult[]> => {
    setIsScanning(true);
    setScanProgress(0);
    setCurrentScan(null);

    const stages = [
      'Initializing OCR engine...',
      'Reading label text...',
      'Extracting product fields...',
      'Running compliance rules...',
      'Generating report...',
    ];

    const results: ScanResult[] = [];

    for (let i = 0; i < files.length; i++) {
      for (let j = 0; j < stages.length; j++) {
        setScanStage(stages[j]);
        setScanProgress(((i * stages.length + j + 1) / (files.length * stages.length)) * 100);
        await new Promise(resolve => setTimeout(resolve, 400 + Math.random() * 300));
      }

      const result = await generateMockScan(files[i], scanType, template);
      results.push(result);

      if (i === 0) {
        setCurrentScan(result);
      }
    }

    setScanHistory(prev => [...results, ...prev]);
    setIsScanning(false);
    setScanProgress(100);
    setScanStage('Complete!');

    return results;
  }, [generateMockScan]);

  const performQRScan = useCallback(async (qrData: string): Promise<ScanResult> => {
    const faker = await getFaker();
    setIsScanning(true);
    setScanProgress(0);
    setCurrentScan(null);

    const stages = [
      'Decoding QR code...',
      'Fetching product data...',
      'Running compliance rules...',
      'Generating report...',
    ];

    for (let i = 0; i < stages.length; i++) {
      setScanStage(stages[i]);
      setScanProgress(((i + 1) / stages.length) * 100);
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    const id = faker.string.uuid();
    const product: ProductFields = {
      product_name: faker.commerce.productName(),
      manufacturer: faker.company.name(),
      manufacturer_address: `${faker.location.streetAddress()}, ${faker.location.city()}`,
      net_quantity: `${faker.number.int({ min: 100, max: 1000 })}g`,
      mrp: `₹${faker.number.int({ min: 10, max: 500 })}`,
      country_of_origin: faker.location.country(),
      manufacturing_date: faker.date.recent().toLocaleDateString(),
      best_before: `${faker.number.int({ min: 6, max: 24 })} months`,
      consumer_care: faker.phone.number(),
      unit_sale_price: `₹${faker.number.int({ min: 5, max: 100 })}/g`,
    };

    const checks: ComplianceCheck[] = Object.entries(product).map(([field, value]) => ({
      field,
      status: Math.random() > 0.2 ? 'PASS' : Math.random() > 0.5 ? 'REVIEW' : 'FAIL',
      value,
      confidence: Math.random() * 0.3 + 0.7,
      rule_citation: RULE_CITATIONS[field] || 'Legal Metrology Rules',
      explanation: 'Extracted from QR code data.',
    }));

    const passedCount = checks.filter(c => c.status === 'PASS').length;
    const score = Math.round((passedCount / checks.length) * 100);

    const result: ScanResult = {
      id,
      image_path: 'https://placehold.co/400x300/1a1a1a/14b8a6?text=QR+Scan',
      ocr_raw: [],
      product,
      compliance: {
        checks,
        score,
        risk_level: score >= 80 ? 'LOW' : score >= 50 ? 'MEDIUM' : 'HIGH',
        note: 'Data extracted from QR code. Verify with physical label.',
      },
      timestamp: new Date().toISOString(),
      scan_type: 'qr',
      barcode: qrData,
    };

    setCurrentScan(result);
    setScanHistory(prev => [result, ...prev]);
    setIsScanning(false);
    setScanProgress(100);
    setScanStage('Complete!');

    return result;
  }, []);

  const getHistory = useCallback(() => {
    setScanHistory(loadHistory());
  }, []);

  const loadScan = useCallback((id: string) => {
    const scan = scanHistory.find(s => s.id === id);
    if (scan) setCurrentScan(scan);
  }, [scanHistory]);

  const deleteScan = useCallback((id: string) => {
    setScanHistory(prev => prev.filter(s => s.id !== id));
    setCurrentScan(current => (current?.id === id ? null : current));
  }, []);

  const clearCurrentScan = useCallback(() => {
    setCurrentScan(null);
    setScanProgress(0);
    setScanStage('');
  }, []);

  const value = {
    scanHistory,
    currentScan,
    isScanning,
    scanProgress,
    scanStage,
    performScan,
    performQRScan,
    getHistory,
    loadScan,
    deleteScan,
    clearCurrentScan,
  };

  return (
    <LabelGuardContext.Provider value={value}>
      {children}
    </LabelGuardContext.Provider>
  );
};