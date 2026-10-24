export interface NfeProductItem {
  itemIndex: number;
  code: string;
  description: string;
  commercialUnit: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  suggestedKey: string | null;
  suggestedName: string | null;
  suggestedUnit: 'kg' | 'litros' | 'unidades' | null;
  confidence: 'HIGH' | 'MEDIUM' | 'NONE';
}

export interface ParsedNfeData {
  nfeKey: string;
  invoiceNumber: string;
  issuedAt: string;
  supplierName: string;
  supplierCnpj: string;
  totalAmount: number;
  items: NfeProductItem[];
  rawXmlLength: number;
}

/**
 * Normaliza strings removendo acentos e convertendo para minúsculas
 */
function cleanText(str: string): string {
  return (str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Inteligência de correspondência automática de produtos da NF-e para os insumos BOM da pizzaria
 */
export function matchProductToInventory(
  description: string,
  commercialUnit: string,
): {
  key: string | null;
  name: string | null;
  unit: 'kg' | 'litros' | 'unidades' | null;
  confidence: 'HIGH' | 'MEDIUM' | 'NONE';
} {
  const text = cleanText(description);
  const u = cleanText(commercialUnit);

  // 1. Queijo Muçarela
  if (
    text.includes('mussarela') ||
    text.includes('mucarela') ||
    text.includes('mozzarella') ||
    (text.includes('queijo') &&
      (text.includes('peca') || text.includes('barra') || text.includes('fatiad')))
  ) {
    return {
      key: 'cheese',
      name: 'Queijo Muçarela',
      unit: 'kg',
      confidence: 'HIGH',
    };
  }

  // 2. Farinha de Trigo
  if (text.includes('farinha') || text.includes('farina') || text.includes('trigo')) {
    return {
      key: 'flour',
      name: 'Farinha de Trigo Especial',
      unit: 'kg',
      confidence: 'HIGH',
    };
  }

  // 3. Caixas de Pizza
  if (
    text.includes('caixa') &&
    (text.includes('pizza') ||
      text.includes('oitavad') ||
      text.includes('papelao') ||
      text.includes('35'))
  ) {
    return {
      key: 'boxes_total',
      name: 'Caixas de Pizza (Geral)',
      unit: 'unidades',
      confidence: 'HIGH',
    };
  }

  // 4. Molho de Tomate
  if (
    text.includes('molho') ||
    text.includes('pelati') ||
    text.includes('passata') ||
    (text.includes('tomate') &&
      (text.includes('polpa') || text.includes('extrato') || text.includes('refogad')))
  ) {
    return {
      key: 'sauce',
      name: 'Molho de Tomate Artesanal',
      unit: 'litros',
      confidence: 'HIGH',
    };
  }

  // 5. Calabresa
  if (text.includes('calabresa') || text.includes('calabreza')) {
    return {
      key: 'calabresa',
      name: 'Calabresa Fatiada',
      unit: 'kg',
      confidence: 'HIGH',
    };
  }

  // 6. Bacon
  if (text.includes('bacon') || text.includes('barriga suina')) {
    return {
      key: 'bacon',
      name: 'Bacon em Cubos',
      unit: 'kg',
      confidence: 'HIGH',
    };
  }

  // 7. Catupiry / Requeijão
  if (text.includes('catupiry') || text.includes('requeijao') || text.includes('requeijão')) {
    return {
      key: 'catupiry',
      name: 'Requeijão Catupiry',
      unit: 'kg',
      confidence: 'HIGH',
    };
  }

  // 8. Frango Desfiado
  if (text.includes('frango') || text.includes('peito desfiado')) {
    return {
      key: 'frango',
      name: 'Frango Desfiado',
      unit: 'kg',
      confidence: 'HIGH',
    };
  }

  // 9. Verificação secundária por unidade (Fallback leve)
  if (text.includes('caixa') || u === 'cx' || u === 'un') {
    return {
      key: 'boxes_total',
      name: 'Caixas de Pizza (Geral)',
      unit: 'unidades',
      confidence: 'MEDIUM',
    };
  }

  return { key: null, name: null, unit: null, confidence: 'NONE' };
}

/**
 * Extrai o texto contido entre tags XML simples sem necessidade de expressões regulares dinâmicas
 */
function extractTag(xml: string, tag: string): string {
  const openStart = xml.indexOf(`<${tag}`);
  if (openStart === -1) return '';
  const openEnd = xml.indexOf('>', openStart);
  if (openEnd === -1) return '';
  const closeStart = xml.indexOf(`</${tag}>`, openEnd);
  if (closeStart === -1) return '';
  return xml.slice(openEnd + 1, closeStart).trim();
}

/**
 * Realiza o parsing de um arquivo XML de NF-e (Modelo 55 ou 65 SEFAZ)
 */
export function parseNfeXml(xmlString: string): ParsedNfeData {
  const cleanXml = xmlString.replace(/\r?\n|\r/g, ' ');

  // 1. Extração da Chave de Acesso (44 dígitos numéricos)
  let nfeKey = '';
  const idMatch = cleanXml.match(/Id=["']NFe(\d{44})["']/i);
  if (idMatch && idMatch[1]) {
    nfeKey = idMatch[1];
  } else {
    const chMatch = cleanXml.match(/<chNFe>(\d{44})<\/chNFe>/i);
    if (chMatch && chMatch[1]) {
      nfeKey = chMatch[1];
    } else {
      const any44 = cleanXml.match(/\b\d{44}\b/);
      if (any44) {
        nfeKey = any44[0];
      }
    }
  }

  if (!nfeKey) {
    throw new Error('Chave de acesso da NF-e (44 dígitos) não foi encontrada no XML.');
  }

  // 2. Dados de Identificação da Nota
  const ideBlock = extractTag(cleanXml, 'ide');
  const invoiceNumber = extractTag(ideBlock, 'nNF') || '0000';
  const issuedAtRaw = extractTag(ideBlock, 'dhEmi') || extractTag(ideBlock, 'dEmi') || '';

  // 3. Dados do Fornecedor / Emitente
  const emitBlock = extractTag(cleanXml, 'emit');
  const supplierName =
    extractTag(emitBlock, 'xNome') || extractTag(emitBlock, 'xFant') || 'Fornecedor Desconhecido';
  const supplierCnpj = extractTag(emitBlock, 'CNPJ') || '';

  // 4. Valor Total da Nota
  const totalBlock = extractTag(cleanXml, 'total');
  const icmsTotBlock = extractTag(totalBlock, 'ICMSTot');
  const totalAmount = parseFloat(extractTag(icmsTotBlock, 'vNF') || '0.00');

  // 5. Itens da Nota (<det nItem="...">)
  const detRegex = /<det\b[^>]*>([\s\S]*?)<\/det>/gi;
  const items: NfeProductItem[] = [];
  let itemMatch: RegExpExecArray | null;
  let itemCounter = 1;

  while ((itemMatch = detRegex.exec(cleanXml)) !== null) {
    const detContent = itemMatch[1] || '';
    const prodBlock = extractTag(detContent, 'prod');

    if (!prodBlock) continue;

    const code = extractTag(prodBlock, 'cProd') || `ITEM-${itemCounter}`;
    const description = extractTag(prodBlock, 'xProd') || 'Produto sem descrição';
    const commercialUnit = extractTag(prodBlock, 'uCom') || 'UN';
    const quantity = parseFloat(extractTag(prodBlock, 'qCom') || '0');
    const unitPrice = parseFloat(extractTag(prodBlock, 'vUnCom') || '0');
    const totalPrice = parseFloat(extractTag(prodBlock, 'vProd') || '0');

    const matched = matchProductToInventory(description, commercialUnit);

    items.push({
      itemIndex: itemCounter++,
      code,
      description,
      commercialUnit,
      quantity: Math.max(0, quantity),
      unitPrice: Math.max(0, unitPrice),
      totalPrice: Math.max(0, totalPrice),
      suggestedKey: matched.key,
      suggestedName: matched.name,
      suggestedUnit: matched.unit,
      confidence: matched.confidence,
    });
  }

  return {
    nfeKey,
    invoiceNumber,
    issuedAt: issuedAtRaw,
    supplierName,
    supplierCnpj,
    totalAmount,
    items,
    rawXmlLength: xmlString.length,
  };
}

/**
 * XML representativo canônico de distribuidora de pizzaria para demonstração e testes rápidos
 */
export const SAMPLE_NFE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00">
  <NFe>
    <infNFe Id="NFe35261012345678000199550010000045211000045215" versao="4.00">
      <ide>
        <cUF>35</cUF>
        <cNF>00004521</cNF>
        <natOp>VENDA DE MERCADORIA</natOp>
        <mod>55</mod>
        <serie>1</serie>
        <nNF>4521</nNF>
        <dhEmi>2026-10-24T14:30:00-03:00</dhEmi>
        <tpNF>1</tpNF>
      </ide>
      <emit>
        <CNPJ>12345678000199</CNPJ>
        <xNome>DISTRIBUIDORA PAULISTA DE LATICINIOS E ALIMENTOS LTDA</xNome>
        <xFant>LATICINIOS PAULISTA</xFant>
      </emit>
      <det nItem="1">
        <prod>
          <cProd>QUE-001</cProd>
          <cEAN>7891000001111</cEAN>
          <xProd>QUEIJO MUSSARELA BLOCO RESFRIADO 4KG SCALA</xProd>
          <NCM>04061010</NCM>
          <CFOP>5102</CFOP>
          <uCom>KG</uCom>
          <qCom>50.0000</qCom>
          <vUnCom>38.5000</vUnCom>
          <vProd>1925.00</vProd>
        </prod>
      </det>
      <det nItem="2">
        <prod>
          <cProd>FAR-002</cProd>
          <cEAN>7891000002222</cEAN>
          <xProd>FARINHA DE TRIGO ESPECIAL PIZZARIA TIPO 1 SACO 25KG</xProd>
          <NCM>11010010</NCM>
          <CFOP>5102</CFOP>
          <uCom>KG</uCom>
          <qCom>30.0000</qCom>
          <vUnCom>5.2000</vUnCom>
          <vProd>156.00</vProd>
        </prod>
      </det>
      <det nItem="3">
        <prod>
          <cProd>EMB-003</cProd>
          <cEAN>7891000003333</cEAN>
          <xProd>CAIXA DE PIZZA PAPELAO OITAVADA 35CM PARDA COM 100UN</xProd>
          <NCM>48191000</NCM>
          <CFOP>5102</CFOP>
          <uCom>UN</uCom>
          <qCom>180.0000</qCom>
          <vUnCom>2.8000</vUnCom>
          <vProd>504.00</vProd>
        </prod>
      </det>
      <det nItem="4">
        <prod>
          <cProd>FRI-004</cProd>
          <cEAN>7891000004444</cEAN>
          <xProd>LINGUICA CALABRESA FATIADA DEFUMADA PACOTE 2.5KG</xProd>
          <NCM>16010000</NCM>
          <CFOP>5102</CFOP>
          <uCom>KG</uCom>
          <qCom>10.0000</qCom>
          <vUnCom>29.9000</vUnCom>
          <vProd>299.00</vProd>
        </prod>
      </det>
      <total>
        <ICMSTot>
          <vBC>0.00</vBC>
          <vICMS>0.00</vICMS>
          <vProd>2884.00</vProd>
          <vNF>2884.00</vNF>
        </ICMSTot>
      </total>
    </infNFe>
  </NFe>
</nfeProc>`;
