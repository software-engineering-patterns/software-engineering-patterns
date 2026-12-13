---
title: इंटरफ़ेस पृथक्करण सिद्धांत
slug: इंटरफ़ेस-पृथक्करण-सिद्धांत
category: principles
kind: principle
summary: हर क्लाइंट को एक संकीर्ण इंटरफ़ेस दें जिसमें केवल वे ऑपरेशन हों जिनका वह उपयोग करता है, ताकि असंबंधित ऑपरेशन में बदलाव उस तक न फैल सकें।
aliases:
  - इंटरफ़ेस पृथक्करण सिद्धांत
  - भूमिका इंटरफ़ेस
  - ISP
  - Role interfaces
tags:
  - solid
  - interfaces
  - coupling
  - object-oriented-design
related:
  - एकल-उत्तरदायित्व-सिद्धांत
  - डिपेंडेंसी-इनवर्ज़न-सिद्धांत
  - लिस्कोव-प्रतिस्थापन-सिद्धांत
  - अडैप्टर
  - फ़साड
  - एक्सटेंशन-इंटरफ़ेस
  - टेस्ट-डबल
  - अस्वीकृत-विरासत
---
# इंटरफ़ेस पृथक्करण सिद्धांत

## सारांश

इंटरफ़ेस पृथक्करण सिद्धांत (ISP) कहता है कि किसी क्लाइंट को उन मेथड पर निर्भर होने के लिए मजबूर नहीं किया जाना चाहिए जिनका वह उपयोग नहीं करता। सबकी सेवा करने वाले एक चौड़े इंटरफ़ेस के बजाय, आप कई संकीर्ण इंटरफ़ेस देते हैं, हर एक इस आधार पर आकार दिया गया कि एक विशेष प्रकार के क्लाइंट को क्या चाहिए। एक अकेली क्लास फिर भी उन सबको लागू कर सकती है। जो बदलता है वह यह है कि हर क्लाइंट क्या देख सकता है, और इसलिए क्या उसे तोड़ सकता है।

## कथन

Robert C. Martin का सूत्रीकरण है:

> क्लाइंट को उन इंटरफ़ेस पर निर्भर होने के लिए मजबूर नहीं किया जाना चाहिए जिनका वे उपयोग नहीं करते।

यह SOLID में “I” है। Martin Fowler परिणामी इंटरफ़ेस को *भूमिका इंटरफ़ेस* कहते हैं, हर एक इस बात से परिभाषित कि एक सहयोगी एक ऑब्जेक्ट का उपयोग कैसे करता है, *हेडर इंटरफ़ेस* के विपरीत जो बस एक क्लास के हर पब्लिक मेथड को दर्शाते हैं।

## उत्पत्ति

Martin ने 1990 के दशक में Xerox के लिए परामर्श करते समय यह सिद्धांत विकसित किया। जैसा वे बताते हैं, एक नए प्रिंटर सिस्टम में हर कार्य द्वारा उपयोग की जाने वाली एक अकेली `Job` क्लास थी: प्रिंटिंग, स्टेपलिंग, फ़ैक्सिंग। हर कार्य पूरी क्लास पर निर्भर था, इसलिए एक कार्य के लिए बदलाव ने बाकी सभी के फिर से कंपाइल और फिर से डिप्लॉयमेंट को मजबूर किया, और बिल्ड पीड़ादायक रूप से धीमे हो गए थे। सुधार हर प्रकार के कार्य के लिए `Job` के सामने एक अलग इंटरफ़ेस रखना था। `Job` क्लास ने उन सबको लागू किया, लेकिन स्टेपलिंग कोड ने केवल स्टेपलिंग इंटरफ़ेस देखा।

Martin ने यह सिद्धांत 1996 के एक *C++ Report* लेख, “The Interface Segregation Principle”, में प्रकाशित किया, और इसे *Agile Software Development* (2002) और *Clean Architecture* (2017) में शामिल किया। जिस कंपाइलेशन लागत ने इसे प्रेरित किया वह आधुनिक भाषाओं में कम नाटकीय है, लेकिन अंतर्निहित [कपलिंग](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) समस्या वही है।

## व्याख्या

