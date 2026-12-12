---
title: एक्टिव रिकॉर्ड
slug: एक्टिव-रिकॉर्ड
category: enterprise-application
kind: pattern
summary: एक डोमेन ऑब्जेक्ट जो एक डेटाबेस पंक्ति को लपेटता है, उस डेटा का बिज़नेस लॉजिक रखता है, और ख़ुद को लोड, सहेजना और डिलीट करना जानता है।
aliases:
  - एक्टिव रिकॉर्ड
  - Active Record
tags:
  - persistence
  - object-relational-mapping
  - databases
  - orm
related:
  - डेटा-मैपर
  - रो-डेटा-गेटवे
  - डोमेन-मॉडल
  - ट्रांज़ैक्शन-स्क्रिप्ट
  - आइडेंटिटी-फ़ील्ड
  - रिपॉज़िटरी
  - टेबल-डेटा-गेटवे
  - लेयर-सुपरटाइप
---
# एक्टिव रिकॉर्ड

## सारांश

एक Active Record एक ऑब्जेक्ट है जो एक डेटाबेस टेबल में एक पंक्ति से मेल खाता है। इसके फ़ील्ड कॉलम को प्रतिबिंबित करते हैं, यह उस डेटा पर काम करने वाले बिज़नेस नियम रखता है, और इसमें `save`, `delete`, और स्थैतिक finders जैसी मेथड हैं जो पंक्ति को सीधे पढ़ती और लिखती हैं। यह व्यवहार और persistence को एक ही जगह रखने का सबसे सरल तरीका है, यही कारण है कि यह इतना लोकप्रिय है और ठीक यहीं से इसकी सीमाएँ आती हैं।

## उद्देश्य

एक टेबल की हर पंक्ति को एक ऑब्जेक्ट दें जो एक डोमेन ऑब्जेक्ट की तरह व्यवहार भी करे और ख़ुद को persist भी करे, ताकि सरल, टेबल-आकार के बिज़नेस लॉजिक को किसी अलग मैपिंग परत की ज़रूरत न हो।

## समस्या

आप एक छोटी ऑनलाइन दुकान का ऑर्डर-प्रबंधन हिस्सा बना रहे हैं। एक `orders` टेबल है जिसमें एक id, एक ग्राहक id, एक स्थिति, सेंट में एक कुल, और एक प्लेसमेंट टाइमस्टैम्प है। बिज़नेस नियम मामूली हैं: एक ऑर्डर केवल तब दिया जा सकता है जब वह एक ड्राफ़्ट हो, उसका कुल धनात्मक होना चाहिए, और एक दिया गया ऑर्डर एक समय सीमा के भीतर रद्द किया जा सकता है।

अगर आप इन नियमों को स्वतंत्र प्रक्रियाओं के रूप में लिखते हैं ([ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/) देखें), तो हर प्रक्रिया एक पंक्ति को एक ढीले रिकॉर्ड में लोड करती है, कुछ फ़ील्ड जाँचती है, और एक `UPDATE` लिखती है। कुछ महीनों बाद आपके पास एक दर्जन स्क्रिप्ट हैं जो हर एक “क्या यह ऑर्डर अब भी एक ड्राफ़्ट है?” को थोड़े अलग तरीकों से फिर से लागू करती हैं, और `orders` टेबल का SQL उन सबमें बिखरा है।

अगर आप दूसरी ओर जाते हैं और एक अलग [डेटा मैपर](../डेटा-मैपर/) के साथ एक पूरा [डोमेन मॉडल](../डोमेन-मॉडल/) बनाते हैं, तो आप हर टेबल के लिए दो क्लास लिखते हैं, साथ में फ़ील्ड आगे-पीछे कॉपी करने के लिए मैपिंग कोड, ऐसे ऑब्जेक्ट के लिए जिनका आकार पहले से टेबल के समान है। पंक्तियों और ऑब्जेक्ट के बीच एक-से-एक मेल वाले एक स्कीमा के लिए यह बहुत औपचारिकता है।

आप एक ऑर्डर के नियमों के लिए एक स्पष्ट घर चाहते हैं, और `orders` टेबल के SQL के लिए एक स्पष्ट घर, और इतने सरल मॉडल के लिए आप चाहेंगे कि वे एक ही घर हों।

## संदर्भ और प्रभावी कारक

