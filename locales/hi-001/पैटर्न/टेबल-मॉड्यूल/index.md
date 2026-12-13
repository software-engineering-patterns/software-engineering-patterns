---
title: टेबल मॉड्यूल
slug: टेबल-मॉड्यूल
category: enterprise-application
kind: pattern
summary: हर डेटाबेस टेबल के बिज़नेस लॉजिक को एक क्लास में रखें जो हर पंक्ति के लिए एक ऑब्जेक्ट के बजाय उस टेबल की पंक्तियों के एक पूरे रिकॉर्ड सेट पर काम करती है।
aliases:
  - टेबल मॉड्यूल
  - Table Module
tags:
  - poeaa
  - domain-logic
  - record-set
  - persistence
related:
  - ट्रांज़ैक्शन-स्क्रिप्ट
  - डोमेन-मॉडल
  - रिकॉर्ड-सेट
  - टेबल-डेटा-गेटवे
  - सर्विस-लेयर
  - रो-डेटा-गेटवे
---
# टेबल मॉड्यूल

## सारांश

एक table module एक अकेली क्लास है जो एक [database table](https://en.wikipedia.org/wiki/Table_%28database%29) (या view) की सभी पंक्तियों का बिज़नेस लॉजिक रखती है। हर इनवॉइस के लिए एक `Invoice` ऑब्जेक्ट के बजाय, आपके पास इनवॉइस पंक्तियों के एक [रिकॉर्ड सेट](../रिकॉर्ड-सेट/) को लपेटने वाला एक `InvoiceModule` इंस्टेंस है, और उसकी मेथड एक पंक्ति आइडेंटिफ़ायर लेती हैं: `module.amountDue(invoiceId)`। यह आपको प्रक्रियाओं के ढेर से अधिक संरचना देता है जबकि डेटा का टेबल आकार बनाए रखता है, जो इसे रिकॉर्ड सेट के आसपास बने प्लेटफ़ॉर्म के लिए एक स्वाभाविक फ़िट बनाता है।

## उद्देश्य

डोमेन लॉजिक को टेबल के अनुसार व्यवस्थित करें, ताकि हर टेबल के नियम एक जगह रहें, जबकि डेटा को उस टेबल रूप में रखें जिसे डेटाबेस, डेटा एक्सेस परत, और डेटा-बाउंड UI कंपोनेंट पहले से समझते हैं।

## समस्या

आप एक ऐसे प्लेटफ़ॉर्म पर बना एक accounts receivable एप्लिकेशन बनाए रखते हैं जहाँ डेटा एक्सेस लाइब्रेरी पंक्तियों की टेबल लौटाती है (एक इन-मेमोरी `DataTable`, एक result set, या एक dataframe)। स्क्रीन सीधे उन टेबल से बँधी हैं: खुले इनवॉइस का एक ग्रिड, एक ग्राहक दिखाने वाला एक फ़ॉर्म। बिज़नेस लॉजिक मामूली लेकिन वास्तविक है। एक इनवॉइस की देय राशि उसका कुल माइनस भुगतान है। एक इनवॉइस अतिदेय है जब नियत तिथि बीत गई हो और कुछ अभी भी बकाया हो। विलंब शुल्क ग्राहक की भुगतान शर्तों पर निर्भर करते हैं। भुगतान सबसे पुराने इनवॉइस पहले पर लागू होते हैं।

मूल कोड ने यह लॉजिक transaction scripts और UI इवेंट हैंडलर में रखा। “देय राशि” चार जगहों पर गणित होती है: इनवॉइस ग्रिड, dunning पत्र जॉब, ग्राहक विवरण, और भुगतान स्क्रीन। उनमें से एक क्रेडिट नोट घटाना भूल गई।

एक पूरे [डोमेन मॉडल](../डोमेन-मॉडल/) का मतलब हर पंक्ति को ऑब्जेक्ट में और वापस मैप करना होगा, एक ऐसे प्लेटफ़ॉर्म से लड़ते हुए जिसकी टूलिंग (ग्रिड, रिपोर्ट, डेटा बाइंडिंग) सभी टेबल की अपेक्षा करती है। आप रिकॉर्ड सेट छोड़े बिना हर अवधारणा के लिए एक घर चाहते हैं।

## संदर्भ और प्रभावी कारक

- **प्लेटफ़ॉर्म टेबल बोलता है।** डेटा एक्सेस रिकॉर्ड सेट लौटाता है, और UI और रिपोर्टिंग टूल उनसे सीधे बँधते हैं।
- **लॉजिक एक घर का हक़दार है।** इनवॉइस के नियम एक जगह रहने चाहिए, इवेंट हैंडलर और स्क्रिप्ट में नहीं।
- **set ऑपरेशन आम हैं।** कई ऑपरेशन कई पंक्तियों में काम करते हैं: कुल बकाया, सबसे पुराने इनवॉइस पर एक भुगतान लागू करना, अतिदेय अकाउंट सूचीबद्ध करना।
- **ऑब्जेक्ट पहचान की ज़रूरत नहीं।** पंक्तियाँ keys से पहचानी जाती हैं, और हर पंक्ति को उसके अपने ऑब्जेक्ट में लपेटने से कुछ नहीं मिलता।
- **जटिलता मध्यम है।** नियम हैं, लेकिन इतने परस्पर क्रिया करने वाले नहीं कि आपको polymorphism, इनहेरिटेंस, या सूक्ष्म ऑब्जेक्ट चाहिए।
- **ऑब्जेक्ट एक-दूसरे को सीधे रेफ़र नहीं कर सकते।** क्रॉस-पंक्ति और क्रॉस-टेबल लॉजिक को keys से होकर जाना होगा, जो सीमित करता है कि पैटर्न कितना स्केल होता है।

## समाधान

बिज़नेस लॉजिक के लिए मायने रखने वाली हर टेबल के लिए एक क्लास बनाएँ। इसे एक रिकॉर्ड सेट के साथ बनाएँ जिसमें वे पंक्तियाँ हों जिन पर इसे काम करना चाहिए (अक्सर एक [टेबल डेटा गेटवे](../टेबल-डेटा-गेटवे/) द्वारा लोड)। एक अकेली पंक्ति से संबंधित हर मेथड उस पंक्ति की key लेती है। कई पंक्तियों से संबंधित मेथड पूरे सेट पर काम करती हैं। बदलाव रिकॉर्ड सेट में किए जाते हैं, जिन्हें गेटवे फिर वापस लिखता है।

प्रतिभागी ये हैं:

- **Table module**: हर टेबल के लिए एक क्लास, जैसे `InvoiceModule` या `CustomerModule`। इसकी अपनी कोई पहचान नहीं; हर रिकॉर्ड सेट के लिए एक इंस्टेंस है, हर पंक्ति के लिए एक नहीं।
- **रिकॉर्ड सेट**: वह इन-मेमोरी टेबल डेटा जिसे मॉड्यूल लपेटता है, आमतौर पर वही संरचना जो डेटाबेस क्वेरी ने पैदा की।
- **Table data gateway**: SQL के साथ रिकॉर्ड सेट लोड और सहेजता है। मॉड्यूल स्वयं SQL से मुक्त रहता है।
- **कॉलर**: एक [सर्विस लेयर](../सर्विस-लेयर/) ऑपरेशन, एक transaction script, या एक प्रस्तुति परत जो मॉड्यूल से उत्तर और बदलाव माँगती है।

[ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/) की तुलना में, table module लॉजिक को क्रिया (भुगतान लागू करो) के बजाय संज्ञा (इनवॉइस) के अनुसार व्यवस्थित करता है। [डोमेन मॉडल](../डोमेन-मॉडल/) की तुलना में, इसमें हर पंक्ति के बजाय हर टेबल के लिए एक इंस्टेंस है, इसलिए आप हर-पंक्ति polymorphism या समृद्ध ऑब्जेक्ट ग्राफ़ का उपयोग नहीं कर सकते।

## संरचना

```mermaid
flowchart LR
    S[Service or screen] --> IM[InvoiceModule]
    S --> CM[CustomerModule]
    IM --> RS1[(Invoice record set)]
    CM --> RS2[(Customer record set)]
    G[InvoiceGateway] -->|loads, saves| RS1
    G2[CustomerGateway] -->|loads, saves| RS2
    G --> DB[(Database)]
    G2 --> DB
    UI[Data-bound grid] --> RS1
```

एक सर्विस गेटवे के ज़रिए रिकॉर्ड सेट लोड करती है और हर एक को उसके मॉड्यूल को सौंपती है। मॉड्यूल प्रश्नों का उत्तर देते हैं और key से पंक्तियाँ संशोधित करते हैं। एक डेटा-बाउंड ग्रिड वही रिकॉर्ड सेट दिखा सकता है जिसे मॉड्यूल ने अभी अपडेट किया, जो रिकॉर्ड-सेट प्लेटफ़ॉर्म पर पैटर्न की मुख्य सुविधा है। जब काम पूरा हो जाता है, तो गेटवे बदली पंक्तियों को persist करता है।

## उदाहरण

TypeScript में कोई अंतर्निहित `DataTable` नहीं है, इसलिए उदाहरण एक छोटी रिकॉर्ड सेट क्लास का उपयोग करता है। एक वास्तविक कोडबेस में रिकॉर्ड सेट आपके ड्राइवर, एक dataframe लाइब्रेरी, या एक जनरेट किए गए टाइप से आ सकता है।

```typescript
// A minimal record set: rows plus key lookup and change tracking.
export class RecordSet<Row extends { id: string }> {
  private readonly byId: Map<string, Row>;
  private readonly dirty = new Set<string>();

  constructor(readonly rows: Row[]) {
    this.byId = new Map(rows.map((r) => [r.id, r]));
  }
  get(id: string): Row {
    const row = this.byId.get(id);
    if (!row) throw new Error(`No row with id ${id}`);
    return row;
  }
  update(id: string, changes: Partial<Omit<Row, "id">>): void {
    Object.assign(this.get(id), changes);
    this.dirty.add(id);
  }
  changedRows(): Row[] {
    return [...this.dirty].map((id) => this.get(id));
  }
}

export interface InvoiceRow {
  id: string;
  customer_id: string;
  issued_on: Date;
  due_on: Date;
  total_cents: number;
  paid_cents: number;
  credited_cents: number;
  status: "open" | "paid" | "void";
}

export class InvoiceModule {
  constructor(private readonly invoices: RecordSet<InvoiceRow>) {}

  amountDue(invoiceId: string): number {
    const row = this.invoices.get(invoiceId);
    if (row.status === "void") return 0;
    return Math.max(0, row.total_cents - row.paid_cents - row.credited_cents);
  }

  isOverdue(invoiceId: string, today: Date): boolean {
    return this.invoices.get(invoiceId).due_on < today && this.amountDue(invoiceId) > 0;
  }

  outstandingFor(customerId: string): number {
    return this.invoices.rows
      .filter((r) => r.customer_id === customerId)
      .reduce((sum, r) => sum + this.amountDue(r.id), 0);
  }

  overdueInvoiceIds(today: Date): string[] {
    return this.invoices.rows.filter((r) => this.isOverdue(r.id, today)).map((r) => r.id);
  }

  /** Apply a payment to the customer's oldest open invoices first. Returns any unapplied remainder. */
  applyPayment(customerId: string, amountCents: number): number {
    let remaining = amountCents;
    const open = this.invoices.rows
      .filter((r) => r.customer_id === customerId && this.amountDue(r.id) > 0)
      .sort((a, b) => a.issued_on.getTime() - b.issued_on.getTime());

    for (const row of open) {
      if (remaining === 0) break;
      const applied = Math.min(remaining, this.amountDue(row.id));
      const paid = row.paid_cents + applied;
      remaining -= applied;
      this.invoices.update(row.id, {
        paid_cents: paid,
        status: paid + row.credited_cents >= row.total_cents ? "paid" : "open",
      });
    }
    return remaining;
  }
}
```

एक सर्विस ऑपरेशन एक गेटवे के ज़रिए रिकॉर्ड सेट लोड करता है, मॉड्यूल को काम करने देता है, और बदली पंक्तियों को एक ट्रांज़ैक्शन में सहेजता है:

```typescript
interface Tx {}
interface Database { transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T> }
interface InvoiceGateway {
  findOpenByCustomer(tx: Tx, customerId: string): Promise<InvoiceRow[]>;
  updatePayments(tx: Tx, rows: InvoiceRow[]): Promise<void>;
}
interface CreditGateway {
  insert(tx: Tx, customerId: string, amountCents: number): Promise<void>;
}

export async function receivePayment(
  db: Database,
  gateways: { invoices: InvoiceGateway; credits: CreditGateway },
  customerId: string,
  amountCents: number,
): Promise<{ unappliedCents: number }> {
  return db.transaction(async (tx) => {
    const rows = new RecordSet(await gateways.invoices.findOpenByCustomer(tx, customerId));
    const module = new InvoiceModule(rows);

    const unapplied = module.applyPayment(customerId, amountCents);
    await gateways.invoices.updatePayments(tx, rows.changedRows());
    if (unapplied > 0) await gateways.credits.insert(tx, customerId, unapplied);

    return { unappliedCents: unapplied };
  });
}
```

देय राशि का नियम अब एक बार मौजूद है, `InvoiceModule.amountDue` में, और विवरण जॉब, dunning जॉब, और भुगतान स्क्रीन सभी उसे फिर से गणित करने के बजाय मॉड्यूल से पूछते हैं। मॉड्यूल को unit test करना भी आसान है: एक शाब्दिक ऐरे से एक `RecordSet` बनाएँ और उसकी मेथड कॉल करें। मॉड्यूल जो नहीं कर सकता वह एक अलग इनवॉइस को उसका अपना व्यवहार देना है। अगर थोक इनवॉइस और खुदरा इनवॉइस को अलग विलंब-शुल्क नियम चाहिए, तो आप मॉड्यूल के अंदर एक type कॉलम पर स्विच करते पहुँचेंगे, जो संकेत है कि एक [डोमेन मॉडल](../डोमेन-मॉडल/) बेहतर सेवा देगा।

## कब उपयोग करें

- आपका प्लेटफ़ॉर्म और टूल रिकॉर्ड सेट के आसपास बने हैं: .NET `DataSet` और `DataTable`, डेटा-बाउंड ग्रिड और रिपोर्ट, या dataframe-केंद्रित कोड।
- बिज़नेस लॉजिक मध्यम है: कुछ स्क्रिप्ट साफ़ रूप से जितना रख सकती हैं उससे अधिक, एक समृद्ध ऑब्जेक्ट मॉडल को जितना चाहिए उससे कम।
- अधिकांश लॉजिक एक टेबल की कई पंक्तियों पर एक साथ काम करता है (कुल, आवंटन, बैच स्थिति बदलाव)।
- आप हर पंक्ति को एक ऑब्जेक्ट में मैप करने की लागत के बिना हर टेबल के नियम एक क्लास में चाहते हैं।
- स्क्रीन सीधे टेबल डेटा से बँधती हैं और आप चाहते हैं कि वही डेटा बिना बदले बिज़नेस लॉजिक से बहे।

## कब उपयोग न करें

- डोमेन को हर-पंक्ति polymorphism, इनहेरिटेंस, या ऑब्जेक्ट के बीच समृद्ध संबंध चाहिए। एक [डोमेन मॉडल](../डोमेन-मॉडल/) उपयोग करें।
- लॉजिक इतना पतला है कि हर ऑपरेशन के लिए एक प्रक्रिया स्पष्ट है; [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/) उपयोग करें।
- आपकी भाषा और लाइब्रेरी एक सुविधाजनक रिकॉर्ड सेट एब्स्ट्रैक्शन नहीं देतीं, और आपको केवल इस पैटर्न के लिए एक बनाना और बनाए रखना होगा।
- नियम जटिल तरीकों से कई टेबल में फैलते हैं, इतना कि हर मेथड को एक प्रश्न का उत्तर देने के लिए तीन मॉड्यूल और मुट्ठी भर foreign keys चाहिए।
- रिकॉर्ड सेट बहुत बड़े होंगे, इसलिए एक पूरी टेबल की पंक्तियाँ मेमोरी में लोड करना अव्यावहारिक है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर टेबल के नियमों के लिए एक घर, स्क्रिप्ट में पाया जाने वाला दोहराव हटाते हुए | कोई हर-पंक्ति पहचान नहीं, इसलिए कोई हर-पंक्ति polymorphism या ऑब्जेक्ट ग्राफ़ नहीं |
| रिकॉर्ड सेट, डेटा बाइंडिंग, और रिपोर्टिंग टूल के साथ काम करता है | क्रॉस-टेबल लॉजिक के लिए मॉड्यूल के बीच keys पास करनी होती हैं |
| कई पंक्तियों में set-आधारित ऑपरेशन के लिए स्वाभाविक फ़िट | प्रकार-विशिष्ट व्यवहार कॉलम पर शर्तों में बदल जाता है |
| थोड़ा मैपिंग कोड: डेटा टेबल रूप में रहता है | लॉजिक को टेबल संरचना से जोड़ता है; स्कीमा बदलाव मॉड्यूल में फैलते हैं |
| इन-मेमोरी रिकॉर्ड सेट से टेस्ट करना आसान | आज .NET और डेटा-केंद्रित वातावरण के बाहर कम परिचित |

केंद्रीय तनाव संरचना और डेटा के आकार के बीच है। Table Module वह संरचना जोड़ता है जो Transaction Script में नहीं, नियमों को टेबल के अनुसार व्यवस्थित करते हुए, लेकिन यह जानबूझकर डेटा को टेबल में रखता है, इसलिए यह वह सूक्ष्म व्यवहार व्यक्त नहीं कर सकता जो एक Domain Model कर सकता है। Fowler इसे मध्य विकल्प के रूप में रखते हैं: इसे तब चुनें जब आपका वातावरण रिकॉर्ड सेट के साथ काम करने को पुरस्कृत करे और लॉजिक न तुच्छ हो न गहराई से जटिल। जब आप पाते हैं कि आप कई मेथड में `if (row.kind === ...)` लिख रहे हैं, तो डेटा ऑब्जेक्ट बनना चाहता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **इंस्टेंस या स्थैतिक।** Fowler table modules को एक रिकॉर्ड सेट लपेटने वाले इंस्टेंस के रूप में वर्णित करते हैं, और एक स्थैतिक रूप भी नोट करते हैं जहाँ मेथड रिकॉर्ड सेट को एक पैरामीटर के रूप में लेती हैं। इंस्टेंस टेस्ट करने में आसान हैं और कैश किए गए लुकअप जैसी स्टेट ले जाते हैं।
- **keys पास करें, पंक्तियाँ नहीं।** एक पंक्ति से संबंधित मेथड उसकी key लेती हैं, जो कॉलरों को मॉड्यूल की पीठ पीछे पंक्तियाँ बदलने से रोकता है।
- **गेटवे को SQL का मालिक होने दें।** रिकॉर्ड सेट लौटाने वाला एक [टेबल डेटा गेटवे](../टेबल-डेटा-गेटवे/) इस पैटर्न के साथ स्वाभाविक रूप से जुड़ता है; मॉड्यूल कभी क्वेरी नहीं बनाता।
- **रिकॉर्ड सेट सीमित करें।** केवल वे पंक्तियाँ लोड करें जो एक ऑपरेशन को चाहिए (एक ग्राहक के खुले इनवॉइस), पूरी टेबल नहीं।
- **views और क्वेरी भी ठीक हैं।** एक table module एक join या एक डेटाबेस view के परिणाम को लपेट सकता है, केवल एक भौतिक टेबल को नहीं।
- **बदलाव ट्रैक करें।** केवल संशोधित पंक्तियाँ वापस लिखें। कई रिकॉर्ड सेट लाइब्रेरी आपके लिए पंक्ति स्टेट ट्रैक करती हैं; उदाहरण विचार को हाथ से दिखाता है।

## ज्ञात उपयोग

- Microsoft के ADO.NET `DataSet` और `DataTable` इस शैली के आसपास डिज़ाइन किए गए थे, और Fowler की PoEAA इसे दर्शाने के लिए .NET का उपयोग करती है।
- Visual Basic, Delphi, और Windows Forms से बने डेटा-बाउंड डेस्कटॉप एप्लिकेशन आमतौर पर रिकॉर्ड सेट पर टेबल के अनुसार लॉजिक व्यवस्थित करते थे।
- dataframes (उदाहरण के लिए pandas) पर बना डेटा-केंद्रित कोड अक्सर हर टेबल-जैसे frame के लिए एक मॉड्यूल के साथ समाप्त होता है, वही विचार लागू करते हुए।

## संबंधित पैटर्न

- [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/): लॉजिक को टेबल के बजाय ऑपरेशन के अनुसार व्यवस्थित करता है; सरल और कम संरचित।
- [डोमेन मॉडल](../डोमेन-मॉडल/): लॉजिक को ऑब्जेक्ट के अनुसार व्यवस्थित करता है, हर पंक्ति या अवधारणा के लिए एक; समृद्ध और अधिक महँगा।
- [रिकॉर्ड सेट](../रिकॉर्ड-सेट/): वह इन-मेमोरी टेबल डेटा जिस पर एक table module काम करता है।
- [टेबल डेटा गेटवे](../टेबल-डेटा-गेटवे/): सामान्य डेटा स्रोत, एक टेबल के लिए रिकॉर्ड सेट लोड और सहेजता है।
- [रो डेटा गेटवे](../रो-डेटा-गेटवे/): हर पंक्ति के लिए एक ऑब्जेक्ट; यहाँ ख़राब फ़िट क्योंकि मॉड्यूल पूरा सेट चाहता है।
- [सर्विस लेयर](../सर्विस-लेयर/): कई मॉड्यूल का समन्वय करती है और ट्रांज़ैक्शन सीमा परिभाषित करती है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, अध्याय 2 और 9। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Table Module”, PoEAA कैटलॉग। <https://martinfowler.com/eaaCatalog/tableModule.html>
- Martin Fowler, “Record Set”, PoEAA कैटलॉग। <https://martinfowler.com/eaaCatalog/recordSet.html>
- Microsoft, “ADO.NET DataSets”, .NET Framework दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/dotnet/framework/data/adonet/ado-net-datasets>
- Microsoft, “DataTable Class”, .NET API संदर्भ। <https://learn.microsoft.com/en-us/dotnet/api/system.data.datatable>
- Dino Esposito और Andrea Saltarello, *Microsoft .NET: Architecting Applications for the Enterprise*, दूसरा संस्करण, Microsoft Press, 2014।
- Wikipedia, “Table (database)”। <https://en.wikipedia.org/wiki/Table_(database)>
