---
title: फ़ैक्टरी मेथड
slug: फ़ैक्टरी-मेथड
category: object-oriented-design
kind: pattern
summary: किसी ऑब्जेक्ट को बनाने के लिए एक मेथड परिभाषित करें और सबक्लास या कॉलर को तय करने दें कि वह कौन-सी कंक्रीट क्लास लौटाएगा, ताकि आसपास का कोड केवल एक इंटरफ़ेस पर निर्भर रहे।
aliases:
  - वर्चुअल कंस्ट्रक्टर
  - Virtual Constructor
tags:
  - gof
  - creational
  - polymorphism
  - inheritance
related:
  - एब्स्ट्रैक्ट-फ़ैक्टरी
  - टेम्पलेट-मेथड
  - प्रोटोटाइप
  - बिल्डर
  - कंस्ट्रक्टर-को-फ़ैक्टरी-फ़ंक्शन-से-बदलें
  - स्मार्ट-कंस्ट्रक्टर
  - डिपेंडेंसी-इंजेक्शन
  - ओपन-क्लोज़्ड-सिद्धांत
---
# फ़ैक्टरी मेथड

## सारांश

फ़ैक्टरी मेथड पुनः उपयोग योग्य कोड के भीतर सीधे `new ConcreteClass()` को एक ऐसे मेथड की कॉल से बदल देता है जिसका काम ऑब्जेक्ट बनाना है। कोई सबक्लास अपना प्रोडक्ट देने के लिए उस मेथड को ओवरराइड करता है, इसलिए पुनः उपयोग योग्य कोड एक इंटरफ़ेस के साथ काम करता रहता है और कंक्रीट क्लास को कभी नहीं जानता। यह नाम ढीले तौर पर ऑब्जेक्ट बनाने वाले किसी भी नामित फ़ंक्शन के लिए भी उपयोग होता है; यह पृष्ठ दोनों को समझाता है और उनका अंतर बताता है।

## अन्य नाम

वर्चुअल कंस्ट्रक्टर (Virtual Constructor), जो [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) पुस्तक में दिया गया उपनाम है: यह एक ऐसे कंस्ट्रक्टर की तरह व्यवहार करता है जिसे सबक्लास ओवरराइड कर सकते हैं, जो अधिकांश भाषाएँ असली कंस्ट्रक्टर के लिए अनुमति नहीं देतीं।

## उद्देश्य

किसी ऑब्जेक्ट को बनाने के लिए एक इंटरफ़ेस परिभाषित करना, लेकिन सबक्लास को तय करने देना कि किस क्लास का इंस्टेंस बनाया जाए। फ़ैक्टरी मेथड किसी क्लास को इंस्टेंस बनाने का काम सबक्लास पर टालने देता है। व्यवहार में महत्वपूर्ण बात यह है कि एक सामान्य वर्कफ़्लो को एक सहायक ऑब्जेक्ट बनाना होता है, और सहायक का प्रकार ही वह एक चीज़ है जो बदलती है।

## समस्या

आपका वेयरहाउस सिस्टम हर रात सप्लायरों से स्टॉक स्तर इंपोर्ट करता है। इंपोर्ट वर्कफ़्लो हमेशा एक जैसा होता है: स्रोत खोलें, रिकॉर्ड एक-एक करके पढ़ें, SKU और मात्राएँ सत्यापित करें, उन्हें 500 के बैच में अपसर्ट करें, और गिनतियों और अस्वीकृत पंक्तियों के साथ एक सारांश बनाएँ। उस वर्कफ़्लो में आंशिक विफलताओं, मेट्रिक्स और आइडेम्पोटेंसी के लिए सावधान हैंडलिंग विकसित हो चुकी है, और उसकी अच्छी तरह से टेस्टिंग हुई है।

पहले सप्लायर ने CSV फ़ाइलें भेजीं, इसलिए इंपोर्ट क्लास ने सीधे एक CSV रीडर बनाया:

