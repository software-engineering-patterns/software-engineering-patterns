---
title: रजिस्ट्री
slug: रजिस्ट्री
category: enterprise-application
kind: pattern
summary: एक सुप्रसिद्ध ऑब्जेक्ट जिसे दूसरे ऑब्जेक्ट आम ऑब्जेक्ट और सर्विस खोजने के लिए उपयोग करते हैं जब उन्हें स्पष्ट रूप से पास करना अव्यावहारिक हो।
aliases:
  - रजिस्ट्री
  - Registry
tags:
  - poeaa
  - object-lookup
  - global-state
  - testing
related:
  - सर्विस-लोकेटर
  - सिंगलटन
  - डिपेंडेंसी-इंजेक्शन
  - थ्रेड-लोकल-स्टोरेज
  - ग्लोबल-डेटा
  - आइडेंटिटी-मैप
  - सेपरेटेड-इंटरफ़ेस
  - सर्विस-रजिस्ट्री
---
# रजिस्ट्री

## सारांश

एक Registry एक सुप्रसिद्ध जगह है, कहीं से भी पहुँच योग्य, जहाँ कोड साझा ऑब्जेक्ट और सर्विस खोजता है: घड़ी, कर तालिका, वर्तमान tenant का कॉन्फ़िगरेशन, इस अनुरोध के लिए identity map। यह सुविधा के लिए स्पष्ट parameter पासिंग का सौदा करता है। सावधानी से किया जाए, एक संकीर्ण इंटरफ़ेस, एक स्पष्ट दायरे, और टेस्ट में सामग्री बदलने के एक तरीके के साथ, तो यह गहरे कोड को सरल रखता है। लापरवाही से किया जाए, तो यह एक बेहतर नाम वाला ग्लोबल वेरिएबल है।

## उद्देश्य

ऑब्जेक्ट को आम सहयोगियों को खोजने का एक अकेला, ज्ञात तरीका दें जिन्हें वे अपने constructors या मेथड parameters के ज़रिए सुविधाजनक रूप से प्राप्त नहीं कर सकते, जबकि उस lookup को बदलने योग्य और दायरे में रखें।

## समस्या

एक इनवॉइसिंग डोमेन मॉडल की कल्पना करें। अंदर गहरे में, `InvoiceLine.taxCents()` को क्षेत्रीय कर तालिका चाहिए, और `Invoice.issue()` को वर्तमान समय और विनिमय दर सर्विस चाहिए। इनवॉइस वेब परत द्वारा, एक रात्रि बिलिंग जॉब द्वारा, एक CSV import द्वारा, और एक admin console द्वारा बनाए जाते हैं। कुछ डेटाबेस से एक mapper द्वारा फिर से बनाए जाते हैं जो कर के बारे में कुछ नहीं जानता।

अगर हर सहयोगी parameter से यात्रा करता है, तो कर तालिका को controller, सर्विस, factory, mapper, इनवॉइस, और अंत में पंक्ति से होकर सवारी करनी होगी। हर परत इसे केवल आगे पास करने के लिए ढोती है। इससे भी बुरा, persistence कोड द्वारा फिर से बनाए ऑब्जेक्ट के पास इसे प्राप्त करने की कोई स्वाभाविक जगह नहीं: mapper को भी कर तालिका चाहिए होगी, केवल इसलिए कि वह उसे अपनी बनाई पंक्तियों को सौंप सके।

तो लोग शॉर्टकट की ओर हाथ बढ़ाते हैं: एक मॉड्यूल-स्तरीय `const taxTable = loadTaxTable()` जिसे हर फ़ाइल import करती है। यह तब तक काम करता है जब तक पहला टेस्ट न आए जिसे एक अलग कर दर चाहिए, पहला multi-tenant deployment जहाँ हर tenant की अपनी तालिका हो, या पहली बार जब दो समवर्ती अनुरोधों को अलग विनिमय दर snapshots चाहिए। ग्लोबल दायरे के अनुसार नहीं बदल सकता, और टेस्ट एक-दूसरे में स्टेट लीक करने लगते हैं।

## संदर्भ और प्रभावी कारक

