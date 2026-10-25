'use client';

import { useState, useEffect, useId } from 'react';
import type { OrderHistoryItem } from '../../lib/orders-history-service';
import {
  formatOrderCurrency,
  formatOrderDate,
  formatOrderPaymentMethod,
  formatPaymentStatusLabel,
} from '../../lib/orders-history-service';

export interface OrderThermalTicketModalProps {
  order: OrderHistoryItem | null;
  tenantName?: string;
  isOpen: boolean;
  onClose: () => void;
}

export function OrderThermalTicketModal({
  order,
  tenantName = 'Pizzaria Artesanal',
  isOpen,
  onClose,
}: OrderThermalTicketModalProps) {
  const [paperWidth, setPaperWidth] = useState<'80mm' | '58mm'>('80mm');
  const [copies, setCopies] = useState<1 | 2>(1);

  const titleId = useId();

  // Close on Escape key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !order) return null;

  const is80mm = paperWidth === '80mm';
  const dividerDouble = is80mm ? '='.repeat(42) : '='.repeat(30);
  const dividerSingle = is80mm ? '-'.repeat(42) : '-'.repeat(30);
  const dividerDotted = is80mm ? '. '.repeat(21) : '. '.repeat(15);

  const totalAmount = Number(order.total_amount || 0);
  const deliveryFee = Number(order.delivery_fee || 0);
  const subtotalItems = Math.max(0, totalAmount - deliveryFee);
  const isDelivery = order.deliveryType === 'delivery';

  const handlePrint = () => {
    window.print();
  };

  const renderReceiptContent = (copyLabel?: string) => (
    <div
      className={`mx-auto bg-white text-black p-4 font-mono shadow-xl border border-slate-300 rounded-sm select-text text-left leading-tight ${
        is80mm ? 'w-[320px] text-[12px]' : 'w-[240px] text-[10px]'
      }`}
      style={{
        fontFamily: "'Courier New', Courier, monospace",
      }}
    >
      {/* Pizzeria Identity Header */}
      <div className="text-center font-bold">
        <p className="text-sm font-black tracking-wider uppercase">{tenantName}</p>
        <p className="text-[10px] text-zinc-600 mt-0.5">SISTEMA OPERACIONAL DE PEDIDOS</p>
        {copyLabel && (
          <p className="text-[10px] font-extrabold uppercase mt-1 tracking-widest bg-zinc-200 py-0.5">
            *** {copyLabel} ***
          </p>
        )}
      </div>

      <div className="my-1.5 text-center text-[10px]">{dividerDouble}</div>

      {/* Order Number & Timestamp */}
      <div className="text-center">
        <div className="text-[10px] uppercase text-zinc-600 font-semibold">PEDIDO NÚMERO</div>
        <div className="text-2xl font-black tracking-tight">
          {order.order_number || `#${order.id.slice(0, 5)}`}
        </div>
        <p className="text-[10px] text-zinc-700 mt-0.5">
          Data: {formatOrderDate(order.created_at)}
        </p>
        <div className="mt-1 border border-black py-1 px-1.5 font-black uppercase text-xs">
          {isDelivery ? '>>> ENTREGA EM DOMICÍLIO <<<' : '>>> BALCÃO / RETIRADA <<<'}
        </div>
      </div>

      <div className="my-1.5 text-center text-[10px]">{dividerDouble}</div>

      {/* Customer Information */}
      <div className="space-y-0.5 text-xs">
        <p>
          <span className="font-bold">CLIENTE:</span> {order.customer_name || 'Consumidor'}
        </p>
        {order.customer_phone && (
          <p>
            <span className="font-bold">TEL:</span> {order.customer_phone}
          </p>
        )}

        {isDelivery && order.parsedAddress ? (
          <div className="mt-1 pt-1 border-t border-dashed border-zinc-400">
            <p>
              <span className="font-bold">END:</span> {order.parsedAddress.street},{' '}
              {order.parsedAddress.number}
            </p>
            {order.parsedAddress.complement && (
              <p>
                <span className="font-bold">COMPL:</span> {order.parsedAddress.complement}
              </p>
            )}
            <p>
              <span className="font-bold">BAIRRO:</span>{' '}
              {order.parsedAddress.neighborhood || 'Não informado'}
            </p>
            {order.parsedAddress.city && (
              <p>
                <span className="font-bold">CIDADE:</span> {order.parsedAddress.city}
              </p>
            )}
            {order.parsedAddress.postalCode && (
              <p className="text-[10px] text-zinc-600">CEP: {order.parsedAddress.postalCode}</p>
            )}
          </div>
        ) : (
          !isDelivery && (
            <p className="text-[10px] italic text-zinc-700 mt-0.5">
              * Retirada no balcão pelo cliente
            </p>
          )
        )}

        {order.courier_name && (
          <div className="mt-1 pt-1 border-t border-dashed border-zinc-400 text-[11px]">
            <span className="font-bold">ENTREGADOR:</span> {order.courier_name}{' '}
            {order.courier_vehicle ? `(${order.courier_vehicle})` : ''}
          </div>
        )}
      </div>

      {order.customer_notes && (
        <div className="mt-2 border border-black p-1 text-[11px] bg-zinc-100">
          <p className="font-bold uppercase text-[9px]">OBSERVAÇÃO GERAL DO CLIENTE:</p>
          <p className="font-bold italic mt-0.5">{order.customer_notes}</p>
        </div>
      )}

      <div className="my-1.5 text-center text-[10px]">{dividerDouble}</div>

      {/* Production Items List */}
      <div>
        <div className="text-center font-black uppercase text-[11px] mb-1">
          ITENS DO PEDIDO ({order.items?.length || 0})
        </div>

        <div className="space-y-2">
          {order.items?.map((item, idx) => {
            const flavors = item.flavors || [];

            return (
              <div key={item.id || idx} className="border-b border-dashed border-zinc-300 pb-1.5">
                <div className="flex justify-between items-start font-bold">
                  <div className="flex items-start gap-1">
                    <span>[{item.quantity}x]</span>
                    <span className="uppercase">
                      {item.productName}{' '}
                      {item.sizeName
                        ? `(${item.sizeName.toUpperCase()}${item.slices ? ` - ${item.slices}F` : ''})`
                        : ''}
                    </span>
                  </div>
                  <span className="shrink-0 ml-1">
                    {formatOrderCurrency(item.subtotal || item.quantity * item.unitPrice)}
                  </span>
                </div>

                {flavors.length > 0 && (
                  <div className="mt-0.5 pl-3 font-semibold text-[11px]">
                    {flavors.map((flavor, fIdx) => (
                      <div key={fIdx}>
                        • {flavors.length > 1 ? `1/${flavors.length} ` : ''}
                        {flavor.toUpperCase()}
                      </div>
                    ))}
                  </div>
                )}

                {item.crustName && (
                  <div className="pl-3 text-[10px]">
                    BORDA: <span className="font-bold uppercase">{item.crustName}</span>
                  </div>
                )}

                {item.notes && (
                  <div className="mt-1 border border-black p-0.5 text-[10px] font-black uppercase text-center bg-zinc-200">
                    *** OBS: {item.notes} ***
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="my-1.5 text-center text-[10px]">{dividerSingle}</div>

      {/* Financial Summary */}
      <div className="space-y-0.5 text-xs">
        <div className="flex justify-between">
          <span>SUBTOTAL:</span>
          <span>{formatOrderCurrency(subtotalItems)}</span>
        </div>
        <div className="flex justify-between">
          <span>TAXA DE ENTREGA:</span>
          <span>{deliveryFee > 0 ? formatOrderCurrency(deliveryFee) : 'GRÁTIS'}</span>
        </div>
        <div className="flex justify-between font-black text-sm border-t border-black pt-1 mt-1">
          <span>TOTAL A PAGAR:</span>
          <span>{formatOrderCurrency(totalAmount)}</span>
        </div>

        <div className="mt-1 pt-1 border-t border-dashed border-zinc-300 text-[11px]">
          <div className="flex justify-between">
            <span className="font-bold">FORMA DE PAGAMENTO:</span>
            <span className="font-bold uppercase">
              {formatOrderPaymentMethod(order.payment_method)}
            </span>
          </div>
          <div className="flex justify-between text-[10px] text-zinc-600">
            <span>STATUS PAGAMENTO:</span>
            <span className="uppercase font-semibold">
              {formatPaymentStatusLabel(order.payment_status)}
            </span>
          </div>
        </div>
      </div>

      <div className="my-2 text-center text-[10px]">{dividerDotted}</div>

      {/* Footer Cut Mark */}
      <div className="text-center text-[9px] font-black uppercase tracking-widest text-zinc-700">
        === CORTE AQUI ===
      </div>
    </div>
  );

  return (
    <>
      {/* Thermal Print Injected Style (Applies solely during window.print) */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @media print {
              @page {
                margin: 0;
                size: ${is80mm ? '80mm auto' : '58mm auto'};
              }
              body {
                background: #ffffff !important;
                color: #000000 !important;
                margin: 0 !important;
                padding: 0 !important;
              }
              body * {
                visibility: hidden !important;
              }
              #thermal-ticket-print-root,
              #thermal-ticket-print-root * {
                visibility: visible !important;
              }
              #thermal-ticket-print-root {
                position: absolute !important;
                left: 0 !important;
                top: 0 !important;
                width: 100% !important;
                padding: 2mm !important;
                margin: 0 !important;
                background: #ffffff !important;
                color: #000000 !important;
                font-family: 'Courier New', Courier, monospace !important;
              }
            }
          `,
        }}
      />

      {/* Screen Modal Overlay (Hidden when printing) */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-5 backdrop-blur-sm print:hidden animate-fadeIn"
      >
        <div className="relative flex max-h-[94vh] w-full max-w-xl flex-col rounded-3xl border border-slate-800 bg-slate-950 shadow-2xl overflow-hidden ring-1 ring-orange-500/20">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/80 px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-600 to-orange-500 text-white shadow-lg shadow-orange-950/40 text-xl">
                🖨️
              </div>
              <div>
                <h2 id={titleId} className="text-lg font-black text-white tracking-tight">
                  Comanda Térmica • Pedido {order.order_number || `#${order.id.slice(0, 5)}`}
                </h2>
                <p className="text-xs text-slate-400">
                  Formatação padronizada para impressoras térmicas (EPSON, Daruma, Bematech)
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
              title="Fechar (ESC)"
            >
              <svg
                className="h-5 w-5"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>

          {/* Paper Width & Copies Controls Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 bg-slate-900/40 px-6 py-2.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-300">Largura da Bobina:</span>
              <div className="flex rounded-xl bg-slate-900 border border-slate-800 p-0.5">
                <button
                  type="button"
                  onClick={() => setPaperWidth('80mm')}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-all ${
                    is80mm
                      ? 'bg-gradient-to-r from-orange-500 to-amber-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  80mm (Padrão)
                </button>
                <button
                  type="button"
                  onClick={() => setPaperWidth('58mm')}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-all ${
                    !is80mm
                      ? 'bg-gradient-to-r from-orange-500 to-amber-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  58mm (Compacto)
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-300">Vias:</span>
              <div className="flex rounded-xl bg-slate-900 border border-slate-800 p-0.5">
                <button
                  type="button"
                  onClick={() => setCopies(1)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-all ${
                    copies === 1
                      ? 'bg-slate-700 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  1 Via (Cozinha)
                </button>
                <button
                  type="button"
                  onClick={() => setCopies(2)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-all ${
                    copies === 2
                      ? 'bg-slate-700 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  2 Vias (+ Expedição)
                </button>
              </div>
            </div>
          </div>

          {/* Interactive Screen Preview Container */}
          <div className="flex-1 overflow-y-auto p-6 bg-slate-900/50 flex flex-col items-center gap-6 scrollbar-thin scrollbar-thumb-slate-800">
            {renderReceiptContent(copies === 2 ? '1ª VIA - COZINHA & FORNO' : undefined)}
            {copies === 2 && renderReceiptContent('2ª VIA - EXPEDIÇÃO & MOTOBOY')}
          </div>

          {/* Footer Controls */}
          <div className="flex items-center justify-between border-t border-slate-800 bg-slate-950/90 px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
            >
              Fechar (ESC)
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-600 px-5 py-2.5 text-xs font-black text-white shadow-lg shadow-orange-950/50 hover:from-orange-600 hover:to-amber-700 active:scale-95 transition-all"
            >
              <svg
                className="h-4 w-4"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
                />
              </svg>
              <span>Imprimir Comanda Térmica</span>
            </button>
          </div>
        </div>
      </div>

      {/* Hidden element for thermal printer output (Active only during print) */}
      <div id="thermal-ticket-print-root" className="hidden print:block">
        {renderReceiptContent(copies === 2 ? '1ª VIA - COZINHA & FORNO' : undefined)}
        {copies === 2 && (
          <div className="pt-6">{renderReceiptContent('2ª VIA - EXPEDIÇÃO & MOTOBOY')}</div>
        )}
      </div>
    </>
  );
}
