'use client';

import type { PdvOrderItem } from '../../lib/pdv-service';

export interface PdvReceiptData {
  orderNumber: string;
  tenantName: string;
  orderType: 'balcao' | 'delivery' | 'retirada';
  customerName: string;
  customerPhone: string;
  address?: {
    street: string;
    number: string;
    complement?: string;
    neighborhood: string;
    city: string;
  };
  items: PdvOrderItem[];
  subtotal: number;
  deliveryFee: number;
  discount: number;
  totalAmount: number;
  paymentMethod: string;
  amountReceived?: number;
  changeAmount?: number;
  posMachine?: string;
  notes?: string;
  createdAt: string;
}

interface PdvThermalReceiptProps {
  data: PdvReceiptData;
  onClose: () => void;
  onNewOrder: () => void;
}

export function PdvThermalReceipt({ data, onClose, onNewOrder }: PdvThermalReceiptProps) {
  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  const formattedDate = new Date(data.createdAt).toLocaleString('pt-BR');

  const paymentLabels: Record<string, string> = {
    dinheiro: 'DINHEIRO (ESPÉCIE)',
    debito: `CARTÃO DÉBITO MAQUININHA ${data.posMachine ? `(${data.posMachine})` : ''}`,
    credito: `CARTÃO CRÉDITO MAQUININHA ${data.posMachine ? `(${data.posMachine})` : ''}`,
    pix: 'PIX BALCÃO (INSTANTÂNEO)',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl p-6 text-white animate-in fade-in zoom-in-95 duration-150">
        {/* Header Actions */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800 print:hidden">
          <div className="flex items-center gap-2">
            <span className="text-xl">🖨️</span>
            <div>
              <h3 className="text-sm font-bold text-white">Comprovante de Balcão (80mm)</h3>
              <p className="text-[11px] text-slate-400">
                Pedido {data.orderNumber} - Lançado com Sucesso
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white rounded-lg p-1 transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Paper Container - styled like thermal receipt paper */}
        <div
          id="thermal-ticket-print-mount"
          className="my-4 bg-white text-black p-4 rounded-xl shadow-inner font-mono text-xs select-text border border-slate-300 max-h-[60vh] overflow-y-auto"
        >
          {/* Header */}
          <div className="text-center border-b border-dashed border-gray-400 pb-2 mb-2">
            <h2 className="text-sm font-black tracking-tight uppercase">{data.tenantName}</h2>
            <p className="text-[10px] text-gray-700">CONTROLE INTERNO OPERACIONAL</p>
            <p className="text-[10px] text-gray-600">{formattedDate}</p>
            <div className="my-1.5 py-1 bg-black text-white text-center font-black text-base rounded">
              PEDIDO {data.orderNumber}
            </div>
            <span className="inline-block border border-black px-2 py-0.5 text-[10px] font-bold uppercase rounded">
              {data.orderType === 'balcao'
                ? 'CONSUMO / RETIRADA NO BALCÃO'
                : data.orderType === 'delivery'
                  ? 'ENTREGA EM DOMICÍLIO'
                  : 'RETIRADA RÁPIDA'}
            </span>
          </div>

          {/* Customer info */}
          <div className="border-b border-dashed border-gray-400 pb-2 mb-2 text-[11px]">
            <p className="font-bold">CLIENTE: {data.customerName}</p>
            <p>TEL: {data.customerPhone}</p>
            {data.address && data.orderType === 'delivery' && (
              <p className="text-[10px] mt-0.5">
                END: {data.address.street}, {data.address.number}{' '}
                {data.address.complement ? `- ${data.address.complement}` : ''} (
                {data.address.neighborhood})
              </p>
            )}
            {data.notes && (
              <p className="mt-1 font-bold bg-gray-100 p-1 rounded border border-gray-300 text-[10px]">
                OBS: {data.notes}
              </p>
            )}
          </div>

          {/* Items Table */}
          <div className="border-b border-dashed border-gray-400 pb-2 mb-2">
            <div className="flex justify-between font-bold text-[10px] text-gray-600 pb-1 mb-1 border-b border-gray-200">
              <span>QTD ITEM</span>
              <span>TOTAL (R$)</span>
            </div>
            {data.items.map((item, idx) => (
              <div key={idx} className="mb-1.5">
                <div className="flex justify-between font-bold">
                  <span>
                    {item.quantity}x {item.productName}
                  </span>
                  <span>R$ {item.subtotal.toFixed(2).replace('.', ',')}</span>
                </div>
                {item.flavors && item.flavors.length > 0 && (
                  <p className="text-[10px] text-gray-700 pl-3">
                    Sabores: {item.flavors.join(' / ')}
                  </p>
                )}
                {item.crustName && (
                  <p className="text-[10px] text-gray-700 pl-3">Borda: {item.crustName}</p>
                )}
                {item.notes && (
                  <p className="text-[10px] font-semibold text-red-700 pl-3">* {item.notes}</p>
                )}
              </div>
            ))}
          </div>

          {/* Financial Totals */}
          <div className="border-b border-dashed border-gray-400 pb-2 mb-2 text-[11px] space-y-0.5">
            <div className="flex justify-between">
              <span>Subtotal:</span>
              <span>R$ {data.subtotal.toFixed(2).replace('.', ',')}</span>
            </div>
            {data.deliveryFee > 0 && (
              <div className="flex justify-between">
                <span>Taxa Entrega:</span>
                <span>R$ {data.deliveryFee.toFixed(2).replace('.', ',')}</span>
              </div>
            )}
            {data.discount > 0 && (
              <div className="flex justify-between text-green-700 font-bold">
                <span>Desconto Especial:</span>
                <span>- R$ {data.discount.toFixed(2).replace('.', ',')}</span>
              </div>
            )}
            <div className="flex justify-between font-black text-sm pt-1 border-t border-gray-300">
              <span>TOTAL PAGO:</span>
              <span>R$ {data.totalAmount.toFixed(2).replace('.', ',')}</span>
            </div>
          </div>

          {/* Payment Method */}
          <div className="text-[11px] pb-1">
            <p className="font-bold">
              PAGAMENTO: {paymentLabels[data.paymentMethod] || data.paymentMethod.toUpperCase()}
            </p>
            {data.paymentMethod === 'dinheiro' && data.amountReceived && (
              <div className="mt-1 bg-gray-100 p-1.5 rounded font-bold text-[10px]">
                <div className="flex justify-between">
                  <span>VALOR RECEBIDO:</span>
                  <span>R$ {data.amountReceived.toFixed(2).replace('.', ',')}</span>
                </div>
                <div className="flex justify-between text-emerald-800 text-xs mt-0.5 font-black">
                  <span>TROCO A DEVOLVER:</span>
                  <span>R$ {(data.changeAmount || 0).toFixed(2).replace('.', ',')}</span>
                </div>
              </div>
            )}
          </div>

          {/* Footer barcode/sign */}
          <div className="text-center pt-2 mt-2 border-t border-dashed border-gray-400 text-[9px] text-gray-500">
            <p>Obrigado pela preferência!</p>
            <p className="font-mono mt-0.5">*** VIA DO CLIENTE / BALCÃO ***</p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 pt-2 border-t border-slate-800 print:hidden">
          <button
            onClick={handlePrint}
            className="flex-1 flex items-center justify-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-white font-bold py-2.5 rounded-xl text-xs transition-colors border border-slate-700"
          >
            <span className="material-symbols-outlined text-[17px]">print</span>
            Imprimir Cupom
          </button>

          <button
            onClick={onNewOrder}
            className="flex-1 flex items-center justify-center gap-1.5 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-bold py-2.5 rounded-xl text-xs transition-all shadow-md shadow-emerald-950/40"
          >
            <span className="material-symbols-outlined text-[17px]">add_circle</span>
            Novo Pedido (Enter)
          </button>
        </div>
      </div>
    </div>
  );
}
