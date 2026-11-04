'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCart, newIdempotencyKey, type CartLine } from '@/lib/cart';
import { formatGHS } from '@/lib/money';
import { formatLocalTime, localDateKey } from '@/lib/time';
import { postJson } from '@/lib/use-live';
import { matchAreas } from '@/lib/tema-areas';
import { Icon } from '../Icon';
import { OPTGROUP, OPT_LEGEND, OPT, QTY, QTY_BTN, QTY_OUT, PRICE, CART_LINE, MODS, TOTALS, TOTAL_LINE, TOTAL_GRAND, TWO_COL, SIDEBAR, DAY_CHIP } from '../ui';
import { CheckoutProgress, CHECKOUT_STEPS, type CheckoutStep } from './CheckoutProgress';

const SEG =
  'min-h-11 cursor-pointer rounded-full border-0 bg-transparent px-[18px] font-[family-name:var(--font-body)] text-[0.98rem] font-bold leading-normal text-espresso aria-pressed:bg-espresso aria-pressed:text-white';
import { ItemSheet } from './ItemSheet';
import type { ClientMenuItem } from './types';
import { C_DSP_COUNT, C_DSP_HEAD } from '@/components/ui';

interface Zone {
  id: number;
  name: string;
  description: string | null;
  feePesewas: number;
  perKmPesewas: number;
  maxFeePesewas: number | null;
  radiusM: number;
  minOrderPesewas: number;
  etaMinMinutes: number | null;
  etaMaxMinutes: number | null;
}
interface Ordering {
  acceptingOrders: boolean;
  pauseMessage: string;
  pickupEnabled: boolean;
  deliveryEnabled: boolean;
  onlinePayments: boolean;
  testPayments: boolean;
  cashOnPickup: boolean;
  cashOnDelivery: boolean;
  cancellationPolicy: string;
  taxLabel: string;
  allowManualZone: boolean;
  maxItemQuantity: number;
}
interface QuoteResp {
  lines: { index: number; unitPricePesewas: number; lineTotalPesewas: number }[];
  problems: { index: number; code: string; message: string }[];
  subtotalPesewas: number;
  discountPesewas: number;
  deliveryFeePesewas: number;
  serviceChargePesewas: number;
  taxPesewas: number;
  totalPesewas: number;
  maxPrepMinutes: number;
  promo: { code: string; description: string | null } | null;
  promoError: string | null;
  zone: { id: number; name: string; verified: boolean; distanceKm: number; feeEstimated: boolean; etaMinMinutes: number | null; etaMaxMinutes: number | null } | null;
  fulfillmentError: string | null;
  minOrderError: string | null;
  charges: { taxLabel: string };
}
interface Slot {
  start: string;
  remaining: number;
  available: boolean;
}
type Phase = 'idle' | 'submitting' | 'redirecting';
const KEY_STORE = 'bs_checkout_key';
// Contact and delivery details remembered on this device after a successful order, so a returning guest doesn't retype them.
const DETAILS_STORE = 'bs_guest_details';
interface SavedDetails {
  name?: string;
  phone?: string;
  email?: string;
  addr?: { addressLine?: string; landmark?: string; instructions?: string };
}
function readSavedDetails(): SavedDetails | null {
  try {
    const v = JSON.parse(localStorage.getItem(DETAILS_STORE) || 'null');
    return v && typeof v === 'object' ? (v as SavedDetails) : null;
  } catch {
    return null;
  }
}
// What the customer has typed so far, kept for this tab so a trip to the menu ("Add more"), a sign-in or a reload loses nothing.
const DRAFT_STORE = 'bs_checkout_draft';
interface Draft {
  type?: 'pickup' | 'delivery';
  asap?: boolean;
  slot?: string | null;
  addr?: { addressLine: string; landmark: string; instructions: string };
  loc?: { lat: number; lng: number; accuracy: number | null } | null;
  areaQuery?: string;
  areaPicked?: string | null;
  zoneId?: number | null;
  contact?: { name: string; phone: string; email: string };
  pay?: 'online' | 'cash';
  promoInput?: string;
  promo?: string | null;
  notes?: string;
}
function readDraft(): Draft | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(DRAFT_STORE) || 'null');
    return v && typeof v === 'object' ? (v as Draft) : null;
  } catch {
    return null;
  }
}
// Where to send focus for each validation error, in the order the fields appear, and the step each field lives on.
const ERROR_TARGETS: [string, string, CheckoutStep][] = [
  ['addressLine', '#addressLine', 2],
  ['location', '#use-location', 2],
  ['slot', '#slot-times button:not(:disabled)', 2],
  ['name', '#name', 3],
  ['phone', '#phone', 3],
  ['email', '#email', 3],
];
// The step that can fix a problem the server reported when placing the order; null keeps the customer on Payment.
function stepForServerError(d?: { problems?: unknown[]; fieldErrors?: Record<string, unknown>; code?: string }): CheckoutStep | null {
  if (d?.problems?.length) return 1;
  const fields = Object.keys(d?.fieldErrors ?? {}).join(' ');
  if (/items/.test(fields)) return 1;
  if (/fulfillment/.test(fields)) return 2;
  if (/contact|name|phone|email/.test(fields)) return 3;
  // Every other coded conflict is about the delivery area, minimum order or time slot.
  if (d?.code && d.code !== 'promo') return 2;
  return null;
}

