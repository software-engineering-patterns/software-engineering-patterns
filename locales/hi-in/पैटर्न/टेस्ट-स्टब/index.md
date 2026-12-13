---
title: टेस्ट स्टब
slug: टेस्ट-स्टब
category: testing
kind: pattern
summary: एक सहयोगी को एक ऐसे object से बदलें जो तैयार उत्तर लौटाता है, ताकि एक test वास्तविक निर्भरता को छुए बिना परीक्षण के तहत कोड को किसी भी स्थिति में रख सके, त्रुटियों सहित।
aliases:
  - टेस्ट स्टब
  - स्टब
  - उत्तरदाता
  - विध्वंसक
  - Test Stub
  - Stub
  - Responder
  - Saboteur
tags:
  - unit-testing
  - test-doubles
  - isolation
  - state-verification
related:
  - टेस्ट-डबल
  - मॉक-ऑब्जेक्ट
  - टेस्ट-स्पाई
  - फ़ेक-ऑब्जेक्ट
  - डमी-ऑब्जेक्ट
  - सर्विस-वर्चुअलाइज़ेशन
  - डिपेंडेंसी-इंजेक्शन
  - कमांड-क्वेरी-पृथक्करण
---
# टेस्ट स्टब

## सारांश

एक test stub एक [टेस्ट डबल](../टेस्ट-डबल/) है जो system under test (SUT) द्वारा की गई कॉलों का उत्तर test द्वारा चुने मानों से देता है। यह SUT के *अप्रत्यक्ष इनपुट* नियंत्रित करता है: वह डेटा और त्रुटियाँ जो SUT अपने parameters के बजाय अपने सहयोगियों से प्राप्त करता है। stubs स्वयं कुछ नहीं जाँचते; test इस पर assert करता है कि SUT उत्तरों के साथ क्या करता है। वे सबसे सरल double हैं और, अधिकांश suites में, सबसे आम।

## अन्य नाम

