---
title: शेयर्ड फ़िक्स्चर
slug: शेयर्ड-फ़िक्स्चर
category: testing
kind: pattern
summary: एक महँगा test fixture एक बार बनाएँ और इसे कई tests के पार फिर से उपयोग करें, एक तेज़ suite के बदले इस जोखिम को स्वीकार करते हुए कि tests एक-दूसरे को प्रभावित कर सकते हैं।
aliases:
  - शेयर्ड फ़िक्स्चर
  - साझा फ़िक्स्चर
  - साझा संदर्भ
  - पुनः उपयोग किया फ़िक्स्चर
  - Shared Fixture
  - Shared Context
  - Reused Fixture
tags:
  - test-fixtures
  - xunit-patterns
  - test-performance
  - integration-testing
related:
  - फ़्रेश-फ़िक्स्चर
  - चार-चरणीय-टेस्ट
  - ऑब्जेक्ट-मदर
  - अपरिवर्तनीय-ऑब्जेक्ट
  - लेज़ी-इनिशियलाइज़ेशन
  - हर्मेटिक-टेस्ट
  - फ़्लेकी-टेस्ट
  - फ़ेक-ऑब्जेक्ट
---
# शेयर्ड फ़िक्स्चर

## सारांश

एक shared fixture एक बार सेट किया जाता है और फिर कई tests द्वारा उपयोग होता है, कभी-कभी एक पूरे suite द्वारा, हर test के लिए फिर से बनाए जाने के बजाय। यह एक कारण से मौजूद है: कुछ fixtures प्रति test बनाने के लिए बहुत धीमे हैं। क़ीमत युग्मन है, क्योंकि कोई भी test जो fixture बदलता है उसके बाद चलने वाले हर test का परिणाम बदल सकता है। इसे जान-बूझकर उपयोग करें, जब भी हो सके साझा हिस्से को अपरिवर्तनीय रखें, और ऊपर ताज़ा, प्रति-test डेटा की परत रखें।

## अन्य नाम

साझा संदर्भ (Shared Context), पुनः उपयोग किया फ़िक्स्चर (Reused Fixture)। Gerard Meszaros, जो *xUnit Test Patterns* में पैटर्न का वर्णन करते हैं, कम प्रशंसात्मक नाम भी सूचीबद्ध करते हैं जो इसके जोखिमों का संकेत देते हैं: Leftover Fixture और Stale Fixture।

## उद्देश्य

