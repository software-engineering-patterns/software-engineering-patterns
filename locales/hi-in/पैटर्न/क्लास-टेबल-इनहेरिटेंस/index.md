---
title: क्लास टेबल इनहेरिटेंस
slug: क्लास-टेबल-इनहेरिटेंस
category: enterprise-application
kind: pattern
summary: एक inheritance पदानुक्रम को हर क्लास के लिए एक टेबल के साथ रिलेशनल टेबल से मैप करें, हर एक केवल वे फ़ील्ड रखती है जो वह क्लास घोषित करती है, एक साझा primary key से जुड़ी।
aliases:
  - क्लास टेबल इनहेरिटेंस
  - टेबल प्रति टाइप
  - Table per Type
  - Joined Table Inheritance
  - Multi-Table Inheritance
tags:
  - object-relational-mapping
  - persistence
  - inheritance
  - database-design
related:
  - सिंगल-टेबल-इनहेरिटेंस
  - कंक्रीट-टेबल-इनहेरिटेंस
  - डेटा-मैपर
  - आइडेंटिटी-फ़ील्ड
  - फ़ॉरेन-की-मैपिंग
  - मेटाडेटा-मैपिंग
  - लेज़ी-लोड
---
# क्लास टेबल इनहेरिटेंस

## सारांश

Class Table Inheritance एक inheritance पदानुक्रम को एक रिलेशनल डेटाबेस में हर क्लास, abstract या ठोस, को उसकी अपनी टेबल देकर संग्रहीत करता है। हर टेबल केवल उन फ़ील्ड के कॉलम रखती है जो वह क्लास घोषित करती है, और एक ऑब्जेक्ट बनाने वाली पंक्तियाँ एक ही primary key साझा करती हैं। एक ऑब्जेक्ट लोड करने का मतलब है उसकी inheritance श्रृंखला के साथ टेबल join करना, जो अतिरिक्त joins की लागत पर स्कीमा को स्वच्छ और normalized रखता है।

## अन्य नाम

Entity Framework में टेबल प्रति टाइप (Table per Type, TPT), Hibernate (`InheritanceType.JOINED`) और SQLAlchemy में जॉइन्ड टेबल इनहेरिटेंस, और Django में मल्टी-टेबल इनहेरिटेंस।

## उद्देश्य

एक ऑब्जेक्ट-ओरिएंटेड inheritance पदानुक्रम को एक रिलेशनल स्कीमा में ऐसे प्रस्तुत करें कि टेबल क्लास का एक-के-लिए-एक प्रतिबिंब हों, हर कॉलम ठीक एक क्लास का हो, और डेटाबेस हर क्लास के constraints उसके अपने कॉलम पर लागू कर सके।

## समस्या

मान लीजिए आप एक ऑनलाइन स्टोर का भुगतान पक्ष चलाते हैं। हर भुगतान में एक ऑर्डर, एक राशि, एक मुद्रा, और एक टाइमस्टैम्प है। एक कार्ड भुगतान में एक कार्ड नेटवर्क, अंतिम चार अंक, और एक प्राधिकरण कोड भी है। एक बैंक ट्रांसफ़र में एक IBAN (International Bank Account Number), एक प्रेषण संदर्भ, और एक निपटान तिथि है जो पैसा पहुँचने तक ख़ाली रहती है। कोड में, यह एक पाठ्यपुस्तक [inheritance](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)) पदानुक्रम है: एक abstract `Payment` जिसके नीचे `CardPayment` और `BankTransferPayment` हैं।

रिलेशनल डेटाबेस में कोई inheritance नहीं, इसलिए आपको एक आकार चुनना होगा। अगर आप सब कुछ एक चौड़ी टेबल में रखते हैं (Single Table Inheritance), तो हर बैंक ट्रांसफ़र पंक्ति तीन ख़ाली कार्ड कॉलम ले जाती है और इसका उल्टा भी। आप `authorization_code NOT NULL` घोषित नहीं कर सकते, क्योंकि ट्रांसफ़र में कोई नहीं, इसलिए डेटाबेस आपकी रक्षा करना बंद कर देता है और नियम एप्लिकेशन कोड में चला जाता है। वेयरहाउस को सीधे क्वेरी करने वाली वित्त टीम को सीखना होगा कि कौन से कॉलम किस `kind` मान के लिए अर्थपूर्ण हैं।

