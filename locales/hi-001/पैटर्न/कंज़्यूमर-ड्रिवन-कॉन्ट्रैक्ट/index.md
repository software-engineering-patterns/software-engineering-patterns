---
title: कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट
slug: कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट
category: microservices
kind: pattern
summary: हर उपभोक्ता को निष्पादन योग्य tests के रूप में ठीक-ठीक बताने दें कि उसे एक प्रदाता से क्या चाहिए, और प्रदाता से ship करने से पहले अपने build में उन सभी अपेक्षाओं को सत्यापित करवाएँ।
aliases:
  - उपभोक्ता-चालित अनुबंध
  - कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट्स
  - उपभोक्ता-चालित अनुबंध परीक्षण
  - सीडीसी
  - Consumer-Driven Contracts
  - Consumer-Driven Contract Testing
  - CDC
tags:
  - testing
  - api-evolution
  - microservices
  - continuous-delivery
  - integration
related:
  - टॉलरेंट-रीडर
  - api-वर्ज़निंग
  - कस्टमर-सप्लायर
  - टेस्ट-स्टब
  - टेस्ट-डबल
  - कंटीन्यूअस-डिलीवरी
  - ओपन-होस्ट-सर्विस
  - एक्सपैंड-और-कॉन्ट्रैक्ट
---
# कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट

## सारांश

उपभोक्ता-चालित अनुबंधों के साथ, एक सर्विस का हर उपभोक्ता उन requests को लिखता है जो वह करता है और responses के उन हिस्सों को जिन पर वह निर्भर है, अपने tests द्वारा उत्पन्न एक मशीन-पठनीय अनुबंध के रूप में। प्रदाता अपनी build pipeline में हर उपभोक्ता के अनुबंध को अपने वास्तविक कार्यान्वयन के विरुद्ध चलाता है। तब प्रदाता तैनाती से पहले जानता है कि क्या एक बदलाव किसी को तोड़ता है, और वह हर उस चीज़ को बदलने के लिए स्वतंत्र है जिसे कोई उपभोक्ता उपयोग नहीं करता।

## अन्य नाम

उपभोक्ता-चालित अनुबंध परीक्षण (consumer-driven contract testing), या सीडीसी (CDC)। tooling में, अलग-अलग अनुबंध फ़ाइल को अक्सर सबसे व्यापक रूप से उपयोग होने वाले उपकरण के नाम पर एक “पैक्ट” (pact) कहा जाता है।

## उद्देश्य

एक प्रदाता को इसकी एक सटीक, निष्पादन योग्य तस्वीर दें कि उसके उपभोक्ता वास्तव में उसका उपयोग कैसे करते हैं, ताकि वह शुरू-से-अंत test परिवेशों या क़दम मिलाकर releases के बिना अपने interface को जल्दी और सुरक्षित रूप से विकसित कर सके।

## समस्या

आपकी inventory सर्विस `GET /v2/stock/{sku}` उजागर करती है। पाँच सर्विसें इसे कॉल करती हैं: checkout, storefront, warehouse dashboard, एक reorder job, और marketplace feed। inventory टीम response को पुनर्गठित करना चाहती है, क्योंकि सपाट `available` field का अब कोई अर्थ नहीं जब स्टॉक warehouses में बँटा है।

वे कौन से fields बदल सकते हैं? कोई नहीं जानता। OpenAPI document प्रदाता द्वारा उत्पन्न हर field सूचीबद्ध करता है, जो इस बारे में कुछ नहीं कहता कि उपभोक्ता कौन से पढ़ते हैं। टीम chat पर पूछती है। तीन टीमें उत्तर देती हैं; दो व्यस्त हैं। वे एक मंगलवार को ship करते हैं, और marketplace feed, जो `available` और अप्रलेखित `lastCountedAt` पढ़ता निकला, एक साझेदार को शून्य स्टॉक प्रकाशित करने लगता है।

