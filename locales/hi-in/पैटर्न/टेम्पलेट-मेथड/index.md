---
title: टेम्पलेट मेथड
slug: टेम्पलेट-मेथड
category: object-oriented-design
kind: pattern
summary: किसी एल्गोरिद्म का ढाँचा एक बेस क्लास में एक बार परिभाषित करें और सबक्लास को विशिष्ट चरण भरने दें, ताकि समग्र क्रम तय रहे जबकि विवरण बदलें।
aliases:
  - टेम्पलेट मेथड
  - Template Method
tags:
  - gof
  - behavioral
  - inheritance
  - frameworks
related:
  - स्ट्रैटेजी
  - फ़ैक्टरी-मेथड
  - हॉलीवुड-सिद्धांत
  - इनहेरिटेंस-के-बजाय-कंपोज़िशन
  - सुपरक्लास-निकालें
  - अस्वीकृत-विरासत
  - यो-यो-समस्या
  - लिस्कोव-प्रतिस्थापन-सिद्धांत
---
# टेम्पलेट मेथड

## सारांश

टेम्पलेट मेथड किसी एल्गोरिद्म की तय रूपरेखा को एक बेस क्लास के एक मेथड में रखता है और कुछ चरणों को एब्स्ट्रैक्ट, या एक डिफ़ॉल्ट के साथ ओवरराइड योग्य, छोड़ देता है ताकि सबक्लास उन्हें दें। बेस क्लास क्रम और इनवेरिएंट को नियंत्रित करती है; सबक्लास केवल रिक्त स्थान भरते हैं। यह अधिकांश “इस क्लास को विस्तारित करें और इन मेथड को ओवरराइड करें” वाले फ़्रेमवर्क के पीछे का पैटर्न है, और [इनहेरिटेंस](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)) का वह मुख्य उपयोग जो अब भी अच्छी तरह टिका है।

## उद्देश्य

किसी ऑपरेशन में एक एल्गोरिद्म का ढाँचा परिभाषित करना, कुछ चरणों को सबक्लास पर छोड़ते हुए, ताकि सबक्लास एल्गोरिद्म की संरचना बदले बिना कुछ चरणों को फिर से परिभाषित कर सकें। यह [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) पुस्तक के शब्दों के क़रीब है।

## समस्या

एक ऑनलाइन दुकान हर रात कई स्रोतों से प्रोडक्ट डेटा इम्पोर्ट करती है। एक सप्लायर एक URL पर एक CSV फ़ाइल डालता है। एक मार्केटप्लेस पार्टनर एक JSON API उपलब्ध कराता है। एक तीसरा स्रोत, जो अगली तिमाही में जोड़ा जाएगा, XML भेजेगा।

हर इम्पोर्ट एक अलग डेवलपर ने लिखा, और हर एक में उन्हीं चरणों का अपना संस्करण पनपा: कच्चा डेटा लाना, उसे प्रोडक्ट रिकॉर्ड में पार्स करना, हर रिकॉर्ड को सत्यापित करना, अच्छे रिकॉर्ड को कैटलॉग में लिखना, और जो हुआ उसकी रिपोर्ट देना। समय के साथ कॉपियाँ अलग हो गईं। CSV इम्पोर्ट ऋणात्मक क़ीमतों को अस्वीकार करता है; JSON इम्पोर्ट भूल गया। JSON इम्पोर्ट एक बैच में लिखता है; CSV इम्पोर्ट पंक्ति-दर-पंक्ति लिखता है और दस गुना धीमा है। उनमें से केवल एक छोड़ी गई पंक्तियों की रिपोर्ट देता है, इसलिए ऑपरेशंस डैशबोर्ड ऐसी संख्याएँ दिखाता है जिनकी तुलना नहीं की जा सकती। जब कैटलॉग टीम ने हर इम्पोर्ट से अपनी अवधि दर्ज करने को कहा, तो तीन फ़ाइलें बदलनी पड़ीं, और एक छूट गई।

