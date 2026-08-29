import { motion } from 'framer-motion';
import { StatusBadge } from './StatusBadge';
import { ConfidenceBar } from './ConfidenceBar';
import type { ComplianceCheck } from '../../context/LabelGuardContext';

const FIELD_LABELS: Record<string, string> = {
  product_name: 'Product Name',
  manufacturer: 'Manufacturer',
  manufacturer_address: 'Manufacturer Address',
  net_quantity: 'Net Quantity',
  mrp: 'MRP',
  country_of_origin: 'Country of Origin',
  manufacturing_date: 'Manufacturing Date',
  best_before: 'Best Before',
  consumer_care: 'Consumer Care',
  unit_sale_price: 'Unit Sale Price',
};

interface ComplianceCardProps {
  check: ComplianceCheck;
  index: number;
}

export const ComplianceCard = ({ check, index }: ComplianceCardProps) => {
  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.1 }}
      className={`p-4 rounded-xl border transition-all duration-300 hover:shadow-lg ${
        check.status === 'PASS'
          ? 'bg-emerald-500/5 border-emerald-500/20 hover:border-emerald-500/40'
          : check.status === 'FAIL'
          ? 'bg-red-500/5 border-red-500/20 hover:border-red-500/40'
          : 'bg-amber-500/5 border-amber-500/20 hover:border-amber-500/40'
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <h4 className="text-white font-medium">
              {FIELD_LABELS[check.field] || check.field}
            </h4>
            <StatusBadge status={check.status} size="sm" />
          </div>

          {check.value && (
            <p className="text-gray-400 text-sm mb-2 truncate" title={check.value}>
              {check.value}
            </p>
          )}

          <div className="flex items-center gap-3 mb-2">
            <span className="text-xs text-gray-500">OCR Confidence:</span>
            <ConfidenceBar confidence={check.confidence} className="flex-1 max-w-[150px]" />
          </div>

          <p className="text-xs text-gray-500 mt-2">
            <span className="text-gray-600">Rule:</span> {check.rule_citation}
          </p>

          <p className="text-xs text-gray-400 mt-1">{check.explanation}</p>
        </div>
      </div>
    </motion.div>
  );
};