```typescript
class InventoryImport {
  async run(path: string) {
    const reader = new CsvRecordReader(path, { delimiter: "," }); // hard-wired
    for await (const record of reader) { /* validate, batch, upsert */ }
  }
}
```

फिर एक दूसरे सप्लायर ने JSON Lines भेजीं, और एक तीसरा चाहता है कि उसे एक पेजिनेटेड HTTP API के ज़रिए पोल किया जाए। लुभावना उपाय है एक `format` पैरामीटर और `run()` में एक `switch`। कुछ महीने बाद `switch` में पाँच शाखाएँ हैं, हर एक के अपने कंस्ट्रक्टर आर्गुमेंट हैं, इंपोर्ट क्लास हर पार्सर लाइब्रेरी को इंपोर्ट करती है, और बैचिंग लॉजिक के टेस्ट को CSV फ़िक्स्चर चाहिए क्योंकि असली रीडर के बिना वर्कफ़्लो चलाने का कोई तरीका नहीं है। वर्कफ़्लो और रीडर का चुनाव आपस में उलझे हुए हैं, और हर नया सप्लायर उस क्लास को संपादित करता है जिसे सबसे स्थिर होना चाहिए।

## संदर्भ और प्रभावी कारक

- **एक स्थिर वर्कफ़्लो को एक परिवर्तनशील सहयोगी चाहिए।** एल्गोरिद्म तय है; वह ऑब्जेक्ट जिसे वह बनाता और उपयोग करता है, तय नहीं है।
- **क्रिएटर को कंक्रीट क्लास नहीं जाननी चाहिए।** हर संभव कार्यान्वयन को इंपोर्ट करना कोर को उन सभी से जोड़ देता है।
- **वेरिएंट अपने निर्माण विवरण साथ लाते हैं।** हर रीडर को अलग विकल्प, क्रेडेंशियल या फ़ाइलें चाहिए।
- **सबक्लास पहले से ही भिन्नता की इकाई हैं।** कई फ़्रेमवर्क में आप एक बेस क्लास को विस्तारित करते हैं, इसलिए एक और मेथड ओवरराइड करना स्वाभाविक है।
- **टेस्टिंग को एक सीम चाहिए।** आप वर्कफ़्लो को एक इन-मेमोरी प्रोडक्ट के साथ चलाना चाहते हैं।
- **इनहेरिटेंस कसकर जोड़ता है।** हर वेरिएंट के लिए एक सबक्लास एक फ़ंक्शन पास करने से भारी है, और गहरे पदानुक्रम समय के साथ खराब होते जाते हैं।

## समाधान

वर्कफ़्लो की मालिक क्लास (क्रिएटर) के भीतर, सीधे निर्माण को एक मेथड की कॉल से बदलें, यानी फ़ैक्टरी मेथड, जो प्रोडक्ट इंटरफ़ेस लौटाता है। इसे एब्स्ट्रैक्ट घोषित करें, या इसे एक समझदार डिफ़ॉल्ट दें। हर सबक्लास इसे अपना कंक्रीट प्रोडक्ट लौटाने के लिए ओवरराइड करता है। क्रिएटर का बाकी हिस्सा केवल प्रोडक्ट इंटरफ़ेस को कॉल करता है।

प्रतिभागी हैं:

- **प्रोडक्ट**: बनाए जा रहे ऑब्जेक्ट का इंटरफ़ेस, जैसे `RecordReader`।
- **कंक्रीट प्रोडक्ट**: `CsvRecordReader`, `JsonLinesRecordReader`।
- **क्रिएटर**: फ़ैक्टरी मेथड घोषित करता है और उसके परिणाम का उपयोग करने वाला वर्कफ़्लो रखता है, जैसे `createReader()` वाला `InventoryImport`।
- **कंक्रीट क्रिएटर**: फ़ैक्टरी मेथड को ओवरराइड करते हैं, जैसे `CsvInventoryImport`।

