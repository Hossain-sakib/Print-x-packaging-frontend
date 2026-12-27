import { test } from "node:test";
import assert from "node:assert/strict";
import { rules } from "../src/pricing.mjs";
import {
  packagingDefaults, packagingEstimate, publicPackaging, validatePackaging
} from "../src/packaging-models.mjs";

test("deducts the drawer conversion from the magnetic cost before markup",()=>{
  const packaging=validatePackaging(packagingDefaults["attor-perfume-combo"]);
  const product={packaging};
  const design={variant:"rigid-1-30",quantity:600,finishes:["foil","uv"]};
  assert.equal(packagingEstimate(product,design,rules).perUnit,77.35);
  assert.equal(packagingEstimate(product,{...design,boxType:"drawer"},rules).perUnit,70.85);
  assert.throws(()=>packagingEstimate(product,{...design,quantity:599},rules),/minimum/);
  assert.throws(()=>packagingEstimate(product,{...design,variant:"swedish-3",boxType:"drawer"},rules),/available box type/);
  const [variant]=publicPackaging(packaging);
  assert.equal(variant.rates,undefined);
  assert.equal(variant.finishes.foil,2000);
});

test("combines confirmed box costs with shared press and finish rates",()=>{
  const saved=structuredClone(packagingDefaults["shoe-box"]);
  const variant=saved.variants.find(item=>item.id==="self-lock-handle");
  variant.production={
    minimum:100,extraSheets:0,
    materials:variant.papers.map(paper=>({
      paper,rate:3,basis:"sheet",maxColors:paper==="kraft"?1:4,lamination:paper==="kraft"?[]:["glossy"]
    })),
    charges:[{name:"Die",rate:100,basis:"order"},{name:"Making",rate:1,basis:"unit"}]
  };
  const product={packaging:validatePackaging(saved)};
  const design={variant:variant.id,quantity:100,dimensions:[4,3,1],paper:"duplex",
    colors:2,lamination:"none",finishes:["foil"]};
  const estimate=packagingEstimate(product,design,rules);
  assert.equal(estimate.total,1313);
  assert.equal(estimate.perUnit,13.13);
  assert.throws(()=>packagingEstimate(product,{...design,paper:"kraft"},rules),/print colors/);
  assert.throws(()=>packagingEstimate(product,{...design,paper:"kraft",colors:1,lamination:"glossy"},rules),/finishes/);
  assert.equal(publicPackaging(product.packaging).at(-1).production.materials[0].rate,undefined);
});