- **डोमेन लॉजिक सरल और टेबल-आकार का है।** हर क्लास एक टेबल से क़रीब से मेल खाती है, और अधिकांश नियम एक समय में एक अकेली पंक्ति से संबंधित हैं।
- **डेवलपर गति मायने रखती है।** create, read, update, delete (CRUD) स्क्रीन एप्लिकेशन का अधिकांश हिस्सा बनाती हैं, और आप उन्हें बनाने में तेज़ और पढ़ने में आसान चाहते हैं।
- **खोज योग्यता मायने रखती है।** एक नवागंतुक को ऑर्डर के बारे में सब कुछ एक फ़ाइल में मिलना चाहिए: फ़ील्ड, नियम, और क्वेरी।
- **स्कीमा से कपलिंग एक लागत है।** डोमेन ऑब्जेक्ट को टेबल संरचना से बाँधना स्कीमा बदलावों को बिज़नेस कोड तक फैलाता है और बिज़नेस कोड को डेटाबेस के बिना टेस्ट करना कठिन बनाता है।
- **जटिल डोमेन पैटर्न पर दबाव डालते हैं।** इनहेरिटेंस, संग्रह, वैल्यू ऑब्जेक्ट, और कई ऑब्जेक्ट में फैले नियम “हर पंक्ति के लिए एक ऑब्जेक्ट” पर साफ़ मैप नहीं होते।
- **[object-relational impedance mismatch](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch) वास्तविक है** लेकिन छोटा है जब ऑब्जेक्ट मॉडल को जानबूझकर रिलेशनल मॉडल के क़रीब रखा जाए।

## समाधान

हर टेबल के लिए एक क्लास बनाएँ। हर इंस्टेंस एक पंक्ति का प्रतिनिधित्व करता है। क्लास में ये हैं:

- **फ़ील्ड** जो टेबल के कॉलम से एक-से-एक मेल खाते हैं, आमतौर पर हल्के टाइप रूपांतरण के साथ (टाइमस्टैम्प से `Date`, integers से enums)।
- **Finders**, आमतौर पर `find(id)` या `findOpenForCustomer(customerId)` जैसी स्थैतिक मेथड, जो SQL चलाती हैं और इंस्टेंस लौटाती हैं।
- **Persistence मेथड** इंस्टेंस पर: `save` (insert या update, इस पर निर्भर कि ऑब्जेक्ट के पास अभी id है या नहीं) और `delete`।
- **डोमेन लॉजिक**: `place()` या `cancel()` जैसी मेथड जो बिज़नेस नियम लागू करती हैं और फ़ील्ड बदलती हैं।

प्रतिभागी ये हैं:

- **Active Record क्लास**: एक टेबल के लिए डेटा, व्यवहार, और persistence का संयोजन।
- **डेटाबेस कनेक्शन**: एक साझा कनेक्शन या पूल जिसका रिकॉर्ड उपयोग करते हैं, अक्सर एक [रजिस्ट्री](../रजिस्ट्री/) में रखा या स्टार्टअप पर एक बार सेट किया गया।
- **Layer supertype (वैकल्पिक)**: एक [लेयर सुपरटाइप](../लेयर-सुपरटाइप/) जो `save`, `delete`, और `find` के सामान्य हिस्से एक बार लागू करता है, ताकि हर ठोस रिकॉर्ड केवल अपनी टेबल और कॉलम घोषित करे। हर Active Record फ़्रेमवर्क मूलतः एक बहुत सक्षम layer supertype है।

*Patterns of Enterprise Application Architecture* में Martin Fowler की परिभाषा इसके पड़ोसियों से मुख्य अंतर है: एक Active Record डोमेन लॉजिक जोड़ा गया एक [रो डेटा गेटवे](../रो-डेटा-गेटवे/) है। एक Row Data Gateway भी एक पंक्ति को लपेटता है और उसे सहेजना जानता है, लेकिन यह जानबूझकर मूक है: इसमें कोई बिज़नेस नियम नहीं। एक बार जब आप गेटवे पर `place()` और `cancel()` रखते हैं, तो यह एक Active Record बन गया है।

## संरचना

```mermaid
classDiagram
    class Order {
        +id: number | null
        +customerId: number
        +status: OrderStatus
        +totalCents: number
        +placedAt: Date | null
        +find(id)$ Order
        +findOpenForCustomer(customerId)$ Order[]
        +place(now)
        +cancel(now)
        +save()
        +delete()
    }
    class Database {
        +query(sql, params) Row[]
    }
    class orders_table {
        id
        customer_id
        status
        total_cents
        placed_at
    }
    Order --> Database : uses
    Database --> orders_table : reads and writes
```