क्रिएटर का वर्कफ़्लो आमतौर पर एक [टेम्पलेट मेथड](../टेम्पलेट-मेथड/) होता है, और फ़ैक्टरी मेथड उसके हुक में से एक है। ज़ोर का अंतर यह है कि फ़ैक्टरी मेथड इस बारे में है कि कौन-सा ऑब्जेक्ट बनाया जाता है, जबकि टेम्पलेट मेथड इस बारे में है कि किसी एल्गोरिद्म के कौन-से चरण अनुकूलित किए जाते हैं।

इस नाम के दो ढीले उपयोग हैं जिन्हें अलग करना उपयोगी है। एक *स्टैटिक फ़ैक्टरी मेथड* (उदाहरण के लिए `Temperature.fromCelsius(21)`) कंस्ट्रक्टर का एक नामित विकल्प है; यह निर्माण को छिपाता है और कैश किए गए या सबटाइप इंस्टेंस लौटा सकता है, लेकिन इसमें कोई सबक्लास ओवरराइड शामिल नहीं होता। Joshua Bloch *Effective Java* में इसकी सिफ़ारिश करते हैं, और [कंस्ट्रक्टर को फ़ैक्टरी फ़ंक्शन से बदलें](../कंस्ट्रक्टर-को-फ़ैक्टरी-फ़ंक्शन-से-बदलें/) वह रीफ़ैक्टरिंग है जो इसे लाती है। एक *पैरामीटराइज़्ड फ़ैक्टरी मेथड* प्रोडक्ट के प्रकार का नाम बताने वाला एक आर्गुमेंट लेता है और कई क्लासों में से एक लौटाता है। दोनों उपयोगी हैं; अपने आप में कोई भी GoF पैटर्न नहीं है।

## संरचना

```mermaid
classDiagram
    class InventoryImport {
        <<abstract>>
        +run(source) Promise~ImportSummary~
        #createReader(source)* RecordReader
    }
    class CsvInventoryImport {
        #createReader(source) RecordReader
    }
    class JsonLinesInventoryImport {
        #createReader(source) RecordReader
    }
    class RecordReader {
        <<interface>>
        +records() AsyncIterable~RawRecord~
    }
    class CsvRecordReader
    class JsonLinesRecordReader
    InventoryImport <|-- CsvInventoryImport
    InventoryImport <|-- JsonLinesInventoryImport
    InventoryImport --> RecordReader : uses
    RecordReader <|.. CsvRecordReader
    RecordReader <|.. JsonLinesRecordReader
    CsvInventoryImport ..> CsvRecordReader : creates
    JsonLinesInventoryImport ..> JsonLinesRecordReader : creates
```

`InventoryImport.run()` `createReader()` को कॉल करता है और फिर केवल `RecordReader` से बात करता है। हर कंक्रीट क्रिएटर उसी एक मेथड को ओवरराइड करता है। दोनों पदानुक्रम समानांतर चलते हैं: हर प्रोडक्ट क्लास के लिए एक क्रिएटर सबक्लास। यह समानांतर संरचना पैटर्न की ताकत भी है (हर जोड़ी स्पष्ट है) और उसकी मुख्य लागत भी।

## उदाहरण

प्रोडक्ट इंटरफ़ेस और दो कंक्रीट रीडर। फ़ाइल फ़ॉर्मेट चाहे जो हो, दोनों एक ही कच्चे रिकॉर्ड का आकार देते हैं।

```typescript
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";

interface RawRecord { sku: string; quantity: string; warehouse: string }

interface RecordReader { records(): AsyncIterable<RawRecord> }

async function* linesOf(path: string): AsyncGenerator<string> {
  const rl = createInterface({ input: createReadStream(path, "utf8"), crlfDelay: Infinity });
  for await (const line of rl) if (line.trim() !== "") yield line;
}

class CsvRecordReader implements RecordReader {
  constructor(private readonly path: string, private readonly delimiter = ",") {}

  async *records(): AsyncGenerator<RawRecord> {
    let header: string[] | undefined;
    for await (const line of linesOf(this.path)) {
      const cells = line.split(this.delimiter).map((c) => c.trim()); // no quoted fields in this feed
      if (!header) { header = cells; continue; }
      const row = Object.fromEntries(header.map((h, i) => [h, cells[i] ?? ""]));
      yield { sku: row.sku ?? "", quantity: row.qty ?? "", warehouse: row.warehouse ?? "" };
    }
  }
}

class JsonLinesRecordReader implements RecordReader {
  constructor(private readonly path: string) {}

  async *records(): AsyncGenerator<RawRecord> {
    for await (const line of linesOf(this.path)) {
      const obj = JSON.parse(line) as { item: string; onHand: number; site: string };
      yield { sku: obj.item, quantity: String(obj.onHand), warehouse: obj.site };
    }
  }
}
```

