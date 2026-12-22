export const rules = {
  sheet: { foldMultiplier: .5, lengthAllowance: 2.5, widthAllowance: 1.25, perBag: 2, extra: 100 },
  machines: [
    { name: "Hashi", length: 11, width: 18.5, plate: 140, print: 300, making: 3.5 },
    { name: "Demy", length: 18, width: 25, plate: 250, print: 400, making: 4.5 },
    { name: "Over Demy", length: 20, width: 29, plate: 300, print: 600, making: 5.5 }
  ],
  papers: [
    ["Swedish 300 GSM", 2.5, 100, true], ["Swedish 210 GSM", 1.05, 100, true], ["Swedish 350 GSM", 2.9, 100, true],
    ["Art 120 GSM", 3.3, 250, true], ["Art 150 GSM", 3.9, 250, true], ["Art 170 GSM", 4.3, 250, true],
    ["Craft 150 GSM", 1, 100, false], ["Craft 170 GSM", 1.3, 100, false], ["Bangla Coated 180 GSM", 1, 100, false],
    ["Bangla Coated 200 GSM", 1.4, 100, false], ["Bangla Non Coated 180 GSM", .8, 100, false]
  ].map(([name, rate, pack, lamination]) => ({ name, rate, pack, lamination })),
  handles: [{ name: "Normal", rate: 0 }, { name: "Premium 1", rate: 1.2 }, { name: "Premium 2", rate: 2 }, { name: "Premium 3", rate: 5 }],
  artwork: { automaticColors: true, colorTolerance: 45, minimumCoverage: 2 },
  extras: [], rates: { foil: 2, uv: 2, autolock: 0, glossy: .0045, matte: .0065, die: 800, cutting: 700, labour: 1200, markup: 30 },
  policy: { rotation: true, machine: "smallest", roundPaper: false, roundRuns: false, printPerColor: false, die: true, platesPerColor: 1, handlesPerBag: 1, printBatch: 1000, cuttingBatch: 1000, labourBatch: 1000 }
};
export function calc(input, config) {
  const { h, w, f, quantity, colors } = input;
  if (![h,w,f].every(value => Number.isFinite(value) && value > 0 && value <= 100)) throw Error("Enter height, width, and fold greater than zero and at most 100 inches.");
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 1e6) throw Error("Enter a whole bag quantity from 1 to 1,000,000.");
  if (!Number.isSafeInteger(colors) || colors < 0 || colors > 32) throw Error("Enter a whole number of print colors from 0 to 32.");
  const { sheet, machines, papers, handles, rates, policy, extras } = config;
  const paper = papers[input.paper], handle = handles[input.handle];
  if (!paper || !handle || !["none","glossy","matte"].includes(input.lamination)) throw Error("Choose available finishing options.");
  if (input.lamination !== "none" && !paper.lamination) throw Error("Lamination is unavailable for this paper.");
  const length = h + f * sheet.foldMultiplier + sheet.lengthAllowance;
  const width = f + w + sheet.widthAllowance;
  const area = length * width, sheets = quantity * sheet.perBag + sheet.extra, plates = colors * policy.platesPerColor;
  const batch = (n, size, round) => round ? Math.ceil(n / size) : n / size;
  const printCount = colors ? policy.printPerColor ? colors : 1 : 0;
  const machineCost = m => plates * m.plate + printCount * m.print * batch(sheets, policy.printBatch, policy.roundRuns) + quantity * m.making;
  const fit = machines.filter(m => (length <= m.length && width <= m.width) || (policy.rotation && width <= m.length && length <= m.width));
  if (!fit.length) throw Error(`The ${length.toFixed(2)} × ${width.toFixed(2)} in sheet exceeds the available machine sizes. Reduce the bag dimensions or contact us for a quote.`);
  if (policy.machine === "smallest") fit.sort((a,b) => a.length*a.width - b.length*b.width);
  if (policy.machine === "lowest-cost") fit.sort((a,b) => machineCost(a) - machineCost(b));
  const addOns = [...new Set(Array.isArray(input.extras) ? input.extras : [])].reduce((total, index) => {
    const option = extras[index];
    if (!option?.active) throw Error("An additional option is unavailable.");
    return total + option.rate * ({ bag: quantity, sheet: sheets, flat: 1 })[option.basis];
  },0);
  const cost = machineCost(fit[0]) + area * paper.rate * batch(sheets,paper.pack,policy.roundPaper)
    + (policy.die ? rates.die : 0) + rates.cutting * batch(sheets,policy.cuttingBatch,policy.roundRuns)
    + rates.labour * batch(quantity,policy.labourBatch,policy.roundRuns)
    + quantity * (handle.rate * policy.handlesPerBag + (input.foil ? rates.foil : 0) + (input.uv ? rates.uv : 0) + (input.autolock ? rates.autolock : 0))
    + (input.lamination === "none" ? 0 : area * sheets * rates[input.lamination]) + addOns;
  const total = cost * (1 + rates.markup/100);
  return { total: Math.round(total*100)/100, perBag: Math.round(total/quantity*100)/100, machine: fit[0].name, sheet: [length,width], sheets, plates };
}