जो चरण वास्तव में अलग हैं वे छोटे हैं: कैसे लाना है, और कैसे पार्स करना है। उनके आसपास का सब कुछ (सत्यापन, लिखना, रिपोर्टिंग, समय मापना) एक जैसा होना चाहिए और एक बार लिखा जाना चाहिए। आप क्रम और साझा चरणों को एक जगह तय करने का तरीका चाहते हैं, जबकि हर स्रोत अपना लाना और पार्स करना स्वयं दे।

## संदर्भ और प्रभावी कारक

- **बदलने वाले चरणों के साथ एक स्थिर क्रम।** ऑपरेशन का क्रम हर रूप के लिए एक जैसा है; केवल कुछ चरण अलग हैं।
- **इनवेरिएंट सभी रूपों के लिए लागू होने चाहिए।** सत्यापन, एरर संभालना और रिपोर्टिंग किसी नए सबक्लास द्वारा छोड़े नहीं जाने चाहिए।
- **दोहराव पहले ही भटकाव पैदा कर चुका है।** एक ही वर्कफ़्लो की कॉपियाँ ऐसे तरीकों से असहमत हैं जिनका किसी ने इरादा नहीं किया था।
- **विस्तार करने वालों को न्यूनतम करना चाहिए।** एक स्रोत जोड़ने का मतलब दो मेथड लिखना होना चाहिए, वर्कफ़्लो को फिर से लागू करना नहीं।
- **इनहेरिटेंस कसकर जोड़ता है।** सबक्लास बेस क्लास के आंतरिक हिस्सों और कॉल क्रम पर निर्भर होते हैं, और बेस क्लास में बदलाव नीचे तक लहर की तरह पहुँचते हैं।
- **भाषा शायद मदद न करे।** TypeScript में कोई `final` कीवर्ड नहीं है, इसलिए कोई चीज़ किसी सबक्लास को स्वयं टेम्पलेट मेथड ओवरराइड करने से नहीं रोकती।

## समाधान

एल्गोरिद्म को एक एब्स्ट्रैक्ट बेस क्लास में एक मेथड के रूप में एक बार लिखें: टेम्पलेट मेथड। उससे चरण मेथड के एक सेट को क्रम में कॉल करवाएँ। जिन चरणों को हर सबक्लास को देना है उन्हें एब्स्ट्रैक्ट चिह्नित करें। वैकल्पिक चरणों को एक डिफ़ॉल्ट कार्यान्वयन दें जिसे सबक्लास ओवरराइड कर सकते हैं; इन्हें हुक मेथड कहा जाता है। सबक्लास एब्स्ट्रैक्ट चरण लागू करते हैं और उन हुक को ओवरराइड करते हैं जिनकी उन्हें परवाह है, और कभी स्वयं टेम्पलेट मेथड को ओवरराइड नहीं करते।

प्रतिभागी हैं:

- **एब्स्ट्रैक्ट क्लास**: टेम्पलेट मेथड (नीचे `run`) परिभाषित करती है और उन प्रिमिटिव ऑपरेशन को घोषित करती है जिन्हें वह कॉल करती है।
- **प्रिमिटिव ऑपरेशन**: एब्स्ट्रैक्ट चरण जिन्हें सबक्लास को लागू करना ही है, जैसे `fetchRaw` और `parse`।
- **हुक**: एक समझदार डिफ़ॉल्ट वाले चरण, अक्सर खाली, जिन्हें सबक्लास ओवरराइड कर सकते हैं, जैसे `shouldSkip` और `afterImport`।
- **कंक्रीट क्लासें**: प्रिमिटिव ऑपरेशन और किसी भी हुक को लागू करती हैं, उदाहरण के लिए `SupplierCsvImport` और `PartnerApiImport`।

