'use client';

import { useState } from 'react';
import type { KdsOrder } from '../../lib/kds-types';
import { formatFlavorsDivision } from '../../lib/kds-service';

interface ThermalTicketModalProps {
  order: KdsOrder | null;
  tenantName: string;
  isOpen: boolean;
  onClose: () => void;
}

export function ThermalTicketModal({
  order,
  tenantName,
  isOpen,
  onClose,
}: ThermalTicketModalProps) {
  const [paperWidth, setPaperWidth] = useState<'80mm' | '58mm'>('80mm');

  if (!isOpen || !order) return null;

  const handlePrint = () => {
    window.print();
  };

  const is80mm = paperWidth === '80mm';
  const dividerChar = is80mm ? '='.repeat(42) : '='.repeat(30);
  const dashedChar = is80mm ? '-'.repeat(42) : '-'.repeat(30);

  const formattedDate = new Date(order.createdAt).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm print:p-0 print:bg-white print:backdrop-blur-none">
      {/* Modal Dialog for Screen Display (Hidden on Print) */}
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl print:hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/20 text-orange-400 text-xl">
              🖨️
            </span>
            <div>
              <h2 className="text-lg font-bold text-white">Comanda de Cozinha & Expedição</h2>
              <p className="text-xs text-slate-400">
                Formatação térmica ESC/POS para pedido {order.orderNumber}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Paper Format Selector */}
        <div className="flex items-center justify-between bg-slate-950/60 px-6 py-3 border-b border-slate-800">
          <span className="text-xs font-semibold text-slate-300">Largura da Bobina Térmica:</span>
          <div className="flex rounded-lg bg-slate-800 p-1">
            <button
              onClick={() => setPaperWidth('80mm')}
              className={`rounded-md px-3 py-1 text-xs font-bold transition-all ${
                is80mm ? 'bg-orange-500 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              80mm (Padrão)
            </button>
            <button
              onClick={() => setPaperWidth('58mm')}
              className={`rounded-md px-3 py-1 text-xs font-bold transition-all ${
                !is80mm ? 'bg-orange-500 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              58mm (Compacto)
            </button>
          </div>
        </div>

        {/* Live Visual Ticket Preview */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-950/40 flex justify-center">
          <div
            className={`bg-white text-black p-4 font-mono shadow-md border border-slate-300 rounded-sm text-left select-text ${
              is80mm ? 'w-[320px] text-[13px] leading-tight' : 'w-[240px] text-[11px] leading-snug'
            }`}
          >
            {/* Header Receipt */}
            <div className="text-center font-bold">
              <p className="text-sm font-extrabold tracking-wider">{tenantName.toUpperCase()}</p>
              <p className="text-xs font-normal text-slate-600 mt-0.5">
                SISTEMA KDS • CONTROLE DE COZINHA
              </p>
              <div className="my-2 border-y border-dashed border-black py-1">
                <span className="text-2xl font-black">{order.orderNumber}</span>
              </div>
              <p className="text-xs">Data/Hora: {formattedDate}</p>
              <p className="text-xs font-bold uppercase mt-1">
                {order.deliveryType === 'delivery'
                  ? '>>> ENTREGA EM DOMICÍLIO <<<'
                  : '>>> BALCÃO / RETIRADA <<<'}
              </p>
            </div>

            <div className="my-2 text-[11px] font-mono leading-tight">{dividerChar}</div>

            {/* Customer Details */}
            <div className="space-y-0.5 text-xs">
              <p>
                <strong>Cliente:</strong> {order.customerName || 'Não Informado'}
              </p>
              {order.customerPhone && (
                <p>
                  <strong>Tel:</strong> {order.customerPhone}
                </p>
              )}
              {order.deliveryAddress ? (
                <div>
                  <p>
                    <strong>Endereço:</strong> {order.deliveryAddress.street},{' '}
                    {order.deliveryAddress.number}
                  </p>
                  {order.deliveryAddress.complement && (
                    <p>
                      <strong>Compl:</strong> {order.deliveryAddress.complement}
                    </p>
                  )}
                  <p>
                    <strong>Bairro:</strong> {order.deliveryAddress.neighborhood}
                  </p>
                  {order.deliveryAddress.city && (
                    <p>
                      <strong>Cidade:</strong> {order.deliveryAddress.city}
                    </p>
                  )}
                </div>
              ) : (
                <p className="italic text-slate-700">Retirada física no balcão da pizzaria</p>
              )}
            </div>

            <div className="my-2 text-[11px] font-mono leading-tight">{dividerChar}</div>

            {/* Items Section */}
            <div>
              <p className="font-extrabold uppercase tracking-wide text-xs mb-1.5 text-center">
                ITENS PARA PRODUÇÃO
              </p>
              <div className="space-y-3">
                {order.items.map((item, idx) => (
                  <div key={item.id || idx} className="border-b border-dashed border-gray-400 pb-2">
                    <div className="flex items-start gap-1 font-bold">
                      <span className="bg-black text-white px-1 text-xs">[{item.quantity}x]</span>
                      <span>
                        {item.productName.toUpperCase()}{' '}
                        {item.sizeName
                          ? `(${item.sizeName.toUpperCase()}${item.slices ? ` - ${item.slices}F` : ''})`
                          : ''}
                      </span>
                    </div>

                    {/* Flavors breakdown */}
                    {item.flavors && item.flavors.length > 0 && (
                      <div className="mt-1 pl-4 font-semibold text-xs text-slate-800">
                        {formatFlavorsDivision(item)}
                      </div>
                    )}

                    {/* Crust */}
                    {item.crustName && (
                      <div className="mt-0.5 pl-4 text-xs font-normal">
                        Borda: <strong>{item.crustName}</strong>
                      </div>
                    )}

                    {/* Item Notes in bold alert */}
                    {item.notes && (
                      <div className="mt-1.5 bg-yellow-200 border-2 border-black p-1 text-xs font-black uppercase text-center">
                        *** OBS: {item.notes} ***
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Customer/Order General Notes */}
            {order.customerNotes && (
              <div className="mt-2 border border-black p-1.5 bg-gray-100 text-xs">
                <p className="font-bold uppercase text-[10px]">Observação do Pedido:</p>
                <p className="font-semibold italic mt-0.5">{order.customerNotes}</p>
              </div>
            )}

            <div className="my-2 text-[11px] font-mono leading-tight">{dashedChar}</div>

            {/* Cut line footer */}
            <div className="text-center text-[10px] text-gray-500 font-bold uppercase tracking-wider py-1">
              [ CORTE AQUI • ESC/POS TICKET ]
            </div>
          </div>
        </div>

        {/* Modal Actions */}
        <div className="flex items-center justify-between border-t border-slate-800 px-6 py-4 bg-slate-900/90">
          <span className="text-xs text-slate-400">
            Formato: <strong>{paperWidth}</strong> ESC/POS
          </span>
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-700 transition-colors"
            >
              Cancelar
            </button>
            <button
              onClick={handlePrint}
              className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-600 px-6 py-2.5 text-sm font-bold text-white shadow-lg shadow-orange-500/25 hover:from-orange-600 hover:to-amber-700 active:scale-95 transition-all"
            >
              <span>🖨️</span>
              <span>Imprimir Comanda</span>
            </button>
          </div>
        </div>
      </div>

      {/* =========================================================================
          PRINT ONLY AREA (Rendered exclusively during browser window.print())
          Enforces 80mm / 58mm ESC/POS styling, pure monochrome, hidden browser chrome
         ========================================================================= */}
      <div
        id="thermal-ticket-print-mount"
        className={`hidden print:block print:bg-white print:text-black print:p-2 print:font-mono print:text-left ${
          is80mm
            ? 'print:w-[76mm] print:text-[12px] print:leading-tight'
            : 'print:w-[54mm] print:text-[10px] print:leading-snug'
        }`}
      >
        <div className="text-center font-bold">
          <p className="text-sm font-extrabold tracking-wider">{tenantName.toUpperCase()}</p>
          <p className="text-[10px] font-normal mt-0.5">SISTEMA KDS • CONTROLE DE COZINHA</p>
          <div className="my-1 border-y border-dashed border-black py-1">
            <span className="text-3xl font-black">{order.orderNumber}</span>
          </div>
          <p className="text-xs">Data: {formattedDate}</p>
          <p className="text-xs font-bold uppercase mt-1">
            {order.deliveryType === 'delivery'
              ? '>>> ENTREGA EM DOMICÍLIO <<<'
              : '>>> BALCÃO / RETIRADA <<<'}
          </p>
        </div>

        <div className="my-1 text-[10px]">{dividerChar}</div>

        <div className="space-y-0.5 text-xs">
          <p>
            <strong>Cliente:</strong> {order.customerName || 'Não Informado'}
          </p>
          {order.customerPhone && (
            <p>
              <strong>Tel:</strong> {order.customerPhone}
            </p>
          )}
          {order.deliveryAddress ? (
            <div>
              <p>
                <strong>End:</strong> {order.deliveryAddress.street}, {order.deliveryAddress.number}
              </p>
              {order.deliveryAddress.complement && (
                <p>
                  <strong>Compl:</strong> {order.deliveryAddress.complement}
                </p>
              )}
              <p>
                <strong>Bairro:</strong> {order.deliveryAddress.neighborhood}
              </p>
            </div>
          ) : (
            <p className="italic">Retirada física no balcão</p>
          )}
        </div>

        <div className="my-1 text-[10px]">{dividerChar}</div>

        <div>
          <p className="font-extrabold uppercase text-xs mb-1 text-center">ITENS PARA PRODUÇÃO</p>
          <div className="space-y-2">
            {order.items.map((item, idx) => (
              <div key={item.id || idx} className="border-b border-dashed border-black pb-1.5">
                <div className="flex items-start gap-1 font-bold">
                  <span>[{item.quantity}x]</span>
                  <span>
                    {item.productName.toUpperCase()}{' '}
                    {item.sizeName
                      ? `(${item.sizeName.toUpperCase()}${item.slices ? ` - ${item.slices}F` : ''})`
                      : ''}
                  </span>
                </div>

                {item.flavors && item.flavors.length > 0 && (
                  <div className="mt-0.5 pl-3 font-semibold text-xs">
                    {formatFlavorsDivision(item)}
                  </div>
                )}

                {item.crustName && (
                  <div className="pl-3 text-xs">
                    Borda: <strong>{item.crustName}</strong>
                  </div>
                )}

                {item.notes && (
                  <div className="mt-1 border border-black p-0.5 text-xs font-black uppercase text-center bg-gray-100">
                    *** OBS: {item.notes} ***
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {order.customerNotes && (
          <div className="mt-2 border border-black p-1 text-xs">
            <p className="font-bold uppercase text-[9px]">OBSERVAÇÃO DO PEDIDO:</p>
            <p className="italic font-semibold">{order.customerNotes}</p>
          </div>
        )}

        <div className="my-2 text-[10px]">{dashedChar}</div>
        <div className="text-center text-[9px] font-bold uppercase tracking-widest">
          === CORTE AQUI ===
        </div>
      </div>
    </div>
  );
}
