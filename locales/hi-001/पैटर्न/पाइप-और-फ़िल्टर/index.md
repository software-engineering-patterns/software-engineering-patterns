---
title: पाइप और फ़िल्टर
slug: पाइप-और-फ़िल्टर
category: architecture
kind: pattern
summary: एक प्रोसेसिंग कार्य को चैनलों (पाइप) से जुड़े स्वतंत्र चरणों (फ़िल्टर) के एक अनुक्रम में तोड़ें, ताकि हर चरण डेटा की एक धारा को रूपांतरित करे और आगे भेजे।
aliases:
  - पाइप और फ़िल्टर
  - पाइपलाइन
  - Pipeline
  - Pipes-and-filters architecture
tags:
  - architecture-style
  - data-processing
  - streaming
  - composition
related:
  - मैसेज-चैनल
  - चेन-ऑफ़-रिस्पॉन्सिबिलिटी
  - स्प्लिटर
  - एग्रीगेटर
  - कंटेंट-एनरिचर
  - बैकप्रेशर
  - रूटिंग-स्लिप
  - प्रतिस्पर्धी-कंज़्यूमर
---
# पाइप और फ़िल्टर

## सारांश

पाइप और फ़िल्टर डेटा की एक धारा को प्रोसेस करने वाले एक सिस्टम को छोटे, स्वतंत्र प्रोसेसिंग चरणों की एक श्रृंखला के रूप में संरचित करता है। हर फ़िल्टर इनपुट पढ़ता है, उसे रूपांतरित करता है, और आउटपुट लिखता है; पाइप डेटा को एक फ़िल्टर से अगले तक ले जाते हैं। क्योंकि फ़िल्टर पाइप पर डेटा फ़ॉर्मेट के अलावा कुछ साझा नहीं करते, आप उन्हें एक-एक करके पुनः क्रमित, बदल, पुनः उपयोग, टेस्ट और स्केल कर सकते हैं।

## अन्य नाम

