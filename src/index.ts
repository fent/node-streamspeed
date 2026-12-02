import { EventEmitter } from 'node:events';
import { PassThrough, type Readable } from 'node:stream';
import { type Options, Speedometer } from './speedometer';

namespace StreamSpeed {
  export interface Options {
    timeUnit?: number;
    range?: number;
  }

  export interface ToHumanOptions {
    timeUnit?: string;
    precision?: number;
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
  _update(origstream: Readable, speed: number) {
    for (const [stream, m] of this._streams) {
      // Skip own stream.
      if (stream === origstream) {
        continue;
      }

      // Add other streams' speeds to total.
      speed += m.speedo.getSpeed();
    }

    speed += this._finishedSpeedo.getSpeed();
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
    const onReadable = () => {
      const data = stream.read();
      if (data) {
        reader.update(data, onUpdate);
      }
    };

    const cleanup = () => {
      origstream.unpipe(stream);
      stream.removeListener('readable', onReadable);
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
    const stream = origstream.pipe(new PassThrough());

    this._streams.set(origstream, {
      speedo: reader,
      cleanup,
    });

    stream.on('readable', onReadable);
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
    return (
      Array.from(this._streams.values()).reduce(
        (sum, meta) => sum + meta.speedo.getSpeed(),
        0,
      ) + this._finishedSpeedo.getSpeed()
    );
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
    const units = ' KMGTPEZYXWVU';
    const timeUnit = options.timeUnit ? `/${options.timeUnit}` : '';
    const t2 =
      bytes > 0
        ? Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), 12)
        : 0;
    const rate = Math.round((bytes * 100) / 1024 ** t2) / 100;
    const prate = options.precision
      ? rate.toPrecision(options.precision)
      : rate;
    return `${prate + units.charAt(t2).replace(' ', '')}B${timeUnit}`;
  }
}

// Statically recognizable exports for Node.js cjs-module-lexer (ESM named import support)
module.exports = StreamSpeed;
module.exports.default = StreamSpeed;
module.exports.StreamSpeed = StreamSpeed;

export = StreamSpeed;
