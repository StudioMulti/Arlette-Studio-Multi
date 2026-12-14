import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useAuth } from "./AuthContext";

/** A buggy in the volunteer's list ("mijn winkelwagen"), with its own rental period. */
export interface CartItem {
  buggyId: number;
  name: string;
  brand: string;
  image?: string;
  pricePerDay: number;
  maxRentalMonths: number;
  startDate: string;  // YYYY-MM-DD
  months: number;
}

/** The customer's details, shared by every item in the cart. */
export interface CartContact {
  contactName: string;
  email: string;
  phone: string;
}

interface CartState {
  items: CartItem[];
  contact: CartContact;
}

interface CartContextValue extends CartState {
  count: number;
  add: (item: CartItem) => void;
  updateItem: (
    buggyId: number,
    patch: Partial<Pick<CartItem, "startDate" | "months" | "pricePerDay" | "maxRentalMonths">>,
  ) => void;
  remove: (buggyId: number) => void;
  setContact: (patch: Partial<CartContact>) => void;
  clear: () => void;
}

const EMPTY: CartState = { items: [], contact: { contactName: "", email: "", phone: "" } };
const storageKey = (userId: number) => `arlette-cart-${userId}`;

function load(userId: number): CartState {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<CartState>;
    return {
      items: Array.isArray(parsed.items) ? parsed.items : [],
      contact: { ...EMPTY.contact, ...parsed.contact },
    };
  } catch {
    return EMPTY;
  }
}

const CartContext = createContext<CartContextValue | null>(null);

/** Cart per logged-in user, kept in localStorage; dropped on logout (it holds customer contact data). */
export function CartProvider({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const userId = user?.id ?? null;
  const [{ owner, ...state }, setFull] = useState<CartState & { owner: number | null }>({ ...EMPTY, owner: null });
  const previousOwner = useRef<number | null>(null);

  // A different user (or none): swap in their cart, during render (derived state).
  if (!loading && owner !== userId) {
    setFull({ ...(userId === null ? EMPTY : load(userId)), owner: userId });
  }

  const setState = useCallback((update: (s: CartState) => CartState) => {
    setFull(({ owner: o, ...s }) => ({ ...update(s), owner: o }));
  }, []);

  // Save the owner's cart; wipe the previous one on logout.
  useEffect(() => {
    if (owner === null) {
      if (previousOwner.current !== null) localStorage.removeItem(storageKey(previousOwner.current));
    } else {
      localStorage.setItem(storageKey(owner), JSON.stringify({ items: state.items, contact: state.contact }));
    }
    previousOwner.current = owner;
  }, [owner, state.items, state.contact]);

  const add = useCallback((item: CartItem) => {
    setState((s) => ({ ...s, items: [...s.items.filter((i) => i.buggyId !== item.buggyId), item] }));
  }, [setState]);

  const updateItem = useCallback<CartContextValue["updateItem"]>((buggyId, patch) => {
    setState((s) => ({ ...s, items: s.items.map((i) => (i.buggyId === buggyId ? { ...i, ...patch } : i)) }));
  }, [setState]);

  const remove = useCallback((buggyId: number) => {
    setState((s) => ({ ...s, items: s.items.filter((i) => i.buggyId !== buggyId) }));
  }, [setState]);

  const setContact = useCallback((patch: Partial<CartContact>) => {
    setState((s) => ({ ...s, contact: { ...s.contact, ...patch } }));
  }, [setState]);

  const clear = useCallback(() => setState(() => EMPTY), [setState]);

  const { items, contact } = state;
  const value = useMemo(
    () => ({ items, contact, count: items.length, add, updateItem, remove, setContact, clear }),
    [items, contact, add, updateItem, remove, setContact, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components -- useCart travels with its provider by convention
export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}
