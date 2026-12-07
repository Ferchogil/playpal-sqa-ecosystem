import http from 'k6/http';
import { check, group, sleep } from 'k6';
import tempo from 'https://jslib.k6.io/http-instrumentation-tempo/1.0.0/index.js';
import pyroscope from 'https://jslib.k6.io/http-instrumentation-pyroscope/1.0.1/index.js';

// Same default as tests/e2e (Playwright): Nginx LB in front of 3 webapp replicas
const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';

export const options = {
  scenarios: {
    lb_load: {
      executor: 'ramping-vus',
      startVUs: 1,
      stages: [
        { duration: '1m', target: 20 }, // warm-up
        { duration: '3m', target: 20 }, // steady load
        { duration: '1m', target: 50 }, // step up
        { duration: '2m', target: 50 }, // sustained peak
        { duration: '1m', target: 0 },  // ramp down
      ],
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<500'], // TODO: tighten threshold once you have a baseline from a real run
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],
  },
};

tempo.instrumentHTTP({ propagator: 'w3c' });
pyroscope.instrumentHTTP();

export default function () {
  group('PlayPal SPA via Nginx LB', function () {
    const res = http.get(`${BASE_URL}/`, { tags: { name: 'GET /' } });

    check(res, {
      'status is 200': (r) => r.status === 200,
      'is HTML': (r) => (r.headers['Content-Type'] || '').includes('text/html'),
      'has SPA root element': (r) => typeof r.body === 'string' && r.body.includes('id="root"'), // TODO: confirm root element id in apps/playpal-webapp/index.html
      'response time < 500ms': (r) => r.timings.duration < 500,
    });
  });

  sleep(1); // TODO: adjust sleep to match real user think time
}