सामान्य सुधार एक साझा शुरू-से-अंत परिवेश है जहाँ सभी छह सर्विसें एक साथ तैनात होती हैं और उनके विरुद्ध एकीकरण tests का एक suite चलता है। वह परिवेश धीमा, अस्थिर, और किसी और के आधे-अधूरे बदलाव से लगातार टूटा रहता है। वहाँ के tests आपको बताते हैं कि कुछ टूटा, दिनों बाद, यह बताए बिना कि किसने या क्यों। इससे भी बुरा, वे टीमों को एक साथ release करने की ओर वापस धकेलते हैं, जिससे बचने के लिए आप microservices पर गए थे।

## संदर्भ और प्रभावी कारक

- **प्रदाता अपने उपभोक्ताओं का कोड नहीं देख सकता।** उसका दस्तावेज़ीकरण वर्णन करता है कि वह क्या देता है, यह नहीं कि क्या उपयोग होता है।
- **उपभोक्ता अलग उपसमूह उपयोग करते हैं।** हर एक कुछ fields और कुछ व्यवहारों पर निर्भर है; मिलकर वे interface के अधिकांश हिस्से पर निर्भर हैं, लेकिन कोई अकेला नहीं।
- **स्वतंत्र तैनाती लक्ष्य है।** कोई भी सुरक्षा जाल जिसे सब कुछ एक साथ तैनात करना पड़े उसे कमज़ोर करता है।
- **शुरू-से-अंत tests महँगे हैं।** वे चलाने में धीमे, स्थिर रखने में कठिन, और दोष का पता लगाने में ख़राब हैं।
- **mocks भटकते हैं।** एक उपभोक्ता जो प्रदाता के अपने हाथ से लिखे stub के विरुद्ध टेस्ट करता है हमेशा पास हो सकता है जबकि वास्तविक प्रदाता आगे बढ़ चुका है।
- **टीमों को केवल एक द्वार नहीं, एक बातचीत चाहिए।** एक अनुबंध विफलता को दो नामित टीमों के बीच एक चर्चा शुरू करनी चाहिए, रहस्यमय ढंग से एक release को नहीं रोकना चाहिए।

## समाधान

हर उपभोक्ता की अपेक्षाओं को एक कलाकृति में बदलें जिसके विरुद्ध दोनों पक्ष टेस्ट करते हैं।

1. **उपभोक्ता बातचीत tests लिखता है** प्रदाता के एक stub के विरुद्ध। हर test एक request, वह प्रदाता स्थिति जिसे वह मानता है (“SKU TOOL-0042 में 12 इकाइयाँ हैं”), और न्यूनतम response जिसकी उपभोक्ता को ज़रूरत है, का वर्णन करता है। tests चलाना उपभोक्ता के वास्तविक client कोड का परीक्षण करता है और बातचीत को एक अनुबंध फ़ाइल के रूप में दर्ज करता है।
2. **अनुबंध साझा किया जाता है** एक broker या repository के ज़रिए, उपभोक्ता के version और शाखा से tagged।
3. **प्रदाता हर अनुबंध को सत्यापित करता है** अपने build में: एक verifier हर दर्ज request को वास्तविक प्रदाता के विरुद्ध फिर से चलाता है, उसे नामित स्थिति में डालने के बाद, और जाँचता है कि response उपभोक्ता की अपेक्षाओं को संतुष्ट करता है।
4. **तैनाती को सत्यापन पर रोका जाता है।** किसी भी पक्ष के तैनात करने से पहले, वह पूछता है कि क्या वह जो version जारी करने वाला है वह लक्ष्य परिवेश में पहले से चल रहे versions के साथ संगत है।

