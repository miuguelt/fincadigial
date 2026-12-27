import { describe, expect, it } from 'vitest';
import {
  extractRegulatoryError,
  formatFileSize,
  formatSha256Short,
  getAlertSeverityMeta,
  validateDaneCode,
  validateRsppCode,
} from './complianceHelpers';

describe('complianceHelpers', () => {
  it('abrevia hashes SHA-256 largos y conserva valores cortos o vacíos', () => {
    const hash = 'a1b2c3d4e5f678901234567890123456789012345678901234567890deadbeef';
    expect(formatSha256Short(hash)).toBe('a1b2c3d4…adbeef');
    expect(formatSha256Short('corto')).toBe('corto');
    expect(formatSha256Short(null)).toBe('Sin hash');
  });

  it('formatea tamaños de archivo en B, KB y MB', () => {
    expect(formatFileSize(-1)).toBe('0 B');
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2.0 KB');
    expect(formatFileSize(2 * 1024 * 1024)).toBe('2.00 MB');
  });

  it('valida RSPP de 12 dígitos exactos y DANE de 5 dígitos opcional', () => {
    expect(validateRsppCode('123456789012')).toBeNull();
    expect(validateRsppCode('12345')).toMatch(/12 dígitos/i);
    expect(validateRsppCode('12345678901a')).toMatch(/12 dígitos/i);

    expect(validateDaneCode('')).toBeNull();
    expect(validateDaneCode('05001')).toBeNull();
    expect(validateDaneCode('050')).toMatch(/5 dígitos/i);
  });

  it('clasifica severidades del backend (high/medium/low) y alias', () => {
    expect(getAlertSeverityMeta('high').label).toBe('Alta');
    expect(getAlertSeverityMeta('critical').label).toBe('Alta');
    expect(getAlertSeverityMeta('medium').label).toBe('Media');
    expect(getAlertSeverityMeta('warning').label).toBe('Media');
    expect(getAlertSeverityMeta('low').label).toBe('Informativa');
    expect(getAlertSeverityMeta(undefined).label).toBe('Informativa');
  });

  it('extrae mensajes de error del backend, Error estándar o fallback', () => {
    expect(
      extractRegulatoryError({ response: { data: { message: 'Error de validación' } } }),
    ).toBe('Error de validación');
    expect(extractRegulatoryError(new Error('Sin red'))).toBe('Sin red');
    expect(extractRegulatoryError({})).toMatch(/error al comunicarse/i);
  });
});
