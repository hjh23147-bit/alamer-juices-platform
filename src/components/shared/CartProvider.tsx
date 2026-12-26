'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

export interface CartAddonItem {
  addonId: string;
  nameAr: string;
  price: number;
  quantity: number;
}

export interface CartLineItem {
  lineKey: string;
  productId: string;
  productSlug: string;
  itemCode?: string | null;
  productNameAr: string;
  pricingMode?: 'fixed' | 'by_gram' | 'cashier_priced';
  weightGrams?: number | null;
  imageUrl: string | null;
  variantId: string | null;
  variantName: string | null;
  unitPrice: number;
  quantity: number;
  minQuantity: number;
  maxQuantity: number;
  addons: CartAddonItem[];
  notes: string;
}

interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'error' | 'info';
}

interface CartContextValue {
  items: CartLineItem[];
  hydrated: boolean;
  totalCount: number;
  estimatedSubtotal: number;
  hasCashierPricedItems: boolean;
  addItem: (item: Omit<CartLineItem, 'lineKey'>) => void;
  updateQuantity: (lineKey: string, quantity: number) => void;
  updateWeightGrams: (lineKey: string, grams: number) => void;
  removeItem: (lineKey: string) => void;
  updateItemUnitPrice: (lineKey: string, newPrice: number) => void;
  clearCart: () => void;
  notify: (text: string, tone?: ToastMessage['tone']) => void;
}

const STORAGE_KEY = 'alamer_juices_cart_v1';

const CartContext = createContext<CartContextValue | null>(null);

