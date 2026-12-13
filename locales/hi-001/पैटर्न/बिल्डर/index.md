---
title: बिल्डर
slug: बिल्डर
category: object-oriented-design
kind: pattern
summary: किसी जटिल ऑब्जेक्ट के चरण-दर-चरण निर्माण को उसके अंतिम रूप से अलग करें, ताकि वही चरण मान्य, अक्सर अपरिवर्तनीय, परिणाम दे सकें।
aliases:
  - बिल्डर
  - Builder
tags:
  - gof
  - creational
  - immutability
  - fluent-api
related:
  - एब्स्ट्रैक्ट-फ़ैक्टरी
  - फ़ैक्टरी-मेथड
  - फ़्लुएंट-इंटरफ़ेस
  - अपरिवर्तनीय-ऑब्जेक्ट
  - कंपोज़िट
  - पैरामीटर-ऑब्जेक्ट-लाएँ
  - लंबी-पैरामीटर-सूची
  - टाइपस्टेट
---
# बिल्डर

## सारांश

बिल्डर किसी जटिल ऑब्जेक्ट के निर्माण को एक अलग ऑब्जेक्ट में ले जाता है, जो हिस्सों को एक-एक चरण में इकट्ठा करता है और अंत में परिणाम बनाता है। कॉलर केवल वही सेट करते हैं जिसकी उन्हें ज़रूरत है, पठनीय क्रम में, और बिल्डर परिणाम सौंपने से पहले जाँचता है कि पूरा ऑब्जेक्ट मान्य है। वही निर्माण चरण अलग-अलग बिल्डरों को चलाकर एक ही चीज़ के अलग-अलग रूप भी बना सकते हैं।

## उद्देश्य

किसी जटिल ऑब्जेक्ट के निर्माण को उसके रूप (representation) से अलग करना, ताकि वही निर्माण प्रक्रिया अलग-अलग रूप बना सके। यह [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) पुस्तक के शब्द हैं। रोज़मर्रा के कोड में एक दूसरा उद्देश्य भी उतना ही आम हो गया है: कई वैकल्पिक हिस्सों वाला ऑब्जेक्ट बनाना, ऐसे कंस्ट्रक्टर के बिना जिसे कोई पढ़ न सके, और आधा-बना ऑब्जेक्ट उजागर किए बिना।

## समस्या

आप किसी सब्सक्रिप्शन व्यवसाय के लिए इनवॉइसिंग मॉड्यूल लिख रहे हैं। एक इनवॉइस में एक ग्राहक, एक मुद्रा, जारी करने की तारीख, भुगतान शर्तों से निकली देय तारीख, एक या अधिक लाइन आइटम, वैकल्पिक छूट, एक वैकल्पिक परचेज़ ऑर्डर नंबर, टैक्स सेटिंग और नोट होते हैं। कुछ फ़ील्ड दूसरों पर निर्भर हैं: देय तारीख जारी करने की तारीख और शर्तों से आती है, छूट उप-योग से अधिक नहीं हो सकती, और हर लाइन को इनवॉइस की मुद्रा का ही उपयोग करना चाहिए।

पहला प्रयास एक कंस्ट्रक्टर है:

```typescript
const invoice = new Invoice("cus_88", "USD", new Date(), 30, lines, undefined, 0.0725, undefined, "Thanks!", true);
```

क्लास खोले बिना कोई नहीं बता सकता कि `30`, `0.0725` या `true` का क्या अर्थ है। दो संख्याओं की अदला-बदली भी ठीक से कंपाइल हो जाती है। एक फ़ील्ड जोड़ने का मतलब है हर कॉल साइट को छूना। यह [लंबी पैरामीटर सूची](../लंबी-पैरामीटर-सूची/) स्मेल है, और पुराने Java कोड में इसका सामान्य उपाय, “टेलिस्कोपिंग कंस्ट्रक्टर” (अधिक से अधिक पैरामीटर वाले ओवरलोड की एक श्रृंखला), इसे केवल छिपाता है।