एप्लिकेशन कोड एक स्थैतिक finder कॉल करता है, जो एक `SELECT` चलाता है, हर पंक्ति से एक `Order` बनाता है, और उसे लौटाता है। एप्लिकेशन फिर `place()` जैसी डोमेन मेथड कॉल करता है, जो मेमोरी में फ़ील्ड सत्यापित और बदलती हैं। अंत में यह `save()` कॉल करता है, जो उस अकेली पंक्ति के लिए एक `INSERT` या `UPDATE` जारी करता है। क्लास डोमेन अवधारणा और टेबल की प्रवक्ता दोनों है।

## उदाहरण

उदाहरण आम Node.js ड्राइवरों के आकार में एक न्यूनतम डेटाबेस इंटरफ़ेस का उपयोग करता है, ताकि persistence कोड दिखाई दे। एक फ़्रेमवर्क इसका अधिकांश हिस्सा आपके लिए जनरेट करेगा।

```typescript
export interface Database {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
}

let database: Database | undefined;

export function configureDatabase(db: Database): void {
  database = db;
}

function db(): Database {
  if (!database) throw new Error("Database not configured");
  return database;
}

type OrderStatus = "draft" | "placed" | "canceled";

interface OrderRow {
  id: number;
  customer_id: number;
  status: OrderStatus;
  total_cents: number;
  placed_at: Date | null;
}

const CANCELLATION_WINDOW_MS = 30 * 60 * 1000;

export class Order {
  id: number | null = null;
  status: OrderStatus = "draft";
  totalCents = 0;
  placedAt: Date | null = null;

  constructor(public readonly customerId: number) {}

  // Finders

  static async find(id: number): Promise<Order | null> {
    const rows = await db().query<OrderRow>(
      "SELECT id, customer_id, status, total_cents, placed_at FROM orders WHERE id = $1",
      [id],
    );
    return rows[0] ? Order.fromRow(rows[0]) : null;
  }

  static async findOpenForCustomer(customerId: number): Promise<Order[]> {
    const rows = await db().query<OrderRow>(
      "SELECT id, customer_id, status, total_cents, placed_at FROM orders " +
        "WHERE customer_id = $1 AND status <> 'canceled' ORDER BY id",
      [customerId],
    );
    return rows.map((row) => Order.fromRow(row));
  }

  private static fromRow(row: OrderRow): Order {
    const order = new Order(row.customer_id);
    order.id = row.id;
    order.status = row.status;
    order.totalCents = row.total_cents;
    order.placedAt = row.placed_at;
    return order;
  }

  // Domain logic

  addItem(unitPriceCents: number, quantity: number): void {
    if (this.status !== "draft") throw new Error("Only draft orders can change");
    if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("Quantity must be a positive integer");
    this.totalCents += unitPriceCents * quantity;
  }

  place(now: Date = new Date()): void {
    if (this.status !== "draft") throw new Error(`Order ${this.id} is already ${this.status}`);
    if (this.totalCents <= 0) throw new Error("Cannot place an empty order");
    this.status = "placed";
    this.placedAt = now;
  }

  cancel(now: Date = new Date()): void {
    if (this.status !== "placed" || !this.placedAt) throw new Error("Only placed orders can be canceled");
    if (now.getTime() - this.placedAt.getTime() > CANCELLATION_WINDOW_MS) {
      throw new Error("Cancellation window has closed");
    }
    this.status = "canceled";
  }

  // Persistence

  async save(): Promise<void> {
    if (this.id === null) {
      const [row] = await db().query<{ id: number }>(
        "INSERT INTO orders (customer_id, status, total_cents, placed_at) " +
          "VALUES ($1, $2, $3, $4) RETURNING id",
        [this.customerId, this.status, this.totalCents, this.placedAt],
      );
      this.id = row.id;
    } else {
      await db().query(
        "UPDATE orders SET status = $2, total_cents = $3, placed_at = $4 WHERE id = $1",
        [this.id, this.status, this.totalCents, this.placedAt],
      );
    }
  }

  async delete(): Promise<void> {
    if (this.id === null) return;
    await db().query("DELETE FROM orders WHERE id = $1", [this.id]);
    this.id = null;
  }
}
```