इयान रॉबिन्सन, जिन्होंने 2006 में पैटर्न का वर्णन किया, ने तीन प्रकार के अनुबंधों को अलग किया। एक प्रदाता अनुबंध वह है जो प्रदाता देता है, पूर्ण और आधिकारिक। एक उपभोक्ता अनुबंध वह हिस्सा है जिस पर एक उपभोक्ता निर्भर है, और यह डिज़ाइन से अपूर्ण है। एक उपभोक्ता-चालित अनुबंध सभी उपभोक्ता अनुबंधों का संघ है, जो प्रदाता को ठीक-ठीक बताता है कि उसे कौन से दायित्व निभाने हैं। उस संघ के बाहर कुछ भी स्वतंत्र रूप से बदल सकता है।

प्रतिभागी हैं:

- **उपभोक्ता**: अपनी अपेक्षाओं और उन्हें उत्पन्न करने वाले tests का मालिक।
- **प्रदाता**: कार्यान्वयन का मालिक और हर अनुबंध के विरुद्ध सत्यापन चलाता है।
- **अनुबंध**: दर्ज बातचीत: requests, प्रदाता स्थितियाँ, और response matchers।
- **Broker**: प्रति version अनुबंध और सत्यापन परिणाम संग्रहित करता है, और “क्या तैनात करना सुरक्षित है?” का उत्तर देता है।
- **प्रदाता स्थितियाँ**: नामित setup hooks जो प्रदाता के डेटा को उस स्थिति में डालते हैं जिसे हर बातचीत मानती है।

यह पैटर्न स्वाभाविक रूप से [टॉलरेंट रीडर](../टॉलरेंट-रीडर/) के साथ जुड़ता है। एक सहिष्णु पाठक वह अनदेखा करता है जो वह उपयोग नहीं करता; एक उपभोक्ता-चालित अनुबंध वह प्रकाशित करता है जो वह उपयोग करता है। मिलकर वे एक प्रदाता को उपभोक्ता अनुबंधों के संघ के बाहर कुछ भी भरोसे के साथ बदलने देते हैं। उपभोक्ता-चालित अनुबंध प्रदाता-चालित, schema-आधारित जाँचों (एक OpenAPI document के विरुद्ध responses मान्य करना) से भी भिन्न हैं, जो पुष्टि करती हैं कि प्रदाता अपने विवरण से मेल खाता है लेकिन इस बारे में कुछ नहीं कहतीं कि उपभोक्ताओं को क्या चाहिए। और वे [API वर्ज़निंग](../api-वर्ज़निंग/) के पूरक हैं: अनुबंध आपको बताते हैं कि कब एक बदलाव किसी के लिए तोड़ने वाला है, और versioning उसे फिर भी ship करने का एक तरीक़ा है।

## संरचना

```mermaid
sequenceDiagram
    participant CT as Consumer test suite
    participant Stub as Provider stub
    participant B as Contract broker
    participant PV as Provider verifier
    participant P as Real provider
    CT->>Stub: exercise client code
    Stub-->>CT: canned responses
    CT->>B: publish contract (consumer version)
    PV->>B: fetch contracts for relevant consumer versions
    PV->>P: set provider state, replay each request
    P-->>PV: real responses
    PV->>B: publish verification result
    Note over B: can-i-deploy checks the compatibility matrix
```

उपभोक्ता के tests उनके द्वारा घोषित अपेक्षाओं से उत्पन्न एक stub के विरुद्ध चलते हैं, इसलिए उपभोक्ता पक्ष तेज़ और अलग रहता है। वही अपेक्षाएँ अनुबंध बनती हैं। प्रदाता पक्ष पर, verifier हर प्रासंगिक अनुबंध खींचता है और उसे वास्तविक सर्विस के विरुद्ध फिर से चलाता है। broker दर्ज करता है कि कौन से उपभोक्ता versions किन प्रदाता versions के साथ संगत हैं, और तैनाती pipelines उस matrix को query करती हैं।

## उदाहरण

यह उदाहरण Pact JS, TypeScript के लिए सबसे सामान्य कार्यान्वयन, को Node के अंतर्निहित test runner के साथ उपयोग करता है। पहले उपभोक्ता का client, एक सहिष्णु पाठक के रूप में लिखा गया जो केवल दो fields पढ़ता है:

```typescript
// checkout/src/inventory-client.ts
export interface StockLevel {
  sku: string;
  available: number;
}

export class InventoryClient {
  constructor(private readonly baseUrl: string) {}

  async stockFor(sku: string): Promise<StockLevel | null> {
    const response = await fetch(`${this.baseUrl}/v2/stock/${encodeURIComponent(sku)}`, {
      headers: { Accept: "application/json" },
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`inventory returned ${response.status}`);
    const body = (await response.json()) as { sku?: unknown; available?: unknown };
    if (typeof body.sku !== "string" || typeof body.available !== "number") {
      throw new Error("unreadable stock response");
    }
    return { sku: body.sku, available: body.available };
  }
}
```

उपभोक्ता test बातचीत घोषित करता है और वास्तविक client को Pact के mock सर्वर के विरुद्ध चलाता है। जब tests पास होते हैं, तो Pact अनुबंध फ़ाइल लिखता है।

```typescript
// checkout/test/inventory-client.pact.test.ts
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { PactV3, MatchersV3 } from "@pact-foundation/pact";
import { InventoryClient } from "../src/inventory-client.js";

const { integer, string } = MatchersV3;

const pact = new PactV3({
  consumer: "checkout",
  provider: "inventory",
  dir: path.resolve("pacts"),
});

describe("InventoryClient contract", () => {
  it("reads the available quantity for a stocked SKU", async () => {
    pact
      .given("SKU TOOL-0042 has 12 units available")
      .uponReceiving("a stock request for a stocked SKU")
      .withRequest({ method: "GET", path: "/v2/stock/TOOL-0042", headers: { Accept: "application/json" } })
      .willRespondWith({
        status: 200,
        headers: { "Content-Type": "application/json" },
        body: { sku: string("TOOL-0042"), available: integer(12) }, // only what checkout reads
      });

    await pact.executeTest(async (mockServer) => {
      const stock = await new InventoryClient(mockServer.url).stockFor("TOOL-0042");
      assert.deepEqual(stock, { sku: "TOOL-0042", available: 12 });
    });
  });

  it("treats an unknown SKU as absent", async () => {
    pact
      .given("SKU NOPE-0000 does not exist")
      .uponReceiving("a stock request for an unknown SKU")
      .withRequest({ method: "GET", path: "/v2/stock/NOPE-0000", headers: { Accept: "application/json" } })
      .willRespondWith({ status: 404 });

    await pact.executeTest(async (mockServer) => {
      assert.equal(await new InventoryClient(mockServer.url).stockFor("NOPE-0000"), null);
    });
  });
});
```

matchers मायने रखते हैं। `integer(12)` कहता है “कोई भी integer, उदाहरण के लिए 12”, इसलिए प्रदाता सत्यापन विफल किए बिना 7 लौटा सकता है। body केवल `sku` और `available` सूचीबद्ध करता है; प्रदाता checkout के अनुबंध को तोड़े बिना कोई भी दूसरा field जोड़, नाम बदल, या हटा सकता है।

प्रदाता पक्ष पर, inventory टीम की pipeline हर प्रासंगिक अनुबंध को एक स्थानीय रूप से चल रहे instance के विरुद्ध सत्यापित करती है:

