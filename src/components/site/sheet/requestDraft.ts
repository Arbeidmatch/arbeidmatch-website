import type { Benefit, TradeKey } from "@/lib/pay-conditions";

/**
 * A recruitment request the firm's assistant drafted (ORDER 1334), in the
 * answers of the request sheet. It holds no contact details and no
 * confirmation: the person who sends it gives both.
 */
export type RequestDraft = {
  trade: TradeKey | "";
  roles: string[];
  otherRole: string;
  roleCounts: Record<string, number>;
  when: string;
  date: string;
  county: string;
  town: string;
  payFrom: string;
  payTo: string;
  benefits: Benefit[];
  language: string;
  description: string;
};

export type OpenedDraft = {
  number: string;
  content: RequestDraft;
  company: { name: string; orgNumber: string; industryCode?: string };
};

export const DRAFT_NUMBER = /^FO-\d{6}$/;