इसका उपयोग सादे ऑब्जेक्ट कोड की तरह पढ़ा जाता है, जो पूरा आकर्षण है:

```typescript
async function checkout(customerId: number, cart: { priceCents: number; quantity: number }[]) {
  const order = new Order(customerId);
  for (const item of cart) order.addItem(item.priceCents, item.quantity);
  order.place();
  await order.save(); // INSERT, assigns order.id
  return order.id;
}

async function cancelOrder(orderId: number): Promise<void> {
  const order = await Order.find(orderId);
  if (!order) throw new Error(`Order ${orderId} not found`);
  order.cancel();
  await order.save(); // UPDATE
}
```

ध्यान दें कि `Order` क्लास क्या जानती है: अपने बिज़नेस नियम, अपनी टेबल का नाम, अपने कॉलम नाम, अपनी SQL बोली, और कनेक्शन कहाँ रहता है। एक क्लास के लिए यह बहुत सारी ज़िम्मेदारियाँ हैं। इस जैसे मॉडल के लिए, सब कुछ एक जगह होने की यह उचित क़ीमत है। यह भी ध्यान दें कि `id` “क्या यह पंक्ति नई है?” फ़्लैग के रूप में भी काम करता है, जो [आइडेंटिटी फ़ील्ड](../आइडेंटिटी-फ़ील्ड/) का एक छोटा अनुप्रयोग है।

## कब उपयोग करें

- डोमेन लॉजिक सरल है: सत्यापन, व्युत्पन्न मान, और स्टेट बदलाव जो ज़्यादातर एक समय में एक पंक्ति से संबंधित हैं।
- आपकी क्लास टेबल से क़रीब से मैप होती हैं, कुछ वैल्यू ऑब्जेक्ट, थोड़े इनहेरिटेंस, और कुछ जटिल संबंधों के साथ।
- आप CRUD-भारी एप्लिकेशन, एडमिन टूल, आंतरिक सिस्टम, या प्रोटोटाइप बना रहे हैं जहाँ विकास की गति हावी है।
- आपकी टीम पैटर्न के आसपास बने एक फ़्रेमवर्क (Ruby on Rails, Laravel, Django) का उपयोग करती है और एप्लिकेशन फ़्रेमवर्क के स्वभाव में फ़िट होता है।
- आप चाहते हैं कि नए डेवलपर एक टेबल के फ़ील्ड, नियम, और क्वेरी एक फ़ाइल में पाएँ।

## कब उपयोग न करें

- डोमेन मॉडल समृद्ध है: कई टेबल में फैले aggregates, गहरा इनहेरिटेंस, बहुरूपी व्यवहार, या कई ऑब्जेक्ट का समन्वय करने वाले नियम। एक [डेटा मैपर](../डेटा-मैपर/) के साथ एक [डोमेन मॉडल](../डोमेन-मॉडल/) उपयोग करें।
- आप डेटाबेस के बिना बिज़नेस नियमों का unit test करना चाहते हैं। Active Records को मेमोरी में टेस्ट किया जा सकता है, लेकिन क्लास फिर भी अपना persistence साथ घसीटती है, और फ़्रेमवर्क अक्सर कनेक्शन के बिना एक बनाना कठिन बनाते हैं।
- ऑब्जेक्ट मॉडल और स्कीमा को स्वतंत्र रूप से विकसित होना है, उदाहरण के लिए जब एक लेगेसी स्कीमा अटपटा हो या दूसरे सिस्टम के साथ साझा हो।
- बिल्कुल कोई बिज़नेस लॉजिक नहीं, बस डेटा अंदर और बाहर। एक सादा [रो डेटा गेटवे](../रो-डेटा-गेटवे/) या [टेबल डेटा गेटवे](../टेबल-डेटा-गेटवे/) सरल और अधिक ईमानदार है।
- persistence को बदलने योग्य रहना है, या एक ही ऑब्जेक्ट कई बैकएंड में संग्रहीत होने चाहिए।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सरल मॉडल के लिए बहुत कम कोड; फ़्रेमवर्क इसका अधिकांश जनरेट करते हैं | डोमेन ऑब्जेक्ट को टेबल संरचना से कसकर जोड़ता है |
| हर टेबल के लिए फ़ील्ड, नियम, और क्वेरी की एक जगह | बिज़नेस लॉजिक को डेटाबेस से अलग टेस्ट करना कठिन है |
| सीखने और पढ़ने में आसान; ऑब्जेक्ट कोड डेटा जैसा दिखता है | इनहेरिटेंस, संग्रह, और जटिल संबंधों के साथ टूटता है |
| CRUD स्क्रीन और प्रोटोटाइप के लिए तेज़ फ़ीडबैक | आलसी, हर-पंक्ति क्वेरी को प्रोत्साहित करता है जो “N+1 query” समस्या पैदा करती हैं |
| कई भाषाओं में परिपक्व फ़्रेमवर्क सपोर्ट | SQL और callbacks के बगल में नियम जमा होने पर क्लास बड़ी होती हैं |