```typescript
// inventory/test/verify-contracts.test.ts
import { it } from "node:test";
import { Verifier } from "@pact-foundation/pact";
import { startServer } from "../src/server.js";
import { testDatabase } from "./support/test-database.js";

it("honors every consumer contract", async () => {
  const server = await startServer({ port: 0, database: testDatabase });
  try {
    await new Verifier({
      provider: "inventory",
      providerBaseUrl: server.url,
      pactBrokerUrl: process.env.PACT_BROKER_BASE_URL,
      pactBrokerToken: process.env.PACT_BROKER_TOKEN,
      providerVersion: process.env.GIT_COMMIT,
      providerVersionBranch: process.env.GIT_BRANCH,
      consumerVersionSelectors: [{ mainBranch: true }, { deployedOrReleased: true }],
      publishVerificationResult: process.env.CI === "true",
      stateHandlers: {
        "SKU TOOL-0042 has 12 units available": async () => {
          await testDatabase.reset();
          await testDatabase.stock.insert({ sku: "TOOL-0042", warehouse: "EU-1", onHand: 12, reserved: 0 });
        },
        "SKU NOPE-0000 does not exist": async () => {
          await testDatabase.reset();
        },
      },
    }).verifyProvider();
  } finally {
    await server.close();
  }
});
```

अब inventory टीम भरोसे के साथ response पुनर्गठित कर सकती है। अगर वे `sku` और `available` रखते हैं (शायद नए प्रति-warehouse विभाजन से `available` की गणना करते हुए), तो checkout का अनुबंध पास होता है। अगर marketplace feed ने भी एक अनुबंध प्रकाशित किया होता, तो सत्यापन मंगलवार के release से पहले `lastCountedAt` पर उसकी निर्भरता को चिह्नित करता, बात करने वाली टीम का नाम लेते हुए। हर तैनाती से पहले, दोनों pipelines लक्ष्य परिवेश के विरुद्ध broker की `can-i-deploy` जाँच चलाती हैं।

## कब उपयोग करें

- कई टीमें ऐसी सर्विसों की मालिक हैं जो HTTP या messaging पर एक-दूसरे को कॉल करती हैं और स्वतंत्र रूप से तैनात होती हैं।
- एक प्रदाता अपने interface को विकसित करना चाहता है लेकिन नहीं जानता कि उपभोक्ता किन हिस्सों पर निर्भर हैं।
- साझा शुरू-से-अंत परिवेश धीमे, अस्थिर, या releases के लिए एक bottleneck हैं।
- उपभोक्ता और प्रदाता एक संगठन के अंदर हैं, इसलिए उपभोक्ताओं से अनुबंध लिखने और प्रकाशित करने को कहा जा सकता है।
- आप ऐसे उपभोक्ता stubs चाहते हैं जो वास्तविक प्रदाता से भटक न सकें, क्योंकि प्रदाता उन्हें सत्यापित करता है।

## कब उपयोग न करें

- प्रदाता अज्ञात या बाहरी उपभोक्ताओं वाला एक सार्वजनिक API है जो अनुबंध प्रकाशित नहीं करेंगे। इसके बजाय प्रदाता-पक्ष संगतता नियम, [API वर्ज़निंग](../api-वर्ज़निंग/), और schema जाँचें उपयोग करें।
- एक टीम दोनों पक्षों की मालिक है और उन्हें एक साथ तैनात करती है; साधारण एकीकरण tests सरल हैं।
- बातचीत पर जटिल, stateful व्यवहार (लंबे workflows, समय) हावी है जिसे request-response अनुबंध ख़राब तरीक़े से वर्णित करते हैं।
- उपभोक्ता ऐसे अनुबंध लिखेंगे जो प्रदाता के पूरे response को encode करें, अनुबंधों को प्रदाता के schema की एक भंगुर कॉपी में बदलते हुए। पहले उस आदत को ठीक करें, वरना अनुबंध हर बदलाव को रोकेंगे।
- विफलताओं पर कार्य करने की कोई संगठनात्मक इच्छा नहीं। बिना मालिक और बिना बातचीत वाला एक विफल अनुबंध शोर है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| प्रदाता ठीक-ठीक सीखता है कि उपभोक्ता किन fields और व्यवहारों पर निर्भर हैं | हर उपभोक्ता टीम को अनुबंध tests लिखने और बनाए रखने होंगे |
| तोड़ने वाले बदलाव तैनाती से पहले प्रदाता के build में पकड़े जाते हैं | प्रदाता स्थितियों को सावधान setup कोड और test डेटा चाहिए |
| साझा शुरू-से-अंत परिवेशों की अधिकांश ज़रूरत हटाता है | अनुबंध interface को टेस्ट करते हैं, शुरू-से-अंत बिज़नेस व्यवहार को नहीं |
| उपभोक्ता stubs वास्तविक प्रदाता के विरुद्ध सत्यापित होते हैं, इसलिए वे भटक नहीं सकते | अति-निर्दिष्ट अनुबंध उपभोक्ताओं को आकस्मिक विवरणों से जोड़ते हैं |
| एक स्पष्ट संगतता matrix के साथ स्वतंत्र तैनाती सक्षम करता है | tooling और infrastructure (एक broker, pipeline द्वार) चाहिए |

