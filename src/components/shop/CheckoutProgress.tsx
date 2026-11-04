import { Icon } from '../Icon';

export type CheckoutStep = 1 | 2 | 3 | 4;
export const CHECKOUT_STEPS = ['Your order', 'Pickup or delivery', 'Your details', 'Payment'] as const;

const INNER = 'flex w-full flex-col items-start gap-2 pr-2 text-left';
const DOT = 'relative grid size-8 place-items-center rounded-full text-[0.95rem] font-bold tabular-nums';

/** "Step N of 4" with the step names. Finished steps can be tapped to go back; later ones can't be jumped to. */
export function CheckoutProgress({ step, onGoTo }: { step: CheckoutStep; onGoTo: (n: CheckoutStep) => void }) {
  return (
    <nav aria-label="Checkout progress">
      <p className="m-0 mb-3 text-[1.05rem] font-bold text-espresso">
        Step {step} of {CHECKOUT_STEPS.length}
      </p>
      <ol className="m-0 grid list-none grid-cols-[repeat(3,minmax(0,1fr))_auto] p-0">
        {CHECKOUT_STEPS.map((name, i) => {
          const n = (i + 1) as CheckoutStep;
          const done = n < step;
          const current = n === step;
          return (
            <li key={name} className="relative min-w-0" aria-current={current ? 'step' : undefined}>
              {n < CHECKOUT_STEPS.length && <span aria-hidden="true" className={`absolute left-8 right-0 top-[15px] h-0.5 ${done ? 'bg-espresso' : 'bg-[var(--line-strong)]'}`} />}
              {done ? (
                <button type="button" className={`${INNER} min-h-11 cursor-pointer border-0 bg-transparent p-0 [font:inherit]`} onClick={() => onGoTo(n)}>
                  <span className={`${DOT} bg-espresso text-white`}>
                    <Icon name="check" size={18} aria-hidden="true" />
                  </span>
                  <span className="text-[0.875rem] font-semibold leading-tight text-espresso underline underline-offset-[3px]">
                    <span className="sr-only">Go back to step {n}, </span>
                    {name}
                    <span className="sr-only">, completed</span>
                  </span>
                </button>
              ) : (
                <div className={INNER}>
                  <span className={`${DOT} ${current ? 'bg-espresso text-white ring-2 ring-espresso ring-offset-2 ring-offset-[var(--ivory)]' : 'border-[1.5px] border-[var(--line-strong)] bg-[var(--surface)] text-muted'}`} aria-hidden="true">
                    {n}
                  </span>
                  <span className={`text-[0.875rem] leading-tight ${current ? 'font-bold text-espresso' : 'font-semibold text-muted'}`}>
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
