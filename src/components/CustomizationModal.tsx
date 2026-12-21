import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { MenuItem } from '../types';
import { VegBadge } from './VegBadge';

interface CustomizationModalProps {
  item: MenuItem | null;
  onClose: () => void;
  onConfirmAdd: (item: MenuItem, selectedLabels: string[], unitPrice: number) => void;
}

export const CustomizationModal: React.FC<CustomizationModalProps> = ({
  item,
  onClose,
  onConfirmAdd,
}) => {
  const groups = item?.customizations ?? [];

  const initialSingle: Record<string, string> = {};
  groups.forEach((g) => {
    if (!g.multiSelect && g.options.length > 0) {
      initialSingle[g.id] = g.options[0].id;
    }
  });

  const [singleSelections, setSingleSelections] = useState<Record<string, string>>(initialSingle);
  const [multiSelections, setMultiSelections] = useState<Record<string, string[]>>({});

  const { totalUnitPrice, selectedLabels } = useMemo(() => {
    if (!item) return { totalUnitPrice: 0, selectedLabels: [] as string[] };
    let price = item.price;
    const labels: string[] = [];

    for (const group of groups) {
      if (!group.multiSelect) {
        const chosenId = singleSelections[group.id] || group.options[0]?.id;
        const opt = group.options.find((o) => o.id === chosenId);
        if (opt) {
          price += opt.priceDelta;
          labels.push(opt.label);
        }
      } else {
        const chosenIds = multiSelections[group.id] || [];
        for (const opt of group.options) {
          if (chosenIds.includes(opt.id)) {
            price += opt.priceDelta;
            labels.push(opt.label);
          }
        }
      }
    }

    return { totalUnitPrice: price, selectedLabels: labels };
  }, [item, groups, singleSelections, multiSelections]);

  if (!item) return null;

  const toggleMulti = (groupId: string, optionId: string) => {
    setMultiSelections((prev) => {
      const current = prev[groupId] || [];
      const next = current.includes(optionId)
        ? current.filter((id) => id !== optionId)
        : [...current, optionId];
      return { ...prev, [groupId]: next };
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-dish-title"
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl max-h-[88vh] flex flex-col overflow-hidden shadow-xl">
        <div className="p-5 border-b border-slate-100 flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <VegBadge type={item.vegType} size="sm" />
              <span className="text-xs font-medium text-[#696969]">{item.category}</span>
            </div>
            <h3 id="custom-dish-title" className="text-lg font-bold text-[#1C1C1C] mt-1">
              {item.name}
            </h3>
            <p className="text-xs text-[#696969] mt-0.5 tabular-nums">Base ₹{item.price}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close customization"
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-6">
          {groups.map((group) => (
            <div key={group.id}>
              <div className="flex items-baseline justify-between mb-3">
                <h4 className="text-sm font-bold text-[#1C1C1C]">{group.title}</h4>
                <span className="text-xs text-[#696969]">
                  {group.required ? 'Required' : 'Optional'}
                </span>
              </div>
              <div className="space-y-2">
                {group.options.map((opt) => {
                  const isChecked = group.multiSelect
                    ? (multiSelections[group.id] || []).includes(opt.id)
                    : (singleSelections[group.id] || group.options[0]?.id) === opt.id;

                  return (
                    <label
                      key={opt.id}
                      onClick={() => {
                        if (group.multiSelect) {
                          toggleMulti(group.id, opt.id);
                        } else {
                          setSingleSelections((prev) => ({ ...prev, [group.id]: opt.id }));
                        }
                      }}
                      className={`min-h-[48px] px-4 py-2.5 rounded-xl border flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                        isChecked
                          ? 'border-[#E23744] bg-[#FFF5F6]'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <span className="text-sm font-medium text-[#1C1C1C]">{opt.label}</span>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-sm font-semibold text-[#494949] tabular-nums">
                          {opt.priceDelta > 0 ? `+₹${opt.priceDelta}` : 'Included'}
                        </span>
                        <span
                          className={`w-5 h-5 rounded-${group.multiSelect ? 'md' : 'full'} border-2 flex items-center justify-center ${
                            isChecked ? 'border-[#E23744] bg-[#E23744]' : 'border-slate-300'
                          }`}
                        >
                          {isChecked && <span className="w-2 h-2 rounded-full bg-white" />}
                        </span>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="p-4 border-t border-slate-100 bg-white pb-safe">
          <button
            type="button"
            onClick={() => onConfirmAdd(item, selectedLabels, totalUnitPrice)}
            className="w-full min-h-[48px] rounded-xl bg-[#E23744] hover:bg-[#CB202D] text-white font-semibold text-sm flex items-center justify-between px-5 transition-colors active:scale-[0.99]"
          >
            <span>Add Item to Cart</span>
            <span className="tabular-nums font-bold">₹{totalUnitPrice}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