क्रिएटर वर्कफ़्लो रखता है, जो मूल्यवान हिस्सा है, और एक निर्णय खुला छोड़ता है:

```typescript
interface StockLevel { sku: string; quantity: number; warehouse: string }
interface StockStore { upsertMany(levels: StockLevel[]): Promise<void> }
interface ImportSummary { imported: number; rejected: Array<{ record: RawRecord; reason: string }> }

abstract class InventoryImport {
  constructor(private readonly store: StockStore, private readonly batchSize = 500) {}

  protected abstract createReader(source: string): RecordReader;

  async run(source: string): Promise<ImportSummary> {
    const summary: ImportSummary = { imported: 0, rejected: [] };
    let batch: StockLevel[] = [];

    for await (const record of this.createReader(source).records()) {
      const quantity = Number(record.quantity);
      if (!/^[A-Z0-9-]{3,32}$/.test(record.sku)) { summary.rejected.push({ record, reason: "bad sku" }); continue; }
      if (!Number.isInteger(quantity) || quantity < 0) { summary.rejected.push({ record, reason: "bad quantity" }); continue; }

      batch.push({ sku: record.sku, quantity, warehouse: record.warehouse });
      if (batch.length === this.batchSize) { await this.store.upsertMany(batch); summary.imported += batch.length; batch = []; }
    }
    if (batch.length > 0) { await this.store.upsertMany(batch); summary.imported += batch.length; }
    return summary;
  }
}

class CsvInventoryImport extends InventoryImport {
  protected createReader(source: string): RecordReader { return new CsvRecordReader(source, ";"); }
}

class JsonLinesInventoryImport extends InventoryImport {
  protected createReader(source: string): RecordReader { return new JsonLinesRecordReader(source); }
}
```

उपयोग: शेड्यूलर हर सप्लायर के लिए एक बार कंक्रीट क्रिएटर चुनता है, और हर सप्लायर को वही सत्यापन, बैचिंग और रिपोर्टिंग मिलती है।

```typescript
const store: StockStore = { upsertMany: async (levels) => { /* INSERT ... ON CONFLICT DO UPDATE */ } };

const imports: Record<string, InventoryImport> = {
  "acme-tools": new CsvInventoryImport(store),
  "northwind-parts": new JsonLinesInventoryImport(store),
};

const summary = await imports["acme-tools"]!.run("/data/incoming/acme-2026-03-01.csv");
console.log(`imported ${summary.imported}, rejected ${summary.rejected.length}`);
```

वर्कफ़्लो की टेस्टिंग के लिए किसी फ़ाइल की ज़रूरत नहीं है। एक टेस्ट सबक्लास इन-मेमोरी रीडर लौटाने के लिए फ़ैक्टरी मेथड को ओवरराइड करता है:

```typescript
class InMemoryImport extends InventoryImport {
  constructor(store: StockStore, private readonly rows: RawRecord[]) { super(store, 2); }
  protected createReader(): RecordReader {
    const rows = this.rows;
    return { async *records() { yield* rows; } };
  }
}

const saved: StockLevel[] = [];
const result = await new InMemoryImport({ upsertMany: async (l) => { saved.push(...l); } }, [
  { sku: "BOLT-10", quantity: "40", warehouse: "SEA" },
  { sku: "bad sku", quantity: "1", warehouse: "SEA" },
  { sku: "NUT-10", quantity: "-3", warehouse: "SEA" },
]).run("ignored");
// result.imported === 1, result.rejected.length === 2
```

