/**
 * From My-Website-V3 run node check-converter.cjs
 * Checks the conversion and formatting functions without starting a web server.
 */
'use strict';
const { readFileSync } = require('node:fs');
const { createHash } = require('node:crypto');
const vm = require('node:vm');

const file = process.argv[2] || 'unit converter.html';
const html = readFileSync(file, 'utf8').replace(/\r\n/g, '\n').trimEnd();
const known = new Set([
  '0a7c63cfc3f67d3694c91cb4e30e1aa07352c3d055225fb8789f26618899cd6c',
  '192c1d1ffe46cf50dcea5dedc93039e45b4700ee3928c4fdf773eb1caca0ed4c'
]);
if (!known.has(createHash('sha256').update(html).digest('hex'))) {
  throw new Error('This test targets the reviewed page or its patched version. The supplied file differs.');
}

function section(start, end) {
  const first = html.indexOf(start);
  const last = html.indexOf(end, first);
  if (first < 0 || last <= first) throw new Error('Missing section ' + start);
  return html.slice(first, last);
}

// Reference units in this test are mm, mg, square feet, ml and hours.
const reference = {
  length: { meters: 1000, kilometers: 1e6, centimeters: 10, millimeters: 1,
    miles: 1609344, yards: 914.4, feet: 304.8, inches: 25.4 },
  weight: { kilograms: 1e6, grams: 1000, milligrams: 1, pounds: 453592.37,
    ounces: 28349.523125, tons: 907184740 },
  area: { 'square meters': 10.763910416709722, 'square kilometers': 10763910.416709722,
    'square miles': 5280 ** 2, 'square feet': 1, acres: 43560, hectares: 107639.10416709722 },
  volume: { liters: 1000, milliliters: 1, 'cubic meters': 1e6,
    'cubic feet': 28316.846592, gallons: 3785.411784, pints: 473.176473 },
  time: { seconds: 1 / 3600, minutes: 1 / 60, hours: 1, days: 24,
    weeks: 168, months: 730, years: 8760 }
};

const tests = [];
for (const [category, factors] of Object.entries(reference)) {
  for (const from of Object.keys(factors)) {
    for (const to of Object.keys(factors)) {
      if (from !== to) tests.push([category, from, to, 1, factors[from] / factors[to]]);
    }
  }
}

const scales = ['celsius', 'fahrenheit', 'kelvin'];
for (const row of [[0, 32, 273.15], [100, 212, 373.15], [-40, -40, 233.15]]) {
  scales.forEach((from, i) => scales.forEach((to, j) => {
    if (i !== j) tests.push(['temperature', from, to, row[i], row[j]]);
  }));
}
tests.push(['length', 'inches', 'millimeters', 0.5, 12.7],
  ['length', 'millimeters', 'inches', 12.7, 0.5], ['volume', 'liters', 'gallons', 0, 0]);

// Execute just the known calculation code with stand-ins for the form controls.
const script = section('const conversionData =', 'const categoryButtons') +
  section('function performConversion()', 'function swapUnits()') + `
  let currentCategory;
  const valueInput = {}, unitFromSelect = {}, unitToSelect = {}, resultDiv = {};
  function addToHistory() {}
  JSON.parse(testCases).map(([category, from, to, input]) => {
    currentCategory = category;
    if (![from, to].every(u => conversionData[category].units.includes(u))) {
      throw new Error('Missing unit');
    }
    valueInput.value = input;
    unitFromSelect.value = from;
    unitToSelect.value = to;
    resultDiv.innerHTML = '';
    performConversion();
    return resultDiv.innerHTML.split('<strong>')[1].split('</strong>')[0];
  })
`;
const results = vm.runInNewContext(script, { testCases: JSON.stringify(tests) },
  { timeout: 5000, contextCodeGeneration: { strings: false, wasm: false } });
let failed = 0;
tests.forEach(([, from, to, input, expected], i) => {
  const output = results[i];
  const number = Number(output.split(' ')[0].replace(/,/g, ''));
  const tolerance = Math.max(1e-14, Math.abs(expected) * 1e-10);
  if (!output.endsWith(' ' + to) || !Number.isFinite(number) || Math.abs(number - expected) > tolerance) {
    if (++failed <= 5) console.error(input, from, 'gave', output, 'instead of', expected, to);
  }
});
console.log((tests.length - failed) + '/' + tests.length + ' passed. ' + failed + ' failed.');
process.exitCode = failed ? 1 : 0;