जब एक क्लाइंट एक इंटरफ़ेस पर निर्भर होता है, तो वह उसके पूरे हिस्से पर निर्भर होता है। एक स्टैटिक रूप से टाइप की गई भाषा में, इसका मतलब है कि इंटरफ़ेस में किसी भी मेथड सिग्नेचर में कोई भी बदलाव क्लाइंट को बदलने, फिर से कंपाइल होने, या कम से कम फिर से समीक्षा और फिर से डिप्लॉय होने के लिए मजबूर कर सकता है। टेस्ट में, इसका मतलब है कि उस क्लाइंट के एक नकली ऑब्जेक्ट को ऐसे मेथड लागू करने पड़ते हैं जिन्हें क्लाइंट कभी कॉल नहीं करता। तर्क में, इसका मतलब है कि एक पाठक निर्भरता से नहीं बता सकता कि क्लाइंट को वास्तव में कौन-सी क्षमताएँ चाहिए।

ISP [एकल उत्तरदायित्व सिद्धांत](../एकल-उत्तरदायित्व-सिद्धांत/) का क्लाइंट-मुखी साथी है। SRP पूछता है कि क्या एक मॉड्यूल का कार्यान्वयन हितधारकों के एक से अधिक समूह की सेवा करता है। ISP पूछता है कि क्या एक मॉड्यूल का इंटरफ़ेस उससे अधिक उजागर करता है जितना एक दिए गए क्लाइंट को देखना चाहिए। वे अक्सर एक ही क्लास की ओर इशारा करते हैं, और वे अलग प्रश्न हैं: एक क्लास की ठीक एक ज़िम्मेदारी हो सकती है और फिर भी वह कुछ क्लाइंट को पढ़ने के ऑपरेशन और दूसरों को लिखने के ऑपरेशन दे सकती है। ISP कहता है कि उन क्लाइंट को अलग इंटरफ़ेस पर निर्भर होना चाहिए, भले ही एक क्लास दोनों लागू करे।

यह सिद्धांत सुरक्षा भी सुधारता है। केवल क्वेरी मेथड वाला इंटरफ़ेस रखने वाला एक रिपोर्टिंग जॉब दुर्घटनावश स्टॉक आरक्षित नहीं कर सकता, भले ही उसके पीछे का ऑब्जेक्ट कर सके। यह टाइप स्तर पर लागू [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/) है।