अगर आप हर ठोस क्लास को उसकी अपनी पूरी टेबल देते हैं (Concrete Table Inheritance), तो साझा कॉलम डुप्लिकेट होते हैं, और “ऑर्डर 1042 के सभी भुगतान” टेबल में एक `UNION` बन जाता है। एक refund टेबल जो “किसी भी भुगतान” तक एक foreign key चाहती है, उसके पास इशारा करने को कुछ नहीं।

आप चाहते हैं कि साझा तथ्य एक बार संग्रहीत हों, subclass तथ्य वास्तविक constraints के साथ संग्रहीत हों, और हर भुगतान की पहचान एक अकेली जगह में रहे। यही वह कमी है जिसे यह पैटर्न भरता है, [object-relational impedance mismatch](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch) के क्लासिक चेहरों में से एक।

## संदर्भ और प्रभावी कारक

- **स्कीमा अपने आप में समझने योग्य होना चाहिए।** विश्लेषक, रिपोर्टिंग टूल, और दूसरी सर्विस टेबल सीधे पढ़ती हैं। आधी पंक्तियों के लिए कुछ न मतलब रखने वाले कॉलम उन्हें भ्रमित करते हैं।
- **डेटाबेस को invariants लागू करने चाहिए।** `NOT NULL`, `CHECK`, और foreign key constraints सस्ते, विश्वसनीय हैं, और किसी भी एक एप्लिकेशन के बग से बचते हैं।
- **पूरे पदानुक्रम में क्वेरी आम हैं।** “इस ऑर्डर का कुल भुगतान” या “कल के सभी भुगतान” को हर subclass जानने की ज़रूरत नहीं होनी चाहिए।
- **दूसरी टेबल को आधार टाइप को रेफ़र करना है।** refunds, विवाद, और लेजर प्रविष्टियाँ “एक भुगतान” की ओर इशारा करती हैं, विशेष रूप से एक कार्ड भुगतान की ओर नहीं।
- **joins कुछ लागत लेते हैं।** पदानुक्रम का हर स्तर लोड में एक join, और हर ऑब्जेक्ट के लिए एक बहु-टेबल insert जोड़ता है।
- **पदानुक्रम बदलते हैं।** एक वॉलेट भुगतान टाइप जोड़ना या एक फ़ील्ड को superclass तक ले जाना असंबंधित टेबल को फिर से लिखना नहीं माँगना चाहिए।

## समाधान

पदानुक्रम में हर क्लास के लिए एक टेबल बनाएँ। root टेबल root क्लास के फ़ील्ड और primary key रखती है। हर subclass टेबल केवल वे फ़ील्ड रखती है जो वह subclass जोड़ती है, और उसकी primary key उसकी parent टेबल की primary key तक एक foreign key भी है। इसलिए एक ऑब्जेक्ट उसके inheritance पथ के साथ हर टेबल में एक पंक्ति में फैला है, और वे सभी पंक्तियाँ एक ही key मान साझा करती हैं।

एक ऑब्जेक्ट लोड करने के लिए आप root टेबल से नीचे join करते हैं। कौन सी subclass बनानी है यह जानने के लिए, आप या तो root टेबल में एक टाइप कोड संग्रहीत करते हैं या outer joins से subclass टेबल की जाँच करते हैं और देखते हैं कि किसमें पंक्ति है। एक टाइप कोड सस्ता और अधिक स्पष्ट है; जाँच अनावश्यक डेटा से बचती है लेकिन हर subclass के साथ महँगी होती जाती है।

प्रतिभागी हैं:

- **Root टेबल**: किसी भी टाइप के हर ऑब्जेक्ट के लिए एक पंक्ति। यह पहचान ([आइडेंटिटी फ़ील्ड](../आइडेंटिटी-फ़ील्ड/) देखें) और साझा फ़ील्ड की मालिक है, और यही वह है जिसे दूसरी टेबल रेफ़र करती हैं।
- **Subclass टेबल**: root के नीचे हर क्लास के लिए एक, हर एक root के आइडेंटिफ़ायर से keyed, पूर्ण constraints के साथ केवल उस क्लास के अपने फ़ील्ड रखती है।
- **टाइप discriminator** (वैकल्पिक लेकिन आम): root टेबल में ठोस क्लास का नाम बताने वाला एक कॉलम।
- **Mapper**: आमतौर पर एक [डेटा मैपर](../डेटा-मैपर/) जो एक ट्रांज़ैक्शन में पंक्तियाँ लिखता है, पढ़ते समय joins जोड़ता है, और सही क्लास का इंस्टेंस बनाता है।