दूसरा प्रयास सब कुछ परिवर्तनशील बना देता है और सेटर का उपयोग करता है। अब एक इनवॉइस बिना किसी लाइन के, जारी करने की तारीख से पहले की देय तारीख के साथ, या लाइनें जोड़ने के बाद बदलने वाली मुद्रा के साथ मौजूद हो सकता है। हर उपभोक्ता को फिर से वैधता जाँचनी पड़ती है, और अगर कोई एक सेटर भूल जाए तो आधा कॉन्फ़िगर किया हुआ इनवॉइस PDF रेंडरर तक पहुँच सकता है।

फिर फ़ाइनेंस टीम वही इनवॉइस डेटा एक PDF के रूप में, एक सरकारी पोर्टल के लिए ई-इनवॉइसिंग XML दस्तावेज़ के रूप में, और एक सादे टेक्स्ट ईमेल सारांश के रूप में माँगती है। इनवॉइस पर चलकर हेडर, लाइनें और योग निकालने वाला कोड हर बार एक जैसा है; केवल आउटपुट फ़ॉर्मेट अलग है।

## संदर्भ और प्रभावी कारक

- **कई हिस्से, जिनमें से अधिकांश वैकल्पिक।** एक दर्जन स्थितीय आर्गुमेंट वाला कंस्ट्रक्टर अपठनीय और नाज़ुक होता है।
- **तैयार ऑब्जेक्ट मान्य और बेहतर हो तो अपरिवर्तनीय होना चाहिए।** आप चाहते हैं कि इनवेरिएंट एक बार, निर्माण के समय जाँचे जाएँ, हर उपयोग पर नहीं।
- **निर्माण का एक क्रम या नियम होते हैं।** कुछ हिस्से दूसरों पर निर्भर होते हैं, और कुछ संयोजन अवैध होते हैं।
- **वही जोड़ने वाले चरण अलग-अलग आउटपुट को लक्ष्य बना सकते हैं।** एक दस्तावेज़, एक ईमेल और एक डेटा फ़ाइल, सभी डेटा पर एक ही यात्रा से बनाए जा सकते हैं।
- **कॉल साइट पर पठनीयता मायने रखती है।** निर्माण कोड जितनी बार लिखा जाता है उससे कहीं अधिक बार पढ़ा जाता है, अक्सर टेस्ट में।
- **अतिरिक्त टाइप की कुछ लागत होती है।** एक बिल्डर उस क्लास के सतही क्षेत्र को दोगुना कर देता है जिसे वह बनाता है।

## समाधान

