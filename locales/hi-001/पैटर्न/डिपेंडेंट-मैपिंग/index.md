---
title: डिपेंडेंट मैपिंग
slug: डिपेंडेंट-मैपिंग
category: enterprise-application
kind: pattern
summary: owner के mapper को एक ऐसी child क्लास लोड और सहेजने दें जिसकी अपनी कोई पहचान नहीं, ताकि child को कभी एक mapper, एक identity field, या अलग बदलाव ट्रैकिंग की ज़रूरत न हो।
aliases:
  - डिपेंडेंट मैपिंग
  - आश्रित मैपिंग
  - Owned Collection
  - Element Collection
tags:
  - object-relational-mapping
  - persistence
  - aggregates
  - relational-databases
related:
  - फ़ॉरेन-की-मैपिंग
  - एम्बेडेड-वैल्यू
  - एग्रीगेट
  - डेटा-मैपर
  - यूनिट-ऑफ़-वर्क
  - आइडेंटिटी-फ़ील्ड
  - वैल्यू-ऑब्जेक्ट
  - ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक
---
# डिपेंडेंट मैपिंग

## सारांश

Dependent Mapping एक क्लास को दूसरी को persist करने का प्रभार देता है। आश्रित (एक ऑर्डर पंक्ति, एक रूट स्टॉप, एक इनवॉइस आइटम) ठीक एक owner का है और अपने आप में कोई अर्थ नहीं रखता, इसलिए इसे कोई mapper, अपना कोई [आइडेंटिटी फ़ील्ड](../आइडेंटिटी-फ़ील्ड/), और identity map में कोई प्रविष्टि नहीं मिलती। owner का mapper owner के साथ आश्रितों को लोड करता है और, सहेजने पर, आमतौर पर उन्हें थोक में डिलीट और फिर से लिखता है।

## अन्य नाम

स्वामित्व वाला संग्रह (owned collection) या तत्व संग्रह (element collection)। Java Persistence API embeddable आश्रितों के एक संग्रह को `@ElementCollection` कहता है, और Entity Framework Core उन्हें `OwnsMany` से मैप होने पर owned entity types कहता है।

## उद्देश्य

उन ऑब्जेक्ट के लिए persistence सरल बनाएँ जिन तक केवल एक अकेले owner के ज़रिए पहुँचा जाता है, owner को डेटाबेस में उनके पूरे जीवन चक्र के लिए ज़िम्मेदार बनाकर।

## समस्या

एक ख़रीद सिस्टम में ख़रीद ऑर्डर हैं, और हर ऑर्डर में पंक्तियाँ हैं: एक SKU, एक मात्रा, और एक इकाई क़ीमत। एक पंक्ति अपने ऑर्डर के बाहर अर्थहीन है। कोई “पंक्ति 3” को सीधे नहीं देखता, कोई दूसरा ऑब्जेक्ट उसका रेफ़रेंस नहीं रखता, और जब ऑर्डर डिलीट होता है, तो उसकी पंक्तियाँ उसके साथ जाती हैं।

अगर आप पंक्तियों को किसी दूसरी एंटिटी की तरह मैप करते हैं, तो आप उस मशीनरी के लिए भुगतान करते हैं जिसकी उन्हें ज़रूरत नहीं। हर पंक्ति को एक surrogate key, एक mapper, identity map में एक स्लॉट, और हर insert, update, और delete के लिए [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/) के साथ पंजीकरण मिलता है। एक मात्रा संपादित करने वाले कोड को पंक्ति को dirty चिह्नित करना याद रखना होगा। एक पंक्ति हटाने वाले कोड को उसे डिलीट के लिए चिह्नित करना होगा। जब एक ख़रीदार पंक्तियों को पुनर्क्रमित करता है, दो डिलीट करता है, और एक जोड़ता है, तो mapper को पंक्तियों में अपडेट और डिलीट का एक सटीक क्रम निकालना होगा। उनमें से हर क़दम एक बग की जगह है, और उनमें से कोई वास्तविक आवश्यकता की सेवा नहीं करता, क्योंकि पंक्तियों के साथ कोई भी एकमात्र काम उन्हें ऑर्डर के साथ लोड और सहेजना करता है।

## संदर्भ और प्रभावी कारक