- **कुछ सहयोगी हर जगह और गहराई में चाहिए।** घड़ियाँ, कॉन्फ़िगरेशन, संदर्भ डेटा, और प्रति-अनुरोध context क्लासिक उदाहरण हैं।
- **parameter पिरोना शोरगुल वाला है।** एक मान को पाँच परतों से पास करना जो उसे उपयोग नहीं करतीं, रास्ते के हर signature को धुंधला करता है।
- **कुछ ऑब्जेक्ट आपके कोड द्वारा नहीं बनाए जाते।** एक ORM या एक deserializer द्वारा फिर से बनाए ऑब्जेक्ट आसानी से constructor arguments नहीं ले सकते।
- **छिपी निर्भरताएँ चोट पहुँचाती हैं।** एक क्लास जो चुपचाप एक ग्लोबल की ओर हाथ बढ़ाती है, उसे समझना, पुनः उपयोग करना, और टेस्ट करना उस क्लास से कठिन है जो घोषित करती है कि उसे क्या चाहिए।
- **दायरा मायने रखता है।** कुछ lookups प्रक्रिया-व्यापी हैं, कुछ प्रति अनुरोध या प्रति thread, कुछ प्रति उपयोगकर्ता session।
- **टेस्ट को प्रतिस्थापित करना होगा।** कोई भी lookup जिसे एक टेस्ट में override नहीं किया जा सकता, अंततः एक टेस्ट को धीमा या अस्थिर बना देगा।

## समाधान

एक Registry ऑब्जेक्ट बनाएँ जिसमें उसके द्वारा रखी हर चीज़ के लिए स्पष्ट, टाइप्ड मेथड हों, जैसे `Registry.clock()` और `Registry.taxTable()`, और registry को स्वयं एक सुप्रसिद्ध static पहुँच बिंदु से पहुँच योग्य बनाएँ। static मेथड के पीछे, एक registry इंस्टेंस को सौंपें, ताकि इंस्टेंस को पूरे के रूप में बदला जा सके: एक production के लिए, एक एक टेस्ट के लिए, एक प्रति अनुरोध या tenant।

*Patterns of Enterprise Application Architecture* (PoEAA) में Fowler का विवरण तीन चुनावों पर ज़ोर देता है:

- **इंटरफ़ेस।** एक सामान्य `get("taxTable")` के बजाय स्पष्ट, नामित, टाइप्ड मेथड को प्राथमिकता दें। स्पष्ट मेथड प्रलेखित करते हैं कि registry क्या रखती है और compiler को कॉलरों की जाँच करने देते हैं।
- **दायरा।** तय करें कि डेटा प्रक्रिया-व्यापी है, thread-दायरे वाला (या, JavaScript में, एक asynchronous context के दायरे वाला), या session-दायरे वाला। पहुँच बिंदु उस चुनाव को कॉलरों से छिपाता है।
- **प्रतिस्थापन।** डेटा को एक इंस्टेंस में रखें, static फ़ील्ड में नहीं, ताकि टेस्ट और विशेष contexts एक अलग इंस्टेंस install कर सकें।

प्रतिभागी हैं:

- **Registry**: अपने टाइप्ड accessors के साथ सुप्रसिद्ध lookup।
- **Registry इंस्टेंस**: एक दायरे के लिए वास्तविक संदर्भ रखने वाला ऑब्जेक्ट।
- **दायरा क्रियाविधि**: जो वर्तमान इंस्टेंस चुनती है, जैसे एक प्रक्रिया-व्यापी डिफ़ॉल्ट या एक प्रति-अनुरोध context।
- **क्लाइंट**: वह कोड जो registry से वह माँगता है जिसकी उसे ज़रूरत है।

Fowler स्पष्ट हैं कि एक registry एक अंतिम उपाय है: वे पहले ऑब्जेक्ट को parameters से पास करने या दूसरे ऑब्जेक्ट के ज़रिए उन तक पहुँचने की अनुशंसा करते हैं, और एक registry केवल तब उपयोग करने की जब वह अव्यावहारिक हो। एक [सर्विस लोकेटर](../सर्विस-लोकेटर/) सर्विस के लिए विशेषीकृत एक registry है, आमतौर पर इंटरफ़ेस से keyed; [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/) वह विकल्प है जो lookup को पूरी तरह हटाता है।

## संरचना

