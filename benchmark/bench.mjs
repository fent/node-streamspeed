import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { withCodSpeed } from '@codspeed/tinybench-plugin';
import { Bench } from 'tinybench';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const StreamSpeed = require(path.resolve(__dirname, '..'));

const chunk = Buffer.alloc(16 * 1024);
const sampleSizes = [
  0, 512, 1024, 15360, 1048576, 52428800, 1073741824, 5497558138880,
];

const singleStreamBurst = () => {
  const ss = new StreamSpeed();
  const stream = new EventEmitter();
  ss.add(stream);
  let last = 0;
  ss.on('speed', (s) => {
    last = s;
  });
  for (let i = 0; i < 1000; i++) {
    stream.emit('data', chunk);
  }
  ss.remove(stream);
  return last;
};

const multiStreamGroup = () => {
  const ss = new StreamSpeed();
  const streams = new Array(20);
  for (let i = 0; i < 20; i++) {
    streams[i] = new EventEmitter();
    ss.add(streams[i]);
  }
  let last = 0;
  ss.on('speed', (s) => {
    last = s;
  });
  for (let r = 0; r < 50; r++) {
    for (let i = 0; i < 20; i++) {
      streams[i].emit('data', chunk);
    }
  }
  for (let i = 0; i < 20; i++) {
    ss.remove(streams[i]);
  }
  return last;
};

const groupGetSpeed = () => {
  const ss = new StreamSpeed();
  const streams = new Array(20);
  for (let i = 0; i < 20; i++) {
    streams[i] = new EventEmitter();
    ss.add(streams[i]);
    streams[i].emit('data', chunk);
  }
  let total = 0;
  for (let i = 0; i < 500; i++) {
    total += ss.getSpeed();
  }
  for (let i = 0; i < 20; i++) {
    ss.remove(streams[i]);
  }
  return total;
};

const toHumanBatch = () => {
  let last = '';
  for (let i = 0; i < 1000; i++) {
    const size = sampleSizes[i & 7];
    last = StreamSpeed.toHuman(size, {
      timeUnit: 's',
      fixed: 1,
      space: true,
      lowercase: (i & 1) === 0,
    });
  }
  return last;
};

const useCodSpeed = process.argv.includes('--codspeed');
const bench = useCodSpeed
  ? withCodSpeed(new Bench())
  : new Bench({ time: 200 });

bench.add('single stream: 1000 chunks', singleStreamBurst);
bench.add('20-stream group: 1000 chunks', multiStreamGroup);
bench.add('20-stream group: 500x getSpeed()', groupGetSpeed);
bench.add('toHuman: 1000 calls', toHumanBatch);

bench.runSync();
console.table(bench.table());