केंद्रीय तनाव अभी की सरलता और बाद के लचीलेपन के बीच है। Active Record डोमेन को डेटाबेस से अलग करने से इनकार करके जीतता है: जब दोनों का आकार एक हो, तो वह इनकार कोड की एक पूरी परत बचाता है। जैसे-जैसे डोमेन स्कीमा से समृद्ध होता है, वही इनकार समस्या बन जाता है, क्योंकि हर नियम अब एक ऐसी क्लास में रहता है जो एक टेबल भी है और दोनों आकार एक-दूसरे के विरुद्ध खींचते हैं। Active Record को उन मॉडल के लिए जानबूझकर चुनें जो अपनी टेबल के क़रीब रहेंगे, और उन संकेतों पर नज़र रखें कि आप इससे बड़े हो गए हैं: मोटी मॉडल क्लास, ऐसे टेस्ट जिन्हें शुद्ध बिज़नेस नियमों के लिए एक डेटाबेस चाहिए, और ऑब्जेक्ट को फ़िट करने के लिए SQL चालें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **finders को क्लास पर और लॉजिक को इंस्टेंस पर रखें।** क्वेरी के लिए स्थैतिक मेथड, नियमों और persistence के लिए इंस्टेंस मेथड। असंबंधित क्वेरी को जो भी मॉडल पास हो उस पर रखने का विरोध करें।
- **एक layer supertype उपयोग करें।** सामान्य `save`, `delete`, और `find` एक बार लागू करें, एक टेबल नाम और एक कॉलम सूची से संचालित ([मेटाडेटा मैपिंग](../मेटाडेटा-मैपिंग/) का एक हल्का रूप)।
- **N+1 क्वेरी पर नज़र रखें।** 100 ऑर्डर पर एक लूप जो `order.customer` पढ़ता है, अगर संबंध आलस्य से लोड हों तो 100 अतिरिक्त क्वेरी ट्रिगर कर सकता है ([लेज़ी लोड](../लेज़ी-लोड/) देखें)। फ़्रेमवर्क eager loading देते हैं, उदाहरण के लिए Rails में `includes`; सूची दृश्यों में इसका उपयोग करें।
- **callbacks के साथ सावधान रहें।** “before save” और “after commit” जैसे hooks सुविधाजनक हैं, लेकिन उनमें छिपे साइड इफ़ेक्ट (ईमेल भेजना, दूसरी सर्विस कॉल करना) आश्चर्यों का एक आम स्रोत हैं। पंक्ति से आगे किसी भी चीज़ के लिए एक [सर्विस लेयर](../सर्विस-लेयर/) में स्पष्ट कॉल को प्राथमिकता दें।
- **एक पंक्ति के लिए डुप्लिकेट ऑब्जेक्ट।** `Order.find(42)` को दो बार कॉल करना दो स्वतंत्र ऑब्जेक्ट देता है; दोनों को अपडेट करना lost updates की ओर ले जाता है। एक [आइडेंटिटी मैप](../आइडेंटिटी-मैप/) या [ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/) इसे संबोधित करता है जब यह मायने रखे।
- **बाहर माइग्रेट करना।** जब एक मॉडल पैटर्न से बड़ा हो जाए, तो पहले बिज़नेस नियमों को सादी क्लास में निकालें, Active Record को एक [रिपॉज़िटरी](../रिपॉज़िटरी/) के पीछे एक persistence ऑब्जेक्ट के रूप में रखें, और धीरे-धीरे एक data mapper पर जाएँ।

## ज्ञात उपयोग

