import { test } from "node:test";
import assert from "node:assert/strict";
import { polyEstimate, polyProducts, validatePolyPricing } from "../src/poly-pricing.mjs";

const design={width:10,length:15,thickness:12,colors:2,quantity:3000};

test("uses each poly construction's unit costs and fixed selling addition",()=>{
  for(const [variant,unit] of polyProducts.map((item,i)=>[item,[5.48,5.18,7.68][i]])){
    const result=polyEstimate(variant.polyPricing,design);
    assert.equal(result.perUnit,unit);
    assert.equal(result.total,unit*3000);
  }
});

test("enforces editable thickness and minimum order rules",()=>{
  const original=polyProducts[0].polyPricing;
  assert.throws(()=>polyEstimate(original,{...design,quantity:2999}),/quantity/);
  assert.throws(()=>polyEstimate(original,{...design,thickness:11}),/thickness/);
  assert.throws(()=>validatePolyPricing({...original,thicknesses:[12,12]}),/distinct/);
  const updated=validatePolyPricing({...original,minimum:4000,thicknesses:[14],sellingAddition:.75});
  assert.throws(()=>polyEstimate(updated,{...design,thickness:14}),/quantity/);
  assert.equal(polyEstimate(updated,{...design,quantity:4000,thickness:14}).perUnit,6.33);
});