```mermaid
classDiagram
    class Registry {
        <<static access point>>
        +clock()$ Clock
        +taxTable()$ TaxTable
        +exchangeRates()$ ExchangeRates
        +install(instance)$
        +runScoped(instance, fn)$
    }
    class RegistryInstance {
        -clock: Clock
        -taxTable: TaxTable
        -exchangeRates: ExchangeRates
        +with(overrides) RegistryInstance
    }
    class Invoice
    class InvoiceLine
    Registry --> RegistryInstance : current scope
    Invoice ..> Registry : looks up clock
    InvoiceLine ..> Registry : looks up tax table
```

क्लाइंट `Registry` पर static accessors कॉल करते हैं। हर accessor वर्तमान `RegistryInstance` खोजता है (वर्तमान अनुरोध से बँधा हुआ अगर कोई हो, वरना प्रक्रिया डिफ़ॉल्ट) और माँगा गया ऑब्जेक्ट लौटाता है। टेस्ट और अनुरोध handlers क्लाइंट कोड को छुए बिना एक अलग इंस्टेंस install या दायरे में करते हैं।

## उदाहरण

उदाहरण हर अनुरोध को अपना registry दायरा देने के लिए Node.js का `AsyncLocalStorage` उपयोग करता है, नीचे एक प्रक्रिया-व्यापी डिफ़ॉल्ट के साथ। डोमेन क्लास सादी TypeScript हैं।

```typescript
import { AsyncLocalStorage } from "node:async_hooks";

export interface Clock { now(): Date }
export interface TaxTable { rateFor(region: string, category: string): number }
export interface ExchangeRates { rate(from: string, to: string): number }

interface Services {
  readonly clock: Clock;
  readonly taxTable: TaxTable;
  readonly exchangeRates: ExchangeRates;
}

export class RegistryInstance {
  constructor(private readonly services: Services) {}

  get clock(): Clock { return this.services.clock; }
  get taxTable(): TaxTable { return this.services.taxTable; }
  get exchangeRates(): ExchangeRates { return this.services.exchangeRates; }

  with(overrides: Partial<Services>): RegistryInstance {
    return new RegistryInstance({ ...this.services, ...overrides });
  }
}

const scope = new AsyncLocalStorage<RegistryInstance>();
let processDefault: RegistryInstance | undefined;

export const Registry = {
  install(instance: RegistryInstance): void {
    processDefault = instance;
  },

  runScoped<T>(instance: RegistryInstance, fn: () => T): T {
    return scope.run(instance, fn);
  },

  current(): RegistryInstance {
    const instance = scope.getStore() ?? processDefault;
    if (!instance) throw new Error("Registry used before Registry.install() was called");
    return instance;
  },

  clock: (): Clock => Registry.current().clock,
  taxTable: (): TaxTable => Registry.current().taxTable,
  exchangeRates: (): ExchangeRates => Registry.current().exchangeRates,
};
```

डोमेन कोड उपयोग के बिंदु पर वह माँगता है जिसकी उसे ज़रूरत है। कर तालिका हर constructor से यात्रा नहीं करती:

```typescript
export class InvoiceLine {
  constructor(
    readonly description: string,
    readonly category: "standard" | "food" | "digital",
    readonly netCents: number,
  ) {}

  taxCents(region: string): number {
    return Math.round(this.netCents * Registry.taxTable().rateFor(region, this.category));
  }
}

export class Invoice {
  private issuedAt?: Date;

  constructor(readonly number: string, readonly region: string, readonly lines: readonly InvoiceLine[]) {}

  get totalCents(): number {
    return this.lines.reduce((sum, line) => sum + line.netCents + line.taxCents(this.region), 0);
  }

  issue(): void {
    if (this.issuedAt) throw new Error(`Invoice ${this.number} was already issued`);
    this.issuedAt = Registry.clock().now();
  }

  get issuedOn(): Date | undefined { return this.issuedAt; }
}
```

startup पर एप्लिकेशन production registry install करता है। प्रति अनुरोध, यह एक रूपांतर को दायरे में कर सकता है, उदाहरण के लिए एक tenant जिसकी कर तालिका अलग है:

```typescript
declare function loadTaxTable(tenant: string): TaxTable;
declare const liveRates: ExchangeRates;

const systemClock: Clock = { now: () => new Date() };
const production = new RegistryInstance({
  clock: systemClock,
  taxTable: loadTaxTable("default"),
  exchangeRates: liveRates,
});
Registry.install(production);

async function handleIssueInvoice(tenant: string, invoice: Invoice): Promise<number> {
  const tenantRegistry = production.with({ taxTable: loadTaxTable(tenant) });
  return Registry.runScoped(tenantRegistry, async () => {
    invoice.issue();
    return invoice.totalCents; // every lookup inside sees this tenant's table
  });
}
```

टेस्ट अपने दायरे के अंदर चलते हैं, इसलिए उनके बीच कुछ लीक नहीं होता, तब भी जब वे समवर्ती चलते हैं:

```typescript
const fixedClock: Clock = { now: () => new Date("2026-03-01T09:00:00Z") };
const flatTax: TaxTable = { rateFor: () => 0.2 };

Registry.runScoped(production.with({ clock: fixedClock, taxTable: flatTax }), () => {
  const invoice = new Invoice("INV-7", "EU-DE", [new InvoiceLine("Kettle", "standard", 5_000)]);
  invoice.issue();
  console.assert(invoice.totalCents === 6_000);
  console.assert(invoice.issuedOn?.toISOString() === "2026-03-01T09:00:00.000Z");
});
```

[डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/) संस्करण से तुलना करें: `new InvoiceLine(description, category, netCents, taxTable)` और `invoice.issue(clock)`। वह संस्करण अधिक स्पष्ट है और उसे किसी registry की ज़रूरत नहीं, और एप्लिकेशन सर्विस के लिए आपको उसे प्राथमिकता देनी चाहिए। registry अपनी जगह वहाँ कमाती है जहाँ ऑब्जेक्ट सहयोगियों को जानने वाले कोड से दूर बनाए जाते हैं, जैसे एक mapper द्वारा फिर से बनाई पंक्तियों के साथ।

## कब उपयोग करें

- कई ऑब्जेक्ट, अक्सर एक डोमेन मॉडल में गहरे, को वही कुछ सहयोगी (घड़ी, संदर्भ डेटा, कॉन्फ़िगरेशन) चाहिए, और उन्हें हर constructor से पिरोना बिना लाभ के दर्जनों signatures छुएगा।
- ऑब्जेक्ट ऐसे कोड द्वारा बनाए जाते हैं जिसे आप नियंत्रित नहीं करते, जैसे एक ORM या एक deserializer, इसलिए constructor injection अटपटा या असंभव है।
- आपको प्रति-अनुरोध या प्रति-tenant context (वर्तमान उपयोगकर्ता, tenant की सेटिंग्स, एक अनुरोध-दायरे वाला [आइडेंटिटी मैप](../आइडेंटिटी-मैप/)) हर जगह एक context parameter पास किए बिना उपलब्ध चाहिए।
- आप ग्लोबल से भरे legacy कोड में काम कर रहे हैं और प्रतिस्थापनीयता की ओर एक पहला क़दम चाहते हैं: ग्लोबल को एक registry से route करें, फिर उन्हें एक-एक करके injection से बदलें।

## कब उपयोग न करें

- आपके ऑब्जेक्ट एक composition root या एक dependency injection container द्वारा बनाए जाते हैं। सहयोगियों को inject करें; एक registry केवल उन निर्भरताओं को छिपाएगी जो container पहले से दे सकता है।
- लाइब्रेरी कोड में। एक लाइब्रेरी जो एक ग्लोबल registry में पहुँचती है, अपना जीवनचक्र और कॉन्फ़िगरेशन हर उस एप्लिकेशन पर थोपती है जो उसे उपयोग करता है।
- जब केवल एक या दो क्लास को सहयोगी चाहिए। उसे पास करें।
- परिवर्तनशील साझा स्टेट के एक थैले के रूप में जिसमें सिस्टम के कई हिस्से लिखते हैं। वह एक पैटर्न का नाम पहने [ग्लोबल डेटा](../ग्लोबल-डेटा/) और [साझा परिवर्तनशील स्टेट](../साझा-परिवर्तनशील-स्टेट/) है।
- जब आपको सर्विस इंस्टेंस के नेटवर्क स्थान खोजने हैं। वह एक [सर्विस रजिस्ट्री](../सर्विस-रजिस्ट्री/) है, अपने नाम में वही शब्द वाला एक अलग पैटर्न।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| उन parameters को हटाता है जो केवल आगे पास किए जाने के लिए हैं | निर्भरताएँ छिप जाती हैं; एक क्लास का signature अब नहीं बताता कि उसे क्या चाहिए |
| फ़्रेमवर्क, mappers, या deserializers द्वारा बनाए ऑब्जेक्ट के लिए काम करता है | जब registry प्रारंभ नहीं होती तो कोड compile time पर नहीं, रन टाइम पर विफल होता है |
| टेस्ट या tenants के लिए कार्यान्वयन बदलने की एक अकेली जगह | ग्लोबल स्टेट के कूड़ेदान के रूप में दुरुपयोग करना आसान |
| दायरा (प्रक्रिया, अनुरोध, tenant) एक जगह तय होता है | async context जैसी दायरा क्रियाविधियाँ ओवरहेड जोड़ती हैं और कुछ callbacks में खो सकती हैं |
| legacy कोड में कच्चे ग्लोबल से दूर एक व्यावहारिक सीढ़ी | एक क्लास को कहीं और पुनः उपयोग करने का मतलब registry साथ लाना है |