## संरचना

```mermaid
erDiagram
    payments ||--o| card_payments : "extended by"
    payments ||--o| bank_transfer_payments : "extended by"
    payments ||--o{ refunds : "refunded by"
    payments {
        uuid id PK
        uuid order_id
        int amount_cents
        char currency
        timestamptz created_at
        text kind
    }
    card_payments {
        uuid payment_id PK, FK
        text network
        char last4
        text authorization_code
    }
    bank_transfer_payments {
        uuid payment_id PK, FK
        text iban
        text reference
        timestamptz settled_at
    }
    refunds {
        uuid id PK
        uuid payment_id FK
        int amount_cents
    }
```

हर भुगतान की `payments` में ठीक एक पंक्ति है। एक कार्ड भुगतान की उसी key के साथ `card_payments` में एक और पंक्ति है; एक बैंक ट्रांसफ़र की `bank_transfer_payments` में एक और पंक्ति है। `refunds` टेबल `payments` को रेफ़र करती है, इसलिए एक refund एक वास्तविक foreign key के साथ किसी भी प्रकार के भुगतान की ओर इशारा कर सकता है। हर subclass टेबल अपने कॉलम को `NOT NULL` घोषित करती है जहाँ डोमेन ऐसा कहता है, और `settled_at` केवल इसलिए nullable है क्योंकि एक अनिपटे ट्रांसफ़र की वास्तव में कोई निपटान तिथि नहीं।

## उदाहरण

स्कीमा, PostgreSQL में:

```sql
CREATE TABLE payments (
  id           uuid PRIMARY KEY,
  order_id     uuid NOT NULL,
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  currency     char(3) NOT NULL,
  created_at   timestamptz NOT NULL,
  kind         text NOT NULL CHECK (kind IN ('card', 'bank_transfer'))
);

CREATE TABLE card_payments (
  payment_id         uuid PRIMARY KEY REFERENCES payments (id) ON DELETE CASCADE,
  network            text NOT NULL,
  last4              char(4) NOT NULL,
  authorization_code text NOT NULL
);

CREATE TABLE bank_transfer_payments (
  payment_id uuid PRIMARY KEY REFERENCES payments (id) ON DELETE CASCADE,
  iban       text NOT NULL,
  reference  text NOT NULL,
  settled_at timestamptz
);
```

डोमेन क्लास टेबल के बारे में कुछ नहीं जानतीं:

```typescript
export type PaymentKind = "card" | "bank_transfer";
export type CardNetwork = "visa" | "mastercard" | "amex";

export interface PaymentBase {
  id: string;
  orderId: string;
  amountCents: number;
  currency: string;
  createdAt: Date;
}

export abstract class Payment {
  abstract readonly kind: PaymentKind;
  constructor(readonly base: PaymentBase) {}
  get id(): string {
    return this.base.id;
  }
}

export class CardPayment extends Payment {
  readonly kind = "card";
  constructor(
    base: PaymentBase,
    readonly network: CardNetwork,
    readonly last4: string,
    readonly authorizationCode: string,
  ) {
    super(base);
  }
}

export class BankTransferPayment extends Payment {
  readonly kind = "bank_transfer";
  constructor(
    base: PaymentBase,
    readonly iban: string,
    readonly reference: string,
    readonly settledAt: Date | null,
  ) {
    super(base);
  }
}
```

mapper टेबल का मालिक है। यह एक ट्रांज़ैक्शन के अंदर हर टेबल में एक पंक्ति लिखता है, left joins से बहुरूपी रूप से पढ़ता है, और एक inner join से एक अकेली subclass पढ़ता है जो केवल उन टेबल को छूता है जिनकी उसे ज़रूरत है।