पाइपलाइन, pipes-and-filters आर्किटेक्चर। Unix में यह बस “एक [pipeline](https://en.wikipedia.org/wiki/Pipeline_(Unix))” है; डेटा इंजीनियरिंग में यह अक्सर एक ETL (extract, transform, load) पाइपलाइन के रूप में दिखता है।

## उद्देश्य

डेटा को रूपांतरित करने वाले एक कार्य को एक समान इंटरफ़ेस वाले आत्मनिर्भर चरणों के एक अनुक्रम में बाँटें, ताकि चरण स्वतंत्र रूप से विकसित, पुनः संयोजित और डिप्लॉय किए जा सकें, और ताकि डेटा उनसे होकर वृद्धिशील रूप से बह सके।

## समस्या

एक थोक वितरक हर रात 300 रिटेल ग्राहकों से ऑर्डर फ़ाइलें पाता है। हर फ़ाइल एक CSV (comma-separated values) निर्यात है, और हर ग्राहक का निर्यात थोड़ा अलग है। एक फ़ंक्शन, `importOrders`, एक पूरी फ़ाइल मेमोरी में पढ़ता है, उसे पार्स करता है, ग्राहक-विशिष्ट विचित्रताएँ ठीक करता है, SKU (stock keeping units) सत्यापित करता है, क़ीमतें देखता है, अनुबंध छूट लागू करता है, टैक्स गणना करता है, और ऑर्डर डेटाबेस में पंक्तियाँ डालता है।

वह फ़ंक्शन अब 1,400 पंक्तियों लंबा है। जब एक ग्राहक अपना दिनांक फ़ॉर्मेट बदलता है, तो कोई उसके बीच में संपादन करता है और सबके लिए छूट गणना तोड़ देता है। सबसे बड़े ग्राहक की एक 2 GB फ़ाइल इम्पोर्ट की मेमोरी ख़त्म कर देती है। क़ीमत लुकअप धीमा हिस्सा हैं, लेकिन आप सब कुछ अधिक चलाए बिना उनमें से अधिक समानांतर नहीं चला सकते। टीम सत्यापन लॉजिक को रियल-टाइम ऑर्डर API में पुनः उपयोग करना चाहती है, लेकिन वह फ़ाइल पार्सिंग से उलझा है। और जब एक अकेली पंक्ति विकृत होती है, तो पूरी फ़ाइल विफल होती है।

काम स्वाभाविक रूप से रूपांतरणों का एक अनुक्रम है। कोड ने उस अनुक्रम को एक अखंड चरण के भीतर छिपा दिया है।

## संदर्भ और प्रभावी कारक

- **कार्य रूपांतरणों की एक श्रृंखला है।** हर चरण एक आकार में डेटा लेता है और दूसरे में डेटा बनाता है।
- **चरण स्वतंत्र रूप से बदलते हैं।** पार्सिंग नियम प्रति ग्राहक बदलते हैं; मूल्य नियम प्रति अनुबंध; टैक्स नियम प्रति क्षेत्राधिकार।
- **चरण पुनः उपयोग और पुनः संयोजन योग्य होने चाहिए।** एक ही सत्यापन फ़िल्टर रात्रिकालीन इम्पोर्ट और रियल-टाइम API दोनों में होना चाहिए।
- **डेटा बड़ा या असीमित हो सकता है।** आप पहले सब कुछ लोड करने के बजाय रिकॉर्ड आते ही प्रोसेस करना चाहते हैं।
- **चरणों की लागत अलग है।** कुछ सस्ते और CPU-बद्ध हैं, दूसरे धीमे और I/O-बद्ध, और आप उन्हें अलग से स्केल करना चाहते हैं।
- **त्रुटियाँ सीमित रहनी चाहिए।** एक ख़राब रिकॉर्ड पूरे बैच को नहीं रोकना चाहिए।
- **चरणों में स्टेट साझा करना लुभावना है** और ऊपर की सब बातों को कमज़ोर करता है।

## समाधान

प्रोसेसिंग को **फ़िल्टर** में बाँटें, जिनमें से हर एक एक रूपांतरण करता है, और उन्हें **पाइप** से जोड़ें, जिनमें से हर एक डेटा को एक फ़िल्टर के आउटपुट से अगले फ़िल्टर के इनपुट तक ले जाता है।

प्रतिभागी, जैसा *Pattern-Oriented Software Architecture* (POSA1) और *Enterprise Integration Patterns* में वर्णित है, ये हैं:

- **डेटा स्रोत**: इनपुट धारा बनाता है (एक फ़ाइल रीडर, एक क्यू उपभोक्ता, एक सेंसर)।
- **फ़िल्टर**: अपने इनपुट से पढ़ता है, डेटा रूपांतरित करता है (पार्स, सत्यापित, समृद्ध, परिवर्तित, एकत्रित, त्यागना), और अपने आउटपुट में लिखता है। एक फ़िल्टर नहीं जानता कि उसके पहले या बाद कौन-सा फ़िल्टर बैठा है। यह स्टेटलेस (एक रिकॉर्ड अंदर, एक बाहर) हो सकता है या स्थानीय स्टेट (सॉर्टिंग, बैचिंग) रख सकता है।
- **पाइप**: दो फ़िल्टर के बीच एक बफ़र या चैनल। प्रोसेस के भीतर यह एक फ़ंक्शन कॉल, एक इटरेटर, या एक स्ट्रीम हो सकता है; प्रोसेस के पार यह एक क्यू या [मैसेज चैनल](../मैसेज-चैनल/) है। पाइप तय करता है कि डेटा push से बहता है या pull से और वह कितना बफ़र करता है।
- **डेटा सिंक**: अंतिम आउटपुट का उपभोग करता है (एक डेटाबेस, एक फ़ाइल, एक बाहर जाने वाला संदेश)।
- **पाइपलाइन**: स्रोत, फ़िल्टर और सिंक की संरचना, आमतौर पर एक जगह जोड़ी गई।

इसे काम करवाने वाला नियम: फ़िल्टर केवल पाइप के ज़रिए, एक सहमत डेटा फ़ॉर्मेट का उपयोग करके संवाद करते हैं, और कोई दूसरी स्टेट साझा नहीं करते।

यह मिलते-जुलते पैटर्न से कैसे अलग है:

- [चेन ऑफ़ रिस्पॉन्सिबिलिटी](../चेन-ऑफ़-रिस्पॉन्सिबिलिटी/) में, हर हैंडलर तय करता है कि एक रिक्वेस्ट संभाले या नहीं और आमतौर पर एक हैंडलर संभालता है; पाइप और फ़िल्टर में हर फ़िल्टर उस तक पहुँचने वाली हर वस्तु को प्रोसेस करता है।
- एक [इंटरसेप्टर](../इंटरसेप्टर/) या मिडलवेयर स्टैक एक रिक्वेस्ट और उसकी प्रतिक्रिया को एक कोर हैंडलर के चारों ओर लपेटता है; एक पाइपलाइन एक दिशा में, एक सिंक की ओर बहती है।
- [रिक्वेस्ट पाइपलाइन](../रिक्वेस्ट-पाइपलाइन/) एक वितरित-सिस्टम तकनीक है जो हर उत्तर की प्रतीक्षा किए बिना एक कनेक्शन पर कई रिक्वेस्ट भेजती है। यह “pipeline” शब्द साझा करती है और कुछ नहीं।
- [लेयर्ड आर्किटेक्चर](../लेयर्ड-आर्किटेक्चर/) एक-दूसरे को कॉल करने वाले एब्स्ट्रैक्शन स्तरों का स्टैक बनाता है; पाइप और फ़िल्टर डेटा आगे सौंपने वाले समकक्षों की श्रृंखला बनाते हैं।

## संरचना

```mermaid
flowchart LR
    S[(Order files)] --> P1[Parse CSV]
    P1 -->|pipe| F2[Normalize customer quirks]
    F2 -->|pipe| F3[Validate]
    F3 -->|pipe| F4[Enrich with prices]
    F4 -->|pipe| F5[Batch]
    F5 -->|pipe| K[(Orders database)]
    F3 -. rejected rows .-> DL[(Rejects file)]
```

रिकॉर्ड बाएँ से दाएँ बहते हैं। हर बॉक्स एक फ़िल्टर है जो केवल अपने इनपुट पाइप पर आने वाले रिकॉर्ड का आकार और अपने आउटपुट पाइप में लिखे जाने वाले आकार को जानता है। वैलिडेटर रन विफल करने के बजाय ख़राब पंक्तियों को एक साइड चैनल में भेजता है। क्योंकि चरण समवर्ती चलते हैं, एक रिकॉर्ड डेटाबेस में डाला जा सकता है जबकि उसी फ़ाइल के बाद के रिकॉर्ड अभी पार्स हो रहे हैं।

## उदाहरण

TypeScript में, async जनरेटर स्वाभाविक फ़िल्टर बनाते हैं: हर एक अपने इनपुट पाइप के रूप में एक `AsyncIterable` लेता है और अपने आउटपुट पाइप में yield करता है। श्रृंखला के अंत से खींचना पूरी पाइपलाइन चलाता है, इसलिए एक धीमा सिंक स्वाभाविक रूप से स्रोत को धीमा करता है: अंतर्निहित [बैकप्रेशर](../बैकप्रेशर/)।

```typescript
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";

type Filter<In, Out> = (input: AsyncIterable<In>) => AsyncIterable<Out>;

interface RawRow { line: number; fields: string[] }
interface OrderRow { line: number; customerId: string; sku: string; quantity: number; orderedOn: string }
interface PricedRow extends OrderRow { unitPriceCents: number; lineTotalCents: number }

// ---- source ----
async function* readLines(path: string): AsyncIterable<string> {
  const reader = createInterface({ input: createReadStream(path, "utf8"), crlfDelay: Infinity });
  for await (const line of reader) yield line;
}

// ---- filters ----
const parseCsv: Filter<string, RawRow> = async function* (lines) {
  let n = 0;
  for await (const line of lines) {
    n++;
    if (n === 1 || line.trim() === "") continue; // header or blank
    yield { line: n, fields: line.split(",").map((f) => f.trim()) };
  }
};

const normalize = (customerId: string): Filter<RawRow, OrderRow> =>
  async function* (rows) {
    for await (const { line, fields } of rows) {
      const [sku = "", qty = "", date = ""] = fields;
      // This customer exports dates as DD/MM/YYYY; everyone else uses ISO 8601.
      const orderedOn = /^\d{2}\/\d{2}\/\d{4}$/.test(date) ? date.split("/").reverse().join("-") : date;
      yield { line, customerId, sku: sku.toUpperCase(), quantity: Number(qty), orderedOn };
    }
  };

const validate = (reject: (row: OrderRow, reason: string) => void): Filter<OrderRow, OrderRow> =>
  async function* (rows) {
    for await (const row of rows) {
      if (!/^[A-Z0-9-]{3,20}$/.test(row.sku)) reject(row, "bad SKU");
      else if (!Number.isInteger(row.quantity) || row.quantity <= 0) reject(row, "bad quantity");
      else if (Number.isNaN(Date.parse(row.orderedOn))) reject(row, "bad date");
      else yield row;
    }
  };

const enrichWithPrices = (lookup: (skus: string[]) => Promise<Map<string, number>>): Filter<OrderRow, PricedRow> =>
  async function* (rows) {
    for await (const chunk of batch<OrderRow>(100)(rows)) {
      const prices = await lookup([...new Set(chunk.map((r) => r.sku))]); // one call per 100 rows
      for (const row of chunk) {
        const unitPriceCents = prices.get(row.sku);
        if (unitPriceCents === undefined) continue; // no price on file: skip (a real system would reject it)
        yield { ...row, unitPriceCents, lineTotalCents: unitPriceCents * row.quantity };
      }
    }
  };

function batch<T>(size: number): Filter<T, T[]> {
  return async function* (items) {
    let current: T[] = [];
    for await (const item of items) {
      current.push(item);
      if (current.length === size) { yield current; current = []; }
    }
    if (current.length > 0) yield current;
  };
}

// ---- composition ----
function pipe<A, B>(source: AsyncIterable<A>, f1: Filter<A, B>): AsyncIterable<B>;
function pipe<A, B, C>(source: AsyncIterable<A>, f1: Filter<A, B>, f2: Filter<B, C>): AsyncIterable<C>;
function pipe<A, B, C, D>(source: AsyncIterable<A>, f1: Filter<A, B>, f2: Filter<B, C>, f3: Filter<C, D>): AsyncIterable<D>;
function pipe<A, B, C, D, E>(
  source: AsyncIterable<A>, f1: Filter<A, B>, f2: Filter<B, C>, f3: Filter<C, D>, f4: Filter<D, E>,
): AsyncIterable<E>;
function pipe<A, B, C, D, E, F>(
  source: AsyncIterable<A>, f1: Filter<A, B>, f2: Filter<B, C>, f3: Filter<C, D>, f4: Filter<D, E>, f5: Filter<E, F>,
): AsyncIterable<F>;
function pipe(source: AsyncIterable<unknown>, ...filters: Filter<any, any>[]): AsyncIterable<unknown> {
  return filters.reduce((stream, filter) => filter(stream), source);
}
```

रात्रिकालीन इम्पोर्ट को जोड़ना अब प्रक्रिया का एक छोटा, पठनीय वर्णन है। सिंक हर डेटाबेस राउंड ट्रिप में 500 पंक्तियाँ डालता है।

```typescript
interface OrderStore { insertMany(rows: PricedRow[]): Promise<void> }
declare const orderStore: OrderStore;
declare function lookupPrices(skus: string[]): Promise<Map<string, number>>;

async function importCustomerFile(path: string, customerId: string): Promise<{ imported: number; rejected: number }> {
  const rejects: string[] = [];
  const onReject = (row: OrderRow, reason: string) => rejects.push(`${path}:${row.line} ${reason}`);

  const batches = pipe(
    readLines(path),
    parseCsv,
    normalize(customerId),
    validate(onReject),
    enrichWithPrices(lookupPrices),
    batch<PricedRow>(500),
  );

  let imported = 0;
  for await (const rows of batches) {
    await orderStore.insertMany(rows); // sink
    imported += rows.length;
  }
  if (rejects.length > 0) console.warn(`${rejects.length} rows rejected`, rejects.slice(0, 5));
  return { imported, rejected: rejects.length };
}

const result = await importCustomerFile("/data/inbound/acme-hardware-2026-12-10.csv", "cust-0042");
console.log(result);
```

रियल-टाइम ऑर्डर API `validate` और `enrichWithPrices` को एक-तत्व धारा देकर उनका पुनः उपयोग करता है। एक अलग दिनांक फ़ॉर्मेट वाले नए ग्राहक को एक अलग `normalize` फ़िल्टर चाहिए और कुछ नहीं। हर फ़िल्टर को एक ऐरे (एक async iterable में परिवर्तित) पास करके और आउटपुट एकत्र करके टेस्ट किया जा सकता है। एक 2 GB फ़ाइल के लिए मेमोरी सपाट रहती है, क्योंकि किसी भी समय केवल कुछ बैच प्रवाह में होते हैं।

## कब उपयोग करें

- काम रिकॉर्ड, संदेशों, या घटनाओं की एक धारा पर रूपांतरणों का एक अनुक्रम है।
- चरण अलग दरों पर या अलग कारणों से बदलते हैं, और आप दूसरों को छुए बिना एक को बदलना चाहते हैं।
- एक ही चरणों का कई पाइपलाइन में पुनः उपयोग होना चाहिए (बैच और रियल-टाइम, कई ग्राहक, कई फ़ॉर्मेट)।
- डेटा बड़ा या असीमित है और वृद्धिशील रूप से प्रोसेस होना चाहिए।
- चरणों की लागत बहुत अलग है, और आप धीमे चरणों को स्वतंत्र रूप से स्केल करना चाहते हैं, उदाहरण के लिए चरणों के बीच एक क्यू पर [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) के रूप में कई इंस्टेंस चलाकर।
- आप कंपाइलर, मीडिया प्रोसेसिंग, लॉग प्रोसेसिंग, या ETL जॉब बनाते हैं, जहाँ चरणबद्ध प्रोसेसिंग स्वाभाविक आकार है।

## कब उपयोग न करें

- चरणों को बहुत सारी परिवर्तनशील स्टेट साझा करनी है या एक-दूसरे के मध्यवर्ती परिणामों के आधार पर निर्णय लेने हैं; एक [ब्लैकबोर्ड](../ब्लैकबोर्ड/) या एक सादे डोमेन मॉडल पर विचार करें।
- बातचीत शाखा लॉजिक के साथ रिक्वेस्ट और प्रतिक्रिया है, डेटा का एक-तरफ़ा प्रवाह नहीं।
- हर चरण तुच्छ है और पाइप का ओवरहेड (सीरियलाइज़ेशन, क्यू, बफ़रिंग) वास्तविक काम पर हावी होगा।
- आपको सभी चरणों में एक ट्रांज़ैक्शन चाहिए; एक पाइपलाइन चरण-दर-चरण कमिट करती है, और आंशिक विफलता आंशिक परिणाम छोड़ती है।
- चरणों का क्रम हर संदेश के लिए जटिल तरीकों से बदलता है; एक [रूटिंग स्लिप](../रूटिंग-स्लिप/) या एक प्रोसेस मैनेजर गतिशील मार्गों को एक निश्चित पाइपलाइन से बेहतर संभालता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर फ़िल्टर छोटा, केंद्रित, और अलग से टेस्ट योग्य है | डेटा को हर सीमा पर पाइप फ़ॉर्मेट में और उससे परिवर्तित करना होगा |
| फ़िल्टर पुनः क्रमित, बदले और पुनः उपयोग किए जा सकते हैं | फ़िल्टर के बीच स्टेट साझा करना डिज़ाइन से ही अटपटा है |
| वृद्धिशील प्रोसेसिंग बड़े इनपुट के लिए मेमोरी सपाट रखती है | चरणों में त्रुटि हैंडलिंग को जानबूझकर डिज़ाइन चाहिए |
| चरण समवर्ती चल सकते हैं और स्वतंत्र रूप से स्केल कर सकते हैं | कई छोटे चरण विलंब और बफ़रिंग ओवरहेड जोड़ते हैं |
| पाइपलाइन प्रक्रिया के वर्णन की तरह पढ़ी जाती हैं | वितरित चरणों में एक रिकॉर्ड के रास्ते को डीबग करने के लिए ट्रेसिंग चाहिए |
| स्ट्रीमिंग और बैच दोनों के लिए स्वाभाविक फ़िट | सभी चरणों में फैले ट्रांज़ैक्शन के लिए कोई स्वाभाविक जगह नहीं |

केंद्रीय तनाव स्वतंत्रता और समन्वय के बीच है। फ़िल्टर ठीक इसीलिए मूल्यवान हैं क्योंकि वे एक-दूसरे के बारे में कुछ नहीं जानते, यही आपको उन्हें पुनर्व्यवस्थित और स्केल करने देता है। वही अज्ञानता क्रॉस-कटिंग ज़रूरतों को कठिन बनाती है: एक फ़िल्टर आसानी से किसी पहले वाले से प्रश्न नहीं पूछ सकता, बाद वाले ने जो किया उसे रोलबैक नहीं कर सकता, या धारा का कुल आकार नहीं जान सकता। जब वे ज़रूरतें कभी-कभार हों, तो ज़रूरी संदर्भ डेटा के भीतर ही ले जाएँ (रिकॉर्ड बहते हुए फ़ील्ड जोड़ें)। जब वे केंद्रीय हों, तो समस्या शायद एक पाइपलाइन नहीं है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पहले पाइप फ़ॉर्मेट परिभाषित करें।** एक स्थिर रिकॉर्ड टाइप, या प्रोसेस के बीच संदेशों के लिए एक स्कीमा, ही फ़िल्टर को अदला-बदली योग्य बनाता है।
- **push या pull तय करें।** pull-आधारित पाइप (इटरेटर, async जनरेटर, माँग वाली रिएक्टिव स्ट्रीम) मुफ़्त में backpressure देते हैं। push-आधारित पाइप को सीमित बफ़र चाहिए, वरना एक तेज़ उत्पादक मेमोरी ख़त्म कर देगा।
- **ख़राब डेटा को अलग भेजें, क्रैश न करें।** अस्वीकृत वस्तुओं को एक साइड चैनल, एक रिजेक्ट फ़ाइल, या एक [डेड लेटर चैनल](../डेड-लेटर-चैनल/) में भेजें, उन्हें पुनः प्रोसेस करने के लिए पर्याप्त संदर्भ के साथ।
- **जब हो सके फ़िल्टर को स्टेटलेस रखें।** स्टेटलेस फ़िल्टर बस अधिक कॉपियाँ चलाकर स्केल होते हैं। स्टेटफ़ुल वाले (सॉर्टिंग, डीडुप्लिकेशन, विंडो एकत्रीकरण) को समानांतर करते समय सावधानी चाहिए।
- **जानबूझकर बाँटें और पुनः संयोजित करें।** एक [स्प्लिटर](../स्प्लिटर/) एक संदेश को कई में तोड़ता है, एक [एग्रीगेटर](../एग्रीगेटर/) कई को एक में मिलाता है, और एक [कंटेंट एनरिचर](../कंटेंट-एनरिचर/) `enrichWithPrices` जैसे फ़िल्टर का EIP नाम है।
- **प्रोसेस के पार, पाइप एक क्यू है।** अलग सर्विस के रूप में चलने वाले चरणों के बीच एक टिकाऊ क्यू रखें, और हर फ़िल्टर को आइडेम्पोटेंट बनाएँ ताकि फिर से पहुँचाए गए संदेश हानिरहित हों।
- **इसे अवलोकनीय बनाएँ।** हर फ़िल्टर में अंदर और बाहर जाने वाली वस्तुओं को गिनें और एक correlation ID प्रसारित करें, ताकि आप देख सकें कि रिकॉर्ड कहाँ धीमे होते हैं या ग़ायब होते हैं।

## ज्ञात उपयोग

- Unix शेल प्रोग्राम को `|` से जोड़ते हैं, प्रामाणिक pipes-and-filters सिस्टम: `grep ERROR app.log | cut -d' ' -f3 | sort | uniq -c`।
- कंपाइलर पारंपरिक रूप से चरणों के रूप में संरचित होते हैं: लेक्सिकल विश्लेषण, पार्सिंग, सिमेंटिक विश्लेषण, ऑप्टिमाइज़ेशन, कोड जनरेशन।
- Node.js स्ट्रीम और ब्राउज़र में WHATWG Streams API `pipe` या `pipeThrough` संरचना और backpressure के साथ readable, transform और writable स्ट्रीम देते हैं।
- GStreamer और FFmpeg के फ़िल्टर ग्राफ़ ऑडियो और वीडियो को तत्वों की श्रृंखलाओं के रूप में प्रोसेस करते हैं।
- Apache Beam, Apache Flink और Kafka Streams डेटा प्रोसेसिंग को रूपांतरणों की पाइपलाइन के रूप में व्यक्त करते हैं।
- Apache Camel जैसे एंटरप्राइज़ इंटीग्रेशन प्लेटफ़ॉर्म चैनलों से जुड़े फ़िल्टर से संदेश मार्ग बनाते हैं।

## संबंधित पैटर्न

- [मैसेज चैनल](../मैसेज-चैनल/): जब फ़िल्टर अलग प्रोसेस में चलते हैं तो पाइप।
- [चेन ऑफ़ रिस्पॉन्सिबिलिटी](../चेन-ऑफ़-रिस्पॉन्सिबिलिटी/): एक श्रृंखला जहाँ आमतौर पर एक हैंडलर रिक्वेस्ट संभालता है; एक पाइपलाइन में हर फ़िल्टर हर वस्तु प्रोसेस करता है।
- [स्प्लिटर](../स्प्लिटर/) और [एग्रीगेटर](../एग्रीगेटर/): फ़िल्टर जो धारा की गणनीयता बदलते हैं।
- [कंटेंट एनरिचर](../कंटेंट-एनरिचर/): एक फ़िल्टर जो एक बाहरी स्रोत से डेटा जोड़ता है।
- [बैकप्रेशर](../बैकप्रेशर/): एक धीमा downstream फ़िल्टर अभिभूत होने के बजाय upstream वालों को कैसे धीमा करता है।
- [रूटिंग स्लिप](../रूटिंग-स्लिप/): एक पाइपलाइन जिसके फ़िल्टर का अनुक्रम हर संदेश के लिए चुना जाता है।
- [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/): एक इनपुट चैनल पर कई इंस्टेंस चलाकर एक धीमे फ़िल्टर को स्केल करता है।
- [ब्लैकबोर्ड](../ब्लैकबोर्ड/): उन समस्याओं के लिए एक विकल्प जहाँ चरणों को एक निश्चित क्रम में व्यवस्थित नहीं किया जा सकता।

## संदर्भ और आगे पढ़ने के लिए

- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad और Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996। “Pipes and Filters” पैटर्न। <https://www.wiley.com/en-us/Pattern-Oriented+Software+Architecture%2C+Volume+1%2C+A+System+of+Patterns-p-9780471958697>
- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003। “Pipes and Filters”। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/PipesAndFilters.html>
- Microsoft, “Pipes and Filters pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/pipes-and-filters>
- David Garlan और Mary Shaw, “An Introduction to Software Architecture”, Carnegie Mellon University तकनीकी रिपोर्ट CMU-CS-94-166, 1994। एक आर्किटेक्चरल शैली के पहले उदाहरण के रूप में pipes and filters का उपयोग करती है। <https://www.cs.cmu.edu/afs/cs/project/able/www/paper_abstracts/intro_softarch.html>
- Node.js दस्तावेज़ीकरण, “Stream”। <https://nodejs.org/api/stream.html>
- MDN Web Docs, “Streams API”। <https://developer.mozilla.org/en-US/docs/Web/API/Streams_API>
- Wikipedia, “Pipeline (software)”। <https://en.wikipedia.org/wiki/Pipeline_(software)>
- Wikipedia, “Unix philosophy”। <https://en.wikipedia.org/wiki/Unix_philosophy>