केंद्रीय तनाव सुविधा और स्पष्टता के बीच है। parameters हर निर्भरता को दृश्यमान बनाते हैं लेकिन signatures को शोर में बदल सकते हैं; एक registry वह शोर हटाती है और उसके साथ निर्भरता छिपाती है। registry को कुछ सर्वव्यापी, अधिकतर केवल-पठन सहयोगियों के लिए उपयोग करें, उसे स्पष्ट टाइप्ड accessors दें, और उसके दायरे और प्रतिस्थापन की कहानी स्पष्ट रखें। अगर आपकी registry में चीज़ों की सूची बढ़ती रहती है, तो वह dependency injection की ओर बढ़ने का संकेत है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **स्पष्ट accessors string keys से बेहतर हैं।** `Registry.taxTable()` खोजने योग्य और टाइप-जाँचा है; `Registry.get("taxTable")` दोनों में से कोई नहीं।
- **डेटा एक इंस्टेंस में रखें।** static फ़ील्ड को एक इकाई के रूप में बदला नहीं जा सकता। एक बदलने योग्य इंस्टेंस टेस्ट, tenants, और अनुरोधों को हर एक को एक सुसंगत समूह देखने देता है।
- **दायरा जानबूझकर चुनें।** प्रक्रिया-व्यापी registries अपरिवर्तनीय संदर्भ डेटा के लिए उपयुक्त हैं। अनुरोध-दायरे वाले डेटा को threaded runtimes में [थ्रेड-लोकल स्टोरेज](../थ्रेड-लोकल-स्टोरेज/) या Node.js में `AsyncLocalStorage` जैसी एक async context क्रियाविधि चाहिए।
- **अप्रारंभित होने पर ज़ोर से विफल हों।** एक स्पष्ट त्रुटि संदेश तीन कॉल बाद `undefined` के बारे में एक `TypeError` से बेहतर है।
- **अधिकतर-पठन सामग्री को प्राथमिकता दें।** अपरिवर्तनीय या प्रभावी रूप से अपरिवर्तनीय ऑब्जेक्ट देने वाली एक registry उस registry से कहीं अधिक सुरक्षित है जिसकी सामग्री अनुरोधों के चलते समय बदलती है।
- **lazy निर्माण के आश्चर्यों से बचें।** अगर एक accessor पहले उपयोग पर अपना ऑब्जेक्ट बनाता है, तो उसे समवर्तिता में सुरक्षित होना चाहिए और एक मासूम दिखने वाली कॉल के अंदर महँगा I/O नहीं छिपाना चाहिए।
- **इसे एक [सिंगलटन](../सिंगलटन/) क़ब्रिस्तान न बनने दें।** एक registry अक्सर एक singleton पहुँच बिंदु के साथ लागू की जाती है, लेकिन उसका मूल्य बदलने योग्य होने से आता है। अगर टेस्ट सामग्री नहीं बदल सकते, तो आपने मुख्य लाभ खो दिया है।
- **एक निकास की योजना बनाएँ।** जब एक क्लास की निर्भरताएँ स्थिर और कम हो जाएँ, तो उन्हें constructor parameters में ले जाएँ और उसकी registry कॉल हटाएँ।

## ज्ञात उपयोग

