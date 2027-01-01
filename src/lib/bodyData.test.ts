import { describe, expect, it } from 'vitest';
import { parseBodyField, parseInRange, visibleFieldErrors } from './bodyData';

describe('parseInRange', () => {
  it('accepts a comma decimal and rounds to one decimal for weight', () => {
    expect(parseBodyField('weight', '72,54')).toBe(72.5);
    expect(parseBodyField('weight', ' 80 ')).toBe(80);
  });
  it('rounds height and age to whole numbers', () => {
    expect(parseBodyField('height', '180.4')).toBe(180);
    expect(parseBodyField('age', '30')).toBe(30);
  });
  it('is NaN for empty, text and out-of-range values', () => {
    expect(parseBodyField('weight', '')).toBeNaN();
    expect(parseBodyField('weight', 'abc')).toBeNaN();
    expect(parseBodyField('weight', '19.9')).toBeNaN();
    expect(parseBodyField('weight', '401')).toBeNaN();
    expect(parseBodyField('height', '99')).toBeNaN();
    expect(parseBodyField('age', '101')).toBeNaN();
    expect(parseInRange('Infinity', { min: 1, max: 5 }, true)).toBeNaN();
  });
  it('limits are inclusive', () => {
    expect(parseBodyField('age', '10')).toBe(10);
    expect(parseBodyField('age', '100')).toBe(100);
  });
});

describe('visibleFieldErrors', () => {
  const values = { weight: '5', height: '', age: '30' };
  it('flags nothing before a field was left', () => {
    expect(visibleFieldErrors(values, {})).toEqual([]);
  });
  it('flags only invalid fields that were touched', () => {
    expect(visibleFieldErrors(values, { weight: true, age: true })).toEqual(['weight']);
    expect(visibleFieldErrors(values, { height: true })).toEqual(['height']);
  });
  it('force flags every invalid field', () => {
    expect(visibleFieldErrors(values, {}, true)).toEqual(['weight', 'height']);
  });
  it('clears as soon as the value becomes valid', () => {
    expect(visibleFieldErrors({ ...values, weight: '75' }, { weight: true })).toEqual([]);
  });
});
