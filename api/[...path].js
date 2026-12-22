import proxy from './proxy.js'

export default function handler(request, response) {
  return proxy(request, response)
}