अगर आप सबक्लास नहीं बनाना चाहते, तो क्लास को कंक्रीट बनाएँ और फ़ैक्टरी को उसके कंस्ट्रक्टर के ज़रिए पास करें, जैसे `new InventoryImport(store, (source) => new CsvRecordReader(source))`। यह वही निर्णय है जो इनहेरिटेंस से कंपोज़िशन में ले जाया गया है, मूलतः एक [स्ट्रैटेजी](../स्ट्रैटेजी/) जिसका काम निर्माण है, और TypeScript में यह अक्सर बेहतर डिफ़ॉल्ट होता है।

## कब उपयोग करें

- किसी पुनः उपयोग योग्य वर्कफ़्लो या फ़्रेमवर्क क्लास को ऐसे ऑब्जेक्ट बनाने हैं जिनका कंक्रीट टाइप केवल विस्तार करने वाला कोड जानता है (एडिटर फ़्रेमवर्क में दस्तावेज़, इंपोर्ट पाइपलाइन में रीडर, ड्राइवर में कनेक्शन)।
- आप पहले से ही सबक्लासिंग से व्यवहार अनुकूलित करते हैं, और निर्माण एक और चीज़ है जिसे सबक्लास को तय करना चाहिए।
- आप चाहते हैं कि टेस्ट वर्कफ़्लो को छुए बिना एक इन-मेमोरी प्रोडक्ट को प्रतिस्थापित करें।
- आपके डोमेन में समानांतर क्लास पदानुक्रम स्वाभाविक हैं: हर प्रकार के इंपोर्ट के लिए ठीक एक प्रकार का रीडर है।
- आपको एक ऐसा हुक चाहिए जहाँ सबक्लास किसी डिफ़ॉल्ट प्रोडक्ट का डेकोरेट किया हुआ या विशिष्ट संस्करण लौटा सकें।

## कब उपयोग न करें

- अभी कुछ भी नहीं बदलता। जब तक दूसरा प्रोडक्ट नहीं आता, सीधी कंस्ट्रक्टर कॉल अधिक स्पष्ट है।
- आप प्रोडक्ट, या उसे बनाने वाला फ़ंक्शन, कंस्ट्रक्टर के ज़रिए पास कर सकते हैं। कंपोज़िशन हर वेरिएंट के लिए सबक्लास से बचाता है और TypeScript में आमतौर पर अधिक सरल है।
- आपको कई संबंधित प्रोडक्ट चाहिए जो आपस में मेल खाने चाहिए। उन्हें कई असंबंधित फ़ैक्टरी मेथड के बजाय एक [एब्स्ट्रैक्ट फ़ैक्टरी](../एब्स्ट्रैक्ट-फ़ैक्टरी/) में समूहित करें।
- आप केवल निर्माण या सत्यापन के लिए एक पठनीय नाम चाहते हैं। एक स्टैटिक फ़ैक्टरी, एक [स्मार्ट कंस्ट्रक्टर](../स्मार्ट-कंस्ट्रक्टर/), या [कंस्ट्रक्टर को फ़ैक्टरी फ़ंक्शन से बदलें](../कंस्ट्रक्टर-को-फ़ैक्टरी-फ़ंक्शन-से-बदलें/) का उपयोग करें।
- ऑब्जेक्ट को चरणों में जोड़े गए कई वैकल्पिक हिस्सों की ज़रूरत है। वह [बिल्डर](../बिल्डर/) है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| क्रिएटर का वर्कफ़्लो केवल प्रोडक्ट इंटरफ़ेस पर निर्भर करता है | हर प्रोडक्ट के लिए एक सबक्लास चाहिए, भले ही सबक्लास एक पंक्ति का हो |
| [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/) के अनुसार, क्रिएटर को संपादित किए बिना नए प्रोडक्ट जोड़े जाते हैं | क्रिएटर और प्रोडक्ट के समानांतर पदानुक्रम साथ-साथ बढ़ते जाते हैं |
| एक स्वाभाविक टेस्ट सीम: नकली लौटाने के लिए मेथड को ओवरराइड करें | इनहेरिटेंस सबक्लास को बेस क्लास के आंतरिक हिस्सों से जोड़ता है |
| एक डिफ़ॉल्ट कार्यान्वयन को चुनिंदा रूप से ओवरराइड किया जा सकता है | कंक्रीट क्लास उस जगह से दूर चुनी जाती है जहाँ उसका उपयोग होता है, जिसे ट्रेस करना कठिन है |
| सबक्लासिंग द्वारा विस्तार के इर्द-गिर्द बने फ़्रेमवर्क में फ़िट बैठता है | बेस कंस्ट्रक्टर से ओवरराइड योग्य मेथड कॉल करने पर वह सबक्लास के इनिशियलाइज़ होने से पहले चलता है |

