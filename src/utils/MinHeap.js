import { createLogger } from './logger.js';

const logger = createLogger('heap');

export class MinHeap {
  constructor(compareFn) {
    this.compareFn = compareFn;
    this.items = [];
  }

  push(item) {
    this.items.push(item);
    this._bubbleUp(this.items.length - 1);
    if (import.meta.env.DEV) {
      this._validate();
    }
  }

  pop() {
    if (this.items.length === 0) {
      logger.error('pop() called on empty heap — returning null');
      return null;
    }

    const root = this.items[0];
    const tail = this.items.pop();
    if (this.items.length > 0) {
      this.items[0] = tail;
      this._bubbleDown(0);
    }

    if (import.meta.env.DEV) {
      this._validate();
    }

    return root;
  }

  peek() {
    return this.items[0] ?? null;
  }

  get size() {
    return this.items.length;
  }

  isEmpty() {
    return this.items.length === 0;
  }

  _bubbleUp(index) {
    let i = index;
    while (i > 0) {
      const parent = Math.floor((i - 1) / 2);
      if (this.compareFn(this.items[i], this.items[parent]) >= 0) {
        break;
      }
      [this.items[i], this.items[parent]] = [this.items[parent], this.items[i]];
      i = parent;
    }
  }

  _bubbleDown(index) {
    let i = index;
    const len = this.items.length;

    while (true) {
      const left = 2 * i + 1;
      const right = 2 * i + 2;
      let smallest = i;

      if (left < len && this.compareFn(this.items[left], this.items[smallest]) < 0) {
        smallest = left;
      }

      if (right < len && this.compareFn(this.items[right], this.items[smallest]) < 0) {
        smallest = right;
      }

      if (smallest === i) {
        break;
      }

      [this.items[i], this.items[smallest]] = [this.items[smallest], this.items[i]];
      i = smallest;
    }
  }

  _validate() {
    for (let i = 1; i < this.items.length; i += 1) {
      const parentIdx = Math.floor((i - 1) / 2);
      const parent = this.items[parentIdx];
      const child = this.items[i];
      if (this.compareFn(parent, child) > 0) {
        logger.error(
          'Heap invariant violated at index',
          i,
          '— parent:',
          parent,
          'child:',
          child
        );
      }
    }
  }
}

export default MinHeap;
