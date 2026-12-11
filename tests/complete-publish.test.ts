import { test } from "node:test";
import assert from "node:assert/strict";
import { toGenerationSpec } from "../src/utils/generationSpecBridge.js";
import { runPreflight, runSpecTests, toBulkMutateRequest } from "../src/utils/google-ads-search-manual-cpc-spec-v3.js";

test("existing specification regression suite", () => {
  const failures = runSpecTests().filter(t => !t.pass);
  assert.deepEqual(failures, []);
});

test("complete campaign: budget, targeting, two groups, keywords, RSA and assets", () => {
  const ad = { headlines: ["Software para empresas", "Organiza tus proyectos", "Conoce la plataforma"], descriptions: ["Descubre las funciones de nuestra plataforma.", "Consulta los planes y las características."], finalUrl: "https://example.com/producto" };
  const cd = {
    campaignName: "Search integration test", website: "https://example.com/",
    settings: { dailyBudget: 25, resolvedLocations: [{ geoTargetConstantResourceName: "geoTargetConstants/2840", negative: false }] },
    campaignNegativeKeywords: ["[gratis]"],
    sitelinks: [{ text: "Planes", finalUrl: "https://example.com/planes", description1: "Compara los planes", description2: "Consulta las funciones" }],
    callouts: ["Soporte en línea"],
    adGroups: [
      { name: "Software", keywords: ["[software empresarial]", {text:"software de gestión",matchType:"PHRASE"}], negatives: ["gratis"], ads: [ad] },
      { name: "Proyectos", keywords: ["[gestión de proyectos]"], negatives: [], ads: [ad] },
    ],
  };
  const spec = toGenerationSpec(cd, { customerId: "1234567890", currencyCode: "USD" });
  const pre = runPreflight(spec);
  assert.equal(pre.publishable, true, JSON.stringify(pre.blockingIssues));
  assert.equal(pre.omittedItems.length, 0, JSON.stringify(pre.omittedItems));
  const bulk = toBulkMutateRequest(pre.plan!);
  const ops = bulk.mutateOperations as any[];
  const creates = (field: string) => ops.filter(op => op[field]).map(op => op[field].create);
  assert.equal(bulk.partialFailure, false);
  assert.equal(creates("campaignBudgetOperation").length, 1);
  const campaign = creates("campaignOperation")[0];
  assert.equal(campaign.status, "PAUSED");
  assert.equal(campaign.campaignBudget, creates("campaignBudgetOperation")[0].resourceName);
  assert.equal(creates("campaignCriterionOperation").length, 2);
  assert.equal(creates("adGroupOperation").length, 2);
  assert.equal(creates("adGroupCriterionOperation").length, 4);
  assert.equal(creates("adGroupAdOperation").length, 2);
  assert.equal(creates("assetOperation").length, 2);
  assert.equal(creates("campaignAssetOperation").length, 2);
  assert.equal(creates("assetOperation")[0].finalUrls[0], "https://example.com/planes");
  assert.equal(creates("adGroupAdOperation")[0].ad.finalUrls[0], ad.finalUrl);
  const ids = ops.flatMap(op => Object.values(op).map((v: any) => v.create?.resourceName).filter(Boolean));
  assert.equal(new Set(ids.map(v => String(v).split("/").pop())).size, ids.length);
  assert.equal(ops.length, 16);
});

test("negative-only group cannot publish", () => {
  const spec = toGenerationSpec({
    campaignName:"Invalid group", website:"https://example.com/", settings:{dailyBudget:25},
    adGroups:[{name:"Group", keywords:[], negatives:["gratis"], ads:[{headlines:["Uno","Dos","Tres"],descriptions:["Primera descripción","Segunda descripción"]}]}]
  }, {customerId:"1234567890",currencyCode:"USD"});
  assert.equal(runPreflight(spec).publishable, false);
});
