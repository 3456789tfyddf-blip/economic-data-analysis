import { calculate } from './forecast'
self.onmessage = (e) => self.postMessage(calculate(e.data))