एक महँगे [test fixture](https://en.wikipedia.org/wiki/Test_fixture) की लागत को कई tests पर फैलाकर एक test suite को तेज़ चलाएँ, जबकि उन tests के बीच अंतःक्रियाओं को सीमित रखें।

## समस्या

एक pricing टीम एक quote engine परखती है जो carts पर छूट, कर नियम, और मुद्रा रूपांतरण लागू करता है। यथार्थवादी tests को वास्तविक product catalog चाहिए: श्रेणियों, कर वर्गों, और bundle परिभाषाओं के साथ 40,000 SKUs, एक snapshot file से लोड और lookup के लिए indexed। लोड और index करने में चार सेकंड लगते हैं। suite में 600 tests हैं।

एक [फ़्रेश फ़िक्स्चर](../फ़्रेश-फ़िक्स्चर/) के साथ, suite वही catalog फिर से लोड करने के अलावा कुछ न करते हुए 40 मिनट बिताएगा। developers इसे स्थानीय रूप से चलाना बंद कर देंगे, और CI एकमात्र जगह बन जाएगी जहाँ किसी को regressions का पता चलता है।

स्पष्ट सुधार, catalog को एक शीर्ष-स्तरीय hook में एक बार लोड करना, उस दिन तक सुंदर काम करता है जब कोई एक test लिखता है जो एक product को बंद के रूप में चिह्नित करता है यह जाँचने के लिए कि इसका quote नहीं दिया जा सकता। वह test पास होता है। suite का अगला run भी, लेकिन अब तीन दूसरे tests जो उस product का quote देते हैं विफल होते हैं, हालाँकि केवल तब जब वे बंद करने वाले test के बाद चलते हैं, और केवल CI पर जहाँ क्रम अलग है। टीम ने धीमे tests को अनियमित tests से बदल लिया है।

चुनौती गति रखने और अनियमित व्यवहार खोने की है।

## संदर्भ और प्रभावी कारक

- **कुछ setup वास्तव में महँगा है।** बड़ा संदर्भ डेटा लोड करना, एक डेटाबेस या browser शुरू करना, एक application boot करना, एक मॉडल compile या train करना।
- **धीमे suites चलाए नहीं जाते।** मिनट लेने वाली प्रतिक्रिया developer व्यवहार को बदतर बदलती है।
- **साझा परिवर्तनशील state tests को जोड़ती है।** एक test के writes दूसरे test की पूर्व-शर्तें बन जाते हैं।
- **test क्रम की गारंटी नहीं है।** runners tests को shuffle, filter, या समानांतर कर सकते हैं।
- **shared fixtures tests को अस्पष्ट बनाते हैं।** जब जिस डेटा पर एक test निर्भर है वह कहीं और बना था, तो पाठक नहीं देख सकता कि अपेक्षित मान वैसे क्यों हैं।
- **सामान्य fixtures बढ़ते हैं।** कई tests की सेवा के लिए डिज़ाइन किया एक fixture उन सभी के लिए डेटा जमा करता है और बदलाव के प्रति नाज़ुक हो जाता है।

## समाधान

fixture को एक बार बनाएँ, एक अकेले test से व्यापक दायरे पर (प्रति file, प्रति suite, प्रति worker process, या test run से पहले भी), और tests को इस तक पहुँच दें। फिर अनुशासन से जोखिम प्रबंधित करें:

1. **केवल वह साझा करें जो महँगा है।** catalog, डेटाबेस server, browser process। सस्ते, test-विशिष्ट डेटा को ताज़ा रखें।
2. **साझा हिस्से को अपरिवर्तनीय बनाएँ**, या परंपरा से इसे केवल-पढ़ने वाला मानें और उस परंपरा को लागू करें। Meszaros इसे एक Immutable Shared Fixture कहते हैं, और यह अधिकांश ख़तरा हटाता है।
3. **writes को अलग करें।** जब tests को लिखना हो, तो उस डेटा में लिखें जिसके केवल वे स्वामी हैं: अद्वितीय IDs, एक प्रति-test लेनदेन, एक प्रति-test copy।
4. **पहुँच को इरादा-प्रकट करने वाला बनाएँ।** hard-coded SKUs के बजाय `catalog.aStandardRatedProduct()` जैसे finder helpers उपयोग करें, ताकि test कहे कि उसे किस प्रकार का डेटा चाहिए।

Meszaros fixture सेट करने के कई तरीक़ों का वर्णन करते हैं:

- **Prebuilt fixture**: test run से पहले बना, उदाहरण के लिए एक seeded डेटाबेस image।
- **Lazy setup**: पहला test जिसे fixture चाहिए इसे बनाता है, और बाद के tests इसे फिर से उपयोग करते हैं।
- **Suite fixture setup**: `beforeAll`, `@BeforeAll`, या `setUpClass` जैसा एक framework hook इसे प्रति समूह एक बार बनाता है।
- **Setup decorator**: एक suite के इर्द-गिर्द एक wrapper जो पहले सेट करता है और बाद में गिराता है।
- **Chained tests**: हर test पिछले द्वारा छोड़ी state उपयोग करता है। यह सबसे जोखिम भरा रूपांतर है और शायद ही कभी एक अच्छा विचार।

प्रतिभागी हैं स्वयं shared fixture, इसे बनाने वाला hook या lazy accessor, इसे पढ़ने वाले tests, और, सुरक्षित डिज़ाइनों में, किसी भी परिवर्तनशील चीज़ के लिए एक ताज़ा प्रति-test परत।

## संरचना

```mermaid
flowchart TB
    subgraph Suite["Test file or suite"]
        BA["beforeAll: load catalog once"] --> SF[("Shared fixture: frozen catalog")]
        subgraph T1["Test 1"]
            F1["fresh cart and promo"] --> E1["quote(cart)"]
        end
        subgraph T2["Test 2"]
            F2["fresh cart"] --> E2["quote(cart)"]
        end
        SF -.read only.-> E1
        SF -.read only.-> E2
    end
```

महँगा catalog एक suite-स्तरीय hook में एक बार बनता है और freeze किया जाता है। हर test अपने छोटे, सस्ते objects (एक cart, एक promotion) बनाता है और उन्हें engine को पास करता है, जो साझा catalog पढ़ता है लेकिन इसे बदल नहीं सकता। एक test जिसे एक संशोधित catalog चाहिए साझा को संपादित करने के बजाय एक निजी copy व्युत्पन्न करता है।

## उदाहरण

परीक्षण के तहत engine और एक catalog जिसे लोड करना महँगा है:

```typescript
import { readFile } from "node:fs/promises";

export interface Product {
  readonly sku: string;
  readonly priceCents: number;
  readonly taxClass: "standard" | "reduced" | "zero";
  readonly discontinued: boolean;
}

export class Catalog {
  private constructor(private readonly bySku: ReadonlyMap<string, Product>) {}

  static async load(path: string): Promise<Catalog> {
    const raw = JSON.parse(await readFile(path, "utf8")) as Product[];
    const index = new Map(raw.map((p) => [p.sku, Object.freeze({ ...p })]));
    return new Catalog(index);
  }

  get(sku: string): Product {
    const product = this.bySku.get(sku);
    if (!product) throw new Error(`Unknown SKU ${sku}`);
    return product;
  }

  find(predicate: (p: Product) => boolean): Product {
    for (const product of this.bySku.values()) if (predicate(product)) return product;
    throw new Error("No product matches the requested criteria");
  }

  // Returns a new catalog; the original is untouched.
  with(product: Product): Catalog {
    return new Catalog(new Map([...this.bySku, [product.sku, Object.freeze({ ...product })]]));
  }
}

const TAX_RATES = { standard: 0.2, reduced: 0.05, zero: 0 } as const;

export class QuoteEngine {
  constructor(private readonly catalog: Catalog) {}

  quote(lines: ReadonlyArray<{ sku: string; quantity: number }>, percentOff = 0): { netCents: number; taxCents: number } {
    let netCents = 0;
    let taxCents = 0;
    for (const { sku, quantity } of lines) {
      const product = this.catalog.get(sku);
      if (product.discontinued) throw new Error(`${sku} is discontinued`);
      const lineNet = Math.round(product.priceCents * quantity * (1 - percentOff / 100));
      netCents += lineNet;
      taxCents += Math.round(lineNet * TAX_RATES[product.taxClass]);
    }
    return { netCents, taxCents };
  }
}
```

tests एक catalog साझा करते हैं, lazily और प्रति worker process केवल एक बार लोड। हर test अपना engine और cart बनाता है, और finder helpers उपयोग करता है ताकि यह उन विशिष्ट SKUs पर निर्भर न हो जो अगले snapshot में बदल सकते हैं।

```typescript
import { test, describe, before } from "node:test";
import assert from "node:assert/strict";

let catalogPromise: Promise<Catalog> | undefined;
function sharedCatalog(): Promise<Catalog> {
  // Lazy setup: the first caller pays the four seconds; everyone else reuses the result.
  catalogPromise ??= Catalog.load(new URL("./fixtures/catalog-snapshot.json", import.meta.url).pathname);
  return catalogPromise;
}

describe("QuoteEngine", () => {
  let catalog: Catalog;

  before(async () => {
    catalog = await sharedCatalog();
  });

  const anActive = (taxClass: Product["taxClass"]) => (p: Product) => !p.discontinued && p.taxClass === taxClass;

  test("standard-rated items carry 20 percent tax", () => {
    const product = catalog.find(anActive("standard"));
    const { netCents, taxCents } = new QuoteEngine(catalog).quote([{ sku: product.sku, quantity: 2 }]);

    assert.equal(netCents, product.priceCents * 2);
    assert.equal(taxCents, Math.round(netCents * 0.2));
  });

  test("a percentage discount reduces net before tax", () => {
    const product = catalog.find(anActive("reduced"));
    const { netCents, taxCents } = new QuoteEngine(catalog).quote([{ sku: product.sku, quantity: 1 }], 10);

    assert.equal(netCents, Math.round(product.priceCents * 0.9));
    assert.equal(taxCents, Math.round(netCents * 0.05));
  });

  test("discontinued products cannot be quoted", () => {
    // Derive a private catalog instead of mutating the shared one.
    const product = catalog.find(anActive("standard"));
    const privateCatalog = catalog.with({ ...product, discontinued: true });

    assert.throws(() => new QuoteEngine(privateCatalog).quote([{ sku: product.sku, quantity: 1 }]), /discontinued/);
    assert.equal(catalog.get(product.sku).discontinued, false); // the shared fixture is unchanged
  });
});
```

तीन विकल्प इस shared fixture को सुरक्षित बनाते हैं। products `Object.freeze` से freeze हैं, इसलिए एक आकस्मिक `product.discontinued = true` बाद के tests को चुपचाप दूषित करने के बजाय strict-mode कोड में एक `TypeError` throw करता है। catalog कोई बदलने वाले methods उजागर नहीं करता; `with` एक copy लौटाता है, [अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/) पैटर्न का एक अनुप्रयोग। और tests hard-coded SKU के बजाय अर्थ से डेटा खोजते हैं (“एक सक्रिय, मानक-दर product”), इसलिए वे स्वयं को समझाते हैं और catalog अद्यतनों से बचते हैं।

वही संरचना infrastructure के लिए काम करती है। एक suite एक global setup चरण में एक डेटाबेस container शुरू कर सकता है और इसे सभी test files के पार साझा कर सकता है, जबकि हर test अपनी उत्पन्न tenant या ग्राहक ID के तहत पंक्तियाँ डालता है, या एक लेनदेन के अंदर चलता है जो rollback होता है। server साझा है; डेटा ताज़ा है।

## कब उपयोग करें

- fixture बनाना महँगा है और लिखे जाने से कहीं अधिक पढ़ा जाता है: संदर्भ डेटा, configuration, बड़ी lookup tables, compiled artifacts।
- महँगा हिस्सा infrastructure है (एक डेटाबेस server, एक message broker, एक browser) और आप इसके भीतर हर test के डेटा को अलग कर सकते हैं।
- मापा गया setup समय suite पर हावी है, और धीमापन बदल रहा है कि developers कितनी बार tests चलाते हैं।
- स्वीकृति या end-to-end suites जहाँ प्रति test एक बार system under test boot करना अव्यावहारिक है।
- fixture को अपरिवर्तनीय बनाया जा सकता है, या tests को सस्ते में निजी copies दी जा सकती हैं।

## कब उपयोग न करें

- fixture सस्ता है। प्रति test कुछ in-memory objects बनाने की लागत microseconds है; उन्हें साझा करना कुछ नहीं ख़रीदता और बहुत जोखिम लेता है। एक [फ़्रेश फ़िक्स्चर](../फ़्रेश-फ़िक्स्चर/) उपयोग करें।
- tests को fixture बदलना है और आप उन्हें निजी copies या अलग keys नहीं दे सकते।
- उद्देश्य setup कोड लिखने से बचना है, समय बचाना नहीं। इसके बजाय एक [ऑब्जेक्ट मदर](../ऑब्जेक्ट-मदर/) जैसे helpers उपयोग करें; साझा setup कोड ठीक है, साझा state जोखिम है।
- tests समानांतर में चलते हैं और fixture परिवर्तनशील है। समवर्ती लेखक कभी-कभार की विफलताओं को लगातार में बदल देते हैं।
- आप chained tests पर विचार कर रहे हैं, जहाँ हर एक पिछले test के बचे हुए पर निर्भर है। इसके बजाय एक लंबा परिदृश्य test लिखें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| setup महँगा होने पर बहुत तेज़ suites | tests साझा state के ज़रिए परस्पर क्रिया कर सकते हैं, अनियमित विफलताएँ पैदा करते हुए |
| यथार्थवादी, समृद्ध डेटा जिसे प्रति test बनाना थकाऊ होगा | tests पढ़ने में कठिन हो जाते हैं क्योंकि उनकी पूर्व-शर्तें कहीं और रहती हैं |
| भारी setup अनुरक्षित करने के लिए एक जगह | सामान्य-उद्देश्य fixtures बढ़ते हैं और बदलाव के प्रति नाज़ुक हो जाते हैं |
| containers और browsers जैसे infrastructure के साथ अच्छा काम करता है | क्रम निर्भरता bugs छिपाती है और अकेले-test runs को अविश्वसनीय बनाती है |
| अपरिवर्तनीय रूपांतर लगभग fresh fixtures जितने सुरक्षित हैं | साझा संसाधनों का teardown भूलना या ग़लत करना आसान है |

केंद्रीय तनाव गति बनाम स्वतंत्रता है। एक fixture साझा करने वाला हर test समय के बदले अपने अलगाव का कुछ हिस्सा छोड़ता है। समाधान जितना कम हो सके, जितना अपरिवर्तनीय हो सके साझा करना है: महँगी, स्थिर नींव (एक server, एक frozen catalog) साझा करें, और एक test जो कुछ बदलता है उसे ताज़ा और निजी रखें। किसी भी परिवर्तनशील साझा state को होने की प्रतीक्षा करते एक दोष के रूप में मानें, और CI पर suite को यादृच्छिक क्रम में चलाएँ ताकि छिपी निर्भरताएँ एक बुरे सप्ताह के बजाय जल्दी सामने आएँ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **इसे freeze करें।** TypeScript में, `readonly` types compile समय पर परिवर्तन पकड़ते हैं और `Object.freeze` उन्हें run समय पर पकड़ता है। shared fixtures के लिए दोनों उपयोग करें।
- **क्रम को यादृच्छिक करें।** कई runners tests को shuffle कर सकते हैं। ऐसा नियमित रूप से करना उस क्रम निर्भरता को उजागर करता है जो एक shared fixture लाता है।
- **दायरे को ईमानदारी से नाम दें।** एक file में `beforeAll` उस file के पार साझा करता है; global setup run के पार साझा करता है; एक prebuilt डेटाबेस runs के पार साझा करता है। दायरा जितना व्यापक, अपरिवर्तनीयता अनुशासन उतना मज़बूत होना चाहिए।
- **finder methods उपयोग करें।** Meszaros उन tests की अस्पष्टता घटाने के लिए इरादा-प्रकट करने वाले नामों वाले finder methods की सिफ़ारिश करते हैं जिनका डेटा कहीं और बना।
- **अकेले tests नियमित रूप से चलाएँ।** एक test जो अकेले विफल होता है लेकिन suite में पास होता है (एक अकेला test) उस setup पर निर्भर है जो यह नहीं करता।
- **key द्वारा writes को अलग करें।** जब कई tests एक साझा डेटाबेस में लिखते हैं, तो हर test को अद्वितीय पहचानकर्ता दें ताकि उन पहचानकर्ताओं तक सीमित queries केवल इसकी पंक्तियाँ देखें।
- **साझा संसाधन की सफ़ाई एक बार करें।** हर `beforeAll` को एक `afterAll` के साथ जोड़ें, और teardown को एक आंशिक रूप से विफल setup सहन करने दें।

## ज्ञात उपयोग

- जेयूनिट 5 का `@BeforeAll` और `@AfterAll` प्रति test class एक बार fixtures सेट करते और गिराते हैं।
- पाइटेस्ट fixtures `scope="module"` या `scope="session"` के साथ एक module या पूरे run के पार साझा होते हैं।
- जेस्ट के `globalSetup` और `globalTeardown` विकल्प प्रति test run एक बार चलते हैं, आमतौर पर साझा डेटाबेस या servers शुरू करने के लिए।
- रूबी ऑन रेल्स fixtures YAML डेटा को test डेटाबेस में लोड करते हैं और writes को लीक होने से रोकने के लिए प्रति-test लेनदेन पर निर्भर हैं।
- टेस्टकंटेनर्स दस्तावेज़ीकरण दोहराई startup लागत से बचने के लिए test classes के पार एक container साझा करने का वर्णन करता है।

## संबंधित पैटर्न

- [फ़्रेश फ़िक्स्चर](../फ़्रेश-फ़िक्स्चर/): विपरीत रणनीति; इसे प्राथमिकता दें जब तक setup लागत साझा करने पर बाध्य न करे।
- [चार-चरणीय टेस्ट](../चार-चरणीय-टेस्ट/): एक shared fixture setup चरण का हिस्सा अलग test से बाहर ले जाता है।
- [ऑब्जेक्ट मदर](../ऑब्जेक्ट-मदर/): state साझा किए बिना setup कोड साझा करता है, अक्सर दोहराव का बेहतर उत्तर।
- [अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/): वह तकनीक जो एक shared fixture को सुरक्षित बनाती है।
- [लेज़ी इनिशियलाइज़ेशन](../लेज़ी-इनिशियलाइज़ेशन/): एक shared fixture के lazy setup के पीछे का तंत्र।
- [हर्मेटिक टेस्ट](../हर्मेटिक-टेस्ट/): साझा बाहरी संसाधन hermeticity को ख़तरे में डालते हैं जब तक डेटा अलग न हो।
- [फ़्लेकी टेस्ट](../फ़्लेकी-टेस्ट/): परिवर्तनशील shared fixtures flakiness का एक प्रमुख कारण हैं।
- [फ़ेक ऑब्जेक्ट](../फ़ेक-ऑब्जेक्ट/): एक तेज़ fake एक fresh fixture को इतना सस्ता बना सकता है कि साझा करना अनावश्यक हो जाए।

## संदर्भ और आगे पढ़ने के लिए

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007। <https://www.informit.com/store/xunit-test-patterns-refactoring-test-code-9780131495050>
- Gerard Meszaros, “Shared Fixture”, xunitpatterns.com। <http://xunitpatterns.com/Shared%20Fixture.html>
- Gerard Meszaros, “Erratic Test”, xunitpatterns.com। <http://xunitpatterns.com/Erratic%20Test.html>
- Martin Fowler, “Eradicating Non-Determinism in Tests”, martinfowler.com, 2011। <https://martinfowler.com/articles/nonDeterminism.html>
- pytest दस्तावेज़ीकरण, “How to use fixtures”। <https://docs.pytest.org/en/stable/how-to/fixtures.html>
- Jest दस्तावेज़ीकरण, “Setup and Teardown”। <https://jestjs.io/docs/setup-teardown>
- JUnit 5 User Guide। <https://junit.org/junit5/docs/current/user-guide/>
- Testcontainers। <https://testcontainers.com/>
- Wikipedia, “Test fixture”। <https://en.wikipedia.org/wiki/Test_fixture>