- **child का एक owner है, जीवन भर के लिए।** इसे कभी साझा नहीं किया जाता, कभी दूसरे owner को नहीं ले जाया जाता, और कभी कहीं और से रेफ़र नहीं किया जाता।
- **child owner के ज़रिए पढ़ा और लिखा जाता है।** कोई क्वेरी, स्क्रीन, या सर्विस इसे अकेले लोड नहीं करती।
- **सटीक बदलाव ट्रैकिंग महँगी है।** हर child की dirty स्टेट को अलग से ट्रैक करना mapper कोड और Unit of Work प्रविष्टियों को गुणा करता है।
- **थोक पुनर्लेखन लेखन लेते हैं।** हर सहेजने पर हर पंक्ति को डिलीट और फिर से डालना सख़्ती से ज़रूरी से अधिक I/O करता है।
- **संगति नियम owner और children में फैलते हैं।** एक ऑर्डर का कुल, पंक्ति सीमाएँ, या क्रेडिट जाँचें सभी पंक्तियों को एक साथ शामिल करती हैं, इसलिए उन्हें एक साथ बदलना चाहिए।
- **दूसरा कोड अंदर पहुँचने के लिए ललचाएगा।** अगर owner के बाहर कुछ एक आश्रित का रेफ़रेंस रखता है, तो थोक सहेजना उसे चुपचाप अमान्य कर सकता है।

## समाधान

owner के mapper को आश्रितों की सारी ज़िम्मेदारी दें।

- **लोडिंग।** जब owner लोड होता है, तो mapper उसी ऑपरेशन में उसके आश्रितों को लोड करता है, या तो एक join से या owner की ID से keyed एक दूसरी क्वेरी से, और उन्हें owner के अंदर सादे ऑब्जेक्ट के रूप में बनाता है।
- **सहेजना।** जब owner insert होता है, तो mapper उसके आश्रितों को insert करता है। जब owner अपडेट होता है, तो mapper owner की सभी आश्रित पंक्तियाँ डिलीट करता है और वर्तमान वाली डालता है। जब owner डिलीट होता है, तो आश्रित भी डिलीट होते हैं, आमतौर पर एक cascading foreign key से।
- **बदलाव ट्रैकिंग।** आश्रित Unit of Work के साथ पंजीकृत नहीं होते। एक आश्रित में कोई भी बदलाव owner की एक मेथड से होकर जाता है, जो owner को dirty चिह्नित करती है। owner persistence की इकाई है।
- **पहचान।** आश्रित पंक्तियों को डेटाबेस में एक key चाहिए, लेकिन यह व्युत्पन्न हो सकती है: owner की key और एक स्थिति या पंक्ति संख्या। कोई इन-मेमोरी पहचान आवश्यक नहीं, जो आश्रितों को अपरिवर्तनीय [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) के लिए अच्छे उम्मीदवार बनाता है।

प्रतिभागी:

- **Owner** (`PurchaseOrder`), एक identity field वाली एंटिटी।
- **आश्रित** (`OrderLine`), केवल owner के ज़रिए पहुँचने योग्य।
- **Owner mapper**, जो दोनों टेबल पढ़ता और लिखता है।

पैटर्न एक domain-driven design [एग्रीगेट](../एग्रीगेट/) का persistence पक्ष है: owner aggregate root है, और आश्रित आंतरिक हैं जिन्हें बाहरी दुनिया रेफ़र नहीं कर सकती।

## संरचना

```mermaid
classDiagram
  class PurchaseOrder {
    +id: number
    +supplierId: number
    +version: number
    +lines: OrderLine[]
    +addLine()
    +changeQuantity()
    +removeLine()
  }
  class OrderLine {
    +sku: string
    +quantity: number
    +unitPriceCents: number
  }
  class PurchaseOrderMapper {
    +find(id)
    +insert(order)
    +update(order)
  }
  PurchaseOrder *-- "0..*" OrderLine : owns
  PurchaseOrderMapper ..> PurchaseOrder : loads and saves
  PurchaseOrderMapper ..> OrderLine : loads and saves
```

composition हीरा महत्वपूर्ण हिस्सा है: एक पंक्ति केवल अपने ऑर्डर के अंदर मौजूद है। कोई `OrderLineMapper` नहीं। डेटाबेस में, `purchase_order_lines` में `ON DELETE CASCADE` के साथ `purchase_orders` तक एक foreign key और `(order_id, line_no)` की एक primary key है, जहाँ `line_no` वह स्थिति है जो mapper सहेजने पर सौंपता है।

## उदाहरण

पंक्तियाँ अपरिवर्तनीय मान हैं। हर बदलाव ऑर्डर से होकर जाता है, जो अपना dirty फ़्लैग ट्रैक करता है। mapper पंक्तियों को उसी ट्रांज़ैक्शन के अंदर फिर से लिखता है जो हेडर अपडेट करता है, और समवर्ती संपादन पहचानने के लिए एक वर्ज़न कॉलम का उपयोग करता है।

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

