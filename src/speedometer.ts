export interface Options {
  timeUnit?: number;
  range?: number;
}

interface HistoryItem {
  speed: number;
  time: number;
}

export class Speedometer {
  public options: Options;
  private history: HistoryItem[];
  private head: number;
  private totalBytes: number;
  private _lastSpeed: number;
  /**
   * Helps count the number of bytes per data event in streams.
   */
  constructor(options: Options) {
    this.options = options;
    this.history = [];
    this.head = 0;
    this.totalBytes = 0;
    this._lastSpeed = 0;
  }

  /**
   * Called when new data arrives.
   */
  update(data: Buffer, callback: (speed: number, now: number) => void) {
    const now = Date.now();
    const last =
      this.history.length > this.head
        ? this.history[this.history.length - 1]
        : null;
    if (last && last.time === now) {
      last.speed += data.length;
    } else {
      this.history.push({
        speed: data.length,
        time: now,
      });
    }
    this.totalBytes += data.length;

    const speed = this.getSpeed(now);
    const change = this._lastSpeed !== speed;
    this._lastSpeed = speed;

    // Only emit event if there is a change in speed.
    if (change) {
      callback(speed, now);
    }
  }

  /**
   * Gets current speed.
   */
  getSpeed(now = Date.now()) {
    const cutoff = now - this.options.range;
    while (
      this.head < this.history.length &&
      this.history[this.head].time <= cutoff
    ) {
      this.totalBytes -= this.history[this.head++].speed;
    }
    if (this.head > 0 && this.head * 2 >= this.history.length) {
      this.history = this.history.slice(this.head);
      this.head = 0;
    }

    return Math.round(
      (this.totalBytes / this.options.range) * this.options.timeUnit,
    );
  }

  /**
   * Returns recorded history items within the current window.
   */
  getHistory() {
    return this.history.slice(this.head);
  }

  /**
   * Appends history items from another speedometer.
   */
  addHistory(items: HistoryItem[]) {
    this.history = this.history.slice(this.head).concat(items);
    this.head = 0;
    for (const item of items) {
      this.totalBytes += item.speed;
    }
    this.history.sort((a, b) => a.time - b.time);
  }
}