- Ruby on Rails की Active Record लाइब्रेरी, पैटर्न के नाम पर, सबसे प्रसिद्ध कार्यान्वयन है और इसने आकार दिया कि वेब फ़्रेमवर्क की एक पीढ़ी persistence को कैसे संभालती है।
- PHP के लिए Laravel का Eloquent ORM पैटर्न का पालन करता है: मॉडल एक बेस क्लास का विस्तार करते हैं और `save`, `delete`, और स्थैतिक क्वेरी मेथड उजागर करते हैं।
- Django का ORM मॉडल इंस्टेंस को `save()` और `delete()` देता है और क्वेरी को एक manager पर रखता है, जो एक Active Record शैली है।
- TypeScript के लिए TypeORM दोनों शैलियों को सपोर्ट करता है; `BaseEntity` का विस्तार करने वाली एंटिटी को Active Record मेथड मिलती हैं, जबकि विकल्प एक Data Mapper शैली में repositories का उपयोग करता है।
- Yii, CakePHP, और Sequelize भी Active Record शैली के मॉडल देते हैं।

## संबंधित पैटर्न

- [रो डेटा गेटवे](../रो-डेटा-गेटवे/): डोमेन लॉजिक के बिना वही हर-पंक्ति-एक-ऑब्जेक्ट आकार; बिज़नेस नियम जोड़ें और यह एक Active Record बन जाता है।
- [डेटा मैपर](../डेटा-मैपर/): मुख्य विकल्प, जो अधिक कोड की लागत पर डोमेन ऑब्जेक्ट को persistence से पूरी तरह अलग करता है।
- [डोमेन मॉडल](../डोमेन-मॉडल/): Active Record एक सरल डोमेन मॉडल को persist करने का एक तरीका है; समृद्ध मॉडल को आमतौर पर एक data mapper चाहिए।
- [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/): प्रक्रियात्मक विकल्प जब लॉजिक ऑब्जेक्ट के लायक होने के लिए बहुत पतला हो।
- [टेबल डेटा गेटवे](../टेबल-डेटा-गेटवे/): हर पंक्ति के बजाय हर टेबल के लिए एक ऑब्जेक्ट, बिना डोमेन लॉजिक के।
- [आइडेंटिटी फ़ील्ड](../आइडेंटिटी-फ़ील्ड/): हर रिकॉर्ड कैसे याद रखता है कि वह किस पंक्ति से आया।
- [लेयर सुपरटाइप](../लेयर-सुपरटाइप/): वह बेस क्लास जिस पर अधिकांश Active Record कार्यान्वयन निर्भर हैं।
- [रिपॉज़िटरी](../रिपॉज़िटरी/): एक समृद्ध मॉडल की ओर माइग्रेट करते समय Active Record क्वेरी को एक संग्रह-जैसे इंटरफ़ेस के पीछे छिपाने का एक तरीका।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। अध्याय 10 Active Record को परिभाषित करता है और इसकी Row Data Gateway और Data Mapper से तुलना करता है। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Active Record”, Catalog of Patterns of Enterprise Application Architecture। <https://martinfowler.com/eaaCatalog/activeRecord.html>
- Martin Fowler, “OrmHate”, martinfowler.com, 2012। object-relational mappers क्या कर सकते हैं और क्या नहीं, इस पर एक संतुलित दृष्टिकोण। <https://martinfowler.com/bliki/OrmHate.html>
- Ruby on Rails Guides, “Active Record Basics”। <https://guides.rubyonrails.org/active_record_basics.html>
- Ruby on Rails Guides, “Active Record Query Interface”, N+1 क्वेरी से बचने के लिए eager loading सहित। <https://guides.rubyonrails.org/active_record_querying.html>
- Laravel दस्तावेज़ीकरण, “Eloquent: Getting Started”। <https://laravel.com/docs/eloquent>
- TypeORM दस्तावेज़ीकरण, “Active Record vs Data Mapper”। <https://typeorm.io/docs/guides/active-record-data-mapper/>
- Harry Percival और Bob Gregory, *Architecture Patterns with Python*, O'Reilly Media, 2020। अध्याय 2 समझाता है कि लेखक अपने डोमेन मॉडल को ORM से स्वतंत्र क्यों रखते हैं। <https://www.cosmicpython.com/book/chapter_02_repository.html>
- Wikipedia, “Active record pattern”। <https://en.wikipedia.org/wiki/Active_record_pattern>