export function buildCartLineKey(input: {
  productId: string;
  variantId: string | null;
  weightGrams?: number | null;
  addons: CartAddonItem[];
  notes: string;
}): string {
  const addonsSig = [...input.addons]
    .sort((a, b) => a.addonId.localeCompare(b.addonId))
    .map((a) => `${a.addonId}:${a.quantity}`)
    .join(',');
  return `${input.productId}|${input.variantId ?? 'base'}|g:${input.weightGrams ?? 0}|${addonsSig}|${input.notes.trim()}`;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartLineItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skipNextRemoteSyncRef = useRef(true);

  useEffect(() => {
    let active = true;
    let hasLocalItems = false;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setItems(parsed);
          hasLocalItems = true;
        }
      }
    } catch {
      // ignore corrupted storage
    }

    if (!hasLocalItems) {
      fetch('/api/cart', { credentials: 'same-origin' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { items?: Array<Omit<CartLineItem, 'lineKey'>> } | null) => {
          if (!active || !data || !Array.isArray(data.items) || data.items.length === 0) return;
          skipNextRemoteSyncRef.current = true;
          setItems(
            data.items.map((row) => ({
              ...row,
              lineKey: buildCartLineKey({
                productId: row.productId,
                variantId: row.variantId ?? null,
                weightGrams: row.weightGrams ?? null,
                addons: row.addons ?? [],
                notes: row.notes ?? '',
              }),
            }))
          );
        })
        .catch(() => undefined)
        .finally(() => {
          if (active) setHydrated(true);
        });
    } else {
      setHydrated(true);
    }

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore quota errors
    }

    if (skipNextRemoteSyncRef.current) {
      skipNextRemoteSyncRef.current = false;
      return;
    }

    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    syncTimerRef.current = setTimeout(() => {
      fetch('/api/cart', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            quantity: i.quantity,
            weightGrams: i.weightGrams ?? null,
            addons: i.addons,
            notes: i.notes,
          })),
        }),
      }).catch(() => undefined);
    }, 350);

    return () => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    };
  }, [items, hydrated]);

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const persistLocalNow = useCallback((next: CartLineItem[]) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  }, []);

  const addItem = useCallback(
    (incoming: Omit<CartLineItem, 'lineKey'>) => {
      const lineKey = buildCartLineKey(incoming);
      setItems((prev) => {
        const idx = prev.findIndex((i) => i.lineKey === lineKey);
        let next: CartLineItem[];
        if (idx >= 0) {
          next = [...prev];
          const existing = next[idx]!;
          const nextQty = Math.min(existing.maxQuantity, existing.quantity + incoming.quantity);
          next[idx] = { ...existing, quantity: nextQty, unitPrice: incoming.unitPrice };
        } else {
          next = [...prev, { ...incoming, lineKey }];
        }
        persistLocalNow(next);
        return next;
      });
      const gramsNote =
        incoming.pricingMode === 'by_gram' && incoming.weightGrams
          ? ` (${incoming.weightGrams} جم)`
          : '';
      notify(`تمت إضافة "${incoming.productNameAr}${gramsNote}" إلى السلة`);
    },
    [notify, persistLocalNow]
  );

  const updateQuantity = useCallback(
    (lineKey: string, quantity: number) => {
      setItems((prev) => {
        const next = prev
          .map((item) => {
            if (item.lineKey !== lineKey) return item;
            const clamped = Math.min(item.maxQuantity, Math.max(0, quantity));
            return { ...item, quantity: clamped };
          })
          .filter((item) => item.quantity > 0);
        persistLocalNow(next);
        return next;
      });
    },
    [persistLocalNow]
  );

  const updateWeightGrams = useCallback(
    (lineKey: string, grams: number) => {
      const clamped = Math.min(50000, Math.max(50, Math.round(grams)));
      setItems((prev) => {
        const next = prev.map((item) =>
          item.lineKey === lineKey ? { ...item, weightGrams: clamped } : item
        );
        persistLocalNow(next);
        return next;
      });
    },
    [persistLocalNow]
  );

  const removeItem = useCallback(
    (lineKey: string) => {
      setItems((prev) => {
        const next = prev.filter((i) => i.lineKey !== lineKey);
        persistLocalNow(next);
        return next;
      });
    },
    [persistLocalNow]
  );

  const updateItemUnitPrice = useCallback(
    (lineKey: string, newPrice: number) => {
      setItems((prev) => {
        const next = prev.map((item) =>
          item.lineKey === lineKey ? { ...item, unitPrice: newPrice } : item
        );
        persistLocalNow(next);
        return next;
      });
    },
    [persistLocalNow]
  );

  const clearCart = useCallback(() => {
    persistLocalNow([]);
    setItems([]);
  }, [persistLocalNow]);

  const totalCount = useMemo(() => items.reduce((acc, i) => acc + i.quantity, 0), [items]);

  const hasCashierPricedItems = useMemo(
    () => items.some((i) => i.pricingMode === 'by_gram' || i.pricingMode === 'cashier_priced'),
    [items]
  );

  const estimatedSubtotal = useMemo(() => {
    let minor = 0;
    for (const item of items) {
      const isDeferred = item.pricingMode === 'by_gram' || item.pricingMode === 'cashier_priced';
      const unitMinor = isDeferred ? 0 : Math.round(item.unitPrice * 100);
      const addonsMinor = item.addons.reduce(
        (sum, a) => sum + Math.round(a.price * 100) * a.quantity,
        0
      );
      minor += (unitMinor + addonsMinor) * item.quantity;
    }
    return minor / 100;
  }, [items]);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      hydrated,
      totalCount,
      estimatedSubtotal,
      hasCashierPricedItems,
      addItem,
      updateQuantity,
      updateWeightGrams,
      removeItem,
      updateItemUnitPrice,
      clearCart,
      notify,
    }),
    [
      items,
      hydrated,
      totalCount,
      estimatedSubtotal,
      hasCashierPricedItems,
      addItem,
      updateQuantity,
      updateWeightGrams,
      removeItem,
      updateItemUnitPrice,
      clearCart,
      notify,
    ]
  );

  return (
    <CartContext.Provider value={value}>
      {children}
      {/* Accessible live toast region */}
      <div
        aria-live="polite"
        className="no-print pointer-events-none fixed inset-x-4 top-4 z-50 flex flex-col items-center gap-2 sm:inset-x-auto sm:left-6 sm:items-start"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto max-w-sm rounded-2xl border px-4 py-3 text-sm font-bold shadow-lg backdrop-blur-md ${
              t.tone === 'error'
                ? 'border-rose-200 bg-rose-50/95 text-rose-900'
                : t.tone === 'info'
                ? 'border-orange-200 bg-white/95 text-brand-ivory'
                : 'border-emerald-200 bg-emerald-50/95 text-emerald-900'
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within CartProvider');
  }
  return ctx;
}
