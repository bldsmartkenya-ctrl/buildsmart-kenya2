import React, { useState } from 'react';
import { ChevronDown, RotateCcw, SlidersHorizontal } from 'lucide-react';
import {
  getActiveTradeSpecLabels,
  resolveTradeSpecs,
  TRADE_SPECS_CATALOG,
  type TradeSpecsMap,
  type TradeSpecValue,
} from '../data/tradeSpecs';

interface TradeOptionalSpecsProps {
  tradeId: string;
  countyMultiplier?: number;
  specs?: TradeSpecsMap;
  onChange: (key: string, value: TradeSpecValue) => void;
  onReset: () => void;
  defaultOpen?: boolean;
  compact?: boolean;
}

export const TradeOptionalSpecs: React.FC<TradeOptionalSpecsProps> = ({
  tradeId,
  countyMultiplier = 1,
  specs,
  onChange,
  onReset,
  defaultOpen = false,
  compact = false,
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const schema = TRADE_SPECS_CATALOG[tradeId];
  if (!schema) return null;

  const resolved = resolveTradeSpecs(tradeId, specs);
  const selectFields = schema.fields.filter((f) => f.kind === 'select');
  const toggleFields = schema.fields.filter((f) => f.kind === 'toggle');
  const customizedSpecsCount = getActiveTradeSpecLabels(tradeId, specs, countyMultiplier).filter(
    (lbl) => !lbl.startsWith('Custom ')
  ).length;

  return (
    <div className="rounded-xl border border-[#D6CEC0] bg-[#EAE2D3] overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left text-sm font-semibold text-[#1C1917] hover:bg-[#DFD5C3] transition"
      >
        <span className="flex flex-wrap items-center gap-2 min-w-0">
          <SlidersHorizontal className="h-4 w-4 text-amber-800 shrink-0" />
          <span className="truncate">Optional Specs (Refine Estimate)</span>
          {customizedSpecsCount > 0 && (
            <span className="text-xs sm:text-sm font-bold text-amber-800 whitespace-nowrap">
              · {customizedSpecsCount} customized
            </span>
          )}
        </span>
        <ChevronDown
          className={`h-4 w-4 text-[#78716C] shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="border-t border-[#D6CEC0] p-4 space-y-4 bg-[#F4EFE6]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs sm:text-sm text-[#57534E]">
              Defaults reflect 2026 Kenya specifications. Customize materials, profiles, or add-ons
              below.
            </p>
            {customizedSpecsCount > 0 && (
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-amber-800 hover:text-amber-900 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset all specs
              </button>
            )}
          </div>

          <div className={`grid gap-3 ${compact ? 'sm:grid-cols-2' : 'sm:grid-cols-2'}`}>
            {selectFields.map((field) => {
              const currentValue = String(resolved[field.key] ?? field.defaultValue);
              return (
                <label key={field.key} className="block min-w-0">
                  <span className="block text-xs sm:text-sm font-semibold text-[#57534E] mb-1 truncate">
                    {field.label}
                  </span>
                  <select
                    value={currentValue}
                    onChange={(e) => onChange(field.key, e.target.value)}
                    className="w-full min-w-0 rounded-lg border border-[#C8BFAF] bg-[#EAE2D3] px-3 py-2 text-sm text-[#1C1917] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                  >
                    {field.options?.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              );
            })}
          </div>

          {toggleFields.length > 0 && (
            <div className="grid gap-2 sm:grid-cols-2">
              {toggleFields.map((field) => {
                const checked = Boolean(resolved[field.key]);
                return (
                  <label
                    key={field.key}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-sm cursor-pointer transition min-h-[42px] ${
                      checked
                        ? 'border-amber-700/35 bg-amber-500/15 text-[#1C1917]'
                        : 'border-[#D6CEC0] bg-[#EAE2D3] text-[#57534E] hover:border-[#C5BBA9] hover:text-[#1C1917]'
                    }`}
                  >
                    <span className="font-medium leading-snug">{field.label}</span>
                    <span className="inline-flex items-center gap-1.5 shrink-0">
                      <span className="text-xs font-bold text-[#57534E]">
                        {checked ? 'Yes' : 'No'}
                      </span>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => onChange(field.key, e.target.checked)}
                        className="h-4 w-4 accent-[#D97706]"
                      />
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