एक बिल्डर ऑब्जेक्ट बनाएँ जो नामित मेथड के ज़रिए हिस्से जमा करता है और एक अंतिम `build()` (या `getResult()`) मेथड उपलब्ध कराता है। `build()` जमा की गई स्टेट को सत्यापित करता है और तैयार प्रोडक्ट लौटाता है, आमतौर पर एक [अपरिवर्तनीय ऑब्जेक्ट](https://en.wikipedia.org/wiki/Immutable_object)। तब प्रोडक्ट का कंस्ट्रक्टर प्राइवेट हो सकता है या पहले से सत्यापित एक रिकॉर्ड ले सकता है।

GoF के प्रतिभागी हैं:

- **बिल्डर**: वह इंटरफ़ेस जो निर्माण चरणों को घोषित करता है, जैसे `addHeader`, `addLine`, `addTotals`।
- **कंक्रीट बिल्डर**: एक रूप के लिए चरणों को लागू करते हैं और परिणाम उपलब्ध कराते हैं, जैसे `TextStatementBuilder` और `HtmlStatementBuilder`।
- **डायरेक्टर**: वैकल्पिक; चरणों का क्रम जानता है और किसी भी बिल्डर को उनसे होकर चलाता है।
- **प्रोडक्ट**: वह ऑब्जेक्ट जो बनाया जा रहा है।

अधिक आम आधुनिक रूप, जिसे Joshua Bloch की *Effective Java* ने लोकप्रिय बनाया, डायरेक्टर और बिल्डर इंटरफ़ेस को छोड़ देता है। हर प्रोडक्ट के लिए एक बिल्डर होता है, उसके मेथड `this` लौटाते हैं ताकि कॉल एक [फ़्लुएंट इंटरफ़ेस](../फ़्लुएंट-इंटरफ़ेस/) में जुड़ सकें, और `build()` वह एकमात्र द्वार है जहाँ सत्यापन होता है। दोनों रूप एक मूल विचार साझा करते हैं: निर्माण अपने आप में एक ज़िम्मेदारी है, प्रोडक्ट से अलग।

## संरचना

```mermaid
classDiagram
    class StatementDirector {
        +render(invoice, builder)
    }
    class StatementBuilder {
        <<interface>>
        +header(invoice)
        +line(item)
        +totals(invoice)
        +result() string
    }
    class TextStatementBuilder
    class HtmlStatementBuilder
    class InvoiceBuilder {
        +forCustomer(id) InvoiceBuilder
        +addLine(line) InvoiceBuilder
        +dueInDays(n) InvoiceBuilder
        +build() Invoice
    }
    class Invoice {
        <<immutable>>
    }
    StatementDirector --> StatementBuilder : drives
    StatementBuilder <|.. TextStatementBuilder
    StatementBuilder <|.. HtmlStatementBuilder
    InvoiceBuilder ..> Invoice : creates
```

आरेख दोनों रूप दिखाता है। दाईं ओर, `InvoiceBuilder` हिस्से जमा करता है और केवल `build()` सफल होने पर एक अपरिवर्तनीय `Invoice` बनाता है। बाईं ओर, डायरेक्टर एक स्टेटमेंट का क्रम (हेडर, हर लाइन, योग) जानता है और उसे जो भी `StatementBuilder` दिया जाए उसे चलाता है; हर कंक्रीट बिल्डर उन्हीं चरणों को एक अलग रूप में बदल देता है।

## उदाहरण

पहले फ़्लुएंट रूप। प्रोडक्ट एक फ़्रोज़न वैल्यू है जिसका कंस्ट्रक्टर प्राइवेट है, इसलिए उसे पाने का एकमात्र तरीका बिल्डर है।

```typescript
type Currency = "USD" | "EUR" | "GBP";

interface InvoiceLine { readonly sku: string; readonly description: string; readonly quantity: number; readonly unitPriceCents: number }

class Invoice {
  private constructor(
    readonly customerId: string,
    readonly currency: Currency,
    readonly issuedOn: Date,
    readonly dueOn: Date,
    readonly lines: readonly InvoiceLine[],
    readonly discountCents: number,
    readonly taxRate: number,
    readonly purchaseOrder: string | undefined,
  ) {
    Object.freeze(this);
  }

  get subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
  get totalCents(): number {
    const taxable = this.subtotalCents - this.discountCents;
    return taxable + Math.round(taxable * this.taxRate);
  }

  static builder(customerId: string, currency: Currency): InvoiceBuilder {
    return new InvoiceBuilder(customerId, currency);
  }

  /** @internal Only InvoiceBuilder calls this. */
  static fromBuilder(b: Omit<Invoice, "subtotalCents" | "totalCents">): Invoice {
    return new Invoice(b.customerId, b.currency, b.issuedOn, b.dueOn, b.lines, b.discountCents, b.taxRate, b.purchaseOrder);
  }
}

class InvoiceBuilder {
  private issuedOn = new Date();
  private termsDays = 30;
  private readonly lines: InvoiceLine[] = [];
  private discountCents = 0;
  private taxRate = 0;
  private purchaseOrder: string | undefined;

  constructor(private readonly customerId: string, private readonly currency: Currency) {}

  issuedAt(date: Date): this { this.issuedOn = date; return this; }
  dueInDays(days: number): this { this.termsDays = days; return this; }
  withTaxRate(rate: number): this { this.taxRate = rate; return this; }
  withPurchaseOrder(po: string): this { this.purchaseOrder = po; return this; }
  withDiscount(cents: number): this { this.discountCents = cents; return this; }

  addLine(sku: string, description: string, quantity: number, unitPriceCents: number): this {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new RangeError(`Invalid quantity for ${sku}: ${quantity}`);
    this.lines.push(Object.freeze({ sku, description, quantity, unitPriceCents }));
    return this;
  }

  build(): Invoice {
    if (this.lines.length === 0) throw new Error("An invoice needs at least one line");
    const subtotal = this.lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
    if (this.discountCents < 0 || this.discountCents > subtotal) throw new RangeError("Discount must be between 0 and the subtotal");
    if (this.taxRate < 0 || this.taxRate > 0.5) throw new RangeError(`Implausible tax rate: ${this.taxRate}`);

    const dueOn = new Date(this.issuedOn);
    dueOn.setUTCDate(dueOn.getUTCDate() + this.termsDays);

    return Invoice.fromBuilder({
      customerId: this.customerId,
      currency: this.currency,
      issuedOn: new Date(this.issuedOn),
      dueOn,
      lines: [...this.lines],
      discountCents: this.discountCents,
      taxRate: this.taxRate,
      purchaseOrder: this.purchaseOrder,
    });
  }
}
```

कॉल साइट इनवॉइस के वर्णन की तरह पढ़ी जाती है, और हर आर्गुमेंट पर उस मेथड का लेबल लगा है जिससे वह गुज़रता है:

```typescript
const invoice = Invoice.builder("cus_88", "USD")
  .issuedAt(new Date("2026-03-01T00:00:00Z"))
  .dueInDays(15)
  .addLine("PLAN-PRO", "Pro plan, March", 1, 4_900)
  .addLine("SEAT", "Additional seats", 3, 1_200)
  .withDiscount(500)
  .withTaxRate(0.08)
  .withPurchaseOrder("PO-7731")
  .build();

console.log(invoice.dueOn.toISOString().slice(0, 10), invoice.totalCents); // 2026-03-16 8640
```

सबसे अधिक लाभ टेस्ट कोड को होता है। समझदार डिफ़ॉल्ट वाला एक टेस्ट-डेटा बिल्डर हर टेस्ट को केवल वही बताने देता है जिसकी उसे परवाह है: `anInvoice().withDiscount(10_000).build()` “एक इनवॉइस जिसकी छूट बहुत बड़ी है” की तरह पढ़ा जाता है और एक स्पष्ट संदेश के साथ `build()` में विफल होता है।

अब GoF रूप, “अलग-अलग रूपों” की आवश्यकता के लिए। चरणों का क्रम डायरेक्टर के पास है; हर बिल्डर के पास एक फ़ॉर्मेट है।

```typescript
interface StatementBuilder {
  header(invoice: Invoice): void;
  line(line: InvoiceLine, currency: Currency): void;
  totals(invoice: Invoice): void;
  result(): string;
}

const money = (cents: number, currency: Currency) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);

class TextStatementBuilder implements StatementBuilder {
  private readonly out: string[] = [];
  header(inv: Invoice) { this.out.push(`Invoice for ${inv.customerId}, due ${inv.dueOn.toDateString()}`); }
  line(l: InvoiceLine, c: Currency) { this.out.push(`  ${l.quantity} x ${l.description.padEnd(24)} ${money(l.quantity * l.unitPriceCents, c)}`); }
  totals(inv: Invoice) { this.out.push(`Total: ${money(inv.totalCents, inv.currency)}`); }
  result() { return this.out.join("\n"); }
}

class HtmlStatementBuilder implements StatementBuilder {
  private readonly rows: string[] = [];
  private head = "";
  private foot = "";
  private static esc(s: string) { return s.replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`); }
  header(inv: Invoice) { this.head = `<h1>Invoice for ${HtmlStatementBuilder.esc(inv.customerId)}</h1>`; }
  line(l: InvoiceLine, c: Currency) {
    this.rows.push(`<tr><td>${l.quantity}</td><td>${HtmlStatementBuilder.esc(l.description)}</td><td>${money(l.quantity * l.unitPriceCents, c)}</td></tr>`);
  }
  totals(inv: Invoice) { this.foot = `<p><strong>Total: ${money(inv.totalCents, inv.currency)}</strong></p>`; }
  result() { return `${this.head}<table>${this.rows.join("")}</table>${this.foot}`; }
}