नियंत्रण बेस क्लास से सबक्लास की ओर बहता है, उलटा नहीं। सबक्लास फ़्रेमवर्क को कॉल नहीं करता; समय आने पर फ़्रेमवर्क सबक्लास को कॉल करता है। यह उलटाव [हॉलीवुड सिद्धांत](../हॉलीवुड-सिद्धांत/) (“हमें कॉल मत करो, हम तुम्हें कॉल करेंगे”) के नाम से जाना जाता है और [इनवर्ज़न ऑफ़ कंट्रोल](https://en.wikipedia.org/wiki/Inversion_of_control) का एक छोटे पैमाने का रूप है।

## संरचना

```mermaid
classDiagram
    class CatalogImport {
        <<abstract>>
        +run() Promise~ImportSummary~
        #fetchRaw()* Promise~string~
        #parse(raw)* ProductRecord[]
        #shouldSkip(record) boolean
        #afterImport(summary) Promise~void~
    }
    class SupplierCsvImport {
        #fetchRaw() Promise~string~
        #parse(raw) ProductRecord[]
        #shouldSkip(record) boolean
    }
    class PartnerApiImport {
        #fetchRaw() Promise~string~
        #parse(raw) ProductRecord[]
        #afterImport(summary) Promise~void~
    }
    CatalogImport <|-- SupplierCsvImport
    CatalogImport <|-- PartnerApiImport
```

एक कॉलर किसी भी इम्पोर्ट पर `run()` कॉल करता है। `run()` केवल `CatalogImport` में रहता है: यह `fetchRaw`, फिर `parse`, फिर हर रिकॉर्ड के लिए `shouldSkip` और साझा सत्यापन, फिर लिखना, फिर `afterImport` कॉल करता है। तारांकित मेथड एब्स्ट्रैक्ट हैं और हर सबक्लास को उन्हें देना है; बाकी डिफ़ॉल्ट वाले हुक हैं। सबक्लास कभी क्रम नहीं देखते, केवल अपने चरण।

## उदाहरण

बेस क्लास वर्कफ़्लो, सत्यापन नियमों, समय माप और रिपोर्ट की मालिक है। सबक्लास इनमें से कुछ भी नहीं भूल सकते।

```typescript
interface ProductRecord {
  sku: string;
  name: string;
  priceCents: number;
  stock: number;
}

interface ImportSummary {
  source: string;
  imported: number;
  skipped: number;
  rejected: { row: number; reason: string }[];
  durationMs: number;
}

interface ProductRepository {
  upsertMany(records: readonly ProductRecord[]): Promise<void>;
}

function validationProblem(r: ProductRecord): string | undefined {
  if (!/^[A-Z0-9-]{3,32}$/.test(r.sku)) return `invalid SKU "${r.sku}"`;
  if (!Number.isInteger(r.priceCents) || r.priceCents < 0) return "price must be a non-negative integer";
  if (!Number.isInteger(r.stock) || r.stock < 0) return "stock must be a non-negative integer";
  return undefined;
}

abstract class CatalogImport {
  protected abstract readonly source: string;

  constructor(private readonly repository: ProductRepository) {}

  // The template method. Subclasses must not override it.
  async run(): Promise<ImportSummary> {
    const started = Date.now();
    const records = this.parse(await this.fetchRaw());

    const accepted: ProductRecord[] = [];
    const rejected: ImportSummary["rejected"] = [];
    let skipped = 0;

    records.forEach((record, index) => {
      if (this.shouldSkip(record)) {
        skipped++;
        return;
      }
      const problem = validationProblem(record);
      if (problem) rejected.push({ row: index + 1, reason: problem });
      else accepted.push(record);
    });

    await this.repository.upsertMany(accepted);

    const summary: ImportSummary = {
      source: this.source,
      imported: accepted.length,
      skipped,
      rejected,
      durationMs: Date.now() - started,
    };
    await this.afterImport(summary);
    return summary;
  }

  // Primitive operations: every import must supply these.
  protected abstract fetchRaw(): Promise<string>;
  protected abstract parse(raw: string): ProductRecord[];

  // Hooks: sensible defaults, override when needed.
  protected shouldSkip(_record: ProductRecord): boolean {
    return false;
  }
  protected async afterImport(_summary: ImportSummary): Promise<void> {}
}
```

हर कंक्रीट इम्पोर्ट छोटा है और केवल यह बताता है कि उसके स्रोत में क्या अलग है:

```typescript
class SupplierCsvImport extends CatalogImport {
  protected readonly source = "acme-supplier-csv";

  constructor(repository: ProductRepository, private readonly feedUrl: string) {
    super(repository);
  }

  protected async fetchRaw(): Promise<string> {
    const response = await fetch(this.feedUrl, { signal: AbortSignal.timeout(30_000) });
    if (!response.ok) throw new Error(`feed download failed: ${response.status}`);
    return response.text();
  }

  // Header: sku,name,price,stock. The supplier never quotes fields.
  protected parse(raw: string): ProductRecord[] {
    return raw
      .trim()
      .split("\n")
      .slice(1)
      .map((line) => {
        const [sku = "", name = "", price = "", stock = ""] = line.split(",");
        return { sku, name, priceCents: Math.round(Number(price) * 100), stock: Number(stock) };
      });
  }

  // The supplier includes sample rows for its own testing.
  protected shouldSkip(record: ProductRecord): boolean {
    return record.sku.startsWith("SAMPLE-");
  }
}

class PartnerApiImport extends CatalogImport {
  protected readonly source = "marketplace-partner-api";

  constructor(
    repository: ProductRepository,
    private readonly baseUrl: string,
    private readonly token: string,
    private readonly notify: (message: string) => Promise<void>,
  ) {
    super(repository);
  }

  protected async fetchRaw(): Promise<string> {
    const response = await fetch(new URL("/v1/products?status=active", this.baseUrl), {
      headers: { authorization: `Bearer ${this.token}` },
    });
    if (!response.ok) throw new Error(`partner API failed: ${response.status}`);
    return response.text();
  }

  protected parse(raw: string): ProductRecord[] {
    const body = JSON.parse(raw) as { items: { id: string; title: string; price_cents: number; qty: number }[] };
    return body.items.map((i) => ({ sku: i.id, name: i.title, priceCents: i.price_cents, stock: i.qty }));
  }

  // The partner wants to hear about rejected rows so they can fix their data.
  protected async afterImport(summary: ImportSummary): Promise<void> {
    if (summary.rejected.length > 0) {
      await this.notify(`${summary.rejected.length} products rejected in tonight's import`);
    }
  }
}
```

शेड्यूलर हर इम्पोर्ट के साथ एक जैसा व्यवहार करता है:

```typescript
class InMemoryProducts implements ProductRepository {
  readonly bySku = new Map<string, ProductRecord>();
  async upsertMany(records: readonly ProductRecord[]): Promise<void> {
    for (const r of records) this.bySku.set(r.sku, r);
  }
}