class OrderLine {
  constructor(
    readonly sku: string,
    readonly quantity: number,
    readonly unitPriceCents: number,
  ) {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new RangeError("quantity must be a positive integer");
  }

  get totalCents(): number {
    return this.quantity * this.unitPriceCents;
  }
}

class PurchaseOrder {
  private dirty = false;

  constructor(
    readonly id: number,
    readonly supplierId: number,
    readonly version: number,
    private lines: OrderLine[],
  ) {}

  get items(): readonly OrderLine[] {
    return this.lines;
  }

  get totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.totalCents, 0);
  }

  get isDirty(): boolean {
    return this.dirty;
  }

  addLine(sku: string, quantity: number, unitPriceCents: number): void {
    if (this.lines.length >= 200) throw new Error("an order holds at most 200 lines");
    this.lines = [...this.lines, new OrderLine(sku, quantity, unitPriceCents)];
    this.dirty = true;
  }

  changeQuantity(sku: string, quantity: number): void {
    this.lines = this.lines.map((l) => (l.sku === sku ? new OrderLine(l.sku, quantity, l.unitPriceCents) : l));
    this.dirty = true;
  }

  removeLine(sku: string): void {
    this.lines = this.lines.filter((l) => l.sku !== sku);
    this.dirty = true;
  }
}

type OrderRow = { id: number; supplier_id: number; version: number };
type LineRow = { sku: string; quantity: number; unit_price_cents: number };

class PurchaseOrderMapper {
  constructor(private readonly db: Sql) {}

  async find(id: number): Promise<PurchaseOrder | undefined> {
    const [row] = await this.db.query<OrderRow>(
      "SELECT id, supplier_id, version FROM purchase_orders WHERE id = $1",
      [id],
    );
    if (!row) return undefined;
    const lines = await this.db.query<LineRow>(
      "SELECT sku, quantity, unit_price_cents FROM purchase_order_lines WHERE order_id = $1 ORDER BY line_no",
      [id],
    );
    return new PurchaseOrder(
      row.id,
      row.supplier_id,
      row.version,
      lines.map((l) => new OrderLine(l.sku, l.quantity, l.unit_price_cents)),
    );
  }

  async update(order: PurchaseOrder): Promise<void> {
    if (!order.isDirty) return;
    await this.db.transaction(async (tx) => {
      const bumped = await tx.query<{ id: number }>(
        "UPDATE purchase_orders SET version = version + 1, total_cents = $3 WHERE id = $1 AND version = $2 RETURNING id",
        [order.id, order.version, order.totalCents],
      );
      if (bumped.length === 0) throw new Error(`Purchase order ${order.id} was changed by someone else`);

      // Dependents have no identity to track, so replace them wholesale.
      await tx.query("DELETE FROM purchase_order_lines WHERE order_id = $1", [order.id]);
      await this.insertLines(tx, order);
    });
  }

  private async insertLines(tx: Sql, order: PurchaseOrder): Promise<void> {
    const lines = order.items;
    if (lines.length === 0) return;
    await tx.query(
      `INSERT INTO purchase_order_lines (order_id, line_no, sku, quantity, unit_price_cents)
       SELECT $1, n, sku, qty, price
         FROM unnest($2::int[], $3::text[], $4::int[], $5::int[]) AS t(n, sku, qty, price)`,
      [
        order.id,
        lines.map((_, i) => i + 1),
        lines.map((l) => l.sku),
        lines.map((l) => l.quantity),
        lines.map((l) => l.unitPriceCents),
      ],
    );
  }
}