केंद्रीय तनाव सटीकता और युग्मन के बीच है। अनुबंध मूल्यवान हैं क्योंकि वे सटीक रूप से दर्ज करते हैं कि उपभोक्ताओं को क्या चाहिए; वे तब हानिकारक बनते हैं जब उपभोक्ता अपनी ज़रूरत से अधिक दर्ज करते हैं, जिस बिंदु पर प्रदाता आज के response के हर विवरण से बँधा होता है। उपभोक्ता पक्ष पर अनुशासन से हल करें: केवल उन fields पर assert करें जिन्हें आपका कोड पढ़ता है, सटीक मानों के बजाय type-आधारित matchers उपयोग करें, और हर बातचीत को एक व्यवहार पर केंद्रित रखें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **उपभोक्ता के वास्तविक client कोड से अनुबंध लिखें।** वास्तविक client को चलाकर उत्पन्न अनुबंध ऐसी निर्भरताओं का दावा नहीं कर सकते जो कोड में नहीं हैं।
- **शाब्दिक मानों के बजाय matchers उपयोग करें,** सिवाय वहाँ जहाँ सटीक मान ही मुद्दा है (एक status enum, एक त्रुटि कोड)।
- **प्रदाता स्थितियों को बिज़नेस शब्दों में नाम दें** और उनका setup छोटा रखें। वे बनाए रखने में सबसे कठिन हिस्सा हैं।
- **सही उपभोक्ता versions के विरुद्ध सत्यापित करें।** उपभोक्ता की मुख्य शाखा से और वर्तमान में तैनात versions से अनुबंध जाँचें, ताकि आप न तो छोड़ी गई शाखाओं पर रुकें और न ही चल रहे को तोड़ें।
- **merges नहीं, तैनातियाँ रोकें।** अधिकांश टीमें एक विफल अनुबंध को production में तैनाती रोकने देती हैं जबकि फ़ीचर शाखाओं पर काम की अनुमति देती हैं।
- **विफलताओं को बातचीत मानें।** एक विफल अनुबंध एक उपभोक्ता का नाम लेता है। उस टीम से बात करें: अक्सर उपभोक्ता field पर निर्भर होना बंद कर सकता है, या प्रदाता एक [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/) बदलाव से उसे रख सकता है।
- **अनुबंध कार्यात्मक tests नहीं हैं।** वे बातचीत के आकार और अर्थ की जाँच करते हैं, यह नहीं कि inventory अंकगणित सही है। उसके लिए प्रदाता के अपने tests रखें।
- **messaging भी काम करता है।** इवेंट के लिए, उपभोक्ता वह संदेश आकार घोषित करता है जिसे वह संभाल सकता है, और प्रदाता सत्यापित करता है कि उसका producer कोड एक संगत संदेश उत्सर्जित करता है।

## ज्ञात उपयोग