TypeScript का यहाँ एक सहायक गुण है: [संरचनात्मक टाइपिंग](https://en.wikipedia.org/wiki/Structural_type_system)। एक क्लास को यह घोषित करने की ज़रूरत नहीं कि वह एक इंटरफ़ेस लागू करती है ताकि उसके इंस्टेंस उसे संतुष्ट करें। यह हर क्लाइंट के लिए उसे ज़रूरी छोटा इंटरफ़ेस, ठीक अपने बगल में, परिभाषित करना, और सही आकार वाले किसी भी ऑब्जेक्ट को भीतर पास करना सस्ता बनाता है। Go भाषा उसी विचार को एक परंपरा बनाती है: उपभोक्ता द्वारा घोषित छोटे इंटरफ़ेस स्वीकार करें।

## उदाहरण

एक वेयरहाउस सिस्टम में एक इन्वेंटरी सर्विस है। समय के साथ इसमें सिस्टम के हर हिस्से द्वारा उपयोग किया जाने वाला एक अकेला इंटरफ़ेस बढ़ा।

```typescript
interface StockLevel { sku: string; warehouseId: string; onHand: number; reserved: number }
interface Reservation { id: string; orderId: string; sku: string; quantity: number }

// Before: one header interface that mirrors the whole implementation.
export interface InventoryService {
  getStock(sku: string, warehouseId: string): Promise<StockLevel>;
  reserve(orderId: string, sku: string, quantity: number): Promise<Reservation>;
  release(reservationId: string): Promise<void>;
  adjustCount(sku: string, warehouseId: string, counted: number, reason: string): Promise<void>;
  listBelowReorderPoint(warehouseId: string): Promise<StockLevel[]>;
  exportAuditCsv(from: Date, to: Date): Promise<string>;
  rebuildSearchIndex(): Promise<void>;
}

// The storefront only shows availability, but depends on all seven methods.
export class AvailabilityBadge {
  constructor(private readonly inventory: InventoryService) {}
  async label(sku: string, warehouseId: string): Promise<string> {
    const s = await this.inventory.getStock(sku, warehouseId);
    const free = s.onHand - s.reserved;
    return free > 10 ? "In stock" : free > 0 ? `Only ${free} left` : "Out of stock";
  }
}
```

देखें कि व्यवहार में क्या गलत होता है:

- `AvailabilityBadge` को यूनिट टेस्ट करने के लिए, आपको सात मेथड वाला एक नकली ऑब्जेक्ट लिखना पड़ता है, जिनमें से छह “not implemented” फेंकते हैं। हर बार जब कोई `InventoryService` में एक मेथड जोड़ता है, कोडबेस में हर नकली ऑब्जेक्ट टूटता है।
- जब ऑडिट टीम पंक्तियाँ स्ट्रीम करने के लिए `exportAuditCsv` बदलती है, तो स्टोरफ़्रंट पैकेज का बिल्ड टूटता है, और उसे एक ऐसे बदलाव के लिए फिर से डिप्लॉय करना पड़ता है जिसकी उसे परवाह नहीं।
- एक कोड समीक्षक कंस्ट्रक्टर से नहीं बता सकता कि बैज केवल पढ़ता है। सिद्धांत रूप में यह गिनतियाँ समायोजित कर सकता है या इंडेक्स फिर से बना सकता है।
- इन्वेंटरी के सामने एक केवल-पढ़ने योग्य कैश लिखने वाले किसी को किसी तरह `reserve` और `adjustCount` लागू करने पड़ते हैं, आमतौर पर एरर फेंककर, जो [लिस्कोव प्रतिस्थापन सिद्धांत](../लिस्कोव-प्रतिस्थापन-सिद्धांत/) का उल्लंघन करता है।

पृथक्करण के बाद, हर क्लाइंट अपनी ज़रूरतों के आकार के एक भूमिका इंटरफ़ेस पर निर्भर होता है। एक क्लास फिर भी उन सबको लागू करती है।

```typescript
export interface StockReader {
  getStock(sku: string, warehouseId: string): Promise<StockLevel>;
}

export interface StockReservations {
  reserve(orderId: string, sku: string, quantity: number): Promise<Reservation>;
  release(reservationId: string): Promise<void>;
}

export interface CycleCounting {
  adjustCount(sku: string, warehouseId: string, counted: number, reason: string): Promise<void>;
}

export interface ReorderQuery {
  listBelowReorderPoint(warehouseId: string): Promise<StockLevel[]>;
}

interface Db {
  one<T>(sql: string, params: unknown[]): Promise<T>;
  many<T>(sql: string, params: unknown[]): Promise<T[]>;
  exec(sql: string, params: unknown[]): Promise<void>;
}

// One implementation can satisfy every role.
export class PostgresInventory implements StockReader, StockReservations, CycleCounting, ReorderQuery {
  constructor(private readonly db: Db) {}

  getStock(sku: string, warehouseId: string) {
    return this.db.one<StockLevel>(
      "SELECT sku, warehouse_id AS \"warehouseId\", on_hand AS \"onHand\", reserved FROM stock WHERE sku = $1 AND warehouse_id = $2",
      [sku, warehouseId],
    );
  }

  async reserve(orderId: string, sku: string, quantity: number): Promise<Reservation> {
    const id = crypto.randomUUID();
    await this.db.exec("SELECT reserve_stock($1, $2, $3, $4)", [id, orderId, sku, quantity]);
    return { id, orderId, sku, quantity };
  }

  release(reservationId: string) {
    return this.db.exec("SELECT release_stock($1)", [reservationId]);
  }

  adjustCount(sku: string, warehouseId: string, counted: number, reason: string) {
    return this.db.exec("SELECT adjust_count($1, $2, $3, $4)", [sku, warehouseId, counted, reason]);
  }

  listBelowReorderPoint(warehouseId: string) {
    return this.db.many<StockLevel>(
      "SELECT sku, warehouse_id AS \"warehouseId\", on_hand AS \"onHand\", reserved FROM stock WHERE warehouse_id = $1 AND on_hand <= reorder_point",
      [warehouseId],
    );
  }
}

// Clients name exactly what they need.
export class AvailabilityLabel {
  constructor(private readonly stock: StockReader) {}
  async label(sku: string, warehouseId: string): Promise<string> {
    const s = await this.stock.getStock(sku, warehouseId);
    const free = s.onHand - s.reserved;
    return free > 10 ? "In stock" : free > 0 ? `Only ${free} left` : "Out of stock";
  }
}

export class CheckoutStockStep {
  constructor(private readonly reservations: StockReservations) {}
  async holdItems(orderId: string, lines: { sku: string; quantity: number }[]): Promise<Reservation[]> {
    const held: Reservation[] = [];
    try {
      for (const line of lines) held.push(await this.reservations.reserve(orderId, line.sku, line.quantity));
      return held;
    } catch (error) {
      await Promise.all(held.map((r) => this.reservations.release(r.id)));
      throw error;
    }
  }
}
```

जोड़ना और टेस्ट करना सरल हो जाता है। ऑडिट एक्सपोर्ट और इंडेक्स पुनर्निर्माण अब बैक-ऑफ़िस मॉड्यूल में अपने इंटरफ़ेस के पीछे रहते हैं, स्टोरफ़्रंट की नज़र से बाहर।

```typescript
declare const db: Db;
const inventory = new PostgresInventory(db);

const badge = new AvailabilityLabel(inventory);   // sees only getStock
const checkout = new CheckoutStockStep(inventory); // sees only reserve and release

// A test fake implements one method, not seven.
const fakeStock: StockReader = {
  getStock: async (sku, warehouseId) => ({ sku, warehouseId, onHand: 3, reserved: 1 }),
};
const label = await new AvailabilityLabel(fakeStock).label("MUG-12", "ams-1");
console.log(label); // "Only 2 left"
console.log(await badge.label("MUG-12", "ams-1"), typeof checkout.holdItems);
```

एक रीड-थ्रू कैश अब ईमानदारी से केवल `StockReader` लागू कर सकता है, यह दिखावा किए बिना कि वह स्टॉक आरक्षित कर सकता है।

## कब उपयोग करें

- एक इंटरफ़ेस कई प्रकार के क्लाइंट द्वारा उपभोग किया जाता है, हर एक उसके मेथड के एक अलग उपसमूह का उपयोग करता है।
- टेस्ट डबल नियमित रूप से मेथड को “not implemented” से स्टब करते हैं।
- शायद ही उपयोग होने वाले ऑपरेशन में बदलाव असंबंधित क्लाइंट के फिर से बिल्ड, फिर से समीक्षा, या फिर से डिप्लॉयमेंट को मजबूर करते हैं।
- आप सीमित करना चाहते हैं कि एक क्लाइंट क्या कर सकता है, उदाहरण के लिए रिपोर्टिंग कोड को एक ऐसे स्टोर तक केवल-पढ़ने की पहुँच देना जो लिखता भी है।
- कार्यान्वयन कुछ इंटरफ़ेस मेथड के लिए “not supported” फेंकते पाते हैं, एक संकेत कि इंटरफ़ेस ऐसी क्षमताओं को जोड़ता है जो हमेशा साथ नहीं चलतीं।
- आप एक API या SDK प्रकाशित करते हैं जहाँ अलग उपभोक्ताओं की स्पष्ट रूप से अलग ज़रूरतें हैं।

## कब उपयोग न करें

- इंटरफ़ेस पहले से छोटा और सुसंगत है, और हर क्लाइंट उसके अधिकांश का उपयोग करता है।
- केवल एक क्लाइंट है। अगर अलग ज़रूरतों वाला एक दूसरा क्लाइंट दिखे तो बाद में बाँटें।
- बाँटना एकल-मेथड इंटरफ़ेस का एक ढेर बनाएगा जिनके नाम स्वयं मेथड नाम से कुछ अधिक नहीं जोड़ते। TypeScript में, एक ऑपरेशन के लिए एक फ़ंक्शन टाइप अक्सर बेहतर फ़िट है।
- सही होने के लिए ऑपरेशन साथ उपयोग होने चाहिए (उदाहरण के लिए `begin`, `commit` और `rollback`), और उन्हें अलग करना क्लाइंट को उनका गलत उपयोग करने देगा।
- रिमोट API जहाँ हर अतिरिक्त इंटरफ़ेस का मतलब बनाए रखने के लिए एक और एंडपॉइंट, स्कीमा और संस्करण है। वहाँ, मोटे दाने वाले ऑपरेशन अक्सर सही निर्णय हैं; देखें [रिमोट फ़साड](../रिमोट-फ़साड/)।

## सिद्धांत को लागू करना

1. **क्लाइंट की ओर से देखें।** एक चौड़े इंटरफ़ेस के हर उपभोक्ता के लिए, वे मेथड सूचीबद्ध करें जिन्हें वह वास्तव में कॉल करता है। समान सूचियों वाले क्लाइंट के समूह भूमिका इंटरफ़ेस सुझाते हैं।
2. **भूमिकाओं का नाम इस पर रखें कि क्लाइंट क्या करता है**, जैसे `StockReader` या `CycleCounting`, कार्यान्वयन (`IInventoryServicePart2`) पर नहीं।
3. **जब हो सके क्लाइंट को इंटरफ़ेस का मालिक बनने दें।** इंटरफ़ेस को उसके उपभोक्ता के बगल में परिभाषित करना [डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/) का सार है, और संरचनात्मक टाइपिंग के साथ इसकी लगभग कोई लागत नहीं।
4. **अगर वह सरल है तो एक कार्यान्वयन रखें।** इंटरफ़ेस का पृथक्करण क्लास को बाँटने की माँग नहीं करता। क्लास को केवल तब बाँटें जब SRP भी ऐसा कहे।
5. **टाइप यूटिलिटी का संयम से उपयोग करें।** `Pick<InventoryService, "getStock">` एक त्वरित शुरुआत और एक रीफ़ैक्टरिंग में एक ठीक चरण है, हालाँकि एक नामित इंटरफ़ेस इरादे को बेहतर दस्तावेज़ित करता है।
6. **जिसके आप मालिक नहीं उसे अनुकूलित करें।** जब एक तीसरे पक्ष की क्लाइंट लाइब्रेरी की एक विशाल सतह हो, तो उसे एक [अडैप्टर](../अडैप्टर/) में लपेटें जो केवल वह भूमिका उजागर करे जिसकी आपके कोड को ज़रूरत है। यह उसे बदलने योग्य भी बनाता है।
7. **ज़रूरत हो तो भूमिकाओं को जोड़ें।** एक क्लाइंट जिसे वास्तव में दो भूमिकाएँ चाहिए `StockReader & StockReservations` पर निर्भर हो सकता है।

## गलत उपयोग और सीमाएँ

- **इंटरफ़ेस विस्फोट।** यांत्रिक रूप से हर मेथड के लिए एक इंटरफ़ेस ऐसे नाम बनाता है जो कुछ नहीं बताते और एक दर्जन पैरामीटर वाले कंस्ट्रक्टर। भूमिका के अनुसार पृथक करें, मेथड के अनुसार नहीं।
- **असली क्लाइंट के बिना पृथक्करण।** भावी उपभोक्ताओं के बारे में अनुमानों के अनुसार एक इंटरफ़ेस बाँटना अनुमानित डिज़ाइन है। क्लाइंट को अपनी ज़रूरतें दिखाने की प्रतीक्षा करें।
- **इसे SRP से भ्रमित करना।** ISP संकीर्ण करता है कि क्लाइंट क्या देखते हैं। यह, अपने आप, कार्यान्वयन को सुसंगत नहीं बनाता। छह अच्छी तरह पृथक इंटरफ़ेस लागू करने वाली एक क्लास फिर भी एक [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/) हो सकती है।
- **परमाणु प्रोटोकॉल तोड़ना।** अगर सही होना दो ऑपरेशन को साथ कॉल करने पर निर्भर है, तो उन्हें अलग इंटरफ़ेस में रखना क्लाइंट को एक को दूसरे के बिना कॉल करने के लिए आमंत्रित करता है।
- **आवश्यक जानकारी छिपाना।** इतना संकीर्ण इंटरफ़ेस कि क्लाइंट को अपना काम करने के लिए कंक्रीट टाइप में कास्ट करना पड़े, अपने उद्देश्य को विफल कर चुका है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| क्लाइंट उन ऑपरेशन में बदलावों से सुरक्षित हैं जिनका वे उपयोग नहीं करते | नाम देने, खोजने और सुसंगत रखने के लिए अधिक इंटरफ़ेस टाइप |
| टेस्ट डबल छोटे और लिखने में आसान हैं | जब क्षमताएँ कई भूमिकाओं में फैली हों तो खोज-योग्यता को नुक़सान होता है |
| निर्भरताएँ दस्तावेज़ित करती हैं कि एक क्लाइंट को वास्तव में क्या चाहिए | कंस्ट्रक्टर को एक ही ऑब्जेक्ट के लिए कई भूमिका पैरामीटर चाहिए हो सकते हैं |
| टाइप सिस्टम द्वारा लागू न्यूनतम विशेषाधिकार | खराब चुनी गई भूमिकाएँ एक चौड़े इंटरफ़ेस से बदलने में कठिन हैं |
| आंशिक कार्यान्वयन (कैश, रीड रेप्लिका) ईमानदार बन जाते हैं | अति करना आसान, हर चीज़ के लिए एकल-मेथड इंटरफ़ेस बनाते हुए |

केंद्रीय तनाव एक सुविधाजनक, पूर्ण इंटरफ़ेस और एक सटीक, न्यूनतम इंटरफ़ेस के बीच है। एक चौड़ा इंटरफ़ेस खोजने और उपयोग करने में आसान है, और हर क्लाइंट उसमें हर बदलाव की क़ीमत चुकाता है। संकीर्ण भूमिका इंटरफ़ेस क्लाइंट की रक्षा करते हैं और उनकी ज़रूरतें स्पष्ट बनाते हैं, अधिक टाइप और भूमिकाओं के बारे में अधिक सोच की क़ीमत पर। क्लाइंट को तय करने दें: जब अलग उपभोक्ता स्पष्ट रूप से अलग उपसमूहों का उपयोग करें, तो उन रेखाओं पर पृथक करें।

## संबंधित पैटर्न

- [एकल उत्तरदायित्व सिद्धांत](../एकल-उत्तरदायित्व-सिद्धांत/): कार्यान्वयन-पक्ष का समकक्ष; ISP बाँटता है कि क्लाइंट क्या देखते हैं, SRP बाँटता है कि मॉड्यूल क्या करता है।
- [डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/): क्लाइंट के स्वामित्व वाले एब्स्ट्रैक्शन स्वाभाविक रूप से संकीर्ण होते हैं, इसलिए दोनों सिद्धांत एक-दूसरे को मज़बूत करते हैं।
- [लिस्कोव प्रतिस्थापन सिद्धांत](../लिस्कोव-प्रतिस्थापन-सिद्धांत/): चौड़े इंटरफ़ेस कार्यान्वयनकर्ताओं को “not supported” फेंकने की ओर धकेलते हैं, जो प्रतिस्थापन योग्यता तोड़ता है।
- [अडैप्टर](../अडैप्टर/): एक बड़े तीसरे पक्ष के इंटरफ़ेस को उस भूमिका तक संकीर्ण करता है जिसकी आपके कोड को ज़रूरत है।
- [फ़साड](../फ़साड/): क्लाइंट के लिए एक सबसिस्टम सरल बनाता है; ISP एक विशिष्ट क्लाइंट के लिए एक इंटरफ़ेस संकीर्ण करता है।
- [एक्सटेंशन इंटरफ़ेस](../एक्सटेंशन-इंटरफ़ेस/): एक कंपोनेंट कई अलग इंटरफ़ेस उजागर करता है, जिन्हें क्लाइंट स्वतंत्र रूप से खोजते और उपयोग करते हैं।
- [टेस्ट डबल](../टेस्ट-डबल/): छोटे भूमिका इंटरफ़ेस डबल लिखना तुच्छ बनाते हैं।
- [अस्वीकृत विरासत](../अस्वीकृत-विरासत/): एक ऐसे कार्यान्वयनकर्ता की गंध जो उसे दिए गए हिस्से को नहीं चाहता, अक्सर एक मोटे इंटरफ़ेस से उत्पन्न।

## संदर्भ और आगे पढ़ने के लिए

- Robert C. Martin, “The Interface Segregation Principle”, *C++ Report*, 1996।
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002। <https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017, अध्याय 10, “ISP: The Interface Segregation Principle”। <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin, “The Principles of OOD”, butunclebob.com। <http://butunclebob.com/ArticleS.UncleBob.PrinciplesOfOod>
- Martin Fowler, “RoleInterface”, martinfowler.com। <https://martinfowler.com/bliki/RoleInterface.html>
- Martin Fowler, “HeaderInterface”, martinfowler.com। <https://martinfowler.com/bliki/HeaderInterface.html>
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004। टेस्टिंग के लिए निर्भरताएँ तोड़ने के एक तरीके के रूप में Extract Interface को कवर करती है।
- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994।
- Wikipedia, “Interface segregation principle”। <https://en.wikipedia.org/wiki/Interface_segregation_principle>
