---
title: डमी ऑब्जेक्ट
slug: डमी-ऑब्जेक्ट
category: testing
kind: pattern
summary: एक placeholder object पास करें जिसे परीक्षण के तहत कोड कभी उपयोग नहीं करता, केवल एक parameter सूची या constructor को संतुष्ट करने के लिए, ताकि test छोटा रहे और स्पष्ट रूप से कहे कि क्या मायने नहीं रखता।
aliases:
  - डमी ऑब्जेक्ट
  - डमी
  - डमी पैरामीटर
  - डमी मान
  - प्लेसहोल्डर
  - Dummy Object
  - Dummy
  - Dummy parameter
  - Dummy value
  - Placeholder
tags:
  - test-doubles
  - unit-testing
  - xunit-patterns
  - test-readability
related:
  - टेस्ट-डबल
  - टेस्ट-स्टब
  - फ़ेक-ऑब्जेक्ट
  - टेस्ट-स्पाई
  - नल-ऑब्जेक्ट
  - ऑब्जेक्ट-मदर
  - टेस्ट-डेटा-बिल्डर
  - इंटरफ़ेस-पृथक्करण-सिद्धांत
---
# डमी ऑब्जेक्ट

## सारांश

एक dummy object एक argument है जिसे आप केवल इसलिए पास करते हैं क्योंकि एक signature इसकी माँग करता है। परीक्षण के तहत कोड इसे संग्रहीत करता है या अनदेखा करता है, लेकिन test द्वारा अभ्यास किए पथ पर इसे कभी नहीं बुलाता। एक dummy उपयोग करना अप्रासंगिक setup को test से बाहर रखता है और पाठक को एक नज़र में बताता है, “यह parameter जाँचे जा रहे में कोई भूमिका नहीं निभाता”। एक अच्छा dummy ज़ोर से विफल होता है अगर कुछ भी इसे छूता है।

## अन्य नाम

