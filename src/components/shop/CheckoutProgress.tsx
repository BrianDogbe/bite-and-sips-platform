export type CheckoutStep = 1 | 2 | 3 | 4;
export const CHECKOUT_STEPS = ['Your order', 'Pickup or delivery', 'Your details', 'Payment'] as const;

const BAR = 'block h-1.5 w-full rounded-full';
const LABEL = 'mt-2 block text-[0.82rem] leading-tight';

/**
 * "Step N of 4" with a segmented bar and the step names. Finished steps can be tapped to go back;
 * later ones can't be jumped to. On small phones only the current step's name stays visible.
 */
export function CheckoutProgress({ step, onGoTo }: { step: CheckoutStep; onGoTo: (n: CheckoutStep) => void }) {
  return (
    <nav aria-label="Checkout progress">
      <p className="m-0 mb-3 text-[0.95rem] font-bold text-muted">
        Step {step} of {CHECKOUT_STEPS.length} · <span className="text-charcoal">{CHECKOUT_STEPS[step - 1]}</span>
      </p>
      <ol className="m-0 grid list-none grid-cols-4 gap-2 p-0">
        {CHECKOUT_STEPS.map((name, i) => {
          const n = (i + 1) as CheckoutStep;
          const done = n < step;
          const current = n === step;
          return (
            <li key={name} className="min-w-0" aria-current={current ? 'step' : undefined}>
              {done ? (
                <button type="button" className="block min-h-11 w-full cursor-pointer border-0 bg-transparent p-0 pt-1.5 text-left [font:inherit]" onClick={() => onGoTo(n)}>
                  <span className={`${BAR} bg-sage`} aria-hidden="true" />
                  <span className={`${LABEL} font-semibold text-charcoal underline underline-offset-[3px] max-[520px]:sr-only`}>
                    <span className="sr-only">Go back to step {n}, </span>
                    {name}
                    <span className="sr-only">, completed</span>
                  </span>
                </button>
              ) : (
                <div className="pt-1.5">
                  <span className={`${BAR} ${current ? 'bg-sage' : 'bg-[var(--line-strong)]'}`} aria-hidden="true" />
                  <span className={`${LABEL} ${current ? 'font-bold text-charcoal max-[520px]:sr-only' : 'font-semibold text-muted max-[520px]:sr-only'}`}>
                    <span className="sr-only">Step {n}, </span>
                    {name}
                    {!current && <span className="sr-only">, not started</span>}
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