- Python का मानक `logging` मॉड्यूल नामित loggers की एक registry रखता है: `logging.getLogger("billing")` प्रक्रिया में कहीं से भी वही logger ऑब्जेक्ट लौटाता है।
- Java का `java.sql.DriverManager` लोड किए JDBC drivers की एक registry रखता है और एक ऐसा खोजता है जो एक दिया connection URL स्वीकार करे।
- ब्राउज़र `window.customElements` के ज़रिए एक `CustomElementRegistry` उजागर करते हैं, जहाँ scripts tag नाम से custom element परिभाषाएँ पंजीकृत करती और खोजती हैं।
- Java Naming and Directory Interface (JNDI) ने Java EE एप्लिकेशन सर्वरों में डेटा सोर्स और enterprise घटकों के लिए registry के रूप में काम किया।
- Node.js के लिए Prometheus क्लाइंट (`prom-client`) एक डिफ़ॉल्ट metrics registry देता है जिसके साथ collectors पंजीकृत होते हैं और जिससे metrics endpoint पढ़ता है।

## संबंधित पैटर्न

- [सर्विस लोकेटर](../सर्विस-लोकेटर/): सर्विस कार्यान्वयन खोजने के लिए विशेषीकृत एक registry, आमतौर पर इंटरफ़ेस से; वही लाभ-हानि, अक्सर अधिक स्पष्ट।
- [सिंगलटन](../सिंगलटन/): अक्सर registry के पहुँच बिंदु को लागू करने के लिए उपयोग होता है; एक registry उसके ऊपर बदलने योग्य सामग्री और दायरा जोड़ती है।
- [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/): स्पष्ट विकल्प; जहाँ भी आप ऑब्जेक्ट निर्माण नियंत्रित करते हैं वहाँ इसे प्राथमिकता दें।
- [थ्रेड-लोकल स्टोरेज](../थ्रेड-लोकल-स्टोरेज/): thread-दायरे वाली या अनुरोध-दायरे वाली registries के लिए सामान्य क्रियाविधि।
- [ग्लोबल डेटा](../ग्लोबल-डेटा/): वह गंध जिसमें एक registry बदल जाती है जब उसकी सामग्री परिवर्तनशील और बिना दायरे की हो।
- [आइडेंटिटी मैप](../आइडेंटिटी-मैप/): आमतौर पर एक अनुरोध-दायरे वाली registry के ज़रिए पहुँचा जाता है ताकि एक unit of work में सारा कोड एक map साझा करे।
- [सेपरेटेड इंटरफ़ेस](../सेपरेटेड-इंटरफ़ेस/): एक registry एक पृथक इंटरफ़ेस के कार्यान्वयन को import किए बिना खोजने का एक तरीका है।
- [सर्विस रजिस्ट्री](../सर्विस-रजिस्ट्री/): नेटवर्क पर सर्विस इंस्टेंस खोजने के लिए एक distributed-systems पैटर्न, समान नाम के बावजूद असंबंधित।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। मूल कैटलॉग प्रविष्टि, “Registry”। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Registry”, martinfowler.com पर कैटलॉग सारांश। <https://martinfowler.com/eaaCatalog/registry.html>
- Martin Fowler, “Inversion of Control Containers and the Dependency Injection pattern”, martinfowler.com, 2004। service locators और dependency injection की तुलना करता है। <https://martinfowler.com/articles/injection.html>
- Mark Seemann, “Service Locator is an Anti-Pattern”, ploeh blog, 2010। lookup-शैली पहुँच के विरुद्ध सबसे मज़बूत तर्क। <https://blog.ploeh.dk/2010/02/03/ServiceLocatorisanAnti-Pattern/>
- Mark Seemann और Steven van Deursen, *Dependency Injection Principles, Practices, and Patterns*, Manning, 2019।
- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। “Singleton”, singletons की एक registry की इसकी चर्चा सहित।
- Node.js दस्तावेज़ीकरण, “Asynchronous context tracking” (`AsyncLocalStorage`)। <https://nodejs.org/api/async_context.html>
- Python दस्तावेज़ीकरण, “logging: Logging facility for Python”। <https://docs.python.org/3/library/logging.html>
- Wikipedia, “Service locator pattern”। <https://en.wikipedia.org/wiki/Service_locator_pattern>