const catalog = new InMemoryProducts();
const imports: CatalogImport[] = [
  new SupplierCsvImport(catalog, "https://feeds.acme-supplies.example/products.csv"),
  new PartnerApiImport(catalog, "https://api.partner.example", "token-from-vault", async (m) => console.warn(m)),
];

for (const job of imports) {
  const s = await job.run();
  console.log(`${s.source}: ${s.imported} imported, ${s.skipped} skipped, ${s.rejected.length} rejected in ${s.durationMs} ms`);
}
```

जब कैटलॉग टीम अगली बार कोई नया नियम माँगे, जैसे खाली नाम वाले प्रोडक्ट अस्वीकार करना, तो बदलाव एक फ़ंक्शन में जाता है और हर इम्पोर्ट उसे अपना लेता है।

तुलना के लिए, यहाँ वही विचार इनहेरिटेंस के बजाय कंपोज़िशन के साथ है। ढाँचा एक फ़ंक्शन बन जाता है और चरण फ़ंक्शन का एक ऑब्जेक्ट बन जाते हैं, जो हर चरण पर लागू [स्ट्रैटेजी](../स्ट्रैटेजी/) है:

```typescript
interface ImportSteps {
  source: string;
  fetchRaw(): Promise<string>;
  parse(raw: string): ProductRecord[];
  shouldSkip?(record: ProductRecord): boolean;
}