function renderStatement(invoice: Invoice, builder: StatementBuilder): string {
  builder.header(invoice);
  for (const l of invoice.lines) builder.line(l, invoice.currency);
  builder.totals(invoice);
  return builder.result();
}

const emailBody = renderStatement(invoice, new TextStatementBuilder());
const portalHtml = renderStatement(invoice, new HtmlStatementBuilder());
```

ई-इनवॉइसिंग XML फ़ॉर्मेट जोड़ने का मतलब है एक नया बिल्डर। इनवॉइस पर यात्रा, जो वास्तविक सिस्टम में टैक्स, छूट और भुगतान निर्देशों के खंडों के साथ बढ़ती जाती है, एक ही जगह रहती है।

## कब उपयोग करें

- किसी ऑब्जेक्ट में कई वैकल्पिक फ़ील्ड हैं, या एक ही टाइप के कई फ़ील्ड हैं जिनकी गलती से अदला-बदली होना आसान है।
- तैयार ऑब्जेक्ट अपरिवर्तनीय होना चाहिए, और आप उसके अस्तित्व में आने से पहले क्रॉस-फ़ील्ड नियमों को एक बार सत्यापित करना चाहते हैं।
- निर्माण चरणों में होता है, संभवतः कई फ़ंक्शनों में फैला हुआ या पार्स किए गए इनपुट से संचालित, और आधा-बना ऑब्जेक्ट बाहर नहीं निकलना चाहिए।
- एक ही जोड़ने की प्रक्रिया को कई रूप बनाने हैं (टेक्स्ट, HTML, XML, एक सिंटैक्स ट्री, एक SQL स्ट्रिंग)।
- आप कई डिफ़ॉल्ट वाले टेस्ट फ़िक्स्चर बनाते हैं और चाहते हैं कि हर टेस्ट केवल वही ओवरराइड करे जिसके बारे में वह है।
- आप एक ट्री बना रहे हैं, जैसे मेनू आइटम का एक [कंपोज़िट](../कंपोज़िट/) या एक क्वेरी, जहाँ नेस्टेड बिल्डर कॉल संरचना को प्रतिबिंबित करते हैं।

## कब उपयोग न करें

- ऑब्जेक्ट में तीन या चार आवश्यक फ़ील्ड हैं और कोई वैकल्पिक नहीं। एक कंस्ट्रक्टर या फ़ैक्टरी फ़ंक्शन छोटा और उतना ही स्पष्ट है।
- TypeScript ऑब्जेक्ट लिटरल पहले से ही आपकी समस्या हल कर देते हैं। नामित, टाइप किए गए प्रॉपर्टी वाला एक अकेला ऑप्शन ऑब्जेक्ट ([पैरामीटर ऑब्जेक्ट लाएँ](../पैरामीटर-ऑब्जेक्ट-लाएँ/) देखें) दूसरी क्लास के बिना पठनीय कॉल साइट देता है, और कंस्ट्रक्टर फिर भी सत्यापन कर सकता है।
- ऑब्जेक्ट बिना किसी इनवेरिएंट का एक सादा डेटा रिकॉर्ड है। बिल्डर बिना किसी सुरक्षा लाभ के औपचारिकता जोड़ता है।
- आपको एक प्रोडक्ट जोड़ने के बजाय प्रोडक्ट के परिवारों में से चुनना है। वह [एब्स्ट्रैक्ट फ़ैक्टरी](../एब्स्ट्रैक्ट-फ़ैक्टरी/) है।
- बिल्डर केवल एक परिवर्तनशील ऑब्जेक्ट के सेटर को लपेटेगा। वह अधिक से अधिक एक [फ़्लुएंट इंटरफ़ेस](../फ़्लुएंट-इंटरफ़ेस/) है और सत्यापन का कोई लाभ नहीं देता।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| पठनीय कॉल साइट; हर वैल्यू का नाम होता है | लिखने और प्रोडक्ट के साथ तालमेल में रखने के लिए एक दूसरी क्लास |
| सत्यापन एक बार, `build()` में होता है, इसलिए प्रोडक्ट हमेशा मान्य होते हैं | छूटे हुए आवश्यक फ़ील्ड अक्सर कंपाइल के समय नहीं, रन टाइम पर पकड़े जाते हैं |
| विशाल कंस्ट्रक्टर के बिना प्रोडक्ट अपरिवर्तनीय हो सकते हैं | बिल्डर परिवर्तनशील होते हैं और आमतौर पर थ्रेड या रिक्वेस्ट के बीच साझा करने के लिए सुरक्षित नहीं होते |
| वही चरण अलग-अलग रूप बना सकते हैं | डायरेक्टर और बिल्डर इंटरफ़ेस वाला रूप सरल आउटपुट के लिए इनडायरेक्शन जोड़ता है |
| डिफ़ॉल्ट वाले टेस्ट डेटा के लिए उत्कृष्ट | उन ऑब्जेक्ट के लिए ज़रूरत से ज़्यादा उपयोग करना आसान है जिन्हें एक ऑब्जेक्ट लिटरल बता सकता था |

केंद्रीय तनाव सुरक्षा और औपचारिकता के बीच है। एक बिल्डर निर्माण को एक सुरक्षित, पठनीय प्रक्रिया में बदल देता है और प्रोडक्ट को अपरिवर्तनीय और मान्य रहने देता है, इस क़ीमत पर कि प्रोडक्ट का आकार एक दूसरी क्लास में दोहराया जाता है। TypeScript में, जहाँ नामित ऑप्शन ऑब्जेक्ट सस्ते और टाइप-जाँचे होते हैं, बिल्डर के लिए पैमाना Java से ऊँचा है: इसे तब अपनाएँ जब निर्माण में वास्तविक नियम, वास्तविक चरण या कई आउटपुट हों, केवल बहुत सारे फ़ील्ड नहीं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **आवश्यक फ़ील्ड बिल्डर के कंस्ट्रक्टर में जाते हैं।** `Invoice.builder(customerId, currency)` को उनके बिना कॉल नहीं किया जा सकता, इसलिए कंपाइलर वह पकड़ लेता है जो अन्यथा `build()` पकड़ता।
- **टाइपस्टेट बिल्डर।** अधिक कड़ी गारंटी के लिए, प्रगति को टाइप में एन्कोड करें ताकि `build()` तभी मौजूद हो जब आवश्यक चरण पूरे हो चुके हों। यह [टाइपस्टेट](../टाइपस्टेट/) पैटर्न है; यह शक्तिशाली है और पढ़ने में कठिन भी, इसलिए इसे सार्वजनिक API के लिए बचाकर रखें।
- **बिल्ड पर कॉपी करें।** ऐरे और तारीखों को प्रोडक्ट में कॉपी करें, जैसा कि उदाहरण करता है। अन्यथा बिल्डर पर आगे की कॉल उस ऑब्जेक्ट को बदल सकती हैं जिसे आप पहले ही सौंप चुके हैं।
- **तय करें कि बिल्डर पुनः उपयोग योग्य है या नहीं।** या तो उसे `build()` में रीसेट करें, यह दस्तावेज़ित करें कि वह कई प्रोडक्ट बना सकता है, या दूसरी कॉल पर एरर फेंकें। आंतरिक ऐरे का चुपचाप साझा होना क्लासिक बग है।
- **पॉलीमॉर्फ़िक `this` टाइप के साथ `this` लौटाएँ** ताकि किसी बिल्डर के सबक्लास एक श्रृंखला में अपने मेथड बनाए रखें।
- **“गॉड बिल्डर” से बचें।** अगर एक बिल्डर में चालीस मेथड हैं, तो प्रोडक्ट शायद बहुत कुछ कर रहा है; उसे [क्लास निकालें](../क्लास-निकालें/) से विभाजित करने पर विचार करें।
- **डायरेक्टर वैकल्पिक है।** इसका उपयोग तब करें जब कई आउटपुट एक गैर-मामूली यात्रा साझा करते हों; अन्यथा कॉलर को सीधे बिल्डर चलाने दें।

## ज्ञात उपयोग

- Java का `StringBuilder` और .NET का `StringBuilder` कई जोड़े गए हिस्सों से एक अपरिवर्तनीय स्ट्रिंग बनाते हैं।
- Java का `java.net.http.HttpRequest.newBuilder()` अपरिवर्तनीय HTTP रिक्वेस्ट बनाता है; Protocol Buffers Java में हर मैसेज टाइप के लिए एक बिल्डर जनरेट करता है।
- Project Lombok का `@Builder` एनोटेशन Java क्लासों के लिए Bloch-शैली के बिल्डर जनरेट करता है।
- Knex.js और jOOQ जैसे क्वेरी बिल्डर SQL स्टेटमेंट को चरण-दर-चरण जोड़ते हैं और उन्हें अलग-अलग डेटाबेस बोलियों के लिए रेंडर करते हैं।
- Design Patterns पुस्तक का प्रेरक उदाहरण एक RTF रीडर है जो डायरेक्टर के रूप में काम करता है और ऐसे कन्वर्टर चलाता है जो सादा टेक्स्ट, TeX या एक संपादन योग्य टेक्स्ट विजेट बनाते हैं।

## संबंधित पैटर्न

- [एब्स्ट्रैक्ट फ़ैक्टरी](../एब्स्ट्रैक्ट-फ़ैक्टरी/): एक ही कॉल में किसी परिवार के तैयार प्रोडक्ट लौटाती है; बिल्डर कई कॉल में एक प्रोडक्ट जोड़ता है।
- [फ़ैक्टरी मेथड](../फ़ैक्टरी-मेथड/): किसी सबक्लास द्वारा चुना गया एक अकेला निर्माण चरण; एक बिल्डर अपने हिस्सों के लिए फ़ैक्टरी मेथड कॉल कर सकता है।
- [फ़्लुएंट इंटरफ़ेस](../फ़्लुएंट-इंटरफ़ेस/): वह श्रृंखलाबद्ध शैली जिसका अधिकांश बिल्डर उपयोग करते हैं; फ़्लुएंसी एक शैली है, जबकि बिल्डर निर्माण को अलग करने के बारे में है।
- [अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/): बिल्डर का सामान्य प्रोडक्ट; बिल्डर परिवर्तनशील होता है ताकि प्रोडक्ट को न होना पड़े।
- [कंपोज़िट](../कंपोज़िट/): बिल्डर कंपोज़िट ट्री जोड़ने का एक आम तरीका हैं।
- [पैरामीटर ऑब्जेक्ट लाएँ](../पैरामीटर-ऑब्जेक्ट-लाएँ/): हल्का विकल्प, जब आपको केवल नामित आर्गुमेंट चाहिए।
- [लंबी पैरामीटर सूची](../लंबी-पैरामीटर-सूची/): वह स्मेल जो सबसे अधिक बार बिल्डर की प्रेरणा बनता है।
- [टाइपस्टेट](../टाइपस्टेट/): बिल्डर चरणों को टाइप-जाँचा बनाता है ताकि अधूरे ऑब्जेक्ट न बनाए जा सकें।

## संदर्भ और आगे पढ़ने के लिए

- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Builder की मूल कैटलॉग प्रविष्टि।
- Joshua Bloch, *Effective Java*, तीसरा संस्करण, Addison-Wesley, 2018। आइटम 2, “Consider a builder when faced with many constructor parameters”।
- Steve Freeman और Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009। टेस्ट डेटा बिल्डरों को व्यवहार में दिखाती है।
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। “Encapsulate Composite with Builder” देखें।
- Martin Fowler, “FluentInterface”, 2005। <https://martinfowler.com/bliki/FluentInterface.html>
- Eric Freeman और Elisabeth Robson, *Head First Design Patterns*, दूसरा संस्करण, O'Reilly Media, 2020। Builder बचे हुए पैटर्न वाले परिशिष्ट में आता है।
- Refactoring.Guru, “Builder”। <https://refactoring.guru/design-patterns/builder>
- Wikipedia, “Builder pattern”। <https://en.wikipedia.org/wiki/Builder_pattern>