केंद्रीय तनाव इनहेरिटेंस बनाम कंपोज़िशन का है। फ़ैक्टरी मेथड उन फ़्रेमवर्क के लिए डिज़ाइन किया गया था जिनमें आप बेस क्लास को विस्तारित करते हैं, और वहाँ यह मुहावरेदार और सस्ता है। उन कोडबेस में जो [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/) और छोटे फ़ंक्शन पसंद करते हैं, एक फ़ैक्टरी फ़ंक्शन पास करना हर वेरिएंट के लिए क्लास के बिना वही अलगाव हासिल करता है। सबक्लास हुक तब चुनें जब सबक्लासिंग पहले से ही आपके फ़्रेमवर्क के विस्तार का तरीका हो; अन्यथा क्रिएटर को इंजेक्ट करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **फ़ैक्टरी मेथड को कभी बेस कंस्ट्रक्टर से कॉल न करें।** TypeScript और Java में, जब बेस कंस्ट्रक्टर चलता है तब सबक्लास के फ़ील्ड अभी इनिशियलाइज़ नहीं हुए होते, इसलिए उन्हें पढ़ने वाला ओवरराइड `undefined` देखता है। इसे आलस्य से कॉल करें, जैसा `run()` करता है।
- **एब्स्ट्रैक्ट या डिफ़ॉल्ट।** जब कोई उचित डिफ़ॉल्ट न हो तो मेथड को एब्स्ट्रैक्ट बनाएँ; अन्यथा एक डिफ़ॉल्ट दें और सबक्लास को केवल ज़रूरत पड़ने पर ओवरराइड करने दें।
- **इंटरफ़ेस टाइप लौटाएँ।** सबक्लास में भी रिटर्न टाइप को प्रोडक्ट इंटरफ़ेस के रूप में घोषित करें, ताकि कॉलर कंक्रीट क्लासों पर निर्भर होना शुरू न कर सकें।
- **पैरामीटराइज़्ड वेरिएंट को संपूर्णता चाहिए।** अगर मेथड एक प्रकार का आर्गुमेंट लेता है, तो उसे स्ट्रिंग लिटरल के यूनियन के रूप में टाइप करें और `never` जाँच के साथ एक संपूर्ण `switch` का उपयोग करें ताकि कोई नया प्रकार भुलाया न जा सके।
- **इसे उद्देश्य के अनुसार नाम दें।** `createReader` या `newDocument` `factory` या `make` से बेहतर पढ़ा जाता है।
- **प्रोटेक्टेड विज़िबिलिटी।** फ़ैक्टरी मेथड आमतौर पर सबक्लास के लिए एक विस्तार बिंदु होता है, सार्वजनिक API का हिस्सा नहीं।

## ज्ञात उपयोग