- पैक्ट, realestate.com.au में बना और अब पैक्ट फ़ाउंडेशन द्वारा बनाए रखा गया, कई भाषाओं के लिए उपभोक्ता-चालित अनुबंध लागू करता है, पैक्ट ब्रोकर अनुबंधों और `can-i-deploy` जाँच का प्रबंधन करता है।
- स्प्रिंग क्लाउड कॉन्ट्रैक्ट JVM सर्विसों के लिए उपभोक्ता-चालित अनुबंधों का समर्थन करता है, अनुबंध परिभाषाओं से प्रदाता tests और उपभोक्ता stubs उत्पन्न करते हुए।
- इयान रॉबिन्सन का लेख थॉटवर्क्स में service-oriented architecture काम से निकला, और यह विचार सैम न्यूमैन की *Building Microservices* में शुरू-से-अंत tests के अनुशंसित विकल्प के रूप में आता है।

## संबंधित पैटर्न

- [टॉलरेंट रीडर](../टॉलरेंट-रीडर/): उपभोक्ता-पक्ष आदत जो अनुबंधों को छोटा रखती है; अनुबंध एक सहिष्णु पाठक की निर्भरताओं को दृश्य बनाते हैं।
- [API वर्ज़निंग](../api-वर्ज़निंग/): एक ऐसा बदलाव कैसे ship करें जिसे अनुबंध तोड़ने वाला प्रकट करते हैं।
- [कस्टमर-सप्लायर](../कस्टमर-सप्लायर/): वह टीम संबंध जिसे उपभोक्ता-चालित अनुबंध ठोस बनाते हैं, downstream ग्राहक की ज़रूरतें tests के रूप में लिखी गईं।
- [ओपन होस्ट सर्विस](../ओपन-होस्ट-सर्विस/): कई उपभोक्ताओं के लिए डिज़ाइन किया एक प्रदाता; अनुबंध उसे बताते हैं कि उसके protocol के कौन से हिस्से उपयोग में हैं।
- [टेस्ट स्टब](../टेस्ट-स्टब/): उपभोक्ता पक्ष अपनी अपेक्षाओं से उत्पन्न एक stub के विरुद्ध चलता है।
- [टेस्ट डबल](../टेस्ट-डबल/): व्यापक परिवार; अनुबंध परीक्षण वह है जो एक double को ईमानदार रखता है।
- [कंटीन्यूअस डिलीवरी](../कंटीन्यूअस-डिलीवरी/): अनुबंध सत्यापन तैनाती pipeline में द्वारों में से एक है।
- [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/): अनुबंधों द्वारा यह दिखाने के बाद कि कौन किस पर निर्भर है, एक interface को विकसित करने का सामान्य तरीक़ा।

## संदर्भ और आगे पढ़ने के लिए

- Ian Robinson, “Consumer-Driven Contracts: A Service Evolution Pattern”, martinfowler.com, 2006। <https://martinfowler.com/articles/consumerDrivenContracts.html>
- Martin Fowler, “ContractTest”, martinfowler.com, 2011। <https://martinfowler.com/bliki/ContractTest.html>
- Pact Foundation, “How Pact works”, Pact दस्तावेज़ीकरण। <https://docs.pact.io/getting_started/how_pact_works>
- Pact Foundation, “Pact Broker”, Pact दस्तावेज़ीकरण। <https://docs.pact.io/pact_broker>
- Pact Foundation, Pact JS source repository। <https://github.com/pact-foundation/pact-js>
- Chris Richardson, “Pattern: Consumer-driven contract test”, microservices.io। <https://microservices.io/patterns/testing/service-integration-contract-test.html>
- Toby Clemson, “Testing Strategies in a Microservice Architecture”, martinfowler.com, 2014। <https://martinfowler.com/articles/microservice-testing/>
- Sam Newman, *Building Microservices*, दूसरा संस्करण, O'Reilly Media, 2021। <https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Robert Daigneau, *Service Design Patterns*, Addison-Wesley, 2011, जो अपने सर्विस विकास पैटर्नों में Consumer-Driven Contract को सूचीबद्ध करती है। <https://www.informit.com/store/service-design-patterns-fundamental-design-solutions-9780321544209>
