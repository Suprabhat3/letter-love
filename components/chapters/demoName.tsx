"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

// The name the visitor types in chapter 2 ("Dear ___,"), carried down the
// page: chapter 3's opening scene spells it. One small piece of shared state,
// so the chapters feel like one letter rather than separate demos.

export const DEFAULT_DEMO_NAME = "Aarohi";
/** Who the demo letters are from. */
export const DEMO_FROM = "Kabir";

type NameState = readonly [string, (name: string) => void];

const NameContext = createContext<NameState | null>(null);

export function DemoNameProvider({ children }: { children: ReactNode }) {
  const state = useState(DEFAULT_DEMO_NAME);
  return <NameContext value={state}>{children}</NameContext>;
}

/** The shared demo name. Outside the provider, each caller keeps its own. */
export function useDemoName(): NameState {
  const shared = useContext(NameContext);
  const own = useState(DEFAULT_DEMO_NAME);
  return shared ?? own;
}