- Java का `Collection.iterator()` एक फ़ैक्टरी मेथड है: हर कलेक्शन क्लास अपना `Iterator` कार्यान्वयन लौटाती है, और जेनेरिक कोड केवल इंटरफ़ेस का उपयोग करता है। JavaScript का `[Symbol.iterator]()` यही भूमिका निभाता है।
- Java का `java.net.URLStreamHandler` एक एब्स्ट्रैक्ट `openConnection(URL)` घोषित करता है जिसे हर प्रोटोकॉल हैंडलर अपना `URLConnection` लौटाने के लिए ओवरराइड करता है।
- Design Patterns पुस्तक का प्रेरक उदाहरण एक एप्लिकेशन फ़्रेमवर्क है जिसमें सही प्रकार का दस्तावेज़ बनाने के लिए `Application.createDocument()` को ओवरराइड किया जाता है, जैसा MacApp और ET++ में।
- कई टेस्ट फ़्रेमवर्क और वेब फ़्रेमवर्क ओवरराइड योग्य “create” हुक उपलब्ध कराते हैं, जैसे Django के क्लास-आधारित व्यू, जो किसी जेनेरिक व्यू द्वारा उपयोग किए जाने वाले ऑब्जेक्ट देने के लिए `get_queryset()` को ओवरराइड करते हैं।

## संबंधित पैटर्न

- [एब्स्ट्रैक्ट फ़ैक्टरी](../एब्स्ट्रैक्ट-फ़ैक्टरी/): एक ही ऑब्जेक्ट पर संबंधित फ़ैक्टरी मेथड का एक सेट, जिसका उपयोग मेल खाते परिवार बनाने के लिए होता है।
- [टेम्पलेट मेथड](../टेम्पलेट-मेथड/): क्रिएटर का वर्कफ़्लो आमतौर पर एक टेम्पलेट मेथड होता है, और फ़ैक्टरी मेथड उसके हुक में से एक होता है।
- [प्रोटोटाइप](../प्रोटोटाइप/): सबक्लासिंग के बजाय एक कॉन्फ़िगर किए गए इंस्टेंस को क्लोन करके समानांतर क्रिएटर पदानुक्रम से बचाता है।
- [बिल्डर](../बिल्डर/): उन प्रोडक्ट के लिए जिन्हें एक निर्माण कॉल के बजाय चरण-दर-चरण जोड़ने की ज़रूरत है।
- [कंस्ट्रक्टर को फ़ैक्टरी फ़ंक्शन से बदलें](../कंस्ट्रक्टर-को-फ़ैक्टरी-फ़ंक्शन-से-बदलें/): वह रीफ़ैक्टरिंग जो कंस्ट्रक्टर की जगह एक नामित फ़ैक्टरी लाती है।
- [स्मार्ट कंस्ट्रक्टर](../स्मार्ट-कंस्ट्रक्टर/): एक फ़ैक्टरी फ़ंक्शन जो इनपुट सत्यापित करता है और केवल मान्य वैल्यू लौटाता है।
- [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/): प्रोडक्ट या फ़ैक्टरी को पास करना कंपोज़िशन-आधारित विकल्प है।
- [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/): क्रिएटर बंद रहता है जबकि नए प्रोडक्ट उसे विस्तारित करते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Factory Method की मूल कैटलॉग प्रविष्टि।
- Joshua Bloch, *Effective Java*, तीसरा संस्करण, Addison-Wesley, 2018। आइटम 1, “Consider static factory methods instead of constructors”, स्टैटिक वेरिएंट और GoF पैटर्न से उसका अंतर समझाता है।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। “Replace Constructor with Factory Function” देखें। <https://martinfowler.com/books/refactoring.html>
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। “Introduce Polymorphic Creation with Factory Method” देखें।
- Eric Freeman और Elisabeth Robson, *Head First Design Patterns*, दूसरा संस्करण, O'Reilly Media, 2020। फ़ैक्टरी वाला अध्याय एक “simple factory” से शुरू करके Factory Method तक पहुँचता है।
- Refactoring.Guru, “Factory Method”। <https://refactoring.guru/design-patterns/factory-method>
- Wikipedia, “Factory method pattern”। <https://en.wikipedia.org/wiki/Factory_method_pattern>
- Wikipedia, “Factory (object-oriented programming)”। <https://en.wikipedia.org/wiki/Factory_(object-oriented_programming)>