```typescript
export interface Sql {
  query<Row>(text: string, params?: readonly unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

interface PaymentRow {
  id: string;
  order_id: string;
  amount_cents: number;
  currency: string;
  created_at: Date;
  kind: PaymentKind;
  network: CardNetwork | null;
  last4: string | null;
  authorization_code: string | null;
  iban: string | null;
  reference: string | null;
  settled_at: Date | null;
}

const SELECT_ANY_PAYMENT = `
  SELECT p.id, p.order_id, p.amount_cents, p.currency, p.created_at, p.kind,
         c.network, c.last4, c.authorization_code,
         b.iban, b.reference, b.settled_at
  FROM payments p
  LEFT JOIN card_payments c ON c.payment_id = p.id
  LEFT JOIN bank_transfer_payments b ON b.payment_id = p.id`;

export class PaymentMapper {
  constructor(private readonly db: Sql) {}

  async insert(payment: Payment): Promise<void> {
    const b = payment.base;
    await this.db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO payments (id, order_id, amount_cents, currency, created_at, kind)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [b.id, b.orderId, b.amountCents, b.currency, b.createdAt, payment.kind],
      );
      if (payment instanceof CardPayment) {
        await tx.query(
          `INSERT INTO card_payments (payment_id, network, last4, authorization_code)
           VALUES ($1, $2, $3, $4)`,
          [b.id, payment.network, payment.last4, payment.authorizationCode],
        );
      } else if (payment instanceof BankTransferPayment) {
        await tx.query(
          `INSERT INTO bank_transfer_payments (payment_id, iban, reference, settled_at)
           VALUES ($1, $2, $3, $4)`,
          [b.id, payment.iban, payment.reference, payment.settledAt],
        );
      }
    });
  }

  async findById(id: string): Promise<Payment | undefined> {
    const [row] = await this.db.query<PaymentRow>(`${SELECT_ANY_PAYMENT} WHERE p.id = $1`, [id]);
    return row ? this.load(row) : undefined;
  }

  async findByOrder(orderId: string): Promise<Payment[]> {
    const rows = await this.db.query<PaymentRow>(
      `${SELECT_ANY_PAYMENT} WHERE p.order_id = $1 ORDER BY p.created_at`,
      [orderId],
    );
    return rows.map((row) => this.load(row));
  }

  // Superclass-only question: no joins at all.
  async totalPaidCents(orderId: string): Promise<number> {
    const [row] = await this.db.query<{ total: string }>(
      "SELECT COALESCE(SUM(amount_cents), 0) AS total FROM payments WHERE order_id = $1",
      [orderId],
    );
    return Number(row?.total ?? 0);
  }

  // Subclass-only question: inner join, only the tables on this path.
  async findUnsettledTransfers(olderThan: Date): Promise<BankTransferPayment[]> {
    const rows = await this.db.query<PaymentRow>(
      `SELECT p.id, p.order_id, p.amount_cents, p.currency, p.created_at, p.kind,
              NULL AS network, NULL AS last4, NULL AS authorization_code,
              b.iban, b.reference, b.settled_at
       FROM bank_transfer_payments b
       JOIN payments p ON p.id = b.payment_id
       WHERE b.settled_at IS NULL AND p.created_at < $1`,
      [olderThan],
    );
    return rows.map((row) => this.load(row) as BankTransferPayment);
  }

  private load(row: PaymentRow): Payment {
    const base: PaymentBase = {
      id: row.id,
      orderId: row.order_id,
      amountCents: row.amount_cents,
      currency: row.currency,
      createdAt: row.created_at,
    };
    switch (row.kind) {
      case "card":
        if (!row.network || !row.last4 || !row.authorization_code) {
          throw new Error(`Payment ${row.id} is missing its card_payments row`);
        }
        return new CardPayment(base, row.network, row.last4, row.authorization_code);
      case "bank_transfer":
        if (!row.iban || !row.reference) {
          throw new Error(`Payment ${row.id} is missing its bank_transfer_payments row`);
        }
        return new BankTransferPayment(base, row.iban, row.reference, row.settled_at);
      default: {
        const unknownKind: never = row.kind;
        throw new Error(`Unknown payment kind: ${String(unknownKind)}`);
      }
    }
  }
}
```

इसका उपयोग किसी भी दूसरे mapper जैसा दिखता है; कॉलर कभी joins नहीं देखते:

```typescript
const payments = new PaymentMapper(db);

await payments.insert(
  new CardPayment(
    { id: crypto.randomUUID(), orderId, amountCents: 4_999, currency: "USD", createdAt: new Date() },
    "visa",
    "4242",
    "A1B2C3",
  ),
);

const history = await payments.findByOrder(orderId);
for (const p of history) {
  console.log(p.kind, p.base.amountCents);
}

const stale = await payments.findUnsettledTransfers(new Date(Date.now() - 3 * 86_400_000));
console.log(`${stale.length} transfers have not settled in three days`);
```

`load` में रक्षात्मक जाँचों पर ध्यान दें। root टेबल में एक टाइप कोड के साथ, एक ग़ायब subclass पंक्ति एक डेटा integrity बग है, और आधा-ख़ाली ऑब्जेक्ट बनाने के बजाय ज़ोर से विफल होना बेहतर है।

## कब उपयोग करें

- subclasses के फ़ील्ड काफ़ी भिन्न हैं, और एक अकेली चौड़ी टेबल अधिकांशतः ख़ाली कॉलम होगी।
- आप चाहते हैं कि डेटाबेस subclass-विशिष्ट फ़ील्ड पर `NOT NULL`, `CHECK`, और foreign key constraints लागू करे।
- दूसरी टेबल को आधार टाइप तक एक foreign key चाहिए (किसी भी भुगतान तक refunds, किसी भी दस्तावेज़ तक टिप्पणियाँ, किसी भी पक्ष तक इनवॉइस)।
- आपके एप्लिकेशन के बाहर के लोग और टूल स्कीमा सीधे पढ़ते हैं, और एक टेबल-प्रति-क्लास लेआउट समझाना सबसे आसान है।
- क्वेरी अधिकांशतः या तो सभी टाइप में आधार फ़ील्ड या एक विशिष्ट subclass को लक्षित करती हैं, जिन दोनों की यह लेआउट अच्छी सेवा करता है।
- पदानुक्रम के बढ़ने की संभावना है: एक नई subclass एक नई टेबल और mapper में एक नई शाखा है, मौजूदा टेबल बदले बिना।

## कब उपयोग न करें

- पदानुक्रम उथला है और subclasses हर एक एक या दो फ़ील्ड जोड़ती हैं। [सिंगल टेबल इनहेरिटेंस](../सिंगल-टेबल-इनहेरिटेंस/) सरल और तेज़ है, और ख़ाली कॉलम एक छोटी क़ीमत हैं।
- hot paths पूरे ऑब्जेक्ट को बहुरूपी रूप से लोड करते हैं और पदानुक्रम गहरा है। हर स्तर एक और join है, और कई subclasses पर left-join फैलाव धीमा हो जाता है।
- आप लगभग कभी पदानुक्रम में क्वेरी नहीं करते और कुछ भी आधार टाइप को रेफ़र नहीं करता। [कंक्रीट टेबल इनहेरिटेंस](../कंक्रीट-टेबल-इनहेरिटेंस/) हर क्लास को एक आत्मनिर्भर टेबल देता है और joins से पूरी तरह बचता है।
- लेखन थ्रूपुट महत्वपूर्ण है। हर insert एक ट्रांज़ैक्शन के अंदर हर स्तर की एक टेबल छूता है, और root टेबल के इंडेक्स पर प्रतिस्पर्धा करता है।
- “पदानुक्रम” वास्तव में व्यवहार में भिन्नता है, डेटा में नहीं। इसे स्कीमा में inheritance के बजाय [स्ट्रैटेजी](../स्ट्रैटेजी/) या एक टेबल पर एक टाइप कोड से मॉडल करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| Normalized: हर कॉलम एक क्लास का है और हर पंक्ति के लिए अर्थपूर्ण है | एक पूरा ऑब्जेक्ट लोड करने के लिए हर पदानुक्रम स्तर पर एक join चाहिए |
| subclass कॉलम `NOT NULL` हो सकते हैं और वास्तविक constraints ले जा सकते हैं | बहुरूपी लोड को हर subclass टेबल तक outer joins, या एक दूसरी क्वेरी चाहिए |
| दूसरी टेबल एक सच्ची foreign key से root को रेफ़र कर सकती हैं | inserts और deletes कई टेबल छूते हैं और एक ट्रांज़ैक्शन चाहते हैं |
| स्कीमा क्लास मॉडल का प्रतिबिंब है, इसलिए इसे पढ़ना और समझाना आसान है | root टेबल लेखन और locks के लिए एक hot spot बन जाती है |
| एक subclass जोड़ना दूसरों को बदले बिना एक टेबल जोड़ता है | एक फ़ील्ड को पदानुक्रम में ऊपर या नीचे ले जाने का मतलब टेबल के बीच डेटा migrate करना है |
| आधार-फ़ील्ड क्वेरी (“सभी भुगतानों का योग”) को कोई joins नहीं चाहिए | तदर्थ रिपोर्टिंग क्वेरी को जानना होगा कि कौन सी टेबल join करनी हैं |

