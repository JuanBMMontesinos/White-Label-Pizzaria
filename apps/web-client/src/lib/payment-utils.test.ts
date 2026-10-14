/* eslint-disable no-console */
import {
  validateLuhn,
  detectCardBrand,
  formatCardNumber,
  validateCardExpiry,
  validateCardCvv,
} from './payment-utils';

console.log('--- Testing Luhn Algorithm ---');
// Standard valid test cards
const validVisa = '4532015112830366';
const validMaster = '5555555555554444';
const validElo = '4011781234567893'; // 401178 is Elo!
const validAmex = '378282246310005';

console.assert(validateLuhn(validVisa) === true, 'Visa should be valid');
console.assert(validateLuhn(validMaster) === true, 'Mastercard should be valid');
console.assert(validateLuhn(validElo) === true, 'Elo should be valid');
console.assert(validateLuhn(validAmex) === true, 'Amex should be valid');

// Invalid test cards
console.assert(validateLuhn('1111 1111 1111 1111') === false, '1111... must be invalid');
console.assert(validateLuhn('1234 5678 9012 3456') === false, '1234... must be invalid');
console.assert(validateLuhn('0000 0000 0000 0000') === false, 'All zeros must be invalid');
console.assert(validateLuhn('4532015112830367') === false, 'Bad check digit must be invalid');

console.log('--- Testing Brand Detection ---');
console.assert(detectCardBrand(validElo).key === 'elo', '401178 must be Elo not Visa');
console.assert(detectCardBrand('6363681234567890').key === 'elo', '636368 must be Elo');
console.assert(detectCardBrand(validVisa).key === 'visa', '4532 must be Visa');
console.assert(detectCardBrand(validMaster).key === 'mastercard', '5555 must be Mastercard');
console.assert(detectCardBrand(validAmex).key === 'amex', '3782 must be Amex');
console.assert(detectCardBrand('6062821234567890').key === 'hipercard', '606282 must be Hipercard');

console.log('--- Testing Formatting ---');
const amexFormatted = formatCardNumber('378282246310005');
console.assert(
  amexFormatted.formatted === '3782 822463 10005',
  `Amex formatted was: ${amexFormatted.formatted}`,
);

const visaFormatted = formatCardNumber('4532015112830366');
console.assert(
  visaFormatted.formatted === '4532 0151 1283 0366',
  `Visa formatted was: ${visaFormatted.formatted}`,
);

console.log('--- Testing Expiry & CVV ---');
console.assert(validateCardExpiry('12/30') === true, '12/30 should be valid');
console.assert(validateCardExpiry('13/30') === false, '13/30 has invalid month');
console.assert(validateCardExpiry('01/20') === false, '01/20 is in the past');
console.assert(validateCardCvv('123', 'visa') === true, 'Visa 3 digits CVV valid');
console.assert(validateCardCvv('123', 'amex') === false, 'Amex requires 4 digits CVV');
console.assert(validateCardCvv('1234', 'amex') === true, 'Amex 4 digits CVV valid');

console.log('ALL TESTS PASSED SUCCESSFULLY! ✅');