export function Checkout({
  ordering,
  zones,
  timezone,
  menuItems,
  user,
  restaurantAddress,
}: {
  ordering: Ordering;
  zones: Zone[];
  timezone: string;
  menuItems: ClientMenuItem[];
  user: { name: string; phone: string | null; email: string | null } | null;
  restaurantAddress: string;
}) {
  const router = useRouter();
  const cart = useCart();
  const [type, setType] = useState<'pickup' | 'delivery'>(ordering.pickupEnabled ? 'pickup' : 'delivery');
  const [asap, setAsap] = useState(true);
  const [slot, setSlot] = useState<string | null>(null);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [addr, setAddr] = useState({ addressLine: '', landmark: '', instructions: '' });
  const [loc, setLoc] = useState<{ lat: number; lng: number; accuracy: number | null } | null>(null);
  const [locStatus, setLocStatus] = useState<string | null>(null);
  const [zoneNoticeOn, setZoneNoticeOn] = useState(true);
  const [areaQuery, setAreaQuery] = useState('');
  const [areaPicked, setAreaPicked] = useState<string | null>(null);
  const [zoneId, setZoneId] = useState<number | null>(null);
  const [contact, setContact] = useState({ name: '', phone: '', email: '' });
  const [pay, setPay] = useState<'online' | 'cash'>(ordering.onlinePayments ? 'online' : 'cash');
  const [promoInput, setPromoInput] = useState('');
  const [promo, setPromo] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [remembered, setRemembered] = useState(false);
  const [quote, setQuote] = useState<QuoteResp | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<CartLine | null>(null);
  const idemKey = useRef<string>('');
  const [step, setStep] = useState<CheckoutStep>(1);
  const [notice, setNotice] = useState<{ step: CheckoutStep; text: string } | null>(null);
  const [triedContinue, setTriedContinue] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [barOpen, setBarOpen] = useState(false);
  const [quoteNonce, setQuoteNonce] = useState(0);
  const [draftLoaded, setDraftLoaded] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const shownStep = useRef<CheckoutStep>(1);
  const focusTarget = useRef<string | null>(null);
  const reachedPayment = useRef(0);
  const priceAck = useRef('');
  const hadLines = useRef(false);

  // Prefill from the signed-in account first, then from details remembered on this device.
  useEffect(() => {
    const saved = user ? null : readSavedDetails();
    const draft = readDraft();
    setContact((c) => ({
      name: draft?.contact?.name || c.name || user?.name || saved?.name || '',
      phone: draft?.contact?.phone || c.phone || user?.phone || saved?.phone || '',
      email: draft?.contact?.email || c.email || user?.email || saved?.email || '',
    }));
    if (saved?.addr || draft?.addr) {
      setAddr((a) => ({
        addressLine: draft?.addr?.addressLine || a.addressLine || saved?.addr?.addressLine || '',
        landmark: draft?.addr?.landmark || a.landmark || saved?.addr?.landmark || '',
        instructions: draft?.addr?.instructions || a.instructions || saved?.addr?.instructions || '',
      }));
    }
    setRemembered(!!saved);
    if (draft) {
      if (draft.type === 'pickup' ? ordering.pickupEnabled : draft.type === 'delivery' && ordering.deliveryEnabled && zones.length > 0) setType(draft.type!);
      setAsap(draft.asap !== false);
      setSlot(draft.slot ?? null);
      setLoc(draft.loc ?? null);
      setAreaQuery(draft.areaQuery ?? '');
      setAreaPicked(draft.areaPicked ?? null);
      setZoneId(zones.some((z) => z.id === draft.zoneId) ? draft.zoneId! : null);
      if (draft.pay) setPay(draft.pay);
      setPromoInput(draft.promoInput ?? '');
      setPromo(draft.promo ?? null);
      setNotes(draft.notes ?? '');
    }
    setDraftLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function forgetDetails() {
    try {
      localStorage.removeItem(DETAILS_STORE);
    } catch {
      /* ignore */
    }
    setContact({ name: user?.name ?? '', phone: user?.phone ?? '', email: user?.email ?? '' });
    setAddr({ addressLine: '', landmark: '', instructions: '' });
    setRemembered(false);
  }

  useEffect(() => {
    if (!draftLoaded) return;
    const draft: Draft = { type, asap, slot, addr, loc, areaQuery, areaPicked, zoneId, contact, pay, promoInput, promo, notes };
    try {
      sessionStorage.setItem(DRAFT_STORE, JSON.stringify(draft));
    } catch {
      /* ignore */
    }
  }, [draftLoaded, type, asap, slot, addr, loc, areaQuery, areaPicked, zoneId, contact, pay, promoInput, promo, notes]);

  const hasLines = cart.lines.length > 0;

  useEffect(() => {
    try {
      idemKey.current = sessionStorage.getItem(KEY_STORE) || '';
    } catch {
      /* ignore */
    }
    if (!idemKey.current) {
      idemKey.current = newIdempotencyKey();
      try {
        sessionStorage.setItem(KEY_STORE, idemKey.current);
      } catch {
        /* ignore */
      }
    }
  }, []);

  const cashAllowed = type === 'pickup' ? ordering.cashOnPickup : ordering.cashOnDelivery;
  useEffect(() => {
    if (pay === 'cash' && !cashAllowed && ordering.onlinePayments) setPay('online');
    if (pay === 'online' && !ordering.onlinePayments && cashAllowed) setPay('cash');
  }, [type, cashAllowed, pay, ordering.onlinePayments]);

  const items = useMemo(
    () => cart.lines.map((l) => ({ menuItemId: l.menuItemId, variantId: l.variantId, modifierIds: l.modifierIds, quantity: l.quantity, instructions: l.instructions })),
    [cart.lines],
  );

  // Authoritative server quote (debounced)
  useEffect(() => {
    if (!cart.ready || !items.length) {
      setQuote(null);
      return;
    }
    const t = setTimeout(async () => {
      setQuoting(true);
      try {
        const q = await postJson<QuoteResp>('/api/quote', {
          items,
          promoCode: promo,
          fulfillment: type === 'delivery' ? { type, lat: loc?.lat ?? null, lng: loc?.lng ?? null, zoneId: loc ? null : zoneId } : { type },
        });
        setQuote(q);
        setQuoteError(null);
      } catch (e) {
        setQuoteError((e as Error).message);
      } finally {
        setQuoting(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [items, promo, type, loc, zoneId, cart.ready, quoteNonce]);

  // Slots for the chosen fulfillment type
  const prep = quote?.maxPrepMinutes ?? 0;
  useEffect(() => {
    let cancelled = false;
    setSlotsError(null);
    fetch(`/api/slots?type=${type}&prep=${prep}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: { slots: Slot[] }) => {
        if (cancelled) return;
        setSlots(d.slots ?? []);
        if (slot && !d.slots?.some((s) => s.start === slot && s.available)) setSlot(null);
      })
      .catch(() => !cancelled && setSlotsError('Could not load available times.'));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, prep]);

  const earliest = slots?.find((s) => s.available) ?? null;
  const slotsByDay = useMemo(() => {
    const m = new Map<string, Slot[]>();
    for (const s of slots ?? []) {
      const k = localDateKey(new Date(s.start), timezone);
      (m.get(k) ?? m.set(k, []).get(k)!).push(s);
    }
    return [...m.entries()].slice(0, 3);
  }, [slots, timezone]);
  const [day, setDay] = useState<string | null>(null);
  const activeDay = day ?? slotsByDay[0]?.[0] ?? null;

  // The "Delivering to…" note is a brief confirmation: show it whenever the zone/distance changes, then hide it after a few seconds.
  const zoneKey = quote?.zone ? `${quote.zone.id}|${quote.zone.distanceKm}|${quote.zone.feeEstimated}` : '';
  useEffect(() => {
    if (!zoneKey) return;
    setZoneNoticeOn(true);
    const t = setTimeout(() => setZoneNoticeOn(false), 8000);
    return () => clearTimeout(t);
  }, [zoneKey]);

  function useMyLocation() {
    if (!('geolocation' in navigator)) {
      setLocStatus('Your browser can’t share location. Type your area below instead.');
      return;
    }
    setLocStatus('Finding your location…');
    navigator.geolocation.getCurrentPosition(
      async (p) => {
        const lat = Number(p.coords.latitude.toFixed(6));
        const lng = Number(p.coords.longitude.toFixed(6));
        const accuracy = p.coords.accuracy ?? null;
        setLoc({ lat, lng, accuracy });
        setZoneId(null);
        const rough = accuracy != null && accuracy > 200 ? ` (accurate to about ${Math.round(accuracy)} m)` : '';
        setLocStatus(`Location found${rough}. Looking up your address…`);
        try {
          const g = await postJson<{ found: boolean; addressLine?: string; landmark?: string | null }>('/api/geocode', { lat, lng });
          if (g.found && g.addressLine) {
            setAddr((cur) => ({
              ...cur,
              addressLine: g.addressLine!,
              landmark: cur.landmark || g.landmark || '',
            }));
            setFieldErrors((fe) => ({ ...fe, addressLine: '' }));
            setLocStatus(`Location found${rough}. We filled in your address — please check it and add your house number, gate or landmark.`);
          } else {
            setLocStatus(`Location found${rough}. We couldn’t work out a street name here — please type your address and a landmark.`);
          }
        } catch {
          setLocStatus(`Location found${rough}. We couldn’t look up the address — please type it in.`);
        }
      },
      (err) => {
        setLocStatus(err.code === err.PERMISSION_DENIED ? 'Location permission was denied. Type your area below instead.' : 'We couldn’t get your location. Type your area below instead.');
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  }

  function collectErrors(): Record<string, string> {
    const e: Record<string, string> = {};
    if (contact.name.trim().length < 2) e.name = 'Enter your name';
    if (!/^(?:\+?233|0)\d{9}$/.test(contact.phone.replace(/[\s-]/g, ''))) e.phone = 'Enter a valid Ghana phone number, e.g. 024 123 4567';
    if (pay === 'online' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact.email.trim())) e.email = 'Add your email. Mobile Money and card payments need it to send your receipt.';
    if (contact.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact.email.trim())) e.email = 'Enter a valid email';
    if (type === 'delivery') {
      if (addr.addressLine.trim().length < 3) e.addressLine = 'Enter your street, house number or building';
      if (!loc && !zoneId) e.location = areaPicked && zones.length > 1 ? 'Choose the delivery zone for your area' : 'Share your location or choose your area';
    }
    if (!asap && !slot) e.slot = 'Choose a time';
    return e;
  }

  function validate(): Record<string, string> {
    const e = collectErrors();
    setFieldErrors(e);
    return e;
  }

  // Check only the fields on one step, leaving any errors already showing on other steps alone.
  function validateStep(n: CheckoutStep): Record<string, string> {
    const all = collectErrors();
    const e: Record<string, string> = {};
    for (const [k, , s] of ERROR_TARGETS) if (s === n && all[k]) e[k] = all[k];
    // Payment is chosen on the next step, so a customer who may pay cash isn't made to give an email yet. Choosing online without one is caught on step 4.
    if (n === 3 && cashAllowed && !contact.email.trim()) delete e.email;
    setFieldErrors((fe) => {
      const next = { ...fe };
      for (const [k, , s] of ERROR_TARGETS) if (s === n) delete next[k];
      return { ...next, ...e };
    });
    return e;
  }

  function focusField(selector: string) {
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(selector);
      if (!el) return;
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
      el.focus({ preventScroll: true });
    });
  }

  // Each step is a history entry, so the phone's back button moves between steps instead of leaving (and losing) the checkout.
  function goToStep(n: CheckoutStep, opts?: { focus?: string; notice?: string }) {
    setNotice(opts?.notice ? { step: n, text: opts.notice } : null);
    if (n === step) {
      if (opts?.focus) focusField(opts.focus);
      return;
    }
    focusTarget.current = opts?.focus ?? null;
    window.history.pushState({ ...window.history.state, checkoutStep: n }, '');
    setStep(n);
  }

  // Take the customer straight to the first field that needs fixing, on whichever step it lives.
  function focusFirstError(e: Record<string, string>, notice?: string) {
    const target = ERROR_TARGETS.find(([k]) => e[k]);
    if (!target) return;
    goToStep(target[2], { focus: target[1], notice });
  }

  useEffect(() => {
    try {
      // Keep Next's own entries in the state: without them it reloads the page on back.
      window.history.replaceState({ ...window.history.state, checkoutStep: 1 }, '');
    } catch {
      /* ignore */
    }
    const onPop = (e: PopStateEvent) => {
      const s = (e.state as { checkoutStep?: CheckoutStep } | null)?.checkoutStep;
      if (s) setStep(s);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const blocking =
    !ordering.acceptingOrders ||
    !items.length ||
    (quote && (quote.problems.length > 0 || !!quote.fulfillmentError || !!quote.minOrderError)) ||
    (pay === 'cash' && !cashAllowed) ||
    (pay === 'online' && !ordering.onlinePayments) ||
    (asap && slots !== null && !earliest);

  // Why the Pay button can't be pressed yet, said next to the button rather than left as a silent grey state.
  const blockReason = !ordering.acceptingOrders
    ? ordering.pauseMessage || 'We’re not taking orders right now.'
    : quote && quote.problems.length > 0
      ? 'One of your dishes needs attention. See your order above.'
      : quote?.fulfillmentError
        ? 'We can’t deliver there yet. See the delivery section above.'
        : quote?.minOrderError
          ? quote.minOrderError
          : (pay === 'cash' && !cashAllowed) || (pay === 'online' && !ordering.onlinePayments)
            ? 'Choose a payment method that’s available.'
            : asap && slots !== null && !earliest
              ? 'There are no times available right now. Try scheduling for later.'
              : quoting
                ? 'Checking prices…'
                : null;
  const submitDisabled = phase !== 'idle' || !!blocking || quoting;

  // A problem the customer can only fix on an earlier step. `message` shows if they press Continue anyway; `notice` shows if we have to send them back.
  const stepProblem: { step: CheckoutStep; message: string | null; notice: string } | null = quote?.problems.length
    ? { step: 1, message: 'One of your dishes needs attention. See your order above.', notice: 'Something has changed with your order. Please check the dishes marked below.' }
    : quote?.fulfillmentError
      ? { step: 2, message: type === 'delivery' ? 'We can’t deliver there yet. See the delivery section above.' : null, notice: quote.fulfillmentError }
      : quote?.minOrderError
        ? { step: 2, message: null, notice: quote.minOrderError }
        : asap && slots !== null && !earliest
          ? { step: 2, message: 'There are no times available right now. Try scheduling for later.', notice: 'There are no times available right now. Try scheduling for later.' }
          : null;

  // Prices the server has changed since the customer last saw their order on step 1.
  const priceSig = quote
    ? cart.lines
        .map((l, i) => {
          const server = quote.lines.find((q) => q.index === i);
          return server && server.unitPricePesewas !== l.unitPricePesewas ? `${l.key}:${server.unitPricePesewas}` : '';
        })
        .filter(Boolean)
        .join('|')
    : '';

  function continueStep() {
    if (step === 1) priceAck.current = priceSig;
    if (step === 2 || step === 3) {
      const errors = validateStep(step);
      if (Object.keys(errors).length) {
        focusFirstError(errors);
        return;
      }
    }
    if (stepProblem?.step === step) {
      setTriedContinue(true);
      return;
    }
    goToStep((step + 1) as CheckoutStep);
  }

  // Enter in a field arrives here on steps 1-3. Step 4 has no submit button, so nothing in the form can place an order.
  function onFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (step < 4) continueStep();
  }

  function placeOrder(e: React.MouseEvent) {
    // A double tap on Continue must not land on this button.
    if (Date.now() - reachedPayment.current < 500) return;
    void submit(e);
  }

  // Moving between steps: put the customer at the top of the form, on the new heading, and tell screen readers.
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    setTriedContinue(false);
    setBarOpen(false);
    setSubmitError(null);
    setAnnouncement(`Step ${step} of ${CHECKOUT_STEPS.length}: ${CHECKOUT_STEPS[step - 1]}`);
    formRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    const target = focusTarget.current;
    focusTarget.current = null;
    if (target) focusField(target);
    else headingRef.current?.focus({ preventScroll: true });
    if (step === 4) {
      reachedPayment.current = Date.now();
      // Time may have passed since the last quote: make sure the final figures are current.
      setQuoteNonce((n) => n + 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  // A problem on an earlier step, or a price that changed: go back to where it can be fixed.
  useEffect(() => {
    if (phase !== 'idle') return;
    if (stepProblem && step > stepProblem.step) goToStep(stepProblem.step, { notice: stepProblem.notice });
    else if (step > 1 && priceSig && priceSig !== priceAck.current) {
      priceAck.current = priceSig;
      goToStep(1, { notice: 'A price on your order has changed. Please check it, then continue.' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepProblem?.step, stepProblem?.notice, priceSig, step, phase]);

  // The cart emptied (last dish removed here, or in another tab): back to the start, and don't leave focus on a button that has gone.
  useEffect(() => {
    if (!cart.ready) return;
    if (hasLines) {
      hadLines.current = true;
      return;
    }
    if (!hadLines.current || phase !== 'idle') return;
    hadLines.current = false;
    if (step !== 1) goToStep(1);
    else requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart.ready, hasLines, phase]);

  const total = quote ? formatGHS(quote.totalPesewas) : '';
  const submitLabel =
    phase === 'submitting' ? (
      <>
        <span className="spinner" /> Placing your order…
      </>
    ) : phase === 'redirecting' ? (
      <>
        <span className="spinner" /> {pay === 'online' ? 'Opening secure payment…' : 'Opening your tracking page…'}
      </>
    ) : pay === 'online' ? (
      `Pay ${total}`
    ) : (
      'Place order'
    );

  async function submit(e: React.SyntheticEvent) {
    e.preventDefault();
    if (phase !== 'idle') return; // state machine: no duplicate submissions
    setSubmitError(null);
    const errors = validate();
    if (Object.keys(errors).length) {
      setSubmitError('Please check the highlighted fields.');
      focusFirstError(errors, 'Please check the highlighted fields.');
      return;
    }
    if (blocking) {
      setSubmitError('Please fix the problems with your order shown above first.');
      return;
    }
    setPhase('submitting');
    try {
      const res = await postJson<{ trackingToken: string; authorizationUrl: string | null; paymentError: string | null; paymentMethod: string }>('/api/orders', {
        idempotencyKey: idemKey.current,
        items,
        contact: { name: contact.name, phone: contact.phone, email: contact.email || null },
        fulfillment:
          type === 'pickup'
            ? { type, slot: asap ? null : slot }
            : {
                type,
                slot: asap ? null : slot,
                addressLine: addr.addressLine,
                landmark: addr.landmark || null,
                instructions: addr.instructions || null,
                lat: loc?.lat ?? null,
                lng: loc?.lng ?? null,
                zoneId: loc ? null : zoneId,
              },
        paymentMethod: pay,
        promoCode: promo,
        notes: notes || null,
        acceptTerms: true,
      });
      // An order now exists: clear the cart and start a fresh idempotency key for any future order.
      cart.clear();
      // Signed-in customers already get their details from the account; only guests are remembered on the device.
      if (!user) try {
        const prev = readSavedDetails();
        const details: SavedDetails = {
          name: contact.name.trim(),
          phone: contact.phone.trim(),
          email: contact.email.trim(),
          addr: type === 'delivery' ? addr : prev?.addr,
        };
        localStorage.setItem(DETAILS_STORE, JSON.stringify(details));
      } catch {
        /* ignore */
      }
      try {
        sessionStorage.removeItem(KEY_STORE);
        sessionStorage.removeItem(DRAFT_STORE);
      } catch {
        /* ignore */
      }
      setPhase('redirecting');
      if (res.authorizationUrl) window.location.assign(res.authorizationUrl);
      else router.push(`/track/${res.trackingToken}${res.paymentError ? '?pay=retry' : ''}`);
    } catch (err) {
      const ex = err as Error & { details?: { problems?: { message: string }[]; fieldErrors?: Record<string, string[]>; code?: string } };
      const probs = ex.details?.problems?.map((p) => p.message).join(' ');
      const message = probs ? `${ex.message} ${probs}` : ex.message;
      setSubmitError(message);
      setPhase('idle');
      // Show the problem on the step that can fix it, and re-check prices so the page reflects what the server just told us.
      const back = stepForServerError(ex.details);
      if (back && back !== step) goToStep(back, { notice: message });
      setQuoteNonce((n) => n + 1);
    }
  }

  if (!cart.ready) {
    return (
      <p className="muted" role="status">
        <span className="spinner" /> Loading your order…
      </p>
    );
  }
  if (!cart.lines.length) {
    return (
      <div className="empty panel">
        <h2 ref={headingRef} tabIndex={-1} className="focus-visible:shadow-none">
          Your order is empty
        </h2>
        <p>Add something delicious from the menu to get started.</p>
        <Link href="/menu" className="btn primary lg">
          Browse the menu
        </Link>
      </div>
    );
  }

  const problemsByIndex = new Map((quote?.problems ?? []).map((p) => [p.index, p.message]));
  const priceByIndex = new Map((quote?.lines ?? []).map((l) => [l.index, l]));
  const editingItem = editing ? menuItems.find((m) => m.id === editing.menuItemId) ?? null : null;
  const itemCount = cart.lines.reduce((n, l) => n + l.quantity, 0);
  const emailValid = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact.email.trim());

  const totalsBlock = (
    <div className={TOTALS} aria-busy={quoting}>
      {quote ? (
        <>
          <div className={TOTAL_LINE}>
            <span>Subtotal ({itemCount === 1 ? '1 item' : `${itemCount} items`})</span>
            <span>{formatGHS(quote.subtotalPesewas)}</span>
          </div>
          {quote.discountPesewas > 0 && (
            <div className={TOTAL_LINE}>
              <span>Discount</span>
              <span>−{formatGHS(quote.discountPesewas)}</span>
            </div>
          )}
          {type === 'delivery' && (
            <div className={TOTAL_LINE}>
              <span>Delivery</span>
              <span>{quote.zone ? formatGHS(quote.deliveryFeePesewas) : 'Add your location'}</span>
            </div>
          )}
          {quote.serviceChargePesewas > 0 && (
            <div className={TOTAL_LINE}>
              <span>Service charge</span>
              <span>{formatGHS(quote.serviceChargePesewas)}</span>
            </div>
          )}
          {quote.taxPesewas > 0 && (
            <div className={TOTAL_LINE}>
              <span>{quote.charges.taxLabel}</span>
              <span>{formatGHS(quote.taxPesewas)}</span>
            </div>
          )}
          <div className={TOTAL_GRAND}>
            <span>Total</span>
            <span>{formatGHS(quote.totalPesewas)}</span>
          </div>
        </>
      ) : (
        <p className="muted">{quoting ? 'Checking prices…' : quoteError ?? 'Calculating…'}</p>
      )}
    </div>
  );
  const minOrderAlert = quote?.minOrderError && (
    <p className="alert warn small" style={{ marginTop: 12 }}>
      {quote.minOrderError}{' '}
      {step === 2 && (
        <button type="button" className="linkish min-h-11" onClick={() => goToStep(1)}>
          Add to your order
        </button>
      )}
    </p>
  );
  const whenText = asap
    ? `As soon as possible${earliest ? ` (around ${localDateKey(new Date(earliest.start), timezone) === localDateKey(new Date(), timezone) ? '' : 'tomorrow '}${formatLocalTime(earliest.start, timezone)})` : ''}`
    : slot
      ? `${new Intl.DateTimeFormat('en-GB', { timeZone: timezone, weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(slot))}, ${formatLocalTime(slot, timezone)}`
      : 'Choose a time';
  const changeButton = (target: CheckoutStep, name: string) => (
    <button type="button" className="linkish min-h-11 self-start" aria-label={`Change ${name}`} onClick={() => goToStep(target)}>
      Change
    </button>
  );

  return (
    <>
      <form ref={formRef} onSubmit={onFormSubmit} noValidate className={`${TWO_COL} scroll-mt-20 max-[900px]:pb-24`}>
        <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {announcement}
        </p>
        <div className="stack" style={{ ['--stack' as string]: '20px' }}>
          <CheckoutProgress step={step} onGoTo={(n) => goToStep(n)} />
          {!ordering.acceptingOrders && <p className="alert warn">{ordering.pauseMessage}</p>}
          {notice?.step === step && <p className="alert warn">{notice.text}</p>}

          {step === 1 && (
            <section className="panel" aria-labelledby="h-items">
              <div className={C_DSP_HEAD}>
                <h2 id="h-items" ref={headingRef} tabIndex={-1} className="focus-visible:shadow-none" style={{ margin: 0 }}>
                  Your order <span className={C_DSP_COUNT}>{itemCount}</span>
                </h2>
                <Link href="/menu" className="btn sm gap-1.5 font-bold no-underline">
                  <Icon name="plus" size={16} /> Add more
                </Link>
              </div>
              {cart.lines.map((l, i) => {
                const server = priceByIndex.get(i);
                const changed = server && server.unitPricePesewas !== l.unitPricePesewas;
                return (
                  <div key={l.key} className={CART_LINE}>
                    <div>
                      <strong>{l.name}</strong>
                      {l.variantName && <span className="muted"> ({l.variantName})</span>}
                      {l.modifierNames.length > 0 && <div className={MODS}>{l.modifierNames.join(', ')}</div>}
                      {l.instructions && <div className={MODS}>Note: {l.instructions}</div>}
                      {problemsByIndex.get(i) && (
                        <p className="field-error" role="alert">
                          {problemsByIndex.get(i)}
                        </p>
                      )}
                      {changed && <p className="hint">Price updated to {formatGHS(server.unitPricePesewas)} each.</p>}
                      <div className="row" style={{ marginTop: 8 }}>
                        <div className={QTY} role="group" aria-label={`Quantity of ${l.name}`}>
                          <button type="button" className={QTY_BTN} onClick={() => cart.update(l.key, { quantity: l.quantity - 1 })} aria-label="Decrease">
                            <Icon name="minus" size={16} />
                          </button>
                          <output className={QTY_OUT}>{l.quantity}</output>
                          <button type="button" className={QTY_BTN} onClick={() => cart.update(l.key, { quantity: Math.min(ordering.maxItemQuantity, l.quantity + 1) })} aria-label="Increase">
                            <Icon name="plus" size={16} />
                          </button>
                        </div>
                        {menuItems.some((m) => m.id === l.menuItemId) && (
                          <button type="button" className="linkish" onClick={() => setEditing(l)}>
                            Change options
                          </button>
                        )}
                        <button type="button" className="linkish" style={{ color: 'var(--danger)' }} onClick={() => cart.remove(l.key)}>
                          Remove
                        </button>
                      </div>
                    </div>
                    <div className={PRICE}>{formatGHS(server ? server.lineTotalPesewas : l.unitPricePesewas * l.quantity)}</div>
                  </div>
                );
              })}
              {minOrderAlert}
            </section>
          )}

          {step === 2 && (
            <section className="panel" aria-labelledby="h-ful">
              <h2 id="h-ful" ref={headingRef} tabIndex={-1} className="focus-visible:shadow-none">
                Pickup or delivery
              </h2>
              <div className="inline-flex gap-1 rounded-full bg-ivory-2 p-1" role="group" aria-label="Fulfillment">
                {ordering.pickupEnabled && (
                  <button type="button" className={SEG} aria-pressed={type === 'pickup'} onClick={() => setType('pickup')}>
                    <Icon name="store" size={18} /> Pickup
                  </button>
                )}
                {ordering.deliveryEnabled && zones.length > 0 && (
                  <button type="button" className={SEG} aria-pressed={type === 'delivery'} onClick={() => setType('delivery')}>
                    <Icon name="bike" size={18} /> Delivery
                  </button>
                )}
              </div>
              {type === 'pickup' && restaurantAddress && <p className="muted" style={{ marginTop: 12 }}>Collect from {restaurantAddress}.</p>}
              {type === 'pickup' && quote?.fulfillmentError && (
                <p className="alert error small" role="alert" style={{ marginTop: 12 }}>
                  {quote.fulfillmentError}
                </p>
              )}

              {type === 'delivery' && (
                <div className="stack" style={{ marginTop: 16 }}>
                  <div className="field">
                    <label htmlFor="addressLine">Address</label>
                    <input id="addressLine" className="input" autoComplete="street-address" value={addr.addressLine} aria-invalid={!!fieldErrors.addressLine} aria-describedby={fieldErrors.addressLine ? 'err-addressLine' : undefined} onChange={(e) => setAddr({ ...addr, addressLine: e.target.value })} placeholder="House number, street, area" maxLength={200} />
                    {fieldErrors.addressLine && <span id="err-addressLine" className="field-error">{fieldErrors.addressLine}</span>}
                  </div>
                  <div className="grid-2">
                    <div className="field">
                      <label htmlFor="landmark">Landmark</label>
                      <input id="landmark" className="input" value={addr.landmark} onChange={(e) => setAddr({ ...addr, landmark: e.target.value })} placeholder="e.g. opposite the Total filling station" maxLength={200} />
                    </div>
                    <div className="field">
                      <label htmlFor="dinstr">Instructions for the rider</label>
                      <input id="dinstr" className="input" value={addr.instructions} onChange={(e) => setAddr({ ...addr, instructions: e.target.value })} placeholder="Gate colour, floor, call on arrival…" maxLength={300} />
                    </div>
                  </div>
                  <div className="field">
                    <span className="label">Where should we deliver?</span>
                    <div className="row">
                      <button type="button" id="use-location" className="btn leaf" onClick={useMyLocation}>
                        <Icon name="map" size={18} /> Use my current location
                      </button>
                      {loc && (
                        <button type="button" className="linkish" onClick={() => (setLoc(null), setLocStatus(null))}>
                          Clear location
                        </button>
                      )}
                    </div>
                    {locStatus && (
                      <p className="hint" role="status">
                        {locStatus}
                      </p>
                    )}
                    {!loc && ordering.allowManualZone && (
                      <div className="field relative" style={{ marginTop: 8 }}>
                        <label htmlFor="area">Or type your area</label>
                        <input
                          id="area"
                          className="input"
                          autoComplete="off"
                          role="combobox"
                          aria-expanded={!areaPicked && matchAreas(areaQuery).length > 0}
                          aria-controls="area-list"
                          value={areaQuery}
                          placeholder="e.g. Community 18, Sakumono…"
                          onChange={(e) => {
                            setAreaQuery(e.target.value);
                            setAreaPicked(null);
                            setZoneId(null);
                          }}
                        />
                        {!areaPicked && matchAreas(areaQuery).length > 0 && (
                          <ul id="area-list" role="listbox" className="m-0 mt-1 list-none rounded-xl border border-[var(--line-strong)] bg-white p-1 shadow-[0_8px_24px_rgba(53,37,31,0.12)]">
                            {matchAreas(areaQuery).map((name) => (
                              <li key={name} role="option" aria-selected={false}>
                                <button
                                  type="button"
                                  className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg border-0 bg-transparent px-3 py-2.5 text-left text-[var(--ink)] [font:inherit] hover:bg-[var(--sage-tint)] focus-visible:bg-[var(--sage-tint)] focus-visible:outline-none"
                                  onClick={() => {
                                    setAreaPicked(name);
                                    setAreaQuery(name);
                                    // Area names carry no map position, so only a single zone can be chosen for the customer.
                                    setZoneId(zones.length === 1 ? zones[0].id : null);
                                    setAddr((cur) => ({ ...cur, addressLine: cur.addressLine.trim() ? cur.addressLine : `${name}, Tema` }));
                                    setFieldErrors((fe) => ({ ...fe, location: '', addressLine: '' }));
                                  }}
                                >
                                  {name}
                                  <small className="text-muted">Tema</small>
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                        {!areaPicked && areaQuery.trim().length > 1 && matchAreas(areaQuery).length === 0 && <span className="hint">We don’t recognise that area. Try a community number or neighbourhood in Tema.</span>}
                        {areaPicked && zones.length > 1 && (
                          <div className="field" style={{ marginTop: 8 }}>
                            <label htmlFor="zone">Which delivery zone is {areaPicked} in?</label>
                            <select
                              id="zone"
                              className="select"
                              value={zoneId ?? ''}
                              onChange={(e) => {
                                setZoneId(e.target.value ? Number(e.target.value) : null);
                                setFieldErrors((fe) => ({ ...fe, location: '' }));
                              }}
                            >
                              <option value="">Choose a zone</option>
                              {zones.map((z) => (
                                <option key={z.id} value={z.id}>
                                  {z.description ? `${z.name}: ${z.description}` : z.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                        <span className="hint">{areaPicked ? 'The delivery fee shown is an estimate. We’ll call to confirm your exact location.' : 'We’ll call to confirm your exact location if you don’t share it.'}</span>
                      </div>
                    )}
                    {fieldErrors.location && <span className="field-error">{fieldErrors.location}</span>}
                    {quote?.zone && zoneNoticeOn && (
                      <p className="alert ok small" role="status" style={{ marginTop: 8 }}>
                        Delivering to {quote.zone.name}
                        {quote.zone.etaMinMinutes != null && quote.zone.etaMaxMinutes != null ? `, usually ${quote.zone.etaMinMinutes}–${quote.zone.etaMaxMinutes} min after your food is ready` : ''}.
                        {quote.zone.feeEstimated
                          ? ' Area chosen manually — the delivery fee is an estimate; share your location for the exact fee.'
                          : quote.zone.distanceKm > 0 && quote.deliveryFeePesewas > 0 && ` About ${quote.zone.distanceKm} km away.`}
                      </p>
                    )}
                    {quote?.fulfillmentError && (
                      <p className="alert error small" role="alert" style={{ marginTop: 8 }}>
                        {quote.fulfillmentError}
                      </p>
                    )}
                  </div>
                </div>
              )}

              <fieldset className={OPTGROUP} style={{ marginTop: 20 }}>
                <legend className={OPT_LEGEND}>{type === 'pickup' ? 'Pickup time' : 'When should it be ready?'}</legend>
                <label className={OPT}>
                  <input type="radio" name="when" checked={asap} onChange={() => setAsap(true)} />
                  <span className="grow">
                    As soon as possible
                    {earliest && (
                      <span className="muted">
                        {' '}
                        (around {localDateKey(new Date(earliest.start), timezone) === localDateKey(new Date(), timezone) ? '' : 'tomorrow '}
                        {formatLocalTime(earliest.start, timezone)})
                      </span>
                    )}
                  </span>
                </label>
                <label className={OPT}>
                  <input type="radio" name="when" checked={!asap} onChange={() => setAsap(false)} />
                  <span className="grow">Schedule for later</span>
                </label>
                {slots && !earliest && <p className="alert warn small">There are no available times at the moment. Please check our opening hours.</p>}
                {slotsError && <p className="alert error small">{slotsError}</p>}
                {!asap && slots && (
                  <div style={{ marginTop: 10 }}>
                    {slotsByDay.length > 1 && (
                      <div className="row" role="group" aria-label="Day" style={{ marginBottom: 10 }}>
                        {slotsByDay.map(([k, list]) => (
                          <button key={k} type="button" className={DAY_CHIP} aria-pressed={activeDay === k} onClick={() => setDay(k)}>
                            {new Intl.DateTimeFormat('en-GB', { timeZone: timezone, weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(list[0].start))}
                          </button>
                        ))}
                      </div>
                    )}
                    <div id="slot-times" className="grid grid-cols-[repeat(auto-fill,minmax(92px,1fr))] gap-2" role="group" aria-label="Available times">
                      {(slotsByDay.find(([k]) => k === activeDay)?.[1] ?? []).map((s) => (
                        <button key={s.start} type="button" className="min-h-11 cursor-pointer rounded-[var(--r-sm)] border-[1.5px] border-[var(--line-strong)] bg-[var(--surface)] font-[family-name:var(--font-body)] text-[0.95rem] font-bold leading-normal aria-pressed:border-espresso aria-pressed:bg-espresso aria-pressed:text-white disabled:cursor-not-allowed disabled:line-through disabled:opacity-45" disabled={!s.available} aria-pressed={slot === s.start} onClick={() => setSlot(s.start)} aria-label={`${formatLocalTime(s.start, timezone)}${s.available ? '' : ', full'}`}>
                          {formatLocalTime(s.start, timezone)}
                        </button>
                      ))}
                    </div>
                    {fieldErrors.slot && <span className="field-error">{fieldErrors.slot}</span>}
                  </div>
                )}
              </fieldset>
              {minOrderAlert}
            </section>
          )}

          {step === 3 && (
            <section className="panel" aria-labelledby="h-contact">
              <h2 id="h-contact" ref={headingRef} tabIndex={-1} className="focus-visible:shadow-none">
                Your details
              </h2>
              <div className="grid-2">
                <div className="field">
                  <label htmlFor="name">Name</label>
                  <input id="name" className="input" autoComplete="name" placeholder="e.g. Kwame Mensah" value={contact.name} aria-invalid={!!fieldErrors.name} aria-describedby={fieldErrors.name ? 'err-name' : undefined} onChange={(e) => setContact({ ...contact, name: e.target.value })} maxLength={80} />
                  {fieldErrors.name && <span id="err-name" className="field-error">{fieldErrors.name}</span>}
                </div>
                <div className="field">
                  <label htmlFor="phone">Phone</label>
                  <input id="phone" className="input" type="tel" inputMode="tel" autoComplete="tel" placeholder="024 123 4567" value={contact.phone} aria-invalid={!!fieldErrors.phone} aria-describedby={fieldErrors.phone ? 'err-phone' : undefined} onChange={(e) => setContact({ ...contact, phone: e.target.value })} maxLength={16} />
                  {fieldErrors.phone && <span id="err-phone" className="field-error">{fieldErrors.phone}</span>}
                </div>
              </div>
              <div className="field" style={{ marginTop: 14 }}>
                <label htmlFor="email">Email {!ordering.onlinePayments ? <span className="hint">(optional)</span> : cashAllowed ? <span className="hint">(needed for Mobile Money or card)</span> : <span className="hint">(for your receipt)</span>}</label>
                <input id="email" className="input" type="email" inputMode="email" autoComplete="email" placeholder="e.g. kwame@example.com" value={contact.email} aria-invalid={!!fieldErrors.email} aria-describedby={fieldErrors.email ? 'err-email' : undefined} onChange={(e) => setContact({ ...contact, email: e.target.value })} maxLength={120} />
                {ordering.onlinePayments && <span className="hint">The payment provider sends your receipt here.</span>}
                {fieldErrors.email && <span id="err-email" className="field-error">{fieldErrors.email}</span>}
              </div>
              <div className="field" style={{ marginTop: 14 }}>
                <label htmlFor="notes">
                  Notes for the kitchen <span className="hint">(optional)</span>
                </label>
                <textarea id="notes" className="textarea" placeholder="Allergies, no onions, extra spicy, cutlery…" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} />
              </div>
              {!user && (
                <p className="hint" style={{ marginTop: 10 }}>
                  No account needed. <Link href="/account/login?next=/checkout" className="py-3.5">Sign in</Link> to save your order history.
                </p>
              )}
              {!user && (
                <p className="hint" style={{ marginTop: 6 }}>
                  {remembered ? 'We filled in the details you used last time on this device. ' : 'We’ll remember these details on this device for next time. '}
                  {remembered && (
                    <button type="button" className="linkish" onClick={forgetDetails}>
                      Not you? Clear them
                    </button>
                  )}
                </p>
              )}
            </section>
          )}

          {step === 4 && (
            <>
              <section className="panel" aria-labelledby="h-pay">
                <h2 id="h-pay" ref={headingRef} tabIndex={-1} className="focus-visible:shadow-none">
                  Payment
                </h2>
                <fieldset className={OPTGROUP} style={{ marginTop: 0 }}>
                  <legend className="sr-only">Payment method</legend>
                  {ordering.onlinePayments && (
                    <label className={OPT}>
                      <input type="radio" name="pay" checked={pay === 'online'} onChange={() => setPay('online')} />
                      <span className="grow">
                        Mobile Money or card
                        <span className="hint" style={{ display: 'block' }}>
                          {ordering.testPayments ? 'Test mode: you’ll see a simulated payment page and nothing is charged.' : 'You’ll complete payment on our payment provider’s secure page.'}
                        </span>
                      </span>
                    </label>
                  )}
                  {cashAllowed && (
                    <label className={OPT}>
                      <input type="radio" name="pay" checked={pay === 'cash'} onChange={() => setPay('cash')} />
                      <span className="grow">Cash on {type === 'pickup' ? 'pickup' : 'delivery'}</span>
                    </label>
                  )}
                  {!ordering.onlinePayments && !cashAllowed && <p className="alert warn">No payment method is available for {type} right now.</p>}
                </fieldset>
                {pay === 'online' && !emailValid && (
                  <p className="alert warn small" style={{ margin: '8px 0 0' }}>
                    Add your email. Mobile Money and card payments need it to send your receipt.{' '}
                    <button type="button" className="linkish min-h-11" onClick={() => goToStep(3, { focus: '#email' })}>
                      Add your email
                    </button>
                  </p>
                )}
              </section>

              <section className="panel" aria-labelledby="h-review">
                <h3 id="h-review" className="font-[family-name:var(--font-body)] text-[1.2rem] font-bold" style={{ marginBottom: 4 }}>
                  Check everything
                </h3>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 border-b border-line py-3">
                  <div>
                    <strong>Your order</strong>
                    <ul className="m-0 mt-1 list-none p-0">
                      {cart.lines.map((l, i) => {
                        const server = priceByIndex.get(i);
                        return (
                          <li key={l.key} className="mt-1 flex justify-between gap-3">
                            <span>
                              {l.quantity} × {l.name}
                              {l.variantName && <span className="muted"> ({l.variantName})</span>}
                              {l.modifierNames.length > 0 && <span className={`${MODS} block`}>{l.modifierNames.join(', ')}</span>}
                            </span>
                            <span className={PRICE}>{formatGHS(server ? server.lineTotalPesewas : l.unitPricePesewas * l.quantity)}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                  {changeButton(1, 'your order')}
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 border-b border-line py-3">
                  <div>
                    <strong>{type === 'pickup' ? 'Pickup' : 'Delivery'}</strong>
                    {type === 'pickup' ? (
                      restaurantAddress && <div>Collect from {restaurantAddress}</div>
                    ) : (
                      <>
                        <div>{addr.addressLine}</div>
                        {addr.landmark && <div className={MODS}>Landmark: {addr.landmark}</div>}
                        {addr.instructions && <div className={MODS}>For the rider: {addr.instructions}</div>}
                      </>
                    )}
                    <div>{whenText}</div>
                  </div>
                  {changeButton(2, type === 'pickup' ? 'pickup details' : 'delivery details')}
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 border-b border-line py-3">
                  <div>
                    <strong>Your details</strong>
                    <div>{contact.name}</div>
                    <div>{contact.phone}</div>
                    {contact.email.trim() && <div>{contact.email}</div>}
                    {notes.trim() && <div className={MODS}>For the kitchen: {notes}</div>}
                  </div>
                  {changeButton(3, 'your details')}
                </div>

                <div className="row" style={{ marginTop: 16 }}>
                  <label htmlFor="promo" className="sr-only">
                    Promo code
                  </label>
                  <input
                    id="promo"
                    className="input grow"
                    placeholder="Promo code"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        setPromo(promoInput.trim() || null);
                      }
                    }}
                    maxLength={30}
                    style={{ width: 'auto' }}
                  />
                  <button type="button" className="btn" onClick={() => setPromo(promoInput.trim() || null)}>
                    Apply
                  </button>
                </div>
                {quote?.promoError && <p className="field-error">{quote.promoError}</p>}
                {quote?.promo && (
                  <p className="alert ok small">
                    {quote.promo.code} applied. {quote.promo.description}{' '}
                    <button type="button" className="linkish" onClick={() => (setPromo(null), setPromoInput(''))}>
                      Remove
                    </button>
                  </p>
                )}
                {/* On desktop these same figures sit right beside this panel, in the sidebar. */}
                <div className="mt-4 min-[901px]:hidden">{totalsBlock}</div>
                {quoteError && quote && <p className="field-error">Couldn’t refresh prices: {quoteError}</p>}
              </section>

              {submitError && (
                <p className="alert error" role="alert">
                  {submitError}
                </p>
              )}
              {blockReason && phase === 'idle' && (
                <p id="pay-reason" className="hint" role="status">
                  {blockReason}
                </p>
              )}
            </>
          )}

          {triedContinue && stepProblem?.step === step && stepProblem.message && (
            <p className="alert error" role="alert">
              {stepProblem.message}
            </p>
          )}
          <div className="flex items-stretch gap-3">
            {step > 1 && (
              <button type="button" className="btn lg" onClick={() => goToStep((step - 1) as CheckoutStep)} disabled={phase !== 'idle'}>
                Back
              </button>
            )}
            {step < 4 ? (
              <button key="continue" type="submit" className="btn primary lg ml-auto min-w-44 max-[900px]:grow">
                Continue
              </button>
            ) : (
              // Deliberately not type="submit": the only way to place an order is to press this button, so Enter can never do it.
              <button key="place" type="button" className="btn primary lg ml-auto min-w-44 whitespace-normal max-[900px]:grow" onClick={placeOrder} disabled={submitDisabled} aria-busy={phase !== 'idle'} aria-describedby={blockReason ? 'pay-reason' : undefined}>
                {submitLabel}
              </button>
            )}
          </div>
          {step === 4 && (
            <div>
              <p className="small text-muted" style={{ marginBottom: 8 }}>
                By placing this order you accept our <Link href="/policies" target="_blank" className="py-3.5">terms, privacy and refund policy</Link>. {ordering.cancellationPolicy}
              </p>
              <p className="hint" style={{ margin: 0 }}>
                Your order is only confirmed after {pay === 'online' ? 'the payment provider confirms your payment' : 'we receive it'}. Final prices are checked by our system.
              </p>
            </div>
          )}
        </div>

        <aside className={`${SIDEBAR} max-[900px]:hidden`}>
          <section className="panel" aria-labelledby="h-sum">
            <h2 id="h-sum">Summary</h2>
            <div aria-live="polite">{totalsBlock}</div>
            {quoteError && quote && step < 4 && <p className="field-error">Couldn’t refresh prices: {quoteError}</p>}
          </section>
        </aside>

        <div className="fixed inset-x-3 bottom-[calc(12px+env(safe-area-inset-bottom))] z-[25] hidden rounded-[var(--r-md)] border border-line bg-[var(--surface)] shadow-[var(--shadow-2)] max-[900px]:block">
          {barOpen && (
            <div id="bar-summary" className="max-h-[55dvh] overflow-y-auto border-b border-line p-3">
              {totalsBlock}
            </div>
          )}
          <button type="button" className="flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-3 rounded-[var(--r-md)] border-0 bg-transparent px-3 text-[var(--ink)] [font:inherit]" aria-expanded={barOpen} aria-controls="bar-summary" onClick={() => setBarOpen((o) => !o)}>
            <span className="text-left">
              <strong>Total</strong> <span className="muted">· {itemCount === 1 ? '1 item' : `${itemCount} items`}</span>
            </span>
            <span className="inline-flex items-center gap-2 font-bold tabular-nums" aria-live="polite">
              {quote ? formatGHS(quote.totalPesewas) : 'Checking…'}
              <Icon name="chevron" size={18} className={barOpen ? '' : 'rotate-180'} aria-hidden="true" />
              <span className="sr-only">{barOpen ? 'Hide summary' : 'Show summary'}</span>
            </span>
          </button>
        </div>
      </form>
      <ItemSheet
        item={editingItem}
        initial={editing ? { variantId: editing.variantId, modifierIds: editing.modifierIds, quantity: editing.quantity, instructions: editing.instructions } : null}
        onClose={() => setEditing(null)}
        maxQty={ordering.maxItemQuantity}
        onReplace={(line) => {
          if (editing) cart.remove(editing.key);
          cart.add(line);
        }}
      />
    </>
  );
}