केंद्रीय तनाव स्कीमा स्पष्टता और पठन लागत के बीच है। Class Table Inheritance आपको एक inheritance ट्री का सबसे स्वच्छ, सबसे constrained रिलेशनल मॉडल देता है, और यह हर बहुरूपी पठन पर joins से इसकी क़ीमत चुकाता है। जब पदानुक्रम उथला है और अधिकांश पठन या तो “केवल आधार फ़ील्ड” या “एक ज्ञात subclass” हैं, तो joins सस्ते हैं और स्पष्टता बहुत मूल्यवान है। जब अधिकांश पठन गहरे ऑब्जेक्ट के मिश्रित संग्रह लोड करते हैं, तो joins हावी होते हैं और दूसरे दो inheritance पैटर्न में से एक आमतौर पर बेहतर फ़िट है। कई टीमें उन्हें मिलाती हैं: एक पदानुक्रम के शीर्ष पर Class Table Inheritance जहाँ रेफ़रेंस मायने रखते हैं, और छोटी leaf क्लास के एक समूह के लिए Single Table Inheritance।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **root टेबल में एक discriminator संग्रहीत करें।** outer joins से subclass टेबल की जाँच काम करती है, लेकिन एक `kind` कॉलम टाइप को स्पष्ट बनाता है, आपको हर subclass टेबल स्कैन किए बिना सही ऑब्जेक्ट बनाने देता है, और हाथ से क्वेरी करने वाले लोगों की मदद करता है। एक `CHECK` constraint जोड़ें ताकि यह बहक न सके।
- **जानबूझकर एक या दो क्वेरी में लोड करें।** हर subclass तक left joins वाली एक अकेली क्वेरी सरल है लेकिन हर subclass के साथ चौड़ी होती है। विकल्प है पहले root पंक्तियाँ पढ़ना, `kind` से समूहित करना, फिर हर kind के लिए एक क्वेरी में हर subclass की पंक्तियाँ लाना। यथार्थवादी डेटा पर दोनों मापें।
- **हर लेखन के लिए एक ट्रांज़ैक्शन उपयोग करें।** एक ऑब्जेक्ट कई पंक्तियाँ है; inserts के बीच एक क्रैश एक अनाथ root पंक्ति छोड़ता है। subclass से root तक `ON DELETE CASCADE` root से deletes को परमाणु बनाता है।
- **पहचान एप्लिकेशन में या root टेबल में जनरेट करें।** कोड में बनाए गए UUIDs ([universally unique identifiers](https://en.wikipedia.org/wiki/Universally_unique_identifier)) subclass पंक्ति डालने से पहले root पंक्ति की key जानने के round trip से बचाते हैं।
- **जिन foreign keys से आप क्वेरी करते हैं उन्हें इंडेक्स करें।** subclass primary key पहले से इंडेक्स है; root पर `order_id` जैसे कॉलम को अपने इंडेक्स चाहिए।
- **टाइप बदलावों पर नज़र रखें।** एक ऑब्जेक्ट की क्लास बदलने (एक लंबित भुगतान का कार्ड भुगतान बनना) का मतलब है एक ट्रांज़ैक्शन में एक subclass पंक्ति डिलीट करना और दूसरी डालना, और discriminator अपडेट करना।
- **पाठकों के लिए views पर विचार करें।** हर ठोस क्लास के लिए एक डेटाबेस view जो उसकी श्रृंखला join करता है, normalized भंडारण छोड़े बिना विश्लेषकों को एक समतल टेबल देता है।
- **mapper को एक वास्तविक डेटाबेस के विरुद्ध टेस्ट करें।** दिलचस्प बग constraint उल्लंघन, ग़ायब subclass पंक्तियाँ, और join ग़लतियाँ हैं, जिन्हें एक इन-मेमोरी नक़ल पुनः उत्पन्न नहीं करेगी।

## ज्ञात उपयोग

- Hibernate और Jakarta Persistence API इस मैपिंग को `@Inheritance(strategy = InheritanceType.JOINED)` के रूप में सपोर्ट करते हैं।
- Entity Framework Core EF Core 5.0 से इसे table-per-type (TPT) रणनीति के रूप में सपोर्ट करता है, और उसका दस्तावेज़ीकरण table-per-hierarchy की तुलना में प्रदर्शन लागत पर चर्चा करता है।
- Django इसे multi-table inheritance कहता है: एक ठोस model की subclass बनाना parent टेबल तक एक one-to-one कड़ी वाली एक नई टेबल बनाता है।
- SQLAlchemy इसे joined table inheritance के रूप में सपोर्ट करता है, subclass कॉलम को eagerly या माँग पर लोड करने के विकल्पों के साथ।

## संबंधित पैटर्न

- [सिंगल टेबल इनहेरिटेंस](../सिंगल-टेबल-इनहेरिटेंस/): एक टाइप कॉलम के साथ एक टेबल में पूरा पदानुक्रम; कम joins, अधिक ख़ाली कॉलम, कमज़ोर constraints।
- [कंक्रीट टेबल इनहेरिटेंस](../कंक्रीट-टेबल-इनहेरिटेंस/): हर ठोस क्लास के लिए एक पूरी टेबल; एकल-क्लास पठन के लिए कोई joins नहीं, लेकिन रेफ़र करने या पार क्वेरी करने के लिए कोई साझा टेबल नहीं।
- [डेटा मैपर](../डेटा-मैपर/): वह परत जो आमतौर पर यह पैटर्न लागू करती है, डोमेन क्लास को टेबल लेआउट से अनजान रखते हुए।
- [आइडेंटिटी फ़ील्ड](../आइडेंटिटी-फ़ील्ड/): वह साझा key जो टेबल में एक ऑब्जेक्ट की पंक्तियों को एक साथ बाँधती है।
- [फ़ॉरेन की मैपिंग](../फ़ॉरेन-की-मैपिंग/): दूसरे ऑब्जेक्ट root टेबल के ज़रिए आधार टाइप को कैसे रेफ़र करते हैं।
- [मेटाडेटा मैपिंग](../मेटाडेटा-मैपिंग/): ORMs आपको हाथ से joins लिखने के बजाय annotations या कॉन्फ़िगरेशन से यह रणनीति कैसे घोषित करने देते हैं।
- [लेज़ी लोड](../लेज़ी-लोड/): subclass कॉलम की लोडिंग ज़रूरत पड़ने तक टालने का एक तरीका।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। मूल कैटलॉग प्रविष्टि, Single Table और Concrete Table Inheritance से तुलना के साथ। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Class Table Inheritance”, Catalog of Patterns of Enterprise Application Architecture। <https://martinfowler.com/eaaCatalog/classTableInheritance.html>
- Scott W. Ambler, “Mapping Objects to Relational Databases: O/R Mapping In Detail”, agiledata.org। inheritance मैपिंग रणनीतियों की तुलना करता है। <http://www.agiledata.org/essays/mappingObjects.html>
- Microsoft, “Inheritance”, Entity Framework Core दस्तावेज़ीकरण। TPH, TPT, और TPC मैपिंग और उनके प्रदर्शन को कवर करता है। <https://learn.microsoft.com/en-us/ef/core/modeling/inheritance>
- Hibernate ORM User Guide, “Inheritance” अनुभाग। <https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- Django दस्तावेज़ीकरण, “Models: Multi-table inheritance”। <https://docs.djangoproject.com/en/stable/topics/db/models/>
- SQLAlchemy दस्तावेज़ीकरण, “Mapping Class Inheritance Hierarchies”। <https://docs.sqlalchemy.org/en/20/orm/inheritance.html>
- Wikipedia, “Object-relational impedance mismatch”। <https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch>
