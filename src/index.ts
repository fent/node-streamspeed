import { EventEmitter } from 'node:events';
import type { Readable } from 'node:stream';
import { type Options, Speedometer } from './speedometer';

const LN1024 = Math.log(1024);
const UNITS = [
  'B',
  'KB',
  'MB',
  'GB',
  'TB',
  'PB',
  'EB',
  'ZB',
  'YB',
  'XB',
  'WB',
  'VB',
  'UB',
];
const UNITS_LOWER = UNITS.map((u) => u.toLowerCase());
const POWERS = UNITS.map((_, i) => 1024 ** i);

namespace StreamSpeed {
  export interface Options {
    timeUnit?: number;
    range?: number;
  }

  export interface ToHumanOptions {
    timeUnit?: string;
    precision?: number;
    fixed?: number;
    space?: boolean;
    lowercase?: boolean;
  }
}

class StreamSpeed extends EventEmitter {
  static StreamSpeed = StreamSpeed;
  static default = StreamSpeed;

  public options: Options;
  private _finishedSpeedo: Speedometer;
  private _streams: Map<
    Readable,
    {
      speedo: Speedometer;
      cleanup: () => void;
    }
  >;

  /**
   * Emits speed for a group of streams.
   */
  constructor(options = {}) {
    super();
    this.options = Object.assign(
      {
        timeUnit: 1000,
        range: 1000,
      },
      options,
    );
    this._finishedSpeedo = new Speedometer(this.options);
    this._streams = new Map();
  }

  /**
   * Updates the group with the latest change in speed.
   */
  _update(origstream: Readable, speed: number, now: number) {
    for (const [stream, m] of this._streams) {
      // Skip own stream.
      if (stream === origstream) {
        continue;
      }

      // Add other streams' speeds to total.
      speed += m.speedo.getSpeed(now);
    }

    speed += this._finishedSpeedo.getSpeed(now);
    this.emit('speed', speed);
  }

  /**
   * Convenient method that returns list of streams in this group.
   */
  getStreams() {
    return Array.from(this._streams.keys());
  }

  /**
   * Add stream to group.
   */
  add(origstream: Readable) {
    // Check if stream is already in group.
    if (this._streams.has(origstream)) {
      throw Error('Stream already in group');
    }

    const onUpdate = this._update.bind(this, origstream);
    const onData = (data: Buffer | string) => {
      reader.update(data as Buffer, onUpdate);
    };

    const cleanup = () => {
      origstream.removeListener('data', onData);
      origstream.removeListener('end', onEnd);
      origstream.removeListener('error', cleanup);
      this._streams.delete(origstream);
    };
    const onEnd = () => {
      setImmediate(() => {
        this._finishedSpeedo.addHistory(reader.getHistory());
        cleanup();
      });
    };

    const reader = new Speedometer(this.options);

    this._streams.set(origstream, {
      speedo: reader,
      cleanup,
    });

    origstream.on('data', onData);
    origstream.on('end', onEnd);
    origstream.on('error', cleanup);
  }

  /**
   * Remove stream from group.
   */
  remove(stream: Readable) {
    // Check if stream is in group.
    const meta = this._streams.get(stream);
    if (!meta) {
      throw Error('Stream not found in group');
    }
    meta.cleanup();
  }

  /**
   * Get current speed across all streams.
   */
  getSpeed() {
    const now = Date.now();
    let total = this._finishedSpeedo.getSpeed(now);
    for (const meta of this._streams.values()) {
      total += meta.speedo.getSpeed(now);
    }
    return total;
  }

  /**
   * Get an individual stream's speed.
   */
  getStreamSpeed(stream: Readable) {
    const meta = this._streams.get(stream);
    if (!meta) {
      throw Error('Stream not found in group');
    }
    return meta.speedo.getSpeed();
  }

  /**
   * Converts bytes to human readable unit.
   * Thank you Amir from StackOverflow.
   */
  static toHuman(bytes: number, options: StreamSpeed.ToHumanOptions = {}) {
    const timeUnit = options.timeUnit ? `/${options.timeUnit}` : '';
    const t2 =
      bytes > 0 ? Math.min(Math.floor(Math.log(bytes) / LN1024), 12) : 0;
    const rawRate = bytes / POWERS[t2];
    let prate: string | number;
    if (options.fixed != null) {
      prate = rawRate.toFixed(options.fixed);
    } else {
      const rate = Math.round(rawRate * 100) / 100;
      prate = options.precision ? rate.toPrecision(options.precision) : rate;
    }
    const unit = options.lowercase ? UNITS_LOWER[t2] : UNITS[t2];
    const spacer = options.space ? ' ' : '';
    return `${prate}${spacer}${unit}${timeUnit}`;
  }
}

// Statically recognizable exports for Node.js cjs-module-lexer (ESM named import support)
module.exports = StreamSpeed;
module.exports.default = StreamSpeed;
module.exports.StreamSpeed = StreamSpeed;

export = StreamSpeed;