डमी (dummy), डमी पैरामीटर, डमी मान, प्लेसहोल्डर। Gerard Meszaros ये नाम *xUnit Test Patterns* में सूचीबद्ध करते हैं, जहाँ Dummy Object [test double](https://en.wikipedia.org/wiki/Test_double) के पाँच प्रकारों में सबसे सरल है। वे इसे value पैटर्नों के साथ समूहित करते हैं क्योंकि इसे किसी व्यवहार के बजाय इसकी अप्रासंगिकता के लिए चुना जाता है।

## उद्देश्य

एक आवश्यक parameter, field, या constructor argument को सबसे सस्ते संभव स्थानापन्न से संतुष्ट करें जब मान परीक्षण के तहत व्यवहार के लिए अप्रासंगिक हो, और उस अप्रासंगिकता को स्पष्ट करें।

## समस्या

आप परखना चाहते हैं कि एक invoice अपने line items को सही ढंग से जोड़ता है। `Invoice` constructor एक `Customer` लेता है, क्योंकि invoice अंततः एक billing पता print करेगा और एक भुगतान अवधि खोजेगा। एक वास्तविक ग्राहक बनाने का मतलब है एक `Address`, एक `PaymentTerms` object, और एक `CreditProfile` बनाना, जो बदले में एक credit bureau client चाहता है। इसमें से कुछ भी उस अंकगणित को प्रभावित नहीं करता जिसे आप परखने आए।

इसलिए test में setup की दस पंक्तियाँ बढ़ जाती हैं जिनका इसके मुद्दे से कोई लेना-देना नहीं। इससे भी बुरा, वे पंक्तियाँ ग़लत बात कहती हैं: एक पाठक net-30 शर्तों और 5,000 यूरो की credit सीमा वाले Lisbon के एक ग्राहक को देखता है और उचित रूप से मानता है कि वे विवरण subtotal के लिए मायने रखते हैं। जब कोई बाद में `Customer` में एक आवश्यक field जोड़ता है, तो यह test भी टूटता है, भले ही इसे ग्राहकों की कभी परवाह नहीं थी। Meszaros सामान्य समस्या को एक obscure test कहते हैं: test के आवश्यक विवरण आकस्मिक विवरणों के नीचे दबे हैं।

सर्विसों के साथ भी यही होता है। एक `ParcelPlanner` अपने constructor में एक logger, एक metrics client, और एक alerting client लेता है, और आप एक शुद्ध method परख रहे हैं जो items को parcels में बाँटता है। उन objects के लिए वास्तविक सहयोगी, या सावधानी से configured mocks, बनाना जिन्हें method कभी नहीं छूता व्यर्थ प्रयास और भ्रामक शोर है।

## संदर्भ और प्रभावी कारक

- **signatures production ज़रूरतों से तय होते हैं।** constructors और methods को ऐसे arguments चाहिए जिन्हें एक विशेष कोड पथ उपयोग नहीं कर सकता।
- **tests दस्तावेज़ीकरण हैं।** एक test में हर मान सुझाता है कि वह मायने रखता है। अप्रासंगिक विवरण पाठकों को भ्रमित करता है।
- **setup लागत प्रासंगिकता से मेल खानी चाहिए।** अनुपयोगी parameters के लिए विस्तृत objects बनाना लेखन और अनुरक्षण को धीमा करता है।
- **चुपचाप दुरुपयोग ख़तरनाक है।** अगर एक “dummy” गुप्त रूप से उपयोग होता है, तो test ग़लत कारण से पास हो सकता है।
- **type systems placeholders का विरोध करते हैं।** TypeScript में, `null` या `{}` को आमतौर पर एक cast चाहिए, और झूठ बोलने वाला एक cast एक वास्तविक निर्भरता छिपा सकता है।

## समाधान

एक ऐसा object पास करें जो आवश्यक type के अनुरूप है, कोई अर्थपूर्ण state नहीं रखता, और कुछ नहीं करता। इसे ऐसा नाम दें कि पाठक जाने कि यह एक placeholder है (`dummyCustomer`, `unusedLogger`)। आदर्श रूप से, इसे एक वर्णनात्मक त्रुटि throw करने दें अगर कोई member पहुँचा जाए, ताकि जिस दिन SUT इस पर निर्भर होने लगे, test तुरंत विफल हो और कारण की ओर इशारा करे।

प्रतिभागी हैं:

- **System under test (SUT)**: वह कोड जिसके signature को argument चाहिए।
- **आवश्यक सहयोगी type**: वह interface या class जिसके रूप में parameter घोषित है।
- **Dummy object**: उस type का एक स्थानापन्न जो कभी अर्थपूर्ण रूप से उपयोग नहीं होता।
- **Test**: dummy पास करता है और केवल उस व्यवहार पर assert करता है जिसमें यह शामिल नहीं।

एक dummy दूसरे doubles से इस बात में भिन्न है कि इससे क्या अपेक्षित है। एक [टेस्ट स्टब](../टेस्ट-स्टब/) को उपयोगी मान लौटाने होंगे, एक [टेस्ट स्पाई](../टेस्ट-स्पाई/) को कॉलें दर्ज करनी होंगी, और एक [फ़ेक ऑब्जेक्ट](../फ़ेक-ऑब्जेक्ट/) को काम करना होगा। एक dummy को केवल मौजूद होना है।

## संरचना

```mermaid
flowchart LR
    T[Test] -->|creates| D["dummy Customer"]
    T -->|"new Invoice(dummy, taxPolicy)"| S[Invoice SUT]
    T -->|"addLine, subtotalCents"| S
    S -.->|"holds reference, never calls"| D
    D -.->|"throws if touched"| X[Descriptive error]
```

test एक dummy बनाता है और इसे उन सहयोगियों के साथ SUT को सौंपता है जो मायने रखते हैं। SUT dummy का एक reference रखता है लेकिन, test द्वारा अभ्यास किए पथ पर, इससे कभी पढ़ता या इसे बुलाता नहीं। अगर एक भविष्य का बदलाव इसे छूता है, तो dummy स्वयं और पहुँचे member का नाम देने वाली एक त्रुटि throw करता है।

## उदाहरण

production कोड: एक invoice जिसे rendering के लिए एक ग्राहक, और योग के लिए एक कर नीति चाहिए।

```typescript
export interface Customer {
  readonly id: string;
  readonly billingAddress: { line1: string; city: string; country: string };
  paymentTermsDays(): number;
}

export interface TaxPolicy {
  rateFor(sku: string): number; // for example 0.23 for 23 percent
}

export class Invoice {
  private readonly lines: Array<{ sku: string; unitPriceCents: number; quantity: number }> = [];

  constructor(private readonly customer: Customer, private readonly taxPolicy: TaxPolicy) {}

  addLine(sku: string, unitPriceCents: number, quantity: number): void {
    if (quantity <= 0) throw new RangeError("quantity must be positive");
    this.lines.push({ sku, unitPriceCents, quantity });
  }

  subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  }

  taxCents(): number {
    return this.lines.reduce(
      (sum, l) => sum + Math.round(l.unitPriceCents * l.quantity * this.taxPolicy.rateFor(l.sku)),
      0,
    );
  }

  dueDate(issuedOn: Date): Date {
    const due = new Date(issuedOn);
    due.setUTCDate(due.getUTCDate() + this.customer.paymentTermsDays());
    return due;
  }
}
```

एक फिर से उपयोग योग्य dummy factory। यह एक `Proxy` उपयोग करती है ताकि कोई भी property पहुँच throw करे, कुछ symbol और `then` lookups के अपवाद के साथ जो runtimes और assertion libraries एक मान का निरीक्षण या await करते समय करते हैं।

```typescript
export function dummy<T extends object>(name: string): T {
  return new Proxy({} as T, {
    get(_target, property) {
      if (typeof property === "symbol" || property === "then") return undefined;
      throw new Error(`Dummy ${name} was used: tried to access "${property}". Pass a real object, stub, or fake instead.`);
    },
  });
}
```

tests। अंकगणित tests एक dummy ग्राहक पास करते हैं, और due-date test, जिसे ग्राहक की ज़रूरत है, इसके बजाय एक न्यूनतम stub उपयोग करता है।

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

const flatTax: TaxPolicy = { rateFor: () => 0.2 };

test("subtotal sums unit price times quantity across lines", () => {
  const invoice = new Invoice(dummy<Customer>("customer"), flatTax);
  invoice.addLine("MUG-01", 1_250, 2);
  invoice.addLine("TEA-02", 899, 1);

  assert.equal(invoice.subtotalCents(), 3_399);
});

test("tax is computed per line and rounded to the cent", () => {
  const invoice = new Invoice(dummy<Customer>("customer"), flatTax);
  invoice.addLine("MUG-01", 1_249, 1);

  assert.equal(invoice.taxCents(), 250);
});

test("due date follows the customer's payment terms", () => {
  const net30: Customer = { ...dummy<Customer>("customer"), paymentTermsDays: () => 30 };
  const invoice = new Invoice(net30, dummy<TaxPolicy>("taxPolicy"));

  assert.deepEqual(invoice.dueDate(new Date("2026-04-01T00:00:00Z")), new Date("2026-05-01T00:00:00Z"));
});
```

अंतिम test में एक जाल है जो बताने योग्य है: एक proxy को spread करना केवल उसकी अपनी enumerable properties copy करता है, और इस proxy की कोई नहीं है, इसलिए `net30` एक method वाला एक सामान्य object है। अगर `dueDate` बाद में `customer.billingAddress` पढ़ता है, तो इसे एक त्रुटि के बजाय `undefined` मिलता है। एक stub के लिए यह स्वीकार्य है, लेकिन यह दिखाता है कि एक dummy को जैसा है वैसा पास क्यों किया जाना चाहिए और कभी आंशिक रूप से “भरा” नहीं जाना चाहिए। जब एक test को कुछ व्यवहार चाहिए, तो एक उचित [टेस्ट स्टब](../टेस्ट-स्टब/) लिखें।

यहाँ वही विचार सर्विस constructors पर लागू है, जहाँ dummies सबसे आम हैं:

```typescript
interface Logger { info(message: string, fields?: Record<string, unknown>): void }
interface Alerting { page(summary: string): Promise<void> }

export class ParcelPlanner {
  constructor(
    private readonly maxParcelGrams: number,
    private readonly logger: Logger,
    private readonly alerting: Alerting,
  ) {}

  split(items: ReadonlyArray<{ sku: string; grams: number }>): Array<Array<{ sku: string; grams: number }>> {
    const parcels: Array<Array<{ sku: string; grams: number }>> = [];
    let current: Array<{ sku: string; grams: number }> = [];
    let weight = 0;
    for (const item of [...items].sort((a, b) => b.grams - a.grams)) {
      if (item.grams > this.maxParcelGrams) throw new RangeError(`${item.sku} exceeds parcel limit`);
      if (weight + item.grams > this.maxParcelGrams) {
        parcels.push(current);
        current = [];
        weight = 0;
      }
      current.push(item);
      weight += item.grams;
    }
    if (current.length > 0) parcels.push(current);
    return parcels;
  }
}

test("items are packed heaviest first into parcels under the limit", () => {
  const planner = new ParcelPlanner(5_000, dummy<Logger>("logger"), dummy<Alerting>("alerting"));

  const parcels = planner.split([
    { sku: "KETTLE", grams: 1_800 },
    { sku: "CAST-IRON-PAN", grams: 3_900 },
    { sku: "MUG-01", grams: 400 },
  ]);

  assert.deepEqual(parcels.map((p) => p.map((i) => i.sku)), [["CAST-IRON-PAN"], ["KETTLE", "MUG-01"]]);
});
```

## कब उपयोग करें

- एक constructor या method को एक सहयोगी चाहिए जिसे परीक्षण के तहत पथ कभी नहीं छूता।
- argument का एक वास्तविक instance बनाना महँगा है, असंबंधित निर्भरताएँ शामिल करता है, या अप्रासंगिक विवरण आमंत्रित करता है।
- आप चाहते हैं कि test बताए कि एक parameter अप्रासंगिक है, न कि बस पाठक को अनुमान लगाने छोड़े।
- आप एक प्रारंभिक चेतावनी चाहते हैं अगर एक कथित रूप से अप्रासंगिक निर्भरता प्रासंगिक हो जाए।
- आप एक fixture object (उदाहरण के लिए एक ऑर्डर) सेट कर रहे हैं जिसके आवश्यक fields में ऐसे objects शामिल हैं जिनकी test को परवाह नहीं।

## कब उपयोग न करें

- SUT argument से डेटा पढ़ता है। एक [टेस्ट स्टब](../टेस्ट-स्टब/) या एक [टेस्ट डेटा बिल्डर](../टेस्ट-डेटा-बिल्डर/) से बना एक वास्तविक value object उपयोग करें।
- test को argument पर एक कॉल सत्यापित करनी है। एक [टेस्ट स्पाई](../टेस्ट-स्पाई/) या [मॉक ऑब्जेक्ट](../मॉक-ऑब्जेक्ट/) उपयोग करें।
- argument एक सरल value type है, जैसे एक string या एक छोटा record। `"irrelevant-sku"` जैसा एक literal मान एक proxy से स्पष्ट है।
- production कोड को स्वयं एक हानिरहित कुछ-न-करने वाला सहयोगी चाहिए, जैसे एक logger जो output त्यागता है। वह एक [नल ऑब्जेक्ट](../नल-ऑब्जेक्ट/) है, सुरक्षित व्यवहार वाला एक production डिज़ाइन विकल्प, throw करने वाला test placeholder नहीं।
- आप पाते हैं कि आप एक class के हर test को तीन या चार dummies पास कर रहे हैं। वह एक ऐसे constructor की ओर इशारा करता है जो बहुत अधिक करता है; class को विभाजित करने या [इंटरफ़ेस पृथक्करण सिद्धांत](../इंटरफ़ेस-पृथक्करण-सिद्धांत/) लागू करने पर विचार करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| tests से अप्रासंगिक setup हटाता है | statically typed भाषाओं में casts या proxies चाहिए |
| स्पष्ट रूप से बताता है कि कौन से इनपुट मायने नहीं रखते | एक non-throwing dummy (जैसे `{} as Customer`) वास्तविक उपयोग छिपा सकता है |
| बनाने में लगभग कुछ नहीं लगता | बार-बार dummies SUT में एक डिज़ाइन समस्या को छिपा सकते हैं |
| एक throwing dummy नई, अप्रत्याशित निर्भरताएँ पकड़ता है | throwing proxies उन debuggers और pretty-printers को गड़बड़ा सकते हैं जो objects का निरीक्षण करते हैं |
| tests को अप्रासंगिक types में बदलावों से बचाता है | अगर SUT का पथ बदलता है तो tests चुपचाप इरादे से कम कवर कर सकते हैं |

केंद्रीय तनाव संक्षिप्तता बनाम सुरक्षा है। सबसे छोटा dummy `null` या `{} as Customer` है: एक token, शून्य औपचारिकता, और कोई सुरक्षा नहीं अगर SUT इसे उपयोग करने लगे, जिस बिंदु पर test एक अस्पष्ट `TypeError` के साथ विफल होता है या, बदतर, `undefined` पढ़कर पास होता है। एक throwing dummy की लागत एक बार एक helper फ़ंक्शन है और फिर हर दुरुपयोग को एक स्पष्ट, नामित त्रुटि में बदलता है। TypeScript में, वह helper प्रति codebase एक बार लिखें और हर जगह उपयोग करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **चुप के बजाय throwing को प्राथमिकता दें।** `null as unknown as Customer` compile होता है, लेकिन एक दुरुपयोग कारण से दूर सामने आता है। ऊपर का proxy dummy और member का नाम देता है।
- **runtime probes को जाने दें।** test runners, `util.inspect`, और `await` symbols और एक `then` property की जाँच करते हैं। उनके लिए `undefined` लौटाना झूठी विफलताओं से बचाता है।
- **dummies को इरादे के लिए नाम दें।** `dummy<Customer>("customer")` या `anyCustomer` नाम का एक variable पाठकों को `customer` से अधिक बताता है।
- **वैकल्पिक parameters dummies से बेहतर हैं।** अगर production कोड वास्तव में एक सहयोगी के बिना काम करता है, तो हर caller (और test) को एक देने के लिए बाध्य करने के बजाय इसे वैकल्पिक बनाने पर विचार करें।
- **dummy मान भी।** primitive parameters के लिए, Meszaros स्पष्ट रूप से अर्थहीन literals का सुझाव देते हैं। `"unused-order-id"` या `-1` जैसे मान अप्रासंगिकता का संकेत उतनी ही स्पष्टता से देते हैं जितना एक dummy object।
- **mocking libraries।** बिना अपेक्षाओं वाला एक strict mock एक throwing dummy की तरह व्यवहार करता है: कोई भी कॉल test को विफल करती है। एक lenient mock एक चुप dummy की तरह व्यवहार करता है और इसके जोखिम विरासत में लेता है।

## ज्ञात उपयोग

- मेसारोस का मानक उदाहरण line items परखते समय एक `Invoice` constructor को एक `DummyCustomer` पास करता है, ऊपर के उदाहरण जैसा ही परिदृश्य।
- मॉकिटो का `mock(Customer.class)` जावा tests में अक्सर एक dummy के रूप में उपयोग होता है: एक placeholder जो बुलाए जाने पर डिफ़ॉल्ट मान लौटाता है।
- जेस्ट और वाइटेस्ट उपयोगकर्ता आमतौर पर उन सहयोगियों के लिए `{} as Logger` या `jest.fn()` placeholders पास करते हैं जिनका एक test अभ्यास नहीं करता।
- पाइथन के `unittest.mock` दस्तावेज़ीकरण में `sentinel` objects हैं, अद्वितीय placeholders जिन्हें tests कोड से होकर पास करते हैं और पहचान से तुलना करते हैं, dummy मान का एक निकट संबंधी।

## संबंधित पैटर्न

- [टेस्ट डबल](../टेस्ट-डबल/): छत्र शब्द; dummy बिना किसी व्यवहार वाला double है।
- [टेस्ट स्टब](../टेस्ट-स्टब/): तब उपयोग करें जब SUT वास्तव में सहयोगी से पढ़ता है।
- [टेस्ट स्पाई](../टेस्ट-स्पाई/): तब उपयोग करें जब test को सहयोगी पर कॉलें जाँचनी हों।
- [फ़ेक ऑब्जेक्ट](../फ़ेक-ऑब्जेक्ट/): तब उपयोग करें जब SUT को सहयोगी के काम करने की ज़रूरत हो।
- [नल ऑब्जेक्ट](../नल-ऑब्जेक्ट/): सुरक्षित, कुछ-न-करने वाले व्यवहार वाला एक production object; एक dummy एक test placeholder है जो कभी उपयोग नहीं होना चाहिए।
- [ऑब्जेक्ट मदर](../ऑब्जेक्ट-मदर/): यथार्थवादी, नामित test objects देता है जब मान मायने रखते हैं।
- [टेस्ट डेटा बिल्डर](../टेस्ट-डेटा-बिल्डर/): समझदार defaults के साथ objects बनाता है, value objects के लिए अक्सर एक dummy से बेहतर विकल्प।
- [इंटरफ़ेस पृथक्करण सिद्धांत](../इंटरफ़ेस-पृथक्करण-सिद्धांत/): प्रति test कई dummies अक्सर एक बहुत व्यापक interface का संकेत देते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007। <https://www.informit.com/store/xunit-test-patterns-refactoring-test-code-9780131495050>
- Gerard Meszaros, “Dummy Object”, xunitpatterns.com। <http://xunitpatterns.com/Dummy%20Object.html>
- Martin Fowler, “Mocks Aren't Stubs”, martinfowler.com, 2007। <https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler, “TestDouble”, martinfowler.com, 2006। <https://martinfowler.com/bliki/TestDouble.html>
- Google Testing Blog, “Testing on the Toilet: Know Your Test Doubles”, 2013। <https://testing.googleblog.com/2013/07/testing-on-toilet-know-your-test-doubles.html>
- Titus Winters, Tom Manshreck, और Hyrum Wright (संपादक), *Software Engineering at Google*, O'Reilly, 2020, अध्याय 13, “Test Doubles”। <https://abseil.io/resources/swe-book/html/ch13.html>
- Microsoft, “Unit testing best practices for .NET”, Microsoft Learn। <https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-best-practices>
- MDN Web Docs, “Proxy”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Proxy>