async function runImport(steps: ImportSteps, repository: ProductRepository): Promise<number> {
  const records = steps.parse(await steps.fetchRaw()).filter((r) => !steps.shouldSkip?.(r));
  const valid = records.filter((r) => validationProblem(r) === undefined);
  await repository.upsertMany(valid);
  return valid.length;
}
```

दोनों संस्करण क्रम को एक जगह तय करते हैं। क्लास संस्करण आपको प्रोटेक्टेड पहुँच और साझा सहायक मेथड के लिए एक स्वाभाविक घर देता है; फ़ंक्शन संस्करण टेस्ट करना, जोड़ना और रन टाइम पर फिर से कॉन्फ़िगर करना आसान है।

## कब उपयोग करें

- कई क्लासें छोटे अंतरों के साथ एक ही एल्गोरिद्म लागू करती हैं, और दोहराए गए हिस्से भटकने लगे हैं।
- आप एक फ़्रेमवर्क या लाइब्रेरी लिख रहे हैं और विस्तार बिंदु देना चाहते हैं जबकि यह गारंटी देते हैं कि सेटअप, टियरडाउन, एरर संभालना या लॉगिंग हमेशा चलें।
- चरणों का क्रम एक इनवेरिएंट है जिसकी आपको रक्षा करनी है, उदाहरण के लिए “लिखने से पहले सत्यापित करें” या “हमेशा लॉक छोड़ें”।
- रूप स्वाभाविक रूप से टाइप का एक परिवार हैं जो पहले से एक बेस क्लास साझा करते हैं।
- आप समझदार डिफ़ॉल्ट के साथ वैकल्पिक विस्तार बिंदु (हुक) देना चाहते हैं ताकि अधिकांश सबक्लास कुछ भी ओवरराइड न करें।
- हर टेस्ट के आसपास सेटअप और टियरडाउन वाले टेस्ट फ़्रेमवर्क, या हर मेथड के हैंडलर तक भेजने वाले रिक्वेस्ट हैंडलर।

## कब उपयोग न करें

- रूपों को रन टाइम पर बदलना या जुड़ना है। इनहेरिटेंस निर्माण के समय चुनाव तय कर देता है; [स्ट्रैटेजी](../स्ट्रैटेजी/) आपको चरण बदलने या जोड़ने देती है।
- कई स्वतंत्र चरण बदलते हैं। दो या तीन कार्यान्वयन वाले पाँच हुक को हर संयोजन के लिए एक सबक्लास चाहिए होगा; इसके बजाय चरणों को अलग ऑब्जेक्ट के रूप में पास करें।
- भाषा या कोडबेस फ़ंक्शन को पसंद करता है। किसी फ़ंक्शन को एक कॉलबैक पास करना कम तंत्र के साथ वही पैटर्न है; [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/) देखें।
- सबक्लास को अधिकांश चरण ओवरराइड करने पड़ेंगे। तब कोई साझा ढाँचा नहीं, केवल एक साझा नाम है, और आपको एक [अस्वीकृत विरासत](../अस्वीकृत-विरासत/) मिलता है।
- पदानुक्रम पहले से गहरा है। चरण जोड़ने या ओवरराइड करने वाला हर स्तर प्रवाह को ट्रेस करना कठिन बनाता है, जो [यो-यो समस्या](../यो-यो-समस्या/) है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एल्गोरिद्म और उसके इनवेरिएंट एक बार लिखे जाते हैं | सबक्लास बेस क्लास और उसके कॉल क्रम से कसकर जुड़े होते हैं |
| सबक्लास केवल वही लागू करते हैं जो अलग है | प्रवाह क्लासों में बँटा है; आपको पदानुक्रम में ऊपर-नीचे पढ़ना पड़ता है |
| हुक डिफ़ॉल्ट के साथ वैकल्पिक विस्तार बिंदु देते हैं | बेस क्लास बदलना सबक्लास को चौंकाने वाले तरीकों से तोड़ सकता है (नाज़ुक बेस क्लास समस्या) |
| फ़्रेमवर्क सेटअप और सफ़ाई की गारंटी दे सकते हैं | ऑब्जेक्ट बनाते समय रूप तय हो जाता है और रन टाइम पर बदला नहीं जा सकता |
| अधिकांश डेवलपर के लिए परिचित; थोड़ा अतिरिक्त तंत्र | TypeScript में कोई चीज़ किसी सबक्लास को स्वयं टेम्पलेट मेथड ओवरराइड करने से नहीं रोकती |

केंद्रीय तनाव इनहेरिटेंस बनाम कंपोज़िशन है। टेम्पलेट मेथड इनहेरिटेंस का सबसे साफ़ वैध उपयोग है: बेस क्लास नियंत्रण रखती है, और सबक्लास छोटे, सुपरिभाषित टुकड़े देते हैं। फिर भी इसे इनहेरिटेंस की लागतें विरासत में मिलती हैं: कसी कपलिंग, एक [नाज़ुक बेस क्लास](https://en.wikipedia.org/wiki/Fragile_base_class), और निर्माण के समय जमे हुए विकल्प। इसका उपयोग तब करें जब रूपों का परिवार स्थिर हो और बेस क्लास विस्तार के लिए डिज़ाइन की गई हो। जब रूप कई धुरियों पर गुणा हों, या आपको रन टाइम पर व्यवहार बदलना हो, तो चरणों को उन ऑब्जेक्ट में ले जाएँ जिन्हें आप पास करते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **टेम्पलेट मेथड की रक्षा करें।** TypeScript में `final` नहीं है। इसे दस्तावेज़ित करें, और एक लिंट नियम पर विचार करें, या ढाँचे को एक अलग फ़ंक्शन में रखें जो सबक्लास को कॉल करे, ताकि उसे ओवरराइड करना असंभव हो।
- **प्रिमिटिव ऑपरेशन न्यूनतम रखें।** हर एब्स्ट्रैक्ट चरण हर सबक्लास पर एक बोझ है। कई छोटे चरणों की तुलना में कुछ एब्स्ट्रैक्ट चरण और कुछ हुक पसंद करें।
- **चरणों का नाम भूमिका से रखें।** प्रिमिटिव के लिए `do` (जैसे `doGet` में) या हुक के लिए `before` और `after` जैसे उपसर्ग सबक्लास लेखकों को बताते हैं कि उन्हें क्या ओवरराइड करना ही है और क्या कर सकते हैं।
- **हुक को अनदेखा करना सुरक्षित बनाएँ।** किसी हुक का डिफ़ॉल्ट एक नो-ऑप या सामान्य व्यवहार होना चाहिए। हुक ओवरराइड करने वाले सबक्लास को `super` कॉल करने की ज़रूरत नहीं होनी चाहिए; अगर ज़रूरी हो, तो भूलना आसान है।
- **चरणों को प्रोटेक्टेड रखें।** चरण सार्वजनिक इंटरफ़ेस का हिस्सा नहीं हैं। कॉलर टेम्पलेट मेथड का उपयोग करते हैं; सबक्लास चरण लागू करते हैं। यह सबक्लास को [लिस्कोव प्रतिस्थापन सिद्धांत](../लिस्कोव-प्रतिस्थापन-सिद्धांत/) के प्रति ईमानदार भी रखता है, क्योंकि हर सबक्लास एक ही सार्वजनिक अनुबंध प्रस्तुत करता है।
- **फ़ैक्टरी मेथड के साथ जोड़ें।** एक ऑब्जेक्ट बनाने वाला चरण एक [फ़ैक्टरी मेथड](../फ़ैक्टरी-मेथड/) है, जो इस पैटर्न का निर्माण-संबंधी विशेष मामला है।
- **ढाँचे को एक न्यूनतम सबक्लास से टेस्ट करें।** तैयार `fetchRaw` और `parse` परिणामों वाला एक टेस्ट सबक्लास नेटवर्क के बिना साझा लॉजिक को परखता है। हर कंक्रीट चरण को भी सीधे टेस्ट करें।
- **रीफ़ैक्टरिंग से पहुँचें।** जब दो क्लासों में समान मेथड हों, तो [सुपरक्लास निकालें](../सुपरक्लास-निकालें/) करें और फिर साझा क्रम को एक टेम्पलेट मेथड में ऊपर खींचें, अंतरों को चरणों के रूप में छोड़ते हुए।

## ज्ञात उपयोग

- Java का `java.util.AbstractList` सबक्लास से `get` और `size` माँगता है और उनके ऊपर इटरेशन, खोज और समानता बनाता है।
- Java का `java.io.InputStream` अपना थोक `read(byte[], int, int)` एक-बाइट वाले एब्स्ट्रैक्ट `read()` के रूप में लागू करता है।
- Jakarta (पहले Java) Servlet API का `HttpServlet.service` ओवरराइड योग्य `doGet`, `doPost` और संबंधित मेथड तक भेजता है।
- JUnit 3 का `TestCase` `setUp`, टेस्ट और `tearDown` को एक तय क्रम में चलाता है; Python का `unittest.TestCase` उसी आकार का पालन करता है।
- React क्लास कंपोनेंट, जहाँ फ़्रेमवर्क `componentDidMount` और `render` जैसे लाइफ़साइकल मेथड कॉल करता है जिन्हें सबक्लास ओवरराइड करता है।

## संबंधित पैटर्न

- [स्ट्रैटेजी](../स्ट्रैटेजी/): कंपोज़िशन के ज़रिए पूरा एल्गोरिद्म, या एक चरण, बदलती है; टेम्पलेट मेथड इनहेरिटेंस के ज़रिए चरण बदलता है।
- [फ़ैक्टरी मेथड](../फ़ैक्टरी-मेथड/): एक टेम्पलेट मेथड चरण जिसका काम एक ऑब्जेक्ट बनाना है।
- [हॉलीवुड सिद्धांत](../हॉलीवुड-सिद्धांत/): बेस क्लास सबक्लास को कॉल करती है, उलटा नहीं।
- [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/): वह सिद्धांत जो रूप गुणा होने पर फ़ंक्शन-आधारित विकल्प के पक्ष में तर्क देता है।
- [सुपरक्लास निकालें](../सुपरक्लास-निकालें/): वह रीफ़ैक्टरिंग जो आमतौर पर टेम्पलेट मेथड बनाने से पहले आती है।
- [अस्वीकृत विरासत](../अस्वीकृत-विरासत/): वह स्मेल जब सबक्लास अधिकांश चरण ओवरराइड करते हैं।
- [यो-यो समस्या](../यो-यो-समस्या/): जब टेम्पलेट मेथड एक गहरे पदानुक्रम में परत-दर-परत होते हैं तो क्या होता है।
- [लिस्कोव प्रतिस्थापन सिद्धांत](../लिस्कोव-प्रतिस्थापन-सिद्धांत/): वह अनुबंध जिसका टेम्पलेट के हर सबक्लास को सम्मान करना चाहिए।

## संदर्भ और आगे पढ़ने के लिए

- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Template Method की मूल कैटलॉग प्रविष्टि।
- Eric Freeman और Elisabeth Robson, *Head First Design Patterns*, दूसरा संस्करण, O'Reilly Media, 2020। Template Method के साथ Hollywood Principle का परिचय देती है।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, Addison-Wesley, 1999। पहले संस्करण की “Form Template Method” रीफ़ैक्टरिंग।
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। “Form Template Method” देखें।
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002। एक अध्याय Template Method और Strategy की तुलना उसी समस्या के इनहेरिटेंस और डेलिगेशन वाले समाधानों के रूप में करता है।
- Joshua Bloch, *Effective Java*, तीसरा संस्करण, Addison-Wesley, 2018। आइटम 18, “Favor composition over inheritance”, और आइटम 19, “Design and document for inheritance or else prohibit it”।
- Refactoring.Guru, “Template Method”। <https://refactoring.guru/design-patterns/template-method>
- Wikipedia, “Template method pattern”। <https://en.wikipedia.org/wiki/Template_method_pattern>
