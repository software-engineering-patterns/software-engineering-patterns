---
title: डेटा क्लास
slug: डेटा-क्लास
category: code-smells
kind: code-smell
summary: एक class जो fields और accessors रखती है लेकिन कोई व्यवहार नहीं, जबकि इसके data पर काम करने वाला तर्क अन्य classes में रहता है जो इसे विस्तार से हेरफेर करती हैं।
aliases:
  - डेटा क्लास
  - मूर्ख डेटा धारक
  - Data Class
  - Dumb Data Holder
tags:
  - encapsulation
  - domain-modeling
  - refactoring
  - code-quality
related:
  - एनीमिक-डोमेन-मॉडल
  - फ़ीचर-एनवी
  - इनसाइडर-ट्रेडिंग
  - डेटा-ट्रांसफ़र-ऑब्जेक्ट
  - वैल्यू-ऑब्जेक्ट
  - रिकॉर्ड-एनकैप्सुलेट-करें
  - सेटिंग-मेथड-हटाएँ
  - बताएँ-पूछें-नहीं
---
# डेटा क्लास

## सारांश

एक Data Class के पास fields, getters, setters हैं, और कुछ नहीं। अपने आप में, यह कोई अपराध नहीं है। smell वह है जो आमतौर पर इसे घेरता है: अन्य classes इसके fields पढ़ती हैं, निर्णय लेती हैं, और परिणाम वापस लिखती हैं, इसलिए data के बारे में नियम data के बगल को छोड़कर हर जगह रहते हैं। Fowler और Beck *Refactoring* में ऐसी classes को मूर्ख data धारकों के रूप में वर्णित करते हैं जिन्हें लगभग निश्चित रूप से अन्य classes द्वारा बहुत अधिक विस्तार में हेरफेर किया जा रहा है। सुधार यह देखना है कि getters और setters का उपयोग कौन करता है, और उस व्यवहार को class में ले जाना। महत्वपूर्ण अपवाद एक जानबूझकर अपरिवर्तनीय record है जो चरणों के बीच या एक सीमा के पार data ले जाता है, जो ठीक है।

## लक्षण

- एक class जिसके सभी members public fields हैं, या हर एक के लिए एक getter और setter वाले private fields, और कोई methods नहीं जो कुछ करते हैं।
- हर field का एक setter है, उन सहित जो निर्माण के बाद कभी नहीं बदलने चाहिए (एक ID, एक निर्माण तिथि, एक order की मुद्रा)।
- class के नाम पर services, managers, या utility functions (`InvoiceService`, `InvoiceUtils`) जिनमें इसके बारे में तर्क है।
- class के data पर वही गणना (एक total, एक overdue जाँच, एक स्थिति संक्रमण) कई callers में लिखी गई।
- callers जो class के collections को सीधे संशोधित करते हैं: `invoice.lines.push(...)`।
- अमान्य स्थितियाँ जिन तक पहुँचना आसान है, क्योंकि class में कुछ भी एक caller को `paidAt = null` के साथ `status = "paid"` set करने से नहीं रोकता।
- caller की तरफ़, [फ़ीचर एनवी](../फ़ीचर-एनवी/): functions जो अपने से अधिक किसी अन्य object के fields को छूते हैं।

## यह नुकसानदेह क्यों है

[Encapsulation](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) fields छिपाने से अधिक है। यह कुछ data के नियमों को उस data के बगल में रखने के बारे में है, ताकि एक स्थान हो जो उन्हें लागू करे। एक Data Class उस स्थान को छोड़ देती है। नियम अभी भी मौजूद हैं, लेकिन वे callers के बीच फैले हैं, और हर caller उनका अपना संस्करण लागू करता है।

यह तीन पूर्वानुमेय समस्याओं की ओर ले जाता है। **invariants टूटते हैं**: अगर कोई भी कोड कोई भी field set कर सकता है, तो देर-सवेर कोई कोड एक ऐसा संयोजन set करता है जो असंभव होना चाहिए, और bug वहाँ से दूर सतह पर आता है जहाँ यह पैदा हुआ। **तर्क दोहराया जाता है**: तीन services हर एक एक invoice total की गणना करती हैं, और उनमें से एक छूट भूल जाती है। **बदलाव फैलते हैं**: data कैसे संग्रहीत होता है इसे बदलना (एक `dueDate` string एक `Date` बन जाता है) का मतलब एक class के बजाय हर caller को संपादित करना है।

