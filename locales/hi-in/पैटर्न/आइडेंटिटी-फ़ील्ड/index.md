---
title: आइडेंटिटी फ़ील्ड
slug: आइडेंटिटी-फ़ील्ड
category: enterprise-application
kind: pattern
summary: हर इन-मेमोरी ऑब्जेक्ट के अंदर डेटाबेस primary key संग्रहीत करें, ताकि ऑब्जेक्ट हमेशा जाने कि वह किस पंक्ति का है।
aliases:
  - आइडेंटिटी फ़ील्ड
  - पहचान फ़ील्ड
  - प्राइमरी की फ़ील्ड
  - Primary Key Field
tags:
  - persistence
  - object-relational-mapping
  - identity
  - databases
  - orm
related:
  - आइडेंटिटी-मैप
  - फ़ॉरेन-की-मैपिंग
  - एंटिटी
  - वैल्यू-ऑब्जेक्ट
  - एम्बेडेड-वैल्यू
  - डेटा-मैपर
  - लेयर-सुपरटाइप
  - यूनिट-ऑफ़-वर्क
---
# आइडेंटिटी फ़ील्ड

## सारांश

एक Identity Field एक डोमेन ऑब्जेक्ट पर एक फ़ील्ड है जो उस डेटाबेस पंक्ति की [primary key](https://en.wikipedia.org/wiki/Primary_key) रखता है जिससे ऑब्जेक्ट आया या जिसमें वह सहेजा जाएगा। यह पहचान की दो धारणाओं के बीच पुल है: मेमोरी में रेफ़रेंस पहचान और डेटाबेस में key पहचान। पैटर्न छोटा है; इसके आसपास के निर्णय (कौन सी key, कौन सा टाइप, कौन उसे जनरेट करता है, और कब) आपकी बाकी persistence परत को आकार देते हैं।

## अन्य नाम

Primary Key Field। object-relational mapping (ORM) लाइब्रेरी आमतौर पर इसे “id property” या “key property” कहती हैं।

## उद्देश्य

हर persistent ऑब्जेक्ट को अपनी पंक्ति खोजने, अपडेट करने, और रेफ़र करने के लिए पर्याप्त जानकारी ले जाने दें, ताकि ऑब्जेक्ट सहेजना, लोड करना, और जोड़ना असंदिग्ध हो।

## समस्या

मेमोरी में एक ऑब्जेक्ट अपने रेफ़रेंस से पहचाना जाता है: दो वेरिएबल एक ही ऑब्जेक्ट की ओर इशारा करते हैं या नहीं। एक रिलेशनल डेटाबेस में एक पंक्ति अपनी key से पहचानी जाती है। जब आप एक पंक्ति को एक ऑब्जेक्ट में लोड करते हैं, ऑब्जेक्ट बदलते हैं, और उसे सहेजते हैं, तो सहेजने को जानना होगा कि कौन सी पंक्ति अपडेट करनी है। जब मेमोरी में एक ऑर्डर एक ग्राहक को रेफ़र करता है, तो ऑर्डर सहेजने को जानना होगा कि `orders.customer_id` में कौन सी key लिखनी है। key कहीं संग्रहीत न हो, तो persistence कोड के पास आगे बढ़ने को कुछ नहीं।

इसे संग्रहीत करना आसान है। इसे चुनना नहीं। एक दुकान पर विचार करें जिसने ग्राहकों को ईमेल पते से key किया क्योंकि “ईमेल अद्वितीय हैं”। फिर एक ग्राहक अपना ईमेल बदलती है। पुराना ईमेल संग्रहीत करने वाले हर ऑर्डर, सत्र, समीक्षा, और एनालिटिक्स इवेंट को अपडेट करना होगा, और गोदाम सिस्टम को निर्यात ने पहले ही पुराना उपयोग कर लिया। या एक दुकान पर विचार करें जो insert पर keys जनरेट करने के लिए डेटाबेस पर निर्भर है: मेमोरी में बनाए गए एक ऑर्डर की सहेजे जाने तक कोई id नहीं, इसलिए इसे एक [आइडेंटिटी मैप](../आइडेंटिटी-मैप/) में नहीं रखा जा सकता, इसके साथ बनाई गई ऑर्डर पंक्तियाँ इसे रेफ़र नहीं कर सकतीं, और API एक round trip के बाद तक इसकी id नहीं लौटा सकता।

## संदर्भ और प्रभावी कारक

- **पंक्तियों को स्थिर keys चाहिए।** एक बदलने वाली key हर टेबल और सिस्टम में झरना अपडेट को मजबूर करती है जो उसे रेफ़र करता है।
- **अर्थपूर्ण keys लुभावनी हैं।** ऑर्डर नंबर, ईमेल पते, और प्रोडक्ट कोड पहले से अद्वितीय दिखते हैं, लेकिन बिज़नेस अर्थ बदलने की प्रवृत्ति रखता है।
- **जनरेशन कहीं होना होगा।** डेटाबेस (auto-increment, sequences), एप्लिकेशन ([universally unique identifiers](https://en.wikipedia.org/wiki/Universally_unique_identifier), या UUIDs), या एक हाइब्रिड योजना।
- **नए ऑब्जेक्ट को जल्दी पहचान चाहिए।** एक [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/) और एक identity map सबसे अच्छा काम करते हैं जब insert से पहले ids मौजूद हों।
- **key आकार और क्रम प्रदर्शन को प्रभावित करते हैं।** यादृच्छिक 128-bit keys B-tree इंडेक्स को खंडित करती हैं; क्रमिक 64-bit integers संक्षिप्त हैं लेकिन पंक्ति गिनती प्रकट करते हैं और समन्वय चाहिए।
- **कुछ टेबल में composite keys हैं।** join टेबल और आश्रित पंक्तियाँ अक्सर दो या अधिक कॉलम से keyed होती हैं।

## समाधान

हर persistent क्लास में एक फ़ील्ड जोड़ें जो पंक्ति की primary key रखे। mapper इसे लोड करते समय पढ़ता है, insert करते समय लिखता है, और अपडेट या डिलीट करते समय `WHERE` clause में उपयोग करता है। फिर चार निर्णय जानबूझकर लें:

1. **अर्थपूर्ण या अर्थहीन key।** एक [natural key](https://en.wikipedia.org/wiki/Natural_key) बिज़नेस अर्थ ले जाती है (एक ईमेल, एक ISBN)। एक [surrogate key](https://en.wikipedia.org/wiki/Surrogate_key) का कोई नहीं और वह केवल पंक्ति पहचानने के लिए मौजूद है। पहचान के लिए surrogate keys को प्राथमिकता दें और स्वाभाविक अद्वितीयता को अलग unique constraints से लागू करें, ताकि बिज़नेस डेटा पहचान को छुए बिना बदल सके।
2. **सरल या संयुक्त key।** एक अकेला कॉलम mappers, identity maps, और foreign keys के लिए सबसे आसान है। संयुक्त keys join टेबल और उन पंक्तियों के लिए उपयुक्त हैं जो केवल एक parent के अंदर मौजूद हैं, जैसे ऑर्डर 42 की ऑर्डर पंक्ति 3; उन्हें एक छोटे key ऑब्जेक्ट से प्रस्तुत करें।
3. **Key टाइप।** 64-bit integers संक्षिप्त और तेज़ हैं। UUIDs बिना समन्वय के कहीं भी जनरेट किए जा सकते हैं। समय-क्रमित UUIDs (RFC 9562 में संस्करण 7) integers की अधिकांश इंडेक्स स्थानीयता रखते हैं।
4. **कौन इसे जनरेट करता है, और कब।** डेटाबेस-जनरेटेड keys केवल insert के बाद आती हैं। एप्लिकेशन-जनरेटेड keys निर्माण से मौजूद हैं। [Hi/Lo algorithm](https://en.wikipedia.org/wiki/Hi/Lo_algorithm) एक हाइब्रिड है: एप्लिकेशन डेटाबेस से integers का एक खंड आरक्षित करता है और उन्हें स्थानीय रूप से बाँटता है।

प्रतिभागी ये हैं:

- **एंटिटी**: एक identity field वाला डोमेन ऑब्जेक्ट। domain-driven design के शब्दों में, यही इसे एक [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) के बजाय एक [एंटिटी](../एंटिटी/) बनाता है।
- **Key**: एक primitive, एक branded टाइप, या संयुक्त keys के लिए एक key ऑब्जेक्ट।
- **Key जनरेटर**: डेटाबेस, एक sequence, एक UUID फ़ंक्शन, या एक hi/lo allocator।
- **Mapper**: key पढ़ता और लिखता है और इसे अपडेट, डिलीट, और identity map लुकअप के लिए उपयोग करता है।

Identity Field कई पड़ोसी पैटर्न का आधार है। [फ़ॉरेन की मैपिंग](../फ़ॉरेन-की-मैपिंग/) एक रेफ़रेंस प्रस्तुत करने के लिए दूसरे ऑब्जेक्ट का identity field संग्रहीत करता है। [आइडेंटिटी मैप](../आइडेंटिटी-मैप/) लोड किए ऑब्जेक्ट को इससे इंडेक्स करता है। [एम्बेडेड वैल्यू](../एम्बेडेड-वैल्यू/) विपरीत मामला है: अपने owner की पंक्ति में संग्रहीत एक ऑब्जेक्ट जिसका अपना कोई identity field नहीं।

## संरचना

```mermaid
classDiagram
    class Entity~TId~ {
        <<abstract>>
        +id: TId
        +equals(other) boolean
    }
    class Order {
        +id: OrderId
        +customerId: CustomerId
        +lines: OrderLine[]
    }
    class OrderLine {
        +key: OrderLineKey
        +sku: string
        +quantity: number
    }
    class OrderLineKey {
        +orderId: OrderId
        +lineNo: number
    }
    Entity <|-- Order
    Order *-- OrderLine
    OrderLine --> OrderLineKey
```

एक [लेयर सुपरटाइप](../लेयर-सुपरटाइप/) हर एंटिटी के लिए identity field और पहचान-आधारित समानता रखता है। `Order` एप्लिकेशन में जनरेट की गई एक सरल surrogate key का उपयोग करता है। `OrderLine` अपने parent की id और एक पंक्ति संख्या से बनी एक संयुक्त key वाली एक आश्रित पंक्ति है। `customerId` फ़ील्ड एक foreign key mapping है जो दूसरी एंटिटी के identity field को रेफ़र करता है।

## उदाहरण

branded string टाइप एक `OrderId` को वहाँ पास होने से रोकते हैं जहाँ एक `CustomerId` अपेक्षित है, शून्य रनटाइम लागत पर। keys एप्लिकेशन में समय-क्रमित UUIDs के रूप में जनरेट होती हैं, इसलिए हर ऑब्जेक्ट के पास निर्माण के क्षण से उसकी id है।

```typescript
// ids.ts
declare const brand: unique symbol;
type Id<Tag extends string> = string & { readonly [brand]: Tag };

export type OrderId = Id<"Order">;
export type CustomerId = Id<"Customer">;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// Time-ordered UUID (version 7, RFC 9562): 48-bit Unix milliseconds, then random bits.
export function uuidv7(nowMs: number = Date.now()): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let ts = BigInt(nowMs);
  for (let i = 5; i >= 0; i--) {
    bytes[i] = Number(ts & 0xffn);
    ts >>= 8n;
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x70; // version 7
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // RFC variant
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function parseId<T extends string>(kind: string, raw: string): T {
  if (!UUID_PATTERN.test(raw)) throw new Error(`Invalid ${kind} id: ${raw}`);
  return raw as T;
}

export const OrderId = {
  next: (): OrderId => uuidv7() as OrderId,
  parse: (raw: string): OrderId => parseId<OrderId>("order", raw),
};

export const CustomerId = {
  parse: (raw: string): CustomerId => parseId<CustomerId>("customer", raw),
};
```

एक layer supertype हर एंटिटी को उसका identity field और पहचान-आधारित समानता देता है। ऑर्डर पंक्ति में एक छोटे value object द्वारा प्रस्तुत एक संयुक्त key है।

```typescript
// domain.ts
import { OrderId, type CustomerId } from "./ids";

export abstract class Entity<TId> {
  protected constructor(readonly id: TId) {}

  equals(other: Entity<TId>): boolean {
    return other.constructor === this.constructor && this.idEquals(other.id);
  }

  protected idEquals(otherId: TId): boolean {
    return this.id === otherId;
  }
}

export class OrderLineKey {
  constructor(readonly orderId: OrderId, readonly lineNo: number) {}
  equals(other: OrderLineKey): boolean {
    return this.orderId === other.orderId && this.lineNo === other.lineNo;
  }
  toString(): string {
    return `${this.orderId}#${this.lineNo}`; // handy as an identity map key
  }
}

export class OrderLine extends Entity<OrderLineKey> {
  constructor(key: OrderLineKey, readonly sku: string, readonly quantity: number) {
    super(key);
  }
  protected override idEquals(otherId: OrderLineKey): boolean {
    return this.id.equals(otherId);
  }
}

export class Order extends Entity<OrderId> {
  private readonly lines: OrderLine[] = [];

  private constructor(id: OrderId, readonly customerId: CustomerId) {
    super(id);
  }

  static create(customerId: CustomerId): Order {
    return new Order(OrderId.next(), customerId); // id exists before any insert
  }

  static load(id: OrderId, customerId: CustomerId, lines: OrderLine[]): Order {
    const order = new Order(id, customerId);
    order.lines.push(...lines);
    return order;
  }

  addLine(sku: string, quantity: number): OrderLine {
    const line = new OrderLine(new OrderLineKey(this.id, this.lines.length + 1), sku, quantity);
    this.lines.push(line);
    return line;
  }

  get orderLines(): readonly OrderLine[] {
    return this.lines;
  }
}
```

mapper keys स्पष्ट रूप से लिखता है। क्योंकि ids पहले से मौजूद हैं, ऑर्डर और उसकी पंक्तियाँ जनरेट किए मान वापस पढ़े बिना एक बैच में डाली जा सकती हैं।

```typescript
// order-mapper.ts
import { CustomerId, OrderId } from "./ids";
import { Order, OrderLine, OrderLineKey } from "./domain";

interface Database {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
}

export class OrderMapper {
  constructor(private readonly db: Database) {}

  async insert(order: Order): Promise<void> {
    await this.db.query("INSERT INTO orders (id, customer_id) VALUES ($1, $2)", [order.id, order.customerId]);
    for (const line of order.orderLines) {
      await this.db.query(
        "INSERT INTO order_lines (order_id, line_no, sku, quantity) VALUES ($1, $2, $3, $4)",
        [line.id.orderId, line.id.lineNo, line.sku, line.quantity],
      );
    }
  }

  async findById(id: OrderId): Promise<Order | null> {
    const [row] = await this.db.query<{ customer_id: string }>("SELECT customer_id FROM orders WHERE id = $1", [id]);
    if (!row) return null;
    const lineRows = await this.db.query<{ line_no: number; sku: string; quantity: number }>(
      "SELECT line_no, sku, quantity FROM order_lines WHERE order_id = $1 ORDER BY line_no",
      [id],
    );
    const lines = lineRows.map((l) => new OrderLine(new OrderLineKey(id, l.line_no), l.sku, l.quantity));
    return Order.load(id, CustomerId.parse(row.customer_id), lines);
  }
}

// Usage
async function placeOrder(mapper: OrderMapper, rawCustomerId: string) {
  const order = Order.create(CustomerId.parse(rawCustomerId));
  order.addLine("SKU-BLUE-KETTLE", 1);
  order.addLine("SKU-TEA-SAMPLER", 3);
  await mapper.insert(order);
  return order.id; // known before the insert, safe to return to the client
}
```

स्कीमा पक्ष सादा है: `orders.id` एक `uuid` primary key है, `order_lines` में `orders` तक एक foreign key के साथ composite primary key `(order_id, line_no)` है, और ग्राहक-सामने ऑर्डर नंबर जैसे किसी भी स्वाभाविक आइडेंटिफ़ायर को अपना unique constraint मिलता है।

## कब उपयोग करें

- हर persistent ऑब्जेक्ट जो एक एंटिटी है: कुछ भी जिसे आप पहचान से अपडेट, डिलीट, या रेफ़र करते हैं।
- आप एक [डेटा मैपर](../डेटा-मैपर/) या [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/) का उपयोग करते हैं और ऑब्जेक्ट को पंक्तियों से मिलाने का एक विश्वसनीय तरीका चाहिए।
- आप एक [आइडेंटिटी मैप](../आइडेंटिटी-मैप/) बनाए रखते हैं, जिसे ऑब्जेक्ट इंडेक्स करने के लिए एक key चाहिए।
- ऑब्जेक्ट टेबल, सर्विस, URLs, या संदेशों में रेफ़र किए जाते हैं, और उन रेफ़रेंस को वर्षों तक मान्य रहना होगा।

## कब उपयोग न करें

- पैसा, पते, या तिथि सीमाओं जैसे वैल्यू ऑब्जेक्ट के लिए। वे अपने गुणों से परिभाषित हैं; उन्हें [एम्बेडेड वैल्यू](../एम्बेडेड-वैल्यू/) या [सीरियलाइज़्ड LOB](../सीरियलाइज़्ड-lob/) से संग्रहीत करें और उन्हें कोई id न दें।
- एक अर्थपूर्ण natural key को identity field के रूप में उजागर न करें जब बिज़नेस मान बदल सकता है (ईमेल, फ़ोन नंबर, प्रोडक्ट कोड)। इसे एक unique constraint के साथ एक सामान्य गुण के रूप में रखें।
- सार्वजनिक URLs में क्रमिक integer ids का उपयोग न करें जब वे बिज़नेस मात्रा रिसाते हैं या दूसरे ग्राहकों के रिकॉर्ड की गणना सक्षम करते हैं। एक यादृच्छिक या अपारदर्शी सार्वजनिक आइडेंटिफ़ायर उपयोग करें।
- शुद्ध read models और रिपोर्ट में जो कभी पंक्तियाँ अपडेट नहीं करते। एक id कॉलम फिर भी उपयोगी हो सकता है, लेकिन प्रबंधित करने के लिए कोई पहचान नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| अपडेट और डिलीट के लिए ऑब्जेक्ट और पंक्ति के बीच असंदिग्ध कड़ी | हर डोमेन ऑब्जेक्ट में एक डेटाबेस अवधारणा रखता है |
| identity maps, foreign key mappings, और कैश सक्षम करता है | ख़राब key विकल्प (अर्थपूर्ण, परिवर्तनशील) पलटना महँगा है |
| एप्लिकेशन-जनरेटेड keys ऑब्जेक्ट को insert से पहले पहचान देती हैं | यादृच्छिक UUIDs बड़े हैं और इंडेक्स खंडित कर सकते हैं |
| surrogate keys बिज़नेस डेटा को मुक्त रूप से बदलने देती हैं | surrogate keys को स्वाभाविक अद्वितीयता के लिए अलग unique constraints चाहिए |
| संयुक्त key ऑब्जेक्ट आश्रित पंक्तियों को ईमानदारी से मॉडल करते हैं | संयुक्त keys mappers, foreign keys, और identity maps को जटिल बनाती हैं |

केंद्रीय तनाव अर्थ और स्थिरता के बीच है। कुछ अर्थ रखने वाली keys अभी सुविधाजनक हैं: वे पठनीय हैं, बिज़नेस आइडेंटिफ़ायर के रूप में भी काम करती हैं, और उन्हें कोई जनरेटर नहीं चाहिए। वे पहचान को उन बिज़नेस तथ्यों से भी बाँधती हैं जो अंततः बदलते हैं। अर्थहीन surrogate keys पहले थोड़ी अधिक लागत लेती हैं (एक जनरेटर, एक अतिरिक्त unique constraint) और कभी बदलने की ज़रूरत नहीं। एक दूसरा तनाव डेटाबेस-जनरेटेड और एप्लिकेशन-जनरेटेड keys के बीच है: डेटाबेस बिना सोचे अद्वितीयता की गारंटी देता है, जबकि एप्लिकेशन को पहचान जल्दी मिलती है और round trips से बचता है। अधिकांश नए सिस्टम के लिए, एक एप्लिकेशन-जनरेटेड, समय-क्रमित surrogate key व्यावहारिक डिफ़ॉल्ट है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **ids को अपरिवर्तनीय मानें।** निर्माण के बाद फ़ील्ड को केवल-पठन बनाएँ। एक id बदलना एक नया ऑब्जेक्ट है।
- **टाइप्ड ids उपयोग करें।** branded टाइप या छोटी wrapper क्लास “जहाँ एक ऑर्डर id होनी चाहिए वहाँ एक ग्राहक id पास की” को compile समय पर पकड़ती हैं।
- **तय करें कि “नया” कैसे पहचाना जाता है।** डेटाबेस-जनरेटेड keys के साथ, एक null id का अक्सर मतलब “अभी insert नहीं हुआ” है। एप्लिकेशन keys के साथ, नएपन को अलग से ट्रैक करें, उदाहरण के लिए [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/) के ज़रिए।
- **इंडेक्स स्थानीयता का ध्यान रखें।** यादृच्छिक संस्करण 4 UUIDs inserts को एक B-tree में बिखेरते हैं; UUID संस्करण 7 या [Snowflake IDs](https://en.wikipedia.org/wiki/Snowflake_ID) जैसी समय-क्रमित योजनाएँ हाल के inserts को एक साथ रखती हैं।
- **Key अद्वितीयता दायरा।** हर टेबल में अद्वितीय keys सामान्य हैं। पूरे डेटाबेस (या सिस्टम) में अद्वितीय keys identity maps, ऑडिट लॉग, और कई स्रोतों से डेटा मिलाने को सरल बनाती हैं।
- **समानता को ईमानदार रखें।** एक ही टाइप और id वाली दो एंटिटी एक ही एंटिटी हैं। डेटाबेस-जनरेटेड keys वाली असहेजी एंटिटी की अभी कोई id नहीं, इसलिए उनकी तुलना रेफ़रेंस से करें।

## ज्ञात उपयोग

- JPA और Hibernate identity field को `@Id` से चिह्नित करते हैं, identity columns, sequences, और टेबल-आधारित allocators जैसी जनरेशन रणनीतियों को सपोर्ट करते हैं, और `@EmbeddedId` या `@IdClass` से संयुक्त keys मॉडल करते हैं।
- Entity Framework Core परिपाटी से `Id` (या `<Type>Id`) नाम की प्रॉपर्टी को key मानता है और SQL Server पर hi/lo सहित composite keys और मान-जनरेशन रणनीतियों को सपोर्ट करता है।
- Ruby on Rails का Active Record डिफ़ॉल्ट रूप से एक `id` कॉलम उपयोग करता है और हाल के संस्करणों में composite primary keys को सपोर्ट करता है।
- PostgreSQL डेटाबेस-जनरेटेड keys के लिए identity columns और sequences, और एप्लिकेशन-जनरेटेड के लिए एक `uuid` टाइप देता है।

## संबंधित पैटर्न

- [आइडेंटिटी मैप](../आइडेंटिटी-मैप/): हर पंक्ति के लिए एक ऑब्जेक्ट की गारंटी के लिए लोड किए ऑब्जेक्ट को identity field से इंडेक्स करता है।
- [फ़ॉरेन की मैपिंग](../फ़ॉरेन-की-मैपिंग/): दूसरे ऑब्जेक्ट का identity field संग्रहीत करके एक रेफ़रेंस प्रस्तुत करता है।
- [एंटिटी](../एंटिटी/): domain-driven design अवधारणा जिसे identity fields persistence में लागू करते हैं।
- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): विपरीत प्रकार का ऑब्जेक्ट, गुणों से परिभाषित और identity field के बिना संग्रहीत।
- [एम्बेडेड वैल्यू](../एम्बेडेड-वैल्यू/): एक value object को उसके owner की पंक्ति में मैप करता है, अपनी key के बिना।
- [लेयर सुपरटाइप](../लेयर-सुपरटाइप/): identity field और पहचान-आधारित समानता के लिए एक स्वाभाविक घर।
- [डेटा मैपर](../डेटा-मैपर/): key पढ़ता और लिखता है और अपडेट और डिलीट को लक्षित करने के लिए उसका उपयोग करता है।
- [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/): insert से पहले मौजूद keys से लाभ पाता है, ताकि नए ऑब्जेक्ट एक-दूसरे को रेफ़र कर सकें।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। अध्याय 12 Identity Field को परिभाषित करता है और अर्थपूर्ण बनाम अर्थहीन keys, संयुक्त keys, और key जनरेशन पर चर्चा करता है। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Identity Field”, Catalog of Patterns of Enterprise Application Architecture। <https://martinfowler.com/eaaCatalog/identityField.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। एंटिटी और पहचान। <https://www.domainlanguage.com/ddd/>
- K. Davis, B. Peabody और P. Leach, “Universally Unique IDentifiers (UUIDs)”, RFC 9562, IETF, 2024। UUID संस्करण 7 को परिभाषित करता है। <https://www.rfc-editor.org/rfc/rfc9562>
- Microsoft, “Keys”, Entity Framework Core दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/ef/core/modeling/keys>
- Microsoft, “Generated Values”, Entity Framework Core दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/ef/core/modeling/generated-properties>
- Hibernate ORM User Guide, identifiers और generators पर अनुभाग। <https://docs.hibernate.org/orm/current/userguide/html_single/>
- Wikipedia, “Surrogate key”। <https://en.wikipedia.org/wiki/Surrogate_key>
- Wikipedia, “Hi/Lo algorithm”। <https://en.wikipedia.org/wiki/Hi/Lo_algorithm>
