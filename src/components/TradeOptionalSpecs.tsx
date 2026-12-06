import React, { useState } from 'react';
import { ChevronDown, RotateCcw, SlidersHorizontal } from 'lucide-react';
import {
  getActiveTradeSpecLabels,
  getEffectiveTradeRateValue,
  hasCustomTradeRates,
  rateKeyFor,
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
  onResetRates?: () => void;
  defaultOpen?: boolean;
  compact?: boolean;
}

export const TradeOptionalSpecs: React.FC<TradeOptionalSpecsProps> = ({
  tradeId,
  countyMultiplier = 1,
  specs,
  onChange,
  onReset,
  onResetRates,
  defaultOpen = false,
  compact = false,
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const schema = TRADE_SPECS_CATALOG[tradeId];
  if (!schema) return null;

  const resolved = resolveTradeSpecs(tradeId, specs);
  const activeLabels = getActiveTradeSpecLabels(tradeId, specs, countyMultiplier);
  const customRatesActive = hasCustomTradeRates(tradeId, countyMultiplier, specs);
  const selectFields = schema.fields.filter((f) => f.kind === 'select');
  const toggleFields = schema.fields.filter((f) => f.kind === 'toggle');

  const handleResetRatesOnly = () => {
    if (onResetRates) {
      onResetRates();
      return;
    }
    schema.rateItems.forEach((item) => {
      onChange(rateKeyFor(item.key), 0);
    });
  };

  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#16181D] overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs font-semibold text-[#F4F4F5] hover:bg-[#1C1F26] transition"
      >
        <span className="flex flex-wrap items-center gap-2 min-w-0">
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#F59E0B] shrink-0" />
          <span className="truncate">Optional Specs (Refine Estimate)</span>
          {activeLabels.length > 0 && (
            <span className="text-[11px] font-bold text-[#F59E0B] whitespace-nowrap">
              · {activeLabels.length} customized
            </span>
          )}
          {customRatesActive && (
            <span className="rounded bg-[#F59E0B]/[0.14] px-1.5 py-0.5 text-[10px] font-bold text-[#F59E0B] whitespace-nowrap">
              Custom Rate
            </span>
          )}
        </span>
        <ChevronDown
          className={`h-4 w-4 text-[#A1A1AA] shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="border-t border-white/[0.08] p-3.5 space-y-4 bg-[#16181D]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-[#A1A1AA]">
              Defaults reflect 2026 Kenya benchmarks. Adjust specs or unit rates below to update
              materials &amp; labour live.
            </p>
            {activeLabels.length > 0 && (
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#F59E0B] hover:text-[#D97706] whitespace-nowrap"
              >
                <RotateCcw className="h-3 w-3" />
                Reset all specs
              </button>
            )}
          </div>

          <div className={`grid gap-3 ${compact ? 'sm:grid-cols-2' : 'sm:grid-cols-2'}`}>
            {selectFields.map((field) => {
              const currentValue = String(resolved[field.key] ?? field.defaultValue);
              return (
                <label key={field.key} className="block min-w-0">
                  <span className="block text-[11px] font-semibold text-[#A1A1AA] mb-1 truncate">
                    {field.label}
                  </span>
                  <select
                    value={currentValue}
                    onChange={(e) => onChange(field.key, e.target.value)}
                    className="w-full min-w-0 rounded-lg border border-white/[0.12] bg-[#0B0C0F] px-2.5 py-2 text-xs text-[#F4F4F5] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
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
                    className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs cursor-pointer transition min-h-[40px] ${
                      checked
                        ? 'border-[#F59E0B]/40 bg-[#F59E0B]/[0.1] text-[#F4F4F5]'
                        : 'border-white/[0.08] bg-[#0B0C0F] text-[#A1A1AA] hover:border-white/[0.16] hover:text-[#F4F4F5]'
                    }`}
                  >
                    <span className="font-medium leading-snug">{field.label}</span>
                    <span className="inline-flex items-center gap-1.5 shrink-0">
                      <span className="text-[11px] font-bold text-[#A1A1AA]">
                        {checked ? 'Yes' : 'No'}
                      </span>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => onChange(field.key, e.target.checked)}
                        className="h-4 w-4 accent-[#F59E0B]"
                      />
                    </span>
                  </label>
                );
              })}
            </div>
          )}

          {schema.rateItems.length > 0 && (
            <div className="border-t border-white/[0.08] pt-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#F4F4F5]">
                    Live Benchmark Rates (KSh) — Edit to Override
                  </span>
                  {customRatesActive && (
                    <span className="rounded bg-[#F59E0B]/[0.14] px-1.5 py-0.5 text-[10px] font-bold text-[#F59E0B]">
                      Custom Rate
                    </span>
                  )}
                </div>
                {customRatesActive && (
                  <button
                    type="button"
                    onClick={handleResetRatesOnly}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/[0.12] bg-[#1F222A] px-2.5 py-1 text-[11px] font-semibold text-[#F59E0B] hover:bg-[#262A33] whitespace-nowrap transition"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset to 2026 Rates
                  </button>
                )}
              </div>

              <div
                className={`grid gap-2.5 grid-cols-1 ${
                  schema.rateItems.length === 4 ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-3'
                }`}
              >
                {schema.rateItems.map((item) => {
                  const eff = getEffectiveTradeRateValue(item, countyMultiplier, specs);
                  return (
                    <label
                      key={item.key}
                      className={`block rounded-lg border px-2.5 py-2 transition ${
                        eff.isCustom
                          ? 'border-[#F59E0B]/45 bg-[#F59E0B]/[0.07]'
                          : 'border-white/[0.08] bg-[#0B0C0F]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="text-[11px] font-semibold text-[#F4F4F5] truncate">
                          {item.label}
                        </span>
                        <span className="text-[10px] font-medium text-[#A1A1AA] shrink-0">
                          {item.unit}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={item.isPercentage ? 5 : 1}
                          max={item.isPercentage ? 85 : 50000000}
                          value={eff.value}
                          onChange={(e) => {
                            const nextVal = Number(e.target.value);
                            if (Number.isFinite(nextVal) && nextVal > 0) {
                              onChange(rateKeyFor(item.key), Math.round(nextVal));
                            }
                          }}
                          className="w-full min-w-0 rounded border border-white/[0.12] bg-[#0B0C0F] px-2 py-1 text-xs font-bold text-[#F4F4F5] font-mono-nums tabular-nums focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                        />
                        {eff.isCustom && (
                          <span className="text-[10px] font-bold text-[#F59E0B] whitespace-nowrap">
                            Custom Rate
                          </span>
                        )}
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
