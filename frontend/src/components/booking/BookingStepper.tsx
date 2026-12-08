import React from 'react';
import { Check } from 'lucide-react';

interface BookingStepperProps {
  currentStep: 1 | 2 | 3 | 4 | 5;
}

const STEPS = [
  { step: 1, label: 'Event' },
  { step: 2, label: 'Stadium Seats' },
  { step: 3, label: 'Review Hold' },
  { step: 4, label: 'Checkout' },
  { step: 5, label: 'Confirmed Pass' },
] as const;

export function BookingStepper({ currentStep }: BookingStepperProps) {
  return (
    <nav aria-label="Booking progress" className="w-full overflow-x-auto py-1">
      <ol className="flex min-w-[540px] items-center justify-between gap-2">
        {STEPS.map((item, idx) => {
          const isCompleted = item.step < currentStep;
          const isCurrent = item.step === currentStep;
          return (
            <React.Fragment key={item.step}>
              <li
                aria-current={isCurrent ? 'step' : undefined}
                className="flex items-center gap-2.5"
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono-tech text-xs font-bold transition ${
                    isCompleted
                      ? 'bg-[#c4ff0e] text-[#07090d]'
                      : isCurrent
                        ? 'border-2 border-[#c4ff0e] bg-[#c4ff0e]/15 text-[#c4ff0e]'
                        : 'border border-white/15 bg-[#0e141d] text-[#64748b]'
                  }`}
                >
                  {isCompleted ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    item.step
                  )}
                </span>
                <span
                  className={`text-xs font-semibold uppercase tracking-wider ${
                    isCurrent
                      ? 'text-white'
                      : isCompleted
                        ? 'text-[#c4ff0e]'
                        : 'text-[#64748b]'
                  }`}
                >
                  {item.label}
                </span>
              </li>
              {idx < STEPS.length - 1 && (
                <li
                  aria-hidden="true"
                  className={`h-[1px] flex-1 ${
                    item.step < currentStep ? 'bg-[#c4ff0e]/60' : 'bg-white/10'
                  }`}
                />
              )}
            </React.Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