एक Data Class आपके कोड की शब्दावली को भी कमज़ोर करती है। एक `Invoice` जो `recordPayment` कर सकता है और `isOverdue` का उत्तर दे सकता है business की तरह पढ़ता है। आठ setters वाला एक `Invoice` एक database पंक्ति की तरह पढ़ता है, और business भाषा प्रक्रियात्मक services में चली जाती है जहाँ इसे खोजना कठिन है।

## कारण

- **database-पहले design।** classes tables से generate होती हैं, या उन्हें प्रतिबिंबित करने के लिए हाथ से लिखी जाती हैं, और व्यवहार “कहीं और” जोड़ा जाता है।
- **frameworks जो properties के थैले चाहते हैं।** कुछ object-relational mappers और serializers को एक no-argument constructor और public setters की आवश्यकता होती है, और टीमें इसे सभी classes के लिए model के रूप में लेती हैं।
- **शाब्दिक रूप से लिया गया परतदार architecture।** “entities data रखती हैं; services तर्क रखती हैं” एक समझौते के बजाय एक नियम बन जाता है, एक [एनीमिक डोमेन मॉडल](../एनीमिक-डोमेन-मॉडल/) उत्पन्न करते हुए।
- **आधी निकाली गई class।** किसी ने संबंधित fields को एक class में समूहित किया (एक अच्छा पहला कदम) और व्यवहार ले जाने से पहले रुक गया।
- **एक object design में functional आदतें।** सादा data और functions एक ठीक शैली है, लेकिन इसे परिवर्तनशील objects के साथ मिलाना आपको दोनों की लागतें देता है।

## उदाहरण

एक billing सिस्टम में एक `Invoice` class है जो data रखती है, और एक `InvoiceService` जो इसके साथ सब कुछ करती है।

```typescript
export interface InvoiceLine { description: string; quantity: number; unitPriceCents: number }

export class Invoice {
  id = "";
  customerId = "";
  lines: InvoiceLine[] = [];
  taxRate = 0;
  status: "draft" | "issued" | "paid" | "void" = "draft";
  issuedAt: Date | null = null;
  dueAt: Date | null = null;
  paidAt: Date | null = null;
  amountPaidCents = 0;
}

export class InvoiceService {
  total(invoice: Invoice): number {
    const net = invoice.lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
    return Math.round(net * (1 + invoice.taxRate));
  }

  issue(invoice: Invoice, now: Date): void {
    invoice.status = "issued";
    invoice.issuedAt = now;
    invoice.dueAt = new Date(now.getTime() + 30 * 86_400_000);
  }

  recordPayment(invoice: Invoice, cents: number, now: Date): void {
    invoice.amountPaidCents += cents;
    if (invoice.amountPaidCents >= this.total(invoice)) {
      invoice.status = "paid";
      invoice.paidAt = now;
    }
  }
}

// Somewhere else, in the reminders job:
function isOverdue(invoice: Invoice, now: Date): boolean {
  return invoice.status === "issued" && invoice.dueAt !== null && invoice.dueAt < now;
}

// And in an admin endpoint:
function addLateFee(invoice: Invoice): void {
  invoice.lines.push({ description: "Late fee", quantity: 1, unitPriceCents: 2_500 });
}
```

कुछ भी `addLateFee` को एक ऐसे invoice को बदलने से नहीं रोकता जिसका पहले ही भुगतान हो चुका है, या एक caller को एक draft का भुगतान करने से, या reminders job और dashboard को इस पर असहमत होने से कि “overdue” का क्या मतलब है। `recordPayment` भरोसा करता है कि `issue` पहले call किया गया। हर नियम एक परिपाटी है।

[फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) के साथ व्यवहार को class में ले जाना, [रिकॉर्ड एनकैप्सुलेट करें](../रिकॉर्ड-एनकैप्सुलेट-करें/) और [कलेक्शन एनकैप्सुलेट करें](../कलेक्शन-एनकैप्सुलेट-करें/) के साथ fields छिपाना, और [सेटिंग मेथड हटाएँ](../सेटिंग-मेथड-हटाएँ/) के साथ setters हटाना आपको यह देता है:

```typescript
export interface InvoiceLine { readonly description: string; readonly quantity: number; readonly unitPriceCents: number }

type InvoiceStatus = "draft" | "issued" | "paid" | "void";

export class Invoice {
  readonly #lines: InvoiceLine[] = [];
  #status: InvoiceStatus = "draft";
  #dueAt: Date | null = null;
  #paidAt: Date | null = null;
  #amountPaidCents = 0;

  constructor(
    readonly id: string,
    readonly customerId: string,
    private readonly taxRate: number,
    private readonly paymentTermsDays = 30,
  ) {}

  get status(): InvoiceStatus { return this.#status; }
  get lines(): readonly InvoiceLine[] { return [...this.#lines]; }
  get paidAt(): Date | null { return this.#paidAt; }

  get totalCents(): number {
    const net = this.#lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
    return Math.round(net * (1 + this.taxRate));
  }

  get balanceCents(): number {
    return Math.max(0, this.totalCents - this.#amountPaidCents);
  }

  addLine(line: InvoiceLine): void {
    if (this.#status === "paid" || this.#status === "void") {
      throw new Error(`Cannot add lines to a ${this.#status} invoice`);
    }
    this.#lines.push(line);
  }

  issue(now: Date): void {
    if (this.#status !== "draft") throw new Error(`Invoice ${this.id} is already ${this.#status}`);
    if (this.#lines.length === 0) throw new Error("Cannot issue an empty invoice");
    this.#status = "issued";
    this.#dueAt = new Date(now.getTime() + this.paymentTermsDays * 86_400_000);
  }

  recordPayment(cents: number, now: Date): void {
    if (this.#status !== "issued") throw new Error(`Cannot pay a ${this.#status} invoice`);
    if (cents <= 0) throw new Error("Payment must be positive");
    this.#amountPaidCents += cents;
    if (this.balanceCents === 0) {
      this.#status = "paid";
      this.#paidAt = now;
    }
  }

  isOverdue(now: Date): boolean {
    return this.#status === "issued" && this.#dueAt !== null && this.#dueAt < now;
  }
}

// Usage
const invoice = new Invoice("INV-2026-0042", "cust-17", 0.2);
invoice.addLine({ description: "Consulting, March", quantity: 12, unitPriceCents: 15_000 });
invoice.issue(new Date("2026-04-01T00:00:00Z"));
if (invoice.isOverdue(new Date("2026-05-15T00:00:00Z"))) {
  invoice.addLine({ description: "Late fee", quantity: 1, unitPriceCents: 2_500 });
}
invoice.recordPayment(invoice.balanceCents, new Date("2026-05-16T00:00:00Z"));
console.log(invoice.status, invoice.paidAt?.toISOString());
```

असंभव स्थितियाँ अब असंभव हैं: आप एक draft का भुगतान नहीं कर सकते, एक भुगतान किया invoice नहीं बदल सकते, या `status === "paid"` और कोई `paidAt` के साथ समाप्त नहीं हो सकते। “overdue” की एक परिभाषा है। `InvoiceService` अभी भी मौजूद हो सकती है, लेकिन इसका काम orchestration तक सिकुड़ जाता है: invoice लोड करना, इसके methods में से एक call करना, इसे save करना, और एक event प्रकाशित करना।

ध्यान दें कि क्या नहीं किया गया। class को एक `toPdf` या `sendEmail` method नहीं मिला। rendering और delivery billing नियमों से अलग कारणों से बदलते हैं, इसलिए वे अन्य modules में रहते हैं जो इसके getters के ज़रिए invoice पढ़ते हैं। एक Data Class को ठीक करने का मतलब हर संबंधित function को इसमें खींचना नहीं है; वह रास्ता एक [बड़ी क्लास](../बड़ी-क्लास/) की ओर जाता है।

## मददगार रीफ़ैक्टरिंग

- [रिकॉर्ड एनकैप्सुलेट करें](../रिकॉर्ड-एनकैप्सुलेट-करें/): public fields को accessors से बदलें ताकि आप नियंत्रित करें कि data कैसे पढ़ा और लिखा जाता है।
- [सेटिंग मेथड हटाएँ](../सेटिंग-मेथड-हटाएँ/): उन fields के लिए जो निर्माण के बाद नहीं बदलने चाहिए, setter हटाएँ और उन्हें constructor में set करें।
- [कलेक्शन एनकैप्सुलेट करें](../कलेक्शन-एनकैप्सुलेट-करें/): प्रतियाँ या read-only views लौटाएँ और `add` और `remove` methods जोड़ें जो नियम लागू करते हैं।
- [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/): getters और setters का उपयोग करने वाले callers से तर्क को class में ले जाएँ।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): जब एक caller के function का केवल भाग data से संबंधित है, तो पहले उस भाग को निकालें, फिर इसे ले जाएँ।
- [फ़ंक्शन को क्लास में मिलाएँ](../फ़ंक्शन-को-क्लास-में-मिलाएँ/): जब कई free functions सभी एक ही record पर काम करते हैं, तो उन्हें उस record के साथ एक class दें।

## कब उपयोग करें

केवल data वाली एक class सही design है जब:

- यह एक [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/) या एपीआई पेलोड टाइप है जिसका काम एक सीमा (नेटवर्क, प्रोसेस, पर्सिस्टेंस) पार करना और सीरियलाइज़ होना है। इस पर व्यवहार डोमेन तर्क को ट्रांसपोर्ट परत में लीक करेगा।
- यह एक अपरिवर्तनीय मध्यवर्ती परिणाम है, जैसे [चरण को विभाजित करें](../चरण-को-विभाजित-करें/) के बाद एक गणना के चरणों के बीच पास किया गया रिकॉर्ड। फ़ाउलर इसे मुख्य वैध मामले के रूप में नाम देते हैं।
- यह समानता से परे किसी अर्थपूर्ण व्यवहार के बिना एक [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) है, या स्टार्टअप पर एक बार पढ़ा गया एक कॉन्फ़िगरेशन रिकॉर्ड।
- कोड एक जानबूझकर फ़ंक्शनल शैली का पालन करता है: अपरिवर्तनीय डेटा और उस पर शुद्ध फ़ंक्शन, कहीं भी कोई सेटर नहीं। नियम अभी भी एक मॉड्यूल में रहते हैं, बस एक क्लास पर नहीं।
- यह एक रीड मॉडल या रिपोर्ट पंक्ति है जो केवल एक व्यू को भरती है।

## कब उपयोग न करें

व्यवहार को class में ले जाएँ जब:

- इसके fields परिवर्तनशील हैं और कई अन्य classes द्वारा संशोधित होते हैं।
- इसके invariants हैं (स्थिति संक्रमण, totals, सीमाएँ) जिन्हें callers वर्तमान में लागू करते हैं, या लागू करने में विफल रहते हैं।
- इसके data पर वही गणना एक से अधिक स्थान पर दिखती है।
- यह domain के केंद्र में बैठती है (एक order, एक account, एक invoice), जहाँ business नियम कोड का बिंदु हैं।

## संबंधित पैटर्न

- [एनीमिक डोमेन मॉडल](../एनीमिक-डोमेन-मॉडल/): architectural anti-pattern जो तब परिणाम देता है जब अधिकांश domain classes Data Classes हैं और सारा तर्क services में रहता है।
- [फ़ीचर एनवी](../फ़ीचर-एनवी/): caller की तरफ़ दर्पण smell; एक function जो बार-बार एक Data Class में पहुँचता है आमतौर पर उसमें होना चाहिए।
- [इनसाइडर ट्रेडिंग](../इनसाइडर-ट्रेडिंग/): जब हेरफेर modules के बीच चलता है, Data Classes अक्सर व्यापार की गई वस्तुएँ होती हैं।
- [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/): एक सीमा पर एक वैध, जानबूझकर केवल-data class।
- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): छोटे अपरिवर्तनीय objects, अक्सर data-केंद्रित, लेकिन मान द्वारा समानता और validation के साथ।
- [बताएँ, पूछें नहीं](../बताएँ-पूछें-नहीं/): वह दिशानिर्देश जो आपको invoice के fields पढ़ने और उसके लिए निर्णय लेने के बजाय उसे एक command भेजने को कहता है।
- [अमान्य स्टेट को अभिव्यक्त न होने दें](../अमान्य-स्टेट-को-अभिव्यक्त-न-होने-दें/): fields के अमान्य संयोजनों को रोकने के लिए encapsulation का एक type-स्तरीय पूरक।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018, अध्याय 3, “Bad Smells in Code” (Kent Beck के साथ लिखा)। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “AnemicDomainModel”, martinfowler.com, 2003। <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Martin Fowler, “TellDontAsk”, martinfowler.com, 2013। <https://martinfowler.com/bliki/TellDontAsk.html>
- Martin Fowler, refactorings का online catalog, “Encapsulate Record”। <https://refactoring.com/catalog/encapsulateRecord.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003।
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, अध्याय 6, “Objects and Data Structures”।
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003।
- Wikipedia, “Code smell”। <https://en.wikipedia.org/wiki/Code_smell>