// Usage: a buyer edits a draft order.
export async function reviseDraft(db: Sql, orderId: number): Promise<number> {
  const mapper = new PurchaseOrderMapper(db);
  const order = await mapper.find(orderId);
  if (!order) throw new Error(`No purchase order ${orderId}`);

  order.changeQuantity("BOLT-M8-50", 400);
  order.removeLine("WASHER-M8");
  order.addLine("NUT-M8", 400, 4);

  await mapper.update(order);
  return order.totalCents;
}
```

देखें कि क्या ग़ायब है। कोई `OrderLineMapper` नहीं, मेमोरी में कोई पंक्ति IDs नहीं, और कोई हर-पंक्ति dirty फ़्लैग नहीं। ऑर्डर अपने invariants (200-पंक्ति सीमा, धनात्मक मात्राएँ) की रक्षा करता है और mapper पूरे ऑर्डर को एक इकाई मानता है। हेडर पंक्ति पर वर्ज़न जाँच पंक्तियों की भी रक्षा करती है, क्योंकि कोई हेडर बढ़ाए बिना पंक्तियाँ फिर से नहीं लिख सकता; यह owner स्तर पर लागू [ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/) का एक छोटा उदाहरण है।

## कब उपयोग करें

- child ऑब्जेक्ट का अपने पूरे जीवन के लिए ठीक एक owner है: ऑर्डर पंक्तियाँ, इनवॉइस आइटम, रूट स्टॉप, विधि सामग्री, पता इतिहास प्रविष्टियाँ।
- owner के बाहर कुछ भी एक child का रेफ़रेंस नहीं रखता, और कोई क्वेरी children को उनके owner के बिना लोड नहीं करती।
- संग्रह छोटे से मध्यम हैं, इसलिए सहेजने पर उन्हें फिर से लिखना सस्ता है।
- आप एक DDD aggregate मॉडल कर रहे हैं और चाहते हैं कि persistence सीमा संगति सीमा से मेल खाए।
- children स्वाभाविक रूप से मान हैं, और आप उन्हें अपरिवर्तनीय बनाना चाहेंगे।

## कब उपयोग न करें

- दूसरे ऑब्जेक्ट को child को सीधे रेफ़र करना है, उदाहरण के लिए एक शिपमेंट जो विशिष्ट ऑर्डर पंक्तियों की ओर इशारा करता है। child को अब अपनी पहचान चाहिए; इसे [फ़ॉरेन की मैपिंग](../फ़ॉरेन-की-मैपिंग/) से मैप करें।
- संग्रह बड़ा है (हज़ारों पंक्तियाँ) या एक समय में एक तत्व उच्च दर पर बदलता है। delete-और-reinsert भारी लेखन ट्रैफ़िक और लॉक विवाद पैदा करता है; इसके बजाय हर पंक्ति के बदलाव ट्रैक करें।
- child पंक्तियाँ दूसरी टेबल की foreign keys का या ऐसे ऑडिट triggers का लक्ष्य हैं जो delete-और-insert को वास्तविक deletions मानते हैं।
- “child” एक संग्रह के बजाय कुछ फ़ील्ड वाला एक अकेला मान है। [एम्बेडेड वैल्यू](../एम्बेडेड-वैल्यू/) इसे बिना दूसरी टेबल के owner की पंक्ति में संग्रहीत करता है।
- रिपोर्ट और दूसरी सर्विस children को अपने आप भारी रूप से क्वेरी करती हैं। वे हर सहेजने पर पंक्ति संख्याओं को मथते देखेंगी, जो उनकी मान्यताओं को तोड़ सकता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर aggregate के लिए एक mapper; children के लिए कोई mappers, identity fields, या identity-map प्रविष्टियाँ नहीं। | owner का हर सहेजना उसके सभी children को फिर से लिखता है, भले एक बदला हो। |
| बदलाव ट्रैकिंग owner पर एक अकेले dirty फ़्लैग में सिमट जाती है। | children को बाहर से रेफ़र नहीं किया जा सकता, जिसे परिपाटी या डिज़ाइन से लागू करना होगा। |
| आश्रित अपरिवर्तनीय मान हो सकते हैं, जो aliasing बग की एक श्रेणी हटाता है। | पंक्ति-स्तरीय इतिहास और triggers अपडेट के बजाय deletes और inserts देखते हैं। |
| owner-स्तरीय लॉकिंग पूरे aggregate की सुसंगत रूप से रक्षा करती है। | पंक्ति संख्याएँ या स्थितियाँ सहेजने पर फिर से सौंपी जाती हैं, इसलिए वे स्थिर आइडेंटिफ़ायर नहीं। |
| लोडिंग और सहेजना डोमेन की संगति सीमा के साथ संरेखित होते हैं। | बड़े संग्रह थोक दृष्टिकोण को धीमा बनाते हैं। |

केंद्रीय तनाव सटीकता बनाम सरलता है। हर child पंक्ति को अलग से ट्रैक करना आपको न्यूनतम लेखन और स्थिर पंक्ति पहचान देता है, और यह बहुत सारा कोड और बहुत सारे बग लेता है। Dependent Mapping जानबूझकर वह सटीकता छोड़ देता है: owner पहचान वाली एकमात्र चीज़ है, और उसके children एक खंड के रूप में फिर से लिखे जाते हैं। यह दाँव तब फल देता है जब children संख्या में कम, अपने owner के लिए निजी, और हमेशा एक साथ संभाले जाते हैं, जो ठीक एक अच्छी तरह डिज़ाइन किए aggregate का आकार है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **सभी बदलाव owner से होकर भेजें।** संग्रह को केवल-पठन (`readonly OrderLine[]`) के रूप में उजागर करें और owner को संपादन के लिए मेथड दें। अगर कॉलर ऐरे में push कर सकते हैं, तो owner नहीं जान सकता कि वह dirty है।
- **आश्रितों को अपरिवर्तनीय बनाएँ** जब आप कर सकें। एक पंक्ति को बदलने के बजाय प्रतिस्थापित करने का मतलब है कि कोई पुराना रेफ़रेंस owner की पीठ पीछे उसे नहीं बदल सकता।
- **अगर संग्रह बढ़ता है तो फिर से लिखने के बजाय अंतर निकालें।** आप Dependent Mapping के स्वामित्व नियम रख सकते हैं और फिर भी लोड समय पर लिए गए एक स्नैपशॉट से तुलना करके inserts, updates, और deletes गणित कर सकते हैं।
- **cascading deletes उपयोग करें** आश्रित टेबल की foreign key पर ताकि owner डिलीट करना अनाथ न छोड़ सके।
- **सावधानी से नेस्ट करें।** एक आश्रित के अपने आश्रित हो सकते हैं (अपनी डिलीवरी खिड़कियों के साथ एक रूट स्टॉप)। root mapper सभी स्तर संभालता है, इसलिए गहराई उथली रखें।
- **एक round trip से टेस्ट करें।** एक owner लोड करें, उसे बदलें, सहेजें, फिर से लोड करें, और तुलना करें। यह mapper के SQL के unit tests से तेज़ी से क्रम बग और भूले कॉलम पकड़ता है।

## ज्ञात उपयोग

- Java Persistence API का `@ElementCollection` मूल या embeddable मानों के एक संग्रह को एंटिटी के स्वामित्व वाली एक संग्रह टेबल से मैप करता है, बिना अलग एंटिटी पहचान के। बिना key वाले अक्रमित संग्रहों के लिए, Hibernate आमतौर पर बदलने पर संग्रह पंक्तियाँ फिर से बनाता है, जो वही delete-और-reinsert रणनीति है।
- Entity Framework Core के `OwnsMany` वाले owned entity types स्वामित्व वाले संग्रहों को एक अलग टेबल में संग्रहीत करते हैं, owner के ज़रिए लोड और सहेजे जाते हैं।
- MongoDB जैसे दस्तावेज़ डेटाबेस parent दस्तावेज़ के अंदर child ऐरे एम्बेड करते हैं, जो एक अलग भंडारण लेआउट के साथ वही स्वामित्व अर्थ देता है।

## संबंधित पैटर्न

- [एग्रीगेट](../एग्रीगेट/): domain-driven design अवधारणा जिसे Dependent Mapping persistence परत में लागू करता है।
- [फ़ॉरेन की मैपिंग](../फ़ॉरेन-की-मैपिंग/): उन children के लिए सामान्य मैपिंग जिनकी अपनी पहचान है और जो owners के बीच जा सकते हैं।
- [एम्बेडेड वैल्यू](../एम्बेडेड-वैल्यू/): एक child टेबल के बजाय owner की अपनी पंक्ति में एक अकेला आश्रित मान संग्रहीत करता है।
- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): आश्रितों के लिए स्वाभाविक आकार, क्योंकि उन्हें कोई पहचान नहीं चाहिए।
- [आइडेंटिटी फ़ील्ड](../आइडेंटिटी-फ़ील्ड/): owner को आवश्यक, उसके आश्रितों को नहीं।
- [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/): केवल owner को ट्रैक करता है; आश्रित कभी पंजीकृत नहीं होते।
- [डेटा मैपर](../डेटा-मैपर/): owner का data mapper सारा काम करता है।
- [ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/): owner पर एक वर्ज़न पूरे संग्रह की रक्षा करता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। पैटर्न का स्रोत। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Dependent Mapping”, Catalog of Patterns of Enterprise Application Architecture। <https://martinfowler.com/eaaCatalog/dependentMapping.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। aggregates को परिभाषित करती है, इस पैटर्न का डोमेन-पक्ष समकक्ष। <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013। aggregate डिज़ाइन और persistence पर व्यावहारिक मार्गदर्शन।
- Microsoft, “Owned Entity Types”, Entity Framework Core दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/ef/core/modeling/owned-entities>
- Hibernate ORM User Guide, “Collections”। <https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- Jakarta Persistence विनिर्देश। <https://jakarta.ee/specifications/persistence/>
- Wikipedia, “Object composition”। <https://en.wikipedia.org/wiki/Object_composition>