स्टब (stub)। Meszaros दो स्वादों के नाम देते हैं: एक **उत्तरदाता** (responder) वैध मान लौटाता है (एक सफल मूल्य, एक पाया गया ग्राहक), और एक **विध्वंसक** (saboteur) त्रुटियाँ लौटाता है या throw करता है, SUT को उसके विफलता पथों पर ले जाने के लिए। एक test stub को एक [method stub](https://en.wikipedia.org/wiki/Method_stub) से भ्रमित न करें, वह placeholder कार्यान्वयन जो आप production कोड में लिखते हैं जबकि वास्तविक अधूरा है।

## उद्देश्य

सहयोगी प्रतिक्रियाओं के एक दिए समूह के तहत SUT के व्यवहार को परखने योग्य और दोहराने योग्य बनाएँ, उन सहयोगियों को ऐसे objects से बदलकर जिनकी प्रतिक्रियाएँ test पूरी तरह नियंत्रित करता है।

## समस्या

एक checkout पृष्ठ सबसे सस्ता shipping विकल्प दिखाता है जो वादा की गई डिलीवरी खिड़की के भीतर पहुँचता है। इसके पीछे, एक shipping सर्विस तीन carriers से उनकी HTTP APIs पर quotes माँगती है और सबसे अच्छा चुनती है। नियम बताने में सरल और किनारे मामलों से भरे हैं: बंद carrier को छोड़ना होगा, खिड़की से धीमे quotes को अनदेखा करना होगा, बराबरी के लिए एक नियतात्मक विजेता चाहिए, और अगर कोई carrier समय पर डिलीवर नहीं कर सकता, तो checkout को शून्य मूल्य के बजाय एक स्पष्ट त्रुटि दिखानी होगी।

वास्तविक carriers के विरुद्ध इन नियमों को परखना निराशाजनक है। उनकी sandbox APIs जो भी मूल्य चाहें लौटाती हैं, बिना सूचना बदलती हैं, और जब आपको “carrier बंद है” शाखा परखनी हो तो कभी सुविधाजनक रूप से बंद नहीं होतीं। आप एक बराबरी परखने के लिए दो carriers से एक ही मूल्य नहीं लौटवा सकते। और हर test network समय के सेकंड लेता है।

जिस तर्क को आप परखना चाहते हैं वह पूरी तरह shipping सर्विस में रहता है। इसे carriers से जो चाहिए वह बस इनपुट है: एक मूल्य और एक पारगमन समय, या एक त्रुटि। आप उस इनपुट को निर्धारित करना चाहते हैं।

## संदर्भ और प्रभावी कारक

- **SUT का व्यवहार इस पर निर्भर है कि सहयोगी क्या लौटाते हैं।** पाया या नहीं पाया, सस्ता या महँगा, सफलता या विफलता पर शाखाएँ अप्रत्यक्ष इनपुट से चलती हैं।
- **वास्तविक सहयोगियों को चलाना कठिन है।** एक दूरस्थ सर्विस से माँग पर एक विशिष्ट त्रुटि, ख़ाली परिणाम, या किनारे-मामले मान लौटवाना अक्सर असंभव है।
- **विफलता पथ सबसे अधिक मायने रखते हैं और सबसे कम परखे जाते हैं।** timeouts, outages, और विकृत डेटा वहाँ हैं जहाँ से production घटनाएँ आती हैं।
- **tests को परिणामों पर assert करना चाहिए, इस पर नहीं कि वे कैसे पहुँचे।** यह जाँचना कि SUT ने कौन सी queries कीं test को कार्यान्वयन विवरणों से जोड़ता है।
- **stubs केवल वह जानते हैं जो आप उन्हें बताते हैं।** एक stub जो एक ऐसा आकार लौटाता है जिसे वास्तविक सहयोगी कभी उत्पन्न नहीं करता एक ऐसा test बनाता है जो कुछ सिद्ध नहीं करता।

## समाधान

SUT को सहयोगी के लिए एक interface पर निर्भर करवाएँ और, test में, एक ऐसा object पास करें जो तैयार मान लौटाकर उस interface को लागू करता है। फिर test:

1. **stub को configure करता है** उन प्रतिक्रियाओं के साथ जिनकी परिदृश्य को ज़रूरत है, या तो एक छोटी stub class में hard-coded या एक configurable stub के ज़रिए सेट।
2. **SUT का अभ्यास करता है**, जो stub को बुलाता है और तैयार प्रतिक्रियाएँ ऐसे प्राप्त करता है जैसे वे वास्तविक सहयोगी से आई हों।
3. **SUT का परिणाम या state सत्यापित करता है।** stub सत्यापन में कोई भूमिका नहीं निभाता।

प्रतिभागी हैं:

- **System under test**: वह कोड जिसका तर्क सहयोगी के उत्तरों पर निर्भर है।
- **सहयोगी interface**: वह भूमिका जिससे SUT पूछता है, जैसे `CarrierRates`।
- **Test stub**: interface लागू करता है और test के चुने मान या त्रुटियाँ लौटाता है। एक उत्तरदाता मान लौटाता है; एक विध्वंसक विफल होता है।
- **Test**: stub configure करता है, SUT का अभ्यास करता है, और परिणाम पर assert करता है।

पड़ोसी doubles से अंतर दिशा के बारे में है। एक stub डेटा SUT *में* खिलाता है। एक [टेस्ट स्पाई](../टेस्ट-स्पाई/) और एक [मॉक ऑब्जेक्ट](../मॉक-ऑब्जेक्ट/) SUT से *बाहर* आने वाली कॉलों पर नज़र रखते हैं। एक [फ़ेक ऑब्जेक्ट](../फ़ेक-ऑब्जेक्ट/) भी डेटा अंदर खिलाता है, लेकिन वास्तविक state वाले एक काम करने वाले कार्यान्वयन के ज़रिए (एक in-memory store जिसमें आप लिखते और पढ़ते हैं), जहाँ एक stub बस वह लौटाता है जो उसे बताया गया। stubs स्वाभाविक रूप से [कमांड-क्वेरी पृथक्करण](../कमांड-क्वेरी-पृथक्करण/) के साथ जुड़ते हैं: queries को stub करें, और commands को एक spy या mock से सत्यापित करें।

## संरचना

```mermaid
sequenceDiagram
    participant Test
    participant SUT as Shipping service
    participant A as Stub carrier A (responder)
    participant B as Stub carrier B (saboteur)
    Test->>A: configure: 899 cents, 2 days
    Test->>B: configure: throw "carrier down"
    Test->>SUT: choose(parcel)
    SUT->>A: quote(parcel)
    A-->>SUT: 899 cents, 2 days
    SUT->>B: quote(parcel)
    B-->>SUT: error
    SUT-->>Test: carrier A at 899 cents
    Test->>Test: assert on the returned choice
```

अभ्यास के दौरान stubs में जाने वाले तीर SUT द्वारा की गई कॉलें हैं; test कभी उनका निरीक्षण नहीं करता। एकमात्र assertion इस पर है कि SUT ने क्या लौटाया, जो एक stub-आधारित test का मुद्दा है: stub इनपुट नियंत्रित करता है, और SUT का अपना output आपको बताता है कि उसका तर्क सही है या नहीं।

## उदाहरण

shipping सर्विस हर carrier से समानांतर में पूछती है, विफलताओं और धीमे quotes को अनदेखा करती है, और सबसे सस्ता चुनती है। यह बराबरी को पारगमन समय और फिर carrier नाम से तोड़ती है, इसलिए परिणाम नियतात्मक है।

```typescript
// cheapest-shipping.ts
export interface Parcel { weightGrams: number; destinationPostcode: string }
export interface CarrierQuote { carrier: string; amountCents: number; transitDays: number }

export interface CarrierRates {
  readonly carrier: string;
  quote(parcel: Parcel): Promise<CarrierQuote>;
}

export class NoCarrierAvailableError extends Error {
  constructor(readonly maxDays: number, readonly failures: readonly string[]) {
    super(`No carrier can deliver within ${maxDays} days`);
    this.name = "NoCarrierAvailableError";
  }
}

export class CheapestShipping {
  constructor(private readonly carriers: readonly CarrierRates[], private readonly maxDays: number) {}

  async choose(parcel: Parcel): Promise<CarrierQuote> {
    const results = await Promise.allSettled(this.carriers.map((c) => c.quote(parcel)));
    const failures: string[] = [];
    const eligible: CarrierQuote[] = [];
    results.forEach((result, i) => {
      if (result.status === "rejected") failures.push(this.carriers[i]!.carrier);
      else if (result.value.transitDays <= this.maxDays) eligible.push(result.value);
    });
    if (eligible.length === 0) throw new NoCarrierAvailableError(this.maxDays, failures);
    return eligible.toSorted(
      (a, b) => a.amountCents - b.amountCents || a.transitDays - b.transitDays || a.carrier.localeCompare(b.carrier),
    )[0]!;
  }
}
```

stubs छोटे फ़ंक्शन हैं। एक उत्तरदाता बनाता है, एक विध्वंसक, और एक configurable stub जिसका उत्तर इनपुट पर निर्भर है:

```typescript
// carrier-stubs.ts
import type { CarrierQuote, CarrierRates, Parcel } from "./cheapest-shipping.js";

export const responder = (carrier: string, amountCents: number, transitDays = 2): CarrierRates => ({
  carrier,
  quote: async () => ({ carrier, amountCents, transitDays }),
});

export const saboteur = (carrier: string, error: Error = new Error(`${carrier} unavailable`)): CarrierRates => ({
  carrier,
  quote: async () => {
    throw error;
  },
});

// Configurable stub: price by weight band, like a real rate card.
export const rateCard = (carrier: string, bands: Array<[maxGrams: number, cents: number]>, transitDays = 3): CarrierRates => ({
  carrier,
  quote: async (parcel: Parcel): Promise<CarrierQuote> => {
    const band = bands.find(([maxGrams]) => parcel.weightGrams <= maxGrams);
    if (!band) throw new Error(`${carrier} does not take parcels over ${bands.at(-1)?.[0]} g`);
    return { carrier, amountCents: band[1], transitDays };
  },
});
```

हर test carrier व्यवहार की एक छोटी table के रूप में पढ़ता है जिसके बाद चुनाव के बारे में एक अपेक्षा आती है:

```typescript
// cheapest-shipping.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { CheapestShipping, NoCarrierAvailableError, type Parcel } from "./cheapest-shipping.js";
import { rateCard, responder, saboteur } from "./carrier-stubs.js";

const parcel: Parcel = { weightGrams: 1_200, destinationPostcode: "97201" };

test("picks the cheapest carrier", async () => {
  const shipping = new CheapestShipping([responder("parcelco", 1_099), responder("swiftship", 899)], 5);

  const choice = await shipping.choose(parcel);

  assert.equal(choice.carrier, "swiftship");
});

test("skips a carrier that is down", async () => {
  const shipping = new CheapestShipping([saboteur("swiftship"), responder("parcelco", 1_099)], 5);

  const choice = await shipping.choose(parcel);

  assert.deepEqual(choice, { carrier: "parcelco", amountCents: 1_099, transitDays: 2 });
});

test("ignores quotes slower than the delivery window", async () => {
  const shipping = new CheapestShipping([responder("slowpost", 499, 7), responder("parcelco", 1_099, 3)], 5);

  const choice = await shipping.choose(parcel);

  assert.equal(choice.carrier, "parcelco");
});

test("breaks a price tie by speed", async () => {
  const shipping = new CheapestShipping([responder("parcelco", 899, 4), responder("swiftship", 899, 1)], 5);

  const choice = await shipping.choose(parcel);

  assert.equal(choice.carrier, "swiftship");
});

test("uses the carrier's weight band", async () => {
  const shipping = new CheapestShipping([rateCard("parcelco", [[1_000, 699], [5_000, 1_299]])], 5);

  const choice = await shipping.choose(parcel);

  assert.equal(choice.amountCents, 1_299);
});

test("reports which carriers failed when none can deliver", async () => {
  const shipping = new CheapestShipping([saboteur("swiftship"), responder("slowpost", 499, 9)], 5);

  await assert.rejects(shipping.choose(parcel), (error: unknown) => {
    assert.ok(error instanceof NoCarrierAvailableError);
    assert.deepEqual(error.failures, ["swiftship"]);
    return true;
  });
});
```

ध्यान दें कि ये tests क्या नहीं करते: उनमें से कोई नहीं पूछता कि क्या `quote` बुलाया गया, या कितनी बार। अगर shipping सर्विस बाद में quotes cache करती है या carriers को अलग क्रम में बुलाती है, तो हर test फिर भी पास होता है, क्योंकि हर एक केवल परिणाम जाँचता है। यह प्रश्नों का उत्तर देने वाले सहयोगियों के लिए mocks पर stubs को प्राथमिकता देने का मुख्य कारण है।

## कब उपयोग करें

- SUT का तर्क इस पर शाखा करता है कि एक सहयोगी क्या लौटाता है, और आपको हर शाखा का अभ्यास करना है।
- आपको विफलता इनपुट (त्रुटियाँ, timeouts, ख़ाली परिणाम, विकृत डेटा) चाहिए जो वास्तविक सहयोगी माँग पर उत्पन्न नहीं कर सकता। विध्वंसक त्रुटि प्रबंधन परखने का सबसे सस्ता तरीक़ा हैं।
- सहयोगी अनियतात्मक है, जैसे एक घड़ी, एक यादृच्छिक संख्या स्रोत, या एक live मूल्य feed, और test को एक निश्चित मान चाहिए।
- सहयोगी धीमा, दूरस्थ, या अभी बना नहीं है, और परीक्षण के तहत तर्क के लिए केवल इसके उत्तर मायने रखते हैं।
- सहयोगी एक query है, [कमांड-क्वेरी पृथक्करण](../कमांड-क्वेरी-पृथक्करण/) के अर्थ में, इसलिए सत्यापित करने को कोई दुष्प्रभाव नहीं।

## कब उपयोग न करें

- जिस परिणाम की आपको परवाह है वह एक कॉल है जो SUT करता है, जैसे एक संदेश भेजना या एक card से शुल्क लेना। एक stub इसे नहीं देख सकता; एक [टेस्ट स्पाई](../टेस्ट-स्पाई/) या एक [मॉक ऑब्जेक्ट](../मॉक-ऑब्जेक्ट/) उपयोग करें।
- सहयोगी की कॉलों के पार अर्थपूर्ण state है, जैसे एक repository जिसमें SUT लिखता है और बाद में पढ़ता है। हर कॉल को stub करना थकाऊ और नाज़ुक हो जाता है; एक [फ़ेक ऑब्जेक्ट](../फ़ेक-ऑब्जेक्ट/) इसे बेहतर मॉडल करता है।
- वास्तविक सहयोगी तेज़ और नियतात्मक है, जैसे एक value object या एक शुद्ध गणना। इसे उपयोग करें।
- test का उद्देश्य स्वयं integration जाँचना है: HTTP अनुरोध स्वरूप, SQL, प्रतिक्रिया parsing। एक stub ठीक वह कोड बदलता है जिसे आपको परखना है। वास्तविक निर्भरता या एक network-स्तरीय stub server ([सर्विस वर्चुअलाइज़ेशन](../सर्विस-वर्चुअलाइज़ेशन/)) उपयोग करें।
- SUT इस test में कभी सहयोगी को नहीं बुलाता। एक [डमी ऑब्जेक्ट](../डमी-ऑब्जेक्ट/) पास करें, जो उस इरादे को अधिक स्पष्ट रूप से बताता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| माँग पर SUT को किसी भी स्थिति में रखता है, दुर्लभ विफलताओं सहित | तैयार उत्तर उससे भिन्न हो सकते हैं जो वास्तविक सहयोगी लौटाता है |
| tests तेज़ और नियतात्मक हैं | tests तब भी पास होते हैं जब वास्तविक सहयोगी के साथ integration टूटा हो |
| assertions परिणामों पर हैं, इसलिए tests refactoring से बचते हैं | जटिल तर्क वाले stubs अनुरक्षित करने के लिए एक दूसरा कार्यान्वयन बन जाते हैं |
| लिखने और पढ़ने में सबसे सरल प्रकार का double | गहरी कॉल श्रृंखलाओं को stub करना बहुत अधिक युग्मन वाले डिज़ाइन का संकेत देता है, और उसे छिपा सकता है |
| हाथ से लिखा या किसी भी double library के साथ काम करता है | प्रति test कई stubbed कॉलें यह देखना कठिन बनाती हैं कि कौन सा इनपुट मायने रखता है |

केंद्रीय तनाव नियंत्रण और यथार्थवाद के बीच है। एक stub आपको इस पर पूरा नियंत्रण देता है कि SUT क्या देखता है, जो किनारे मामलों को परखने योग्य बनाता है, और यह पूरी तरह काल्पनिक है, यही कारण है कि यह वास्तविक सहयोगी की ग़लतफ़हमी नहीं पकड़ सकता। कल्पना को ईमानदार रखें stub प्रतिक्रियाओं को उन्हीं types से बनाकर जो वास्तविक adapter लौटाता है, stubs को मूर्ख रखकर (एक उत्तर चुनने से परे कोई तर्क नहीं), और वास्तविक adapter को integration या contract tests के एक छोटे समूह से कवर करके।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **stubs को मूर्ख रखें।** एक stub को एक उत्तर चुनना चाहिए, गणना नहीं करनी चाहिए। जब एक stub वास्तविक तर्क उगाता है, तो आपके पास एक [फ़ेक ऑब्जेक्ट](../फ़ेक-ऑब्जेक्ट/) है; इसे जान-बूझकर एक बनाएँ और इसे परखें।
- **stubs पर assert न करें।** यह सत्यापित करना कि एक stubbed query बुलाई गई परिणाम assertion को दोहराता है और test को कार्यान्वयन से जोड़ता है। अगर आपको ज़रूरत महसूस होती है, तो कॉल शायद एक command है, और आपको एक spy चाहिए।
- **उत्तरदाताओं और विध्वंसकों को नाम दें।** `responder` और `saboteur` जैसे helper फ़ंक्शन हर test के परिदृश्य को एक पंक्ति में पठनीय बनाते हैं।
- **अपनी सीमा पर stub करें।** अपने `CarrierRates` interface को stub करें, adapter के अंदर HTTP client को नहीं। एक third-party library के methods को stub करना इसके व्यवहार के बारे में अनुमानों को encode करता है।
- **यथार्थवादी मान उपयोग करें।** वास्तविक-दिखने वाले मूल्य, IDs, और तिथियाँ विफलताओं को समझना आसान बनाती हैं और `0` या ख़ाली strings जैसे defaults के साथ आकस्मिक मिलान से बचाती हैं।
- **समय और यादृच्छिकता को स्रोत पर stub करें।** एक clock और एक ID generator inject करें, और globals को patch करने के बजाय tests में निश्चित वाले पास करें।
- **library stubs ठीक हैं।** जेस्ट और वाइटेस्ट का `fn().mockResolvedValue(...)`, साइनन का `stub().resolves(...)`, मॉकिटो का `when(...).thenReturn(...)`, और मॉक का `Setup(...).Returns(...)` सभी stubs बनाते हैं। जब हाथ से लिखे उतने ही छोटे हों तो उन्हें प्राथमिकता दें, क्योंकि वे पूरी तरह type-जाँचे होते हैं और पढ़ने के लिए किसी framework ज्ञान की ज़रूरत नहीं।

## ज्ञात उपयोग

- जेरार्ड मेसारोस की *xUnit Test Patterns* Test Stub को उसके उत्तरदाता और विध्वंसक रूपांतरों, और configurable और hard-coded रूपों के साथ परिभाषित करती है।
- साइनन.जेएस उत्तरदाता और विध्वंसक दोनों प्रकार के stubs के लिए `returns`, `resolves`, `throws`, और `rejects` विधियों के साथ `sinon.stub()` देता है।
- मॉकिटो के `when(...).thenReturn(...)` और `thenThrow(...)` जावा में stub करने का मानक तरीक़ा हैं।
- वायरमॉक और समान उपकरण पूरी HTTP सर्विसों को network स्तर पर stub करते हैं, वही विचार प्रक्रिया सीमा पर लागू।
- माइक्रोसॉफ़्ट की .NET unit testing सर्वोत्तम प्रथाएँ stubs को mocks से अलग करती हैं और test doubles को उनकी भूमिका से नाम देने की सिफ़ारिश करती हैं।

## संबंधित पैटर्न

- [टेस्ट डबल](../टेस्ट-डबल/): छत्र श्रेणी; एक stub वह double है जो इनपुट देता है।
- [मॉक ऑब्जेक्ट](../मॉक-ऑब्जेक्ट/): बाहर जाने वाली कॉलें सत्यापित करता है; इसे वहाँ उपयोग करें जहाँ एक stub परिणाम नहीं देख सकता।
- [टेस्ट स्पाई](../टेस्ट-स्पाई/): बाद के assertions के लिए बाहर जाने वाली कॉलें दर्ज करता है; अक्सर queries के लिए stubs के साथ जोड़ा जाता है।
- [फ़ेक ऑब्जेक्ट](../फ़ेक-ऑब्जेक्ट/): एक काम करने वाला हल्का कार्यान्वयन, stubs से बेहतर जब सहयोगी की state हो।
- [डमी ऑब्जेक्ट](../डमी-ऑब्जेक्ट/): एक parameter भरता है जो कभी उपयोग नहीं होता, जहाँ एक stub भी बहुत अधिक होगा।
- [सर्विस वर्चुअलाइज़ेशन](../सर्विस-वर्चुअलाइज़ेशन/): network स्तर पर stubbing, पूरी दूरस्थ सर्विसों के लिए।
- [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/): stub SUT में कैसे पहुँचता है।
- [कमांड-क्वेरी पृथक्करण](../कमांड-क्वेरी-पृथक्करण/): queries को stub करें, commands को सत्यापित करें।

## संदर्भ और आगे पढ़ने के लिए

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007। “Test Stub” देखें। <http://xunitpatterns.com/Test%20Stub.html>
- Martin Fowler, “Mocks Aren't Stubs”, martinfowler.com। <https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler, “TestDouble”, martinfowler.com, 2006। <https://martinfowler.com/bliki/TestDouble.html>
- Vladimir Khorikov, *Unit Testing Principles, Practices, and Patterns*, Manning, 2020। stubs (आने वाली अंतःक्रियाएँ) को mocks (बाहर जाने वाली अंतःक्रियाएँ) से अलग करती है। <https://www.manning.com/books/unit-testing>
- Steve Freeman और Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009। <http://www.growing-object-oriented-software.com/>
- Microsoft, “Best practices for writing unit tests”, .NET दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-best-practices>
- Roy Osherove, *The Art of Unit Testing*, दूसरा संस्करण, Manning, 2013।
- Wikipedia, “Test double”। <https://en.wikipedia.org/wiki/Test_double>
