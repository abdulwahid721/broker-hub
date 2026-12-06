"use client";

import { useState } from "react";
import { Printer, X, CheckCircle2 } from "lucide-react";
import { formatCurrency, formatShortDate } from "@/lib/format";
import type { BrokerTransaction } from "@/lib/types";

interface ReceiptModalProps {
  transaction: BrokerTransaction;
  canRecordPayment: boolean;
  onClose: () => void;
  onUpdated: (tx: BrokerTransaction) => void;
}

export function ReceiptModal({
  transaction,
  canRecordPayment,
  onClose,
  onUpdated,
}: ReceiptModalProps) {
  const [paidInput, setPaidInput] = useState(String(transaction.commissionAmount));
  const [saving, setSaving] = useState(false);

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/operations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity: "transaction",
          id: transaction.id,
          payload: { paidAmount: Number(paidInput) },
        }),
      });
      if (res.ok) {
        const data = await res.json();
        onUpdated(data.transaction);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Official Broker Receipt
            </span>
            <h2 className="text-lg font-bold text-slate-900">
              {transaction.receiptNumber}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="space-y-4 px-6 py-5 text-xs">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="font-semibold text-slate-900 text-sm">
              {transaction.title}
            </div>
            <p className="mt-1 text-slate-600">{transaction.agreementSummary}</p>
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-200 pt-3">
              <div>
                <span className="text-slate-400">Provider (Employer / Owner)</span>
                <div className="font-semibold text-slate-900">
                  {transaction.providerName}
                </div>
              </div>
              <div>
                <span className="text-slate-400">Client (Joiner / Buyer)</span>
                <div className="font-semibold text-slate-900">
                  {transaction.seekerName}
                </div>
              </div>
              <div>
                <span className="text-slate-400">Assigned Broker</span>
                <div className="font-semibold text-slate-900">
                  {transaction.brokerName}
                </div>
              </div>
              <div>
                <span className="text-slate-400">Issued Date</span>
                <div className="font-semibold text-slate-900">
                  {formatShortDate(transaction.createdAt)}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 p-4 sm:grid-cols-4">
            <div>
              <div className="text-slate-400">Gross Value</div>
              <div className="text-sm font-bold text-slate-900">
                {formatCurrency(transaction.grossAmount)}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Fee Rate</div>
              <div className="text-sm font-bold text-slate-900">
                {transaction.feePercent}%
              </div>
            </div>
            <div>
              <div className="text-slate-400">Commission</div>
              <div className="text-sm font-bold text-emerald-700">
                {formatCurrency(transaction.commissionAmount)}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Paid So Far</div>
              <div className="text-sm font-bold text-slate-900">
                {formatCurrency(transaction.paidAmount)}{" "}
                <span className="uppercase text-[10px] text-slate-500">
                  ({transaction.paymentStatus})
                </span>
              </div>
            </div>
          </div>

          {canRecordPayment && transaction.paymentStatus !== "paid" && (
            <form
              onSubmit={handleRecordPayment}
              className="flex items-end gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5"
            >
              <div className="flex-1">
                <label className="mb-1 block font-semibold text-emerald-900">
                  Record Commission Payment (USD)
                </label>
                <input
                  type="number"
                  min={1}
                  value={paidInput}
                  onChange={(e) => setPaidInput(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-sm outline-none focus:border-emerald-700"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {saving ? "Recording..." : "Mark Paid"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
