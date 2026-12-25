import assert from 'node:assert/strict';
import StreamSpeed from '../src';

describe('StreamSpeed.toHuman()', () => {
  it('Gives a unit to 0 bytes', () => {
    assert.equal(StreamSpeed.toHuman(0), '0B');
    assert.equal(StreamSpeed.toHuman(0, { timeUnit: 's' }), '0B/s');
  });

  it('Turns bytes into human readable size', () => {
    assert.equal(StreamSpeed.toHuman(1024), '1KB');
    assert.equal(StreamSpeed.toHuman(1024 * 1024 * 1.5), '1.5MB');
  });

  describe('With `timeUnit`', () => {
    it('Turns bytes into human readable size', () => {
      assert.equal(
        StreamSpeed.toHuman(1024, {
          timeUnit: 's',
        }),
        '1KB/s',
      );
      assert.equal(
        StreamSpeed.toHuman(1024 * 1024 * 1.5, {
          timeUnit: 's',
        }),
        '1.5MB/s',
      );
    });
  });

  describe('With `precision`', () => {
    it('Formats speed with requested number of precision', () => {
      assert.equal(
        StreamSpeed.toHuman(1024 * 1024 * 1.5, {
          precision: 3,
        }),
        '1.50MB',
      );
      assert.equal(
        StreamSpeed.toHuman(1024 * 1024 * 1.1234567, {
          precision: 2,
        }),
        '1.1MB',
      );
    });
  });

  describe('With `fixed`', () => {
    it('Formats speed with requested number of decimal places', () => {
      assert.equal(
        StreamSpeed.toHuman(0, { fixed: 2, timeUnit: 's' }),
        '0.00B/s',
      );
      assert.equal(
        StreamSpeed.toHuman(1024 * 1024 * 123.4, { fixed: 2, timeUnit: 's' }),
        '123.40MB/s',
      );
      assert.equal(
        StreamSpeed.toHuman(1024 * 1024 * 1.1234, { fixed: 3 }),
        '1.123MB',
      );
      assert.equal(StreamSpeed.toHuman(1024 * 1024 * 1.6, { fixed: 0 }), '2MB');
    });
  });

  describe('With `space` and `lowercase`', () => {
    it('Adds space before unit and lowercases byte unit', () => {
      assert.equal(StreamSpeed.toHuman(1024, { space: true }), '1 KB');
      assert.equal(StreamSpeed.toHuman(1024, { lowercase: true }), '1kb');
      assert.equal(
        StreamSpeed.toHuman(1024 * 1024 * 20.5, {
          timeUnit: 's',
          fixed: 2,
          space: true,
          lowercase: true,
        }),
        '20.50 mb/s',
      );
    });
  });
});
