---
title: ब्लैकबोर्ड
slug: ब्लैकबोर्ड
category: architecture
kind: pattern
summary: कई स्वतंत्र विशेषज्ञ कंपोनेंट को एक नियंत्रण कंपोनेंट के निर्देशन में, एक साझा डेटा स्टोर पर आंशिक परिणाम पढ़कर और सुधारकर, किसी ज्ञात निश्चित समाधान के बिना एक समस्या पर सहयोग करने दें।
aliases:
  - ब्लैकबोर्ड
  - ब्लैकबोर्ड सिस्टम
  - ब्लैकबोर्ड आर्किटेक्चर
  - Blackboard system
  - Blackboard architecture
tags:
  - architecture-style
  - artificial-intelligence
  - problem-solving
  - shared-data
related:
  - मीडिएटर
  - ऑब्ज़र्वर
  - रूल्स-इंजन
  - पाइप-और-फ़िल्टर
  - साझा-डेटाबेस
  - स्ट्रैटेजी
  - इवेंट-ड्रिवन-आर्किटेक्चर
  - पब्लिश-सब्सक्राइब-चैनल
---
# ब्लैकबोर्ड

## सारांश

ब्लैकबोर्ड पैटर्न उन समस्याओं को हल करता है जिनका कोई निश्चित एल्गोरिदम नहीं है, स्वतंत्र विशेषज्ञों (ज्ञान स्रोतों) के एक समूह को एक साझा डेटा संरचना (ब्लैकबोर्ड) पर काम करने देकर। हर विशेषज्ञ ब्लैकबोर्ड देखता है, जब कर सके तो एक आंशिक समाधान योगदान करता है, और दूसरों ने जो पोस्ट किया है उस पर निर्माण करता है। एक नियंत्रण कंपोनेंट तय करता है कि आगे कौन-सा विशेषज्ञ कार्य करे। समाधान कई आंशिक योगदानों से, चरण-दर-चरण, अवसरवादी ढंग से उभरता है।

## अन्य नाम

[Blackboard system](https://en.wikipedia.org/wiki/Blackboard_system), ब्लैकबोर्ड आर्किटेक्चर।

## उद्देश्य

कई स्वतंत्र, विशेषीकृत कंपोनेंट के ज्ञान को मिलाकर एक ऐसी समस्या का अनुमानित या सर्वोत्तम-प्रयास समाधान बनाएँ जिसकी समाधान रणनीति पहले से ज्ञात नहीं है, जहाँ प्रोसेसिंग चरणों का क्रम डेटा और मध्यवर्ती परिणामों पर निर्भर करता है।

## समस्या

एक accounts-payable टीम हर महीने 40,000 स्कैन किए गए आपूर्तिकर्ता इनवॉइस पाती है। ऑप्टिकल कैरेक्टर रिकग्निशन (OCR) हर स्कैन को स्थितियों के साथ टेक्स्ट में बदलता है, लेकिन लेआउट बेहद भिन्न हैं: हज़ारों आपूर्तिकर्ता, दर्जनों भाषाएँ, हस्तलिखित नोट, कुल राशि पर मुहरें, घुमाए हुए पेज।

टीम का पहला प्रयास एक निश्चित पाइपलाइन थी: आपूर्तिकर्ता खोजो, फिर इनवॉइस नंबर, फिर दिनांक, फिर लाइन आइटम, फिर कुल। यह लगातार विफल होती है क्योंकि सही क्रम दस्तावेज़ पर निर्भर करता है। कभी आपूर्तिकर्ता का नाम अपठनीय है, लेकिन बैंक अकाउंट नंबर आपूर्तिकर्ता को अद्वितीय रूप से पहचानता है, और आपूर्तिकर्ता जानना बताता है कि उसका टेम्पलेट इनवॉइस नंबर कहाँ रखता है। कभी कुल धुँधला है, लेकिन लाइन आइटम का योग उसे पुनः प्राप्त करता है, और पुनः प्राप्त कुल फिर पुष्टि करता है कि दो उम्मीदवार परचेज़ ऑर्डर में से कौन-सा मेल खाता है। कभी दो एक्सट्रैक्टर दिनांक पर असहमत होते हैं, और केवल परचेज़ ऑर्डर (PO) मिलान उसे तय करता है।

कोई अकेला एल्गोरिदम नहीं जानता कि हर इनवॉइस को कैसे पढ़ें। हालाँकि, आंशिक विशेषज्ञता के कई टुकड़े हैं, हर एक अपने क्षेत्र में विश्वसनीय: एक बैंक-अकाउंट मिलानकर्ता, एक टेम्पलेट लोकेटर, एक दिनांक पार्सर, एक लाइन-आइटम टेबल रीडर, एक अंकगणित जाँचकर्ता, एक PO मिलानकर्ता। समस्या यह है कि उन्हें कैसे सहयोग करने दें जब कोई पहले से नहीं कह सकता कि कौन पहले जाए, और जब हर एक का आउटपुट दूसरे को खोल या खंडित कर सकता है।

## संदर्भ और प्रभावी कारक

- **कोई निश्चित समाधान रणनीति मौजूद नहीं।** चरणों का क्रम इस पर निर्भर करता है कि डेटा रास्ते में क्या प्रकट करता है।
- **विशेषज्ञता विविध और आंशिक है।** हर विशेषज्ञ थोड़ा जानता है; कोई अकेले पर्याप्त नहीं जानता।
- **मध्यवर्ती परिणाम अनिश्चित हैं।** परिकल्पनाओं के विश्वास स्तर होते हैं और उन्हें संशोधित या खंडित किया जा सकता है।
- **विशेषज्ञ स्वतंत्र होने चाहिए।** आप दूसरों को संपादित किए बिना अगले महीने एक नया एक्सट्रैक्टर जोड़ना चाहते हैं।
- **गणना सीमित है।** आप हर परिकल्पना पर हर विशेषज्ञ को हमेशा नहीं चला सकते; आपको प्रयास वहाँ केंद्रित करना है जहाँ वह फल दे।
- **“पर्याप्त अच्छा” स्वीकार्य है।** आप एक बजट के भीतर सर्वोत्तम उपलब्ध उत्तर चाहते हैं, साथ ही एक संकेत कि कब एक इंसान को देखना होगा।

## समाधान

समस्या-समाधान सिस्टम को तीन प्रकार के कंपोनेंट में अलग करें, जैसा *Pattern-Oriented Software Architecture* (POSA1) में और ब्लैकबोर्ड सिस्टम के H. Penny Nii के सर्वेक्षण में वर्णित है:

- **ब्लैकबोर्ड**: समाधान की वर्तमान स्थिति रखने वाला एक केंद्रीय, संरचित डेटा स्टोर: कच्चा इनपुट, एब्स्ट्रैक्शन के कई स्तरों पर परिकल्पनाएँ (एक इनवॉइस के लिए: टेक्स्ट टोकन, फ़ील्ड, लाइन आइटम, एक मिलान किया गया आपूर्तिकर्ता, एक मिलान किया गया दस्तावेज़), और उनके विश्वास मान। यह कंपोनेंट के संवाद का एकमात्र तरीका है।
- **ज्ञान स्रोत**: स्वतंत्र विशेषज्ञ। हर एक का एक शर्त भाग (ब्लैकबोर्ड पर जो है उसे देखते हुए, मैं कब योगदान कर सकता हूँ?) और एक क्रिया भाग (कुछ प्रविष्टियाँ पढ़ो, नई या संशोधित परिकल्पनाएँ पोस्ट करो) होता है। ज्ञान स्रोत कभी एक-दूसरे को कॉल नहीं करते और नहीं जानते कि दूसरे कौन मौजूद हैं।
- **नियंत्रण कंपोनेंट**: लूप चलाता है। यह ब्लैकबोर्ड देखता है, उन ज्ञान स्रोतों को खोजता है जिनकी शर्तें वर्तमान में लागू हैं, एक रणनीति (सर्वोच्च अपेक्षित लाभ, सबसे सस्ता पहले, सबसे कमज़ोर फ़ील्ड पर ध्यान) के अनुसार चुनता है कि आगे किसे चलाना है, और तय करता है कि कब रुकना है: एक पर्याप्त विश्वसनीय समाधान, कोई लागू ज्ञान स्रोत नहीं, या एक समाप्त बजट।

मुख्य विचार **अवसरवादी तर्क** है: अगला चरण कोड में निश्चित होने के बजाय, वर्तमान स्थिति के आधार पर, रन टाइम पर चुना जाता है। आर्किटेक्चर 1970 के दशक में Carnegie Mellon University के Hearsay-II वाक्-समझ सिस्टम में उत्पन्न हुआ, जहाँ ध्वनिकी, फ़ोनीम, शब्दांश, शब्दों और व्याकरण के ज्ञान स्रोतों ने एक साझा परिकल्पना संरचना पर सहयोग किया।

यह समान पैटर्न से कैसे अलग है:

- [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/) में, चरणों का क्रम निश्चित है और डेटा एक दिशा में बहता है। एक ब्लैकबोर्ड पर, क्रम डेटा से उभरता है।
- एक [मीडिएटर](../मीडिएटर/) उन सहयोगियों के बीच बातचीत रूट करता है जो अपने लक्ष्य जानते हैं। एक ब्लैकबोर्ड का नियंत्रण कंपोनेंट उन विशेषज्ञों को शेड्यूल करता है जो केवल साझा स्टेट जानते हैं।
- [ऑब्ज़र्वर](../ऑब्ज़र्वर/) या एक [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/) के साथ, हर सब्सक्राइबर हर प्रासंगिक घटना पर प्रतिक्रिया करता है। एक ब्लैकबोर्ड पर, नियंत्रण कंपोनेंट चुनता है कि लागू विशेषज्ञों में से कौन वास्तव में चलता है, जो खोज को केंद्रित रखता है।
- एक [रूल्स इंजन](../रूल्स-इंजन/) एक निकट संबंधी है: इसके नियम सूक्ष्म ज्ञान स्रोतों जैसे हैं और इसका एजेंडा नियंत्रण कंपोनेंट जैसा है। ब्लैकबोर्ड ज्ञान स्रोत आमतौर पर स्थूल, मनमाने प्रोग्राम (एक मशीन-लर्निंग मॉडल, एक डेटाबेस लुकअप) होते हैं और ब्लैकबोर्ड संरचित, बहु-स्तरीय परिकल्पनाएँ रखता है।
- एक [साझा डेटाबेस](../साझा-डेटाबेस/) इंटीग्रेशन के लिए एप्लिकेशन के बीच साझा भंडारण है, बिना नियंत्रण लूप और बिना परिकल्पनाओं की धारणा के।

## संरचना

```mermaid
flowchart TB
    C[Control component<br/>select, run, stop] -->|activates| KS1
    C -->|activates| KS2
    C -->|activates| KS3
    C -->|activates| KS4
    C -. inspects .-> BB
    subgraph KSs [Knowledge sources]
      KS1[Bank account matcher]
      KS2[Template locator]
      KS3[Line item reader]
      KS4[Total reconciler]
    end
    KS1 <-->|read / post hypotheses| BB[(Blackboard<br/>tokens, fields,<br/>line items, supplier)]
    KS2 <--> BB
    KS3 <--> BB
    KS4 <--> BB
```

नियंत्रण कंपोनेंट बार-बार ब्लैकबोर्ड का निरीक्षण करता है, हर ज्ञान स्रोत से पूछता है कि क्या वह योगदान कर सकता है, उम्मीदवारों को रैंक करता है, और सर्वश्रेष्ठ को चलाता है। वह ज्ञान स्रोत अपनी ज़रूरत की प्रविष्टियाँ पढ़ता है और नई परिकल्पनाएँ पोस्ट करता है, जो दूसरे ज्ञान स्रोतों को लागू बना सकती हैं। लूप तब समाप्त होता है जब समाधान पर्याप्त अच्छा हो या कुछ और न किया जा सके। ज्ञान स्रोत केवल ब्लैकबोर्ड को छूते हैं; सारा समन्वय नियंत्रण कंपोनेंट के ज़रिए बहता है।

## उदाहरण

यह TypeScript संस्करण आपूर्तिकर्ता इनवॉइस पढ़ता है। ब्लैकबोर्ड विश्वास मानों के साथ फ़ील्ड परिकल्पनाएँ रखता है; ज्ञान स्रोत घोषित करते हैं कि वे कब लागू होते हैं और क्या पोस्ट करते हैं; कंट्रोलर सबसे आशाजनक को तब तक चलाता है जब तक इनवॉइस हल न हो या बजट ख़त्म न हो।

```typescript
type FieldName = "supplierId" | "invoiceNumber" | "invoiceDate" | "total" | "poNumber";

interface Hypothesis<T = string | number> {
  value: T;
  confidence: number; // 0..1
  source: string;
}

export class InvoiceBlackboard {
  readonly fields = new Map<FieldName, Hypothesis>();
  lineItems: { description: string; amountCents: number }[] | undefined;
  private version = 0;

  constructor(readonly ocrText: string) {}

  get revision(): number { return this.version; }

  /** Post a hypothesis; keep it only if it beats what is already there. */
  post(field: FieldName, hypothesis: Hypothesis): boolean {
    const current = this.fields.get(field);
    if (current && current.confidence >= hypothesis.confidence) return false;
    this.fields.set(field, hypothesis);
    this.version++;
    return true;
  }

  setLineItems(items: { description: string; amountCents: number }[]): void {
    this.lineItems = items;
    this.version++;
  }

  confidenceOf(field: FieldName): number {
    return this.fields.get(field)?.confidence ?? 0;
  }
}

export interface KnowledgeSource {
  readonly name: string;
  /** Can I add something now? Return an estimated benefit (0 = not applicable). */
  canContribute(bb: InvoiceBlackboard): number;
  contribute(bb: InvoiceBlackboard): Promise<void>;
}

const REQUIRED: FieldName[] = ["supplierId", "invoiceNumber", "invoiceDate", "total"];

export class InvoiceController {
  constructor(private readonly sources: KnowledgeSource[], private readonly maxSteps = 25) {}

  async solve(bb: InvoiceBlackboard): Promise<{ resolved: boolean; steps: string[] }> {
    const steps: string[] = [];
    const lastRunAt = new Map<string, number>(); // revision at which each source last ran

    for (let i = 0; i < this.maxSteps; i++) {
      if (REQUIRED.every((f) => bb.confidenceOf(f) >= 0.9)) return { resolved: true, steps };

      // Skip sources that already ran against the current state: they would add nothing new.
      const candidates = this.sources
        .filter((ks) => lastRunAt.get(ks.name) !== bb.revision)
        .map((ks) => ({ ks, benefit: ks.canContribute(bb) }))
        .filter((c) => c.benefit > 0)
        .sort((a, b) => b.benefit - a.benefit);

      const next = candidates[0];
      if (!next) break; // nothing applicable: stop and hand over to a human
      lastRunAt.set(next.ks.name, bb.revision);
      await next.ks.contribute(bb);
      steps.push(next.ks.name);
    }
    return { resolved: REQUIRED.every((f) => bb.confidenceOf(f) >= 0.9), steps };
  }
}
```

चार ज्ञान स्रोत, हर एक एक चीज़ जानता है। कोई दूसरे को कॉल नहीं करता; हर एक केवल पढ़ता और पोस्ट करता है।

```typescript
interface SupplierDirectory {
  byIban(iban: string): Promise<{ id: string; invoiceNumberPattern: RegExp } | undefined>;
}
interface PurchaseOrders {
  openOrdersFor(supplierId: string): Promise<{ poNumber: string; totalCents: number }[]>;
}

const bankAccountMatcher = (directory: SupplierDirectory): KnowledgeSource => ({
  name: "bank-account-matcher",
  canContribute: (bb) => (bb.confidenceOf("supplierId") < 0.9 && /IBAN/i.test(bb.ocrText) ? 0.8 : 0),
  async contribute(bb) {
    const iban = bb.ocrText.match(/IBAN[:\s]*([A-Z]{2}\d{2}[A-Z0-9 ]{10,30})/i)?.[1]?.replace(/\s/g, "");
    const supplier = iban ? await directory.byIban(iban) : undefined;
    if (supplier) bb.post("supplierId", { value: supplier.id, confidence: 0.97, source: this.name });
  },
});

const templateLocator = (directory: SupplierDirectory, ibanOf: (text: string) => string | undefined): KnowledgeSource => ({
  name: "template-locator",
  // Only useful once we know the supplier: its template says where the invoice number is.
  canContribute: (bb) => (bb.confidenceOf("supplierId") >= 0.9 && bb.confidenceOf("invoiceNumber") < 0.9 ? 0.7 : 0),
  async contribute(bb) {
    const iban = ibanOf(bb.ocrText);
    const supplier = iban ? await directory.byIban(iban) : undefined;
    const match = supplier ? bb.ocrText.match(supplier.invoiceNumberPattern) : null;
    if (match?.[0]) bb.post("invoiceNumber", { value: match[0], confidence: 0.95, source: this.name });
  },
});

const genericDateParser: KnowledgeSource = {
  name: "generic-date-parser",
  canContribute: (bb) => (bb.confidenceOf("invoiceDate") < 0.6 ? 0.4 : 0),
  async contribute(bb) {
    const iso = bb.ocrText.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
    if (iso) bb.post("invoiceDate", { value: iso[0], confidence: 0.92, source: this.name });
  },
};

const totalReconciler = (orders: PurchaseOrders): KnowledgeSource => ({
  name: "total-reconciler",
  // Recover or confirm the total from line items, then use it to pick the matching PO.
  canContribute: (bb) =>
    bb.lineItems && bb.confidenceOf("supplierId") >= 0.9 && bb.confidenceOf("total") < 0.9 ? 0.9 : 0,
  async contribute(bb) {
    const sum = bb.lineItems!.reduce((s, li) => s + li.amountCents, 0);
    const candidates = await orders.openOrdersFor(String(bb.fields.get("supplierId")!.value));
    const po = candidates.find((c) => c.totalCents === sum);
    bb.post("total", { value: sum, confidence: po ? 0.98 : 0.75, source: this.name });
    if (po) bb.post("poNumber", { value: po.poNumber, confidence: 0.98, source: this.name });
  },
});
```

जोड़ना और उपयोग। एक लाइन-आइटम रीडर (नहीं दिखाया गया) उसी तरह `lineItems` पोस्ट करेगा।

```typescript
declare const directory: SupplierDirectory;
declare const purchaseOrders: PurchaseOrders;
declare const lineItemReader: KnowledgeSource;
declare function ocr(scanPath: string): Promise<string>;

const ibanOf = (text: string) =>
  text.match(/IBAN[:\s]*([A-Z]{2}\d{2}[A-Z0-9 ]{10,30})/i)?.[1]?.replace(/\s/g, "");

const controller = new InvoiceController([
  bankAccountMatcher(directory),
  templateLocator(directory, ibanOf),
  genericDateParser,
  lineItemReader,
  totalReconciler(purchaseOrders),
]);

const board = new InvoiceBlackboard(await ocr("/scans/2026-12/inv-88213.pdf"));
const { resolved, steps } = await controller.solve(board);

console.log(steps.join(" -> "));
if (resolved) console.log("auto-posted:", Object.fromEntries(board.fields));
else console.log("sent to review queue with partial fields:", Object.fromEntries(board.fields));
```

निष्पादन का क्रम कहीं नहीं लिखा है। एक इनवॉइस पर बैंक अकाउंट मिलानकर्ता पहले चलता है, जो टेम्पलेट लोकेटर को सक्षम करता है; दूसरे पर, लाइन आइटम पहले आते हैं और मिलानकर्ता कुल पुनः प्राप्त करता है और PO भी मिलाता है। एक नया विशेषज्ञ जोड़ना, मान लीजिए एक VAT-नंबर मिलानकर्ता, का मतलब एक ऑब्जेक्ट लिखना और उसे सूची में जोड़ना है।

## कब उपयोग करें

- कोई ज्ञात एल्गोरिदम समस्या को सीधे हल नहीं करता, और चरणों का सर्वोत्तम अनुक्रम मध्यवर्ती परिणामों पर निर्भर करता है।
- कई विशेषीकृत, स्वतंत्र रूप से विकसित कंपोनेंट (ह्यूरिस्टिक, मॉडल, लुकअप) हर एक आंशिक ज्ञान योगदान करते हैं।
- मध्यवर्ती परिणाम अनिश्चित हैं और उन्हें सुधारा, मिलाया, या पलटा जा सकता है।
- एक विश्वास स्तर के साथ एक अनुमानित उत्तर स्वीकार्य है, और आपको तय करना है कि कब एक इंसान को सौंपना है।
- आप विशेषज्ञ जोड़ते या बदलते रहने की अपेक्षा करते हैं, संभवतः अलग टीमों द्वारा या अलग तकनीकों से बनाए गए।
- उदाहरण: सिग्नल व्याख्या, सेंसर फ़्यूज़न, दस्तावेज़ समझ, निदान, योजना, और एक वर्किंग मेमोरी साझा करने वाले मल्टी-एजेंट AI सिस्टम।

## कब उपयोग न करें

- एक निश्चित एल्गोरिदम मौजूद है। उसे लिखें; वह तेज़, सरल और सत्यापित करने में आसान होगा।
- चरण हमेशा एक ही क्रम में चलते हैं। [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/) का उपयोग करें।
- आपको केवल कंपोनेंट को केंद्रीय शेड्यूलिंग के बिना, स्वतंत्र रूप से घटनाओं पर प्रतिक्रिया करने की ज़रूरत है; एक [इवेंट-ड्रिवन आर्किटेक्चर](../इवेंट-ड्रिवन-आर्किटेक्चर/) का उपयोग करें।
- परिणाम ठीक-ठीक पुनरुत्पादनीय और चरण-दर-चरण ऑडिट योग्य होने चाहिए, और आप डेटा-निर्भर नियंत्रण प्रवाह सहन नहीं कर सकते।
- ज्ञान तथ्यों पर शर्त-क्रिया नियमों का एक सपाट समूह है; एक [रूल्स इंजन](../रूल्स-इंजन/) आपको कम कस्टम कोड के साथ वह देता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| बिना निश्चित समाधान रणनीति वाली समस्याओं को संभालता है | टेस्ट करना कठिन: निष्पादन क्रम डेटा के साथ बदलता है |
| ज्ञान स्रोत स्वतंत्र हैं और जोड़ने में आसान | नियंत्रण रणनीति को डिज़ाइन और ट्यून करना कठिन है |
| आंशिक, अनिश्चित और प्रतिस्पर्धी परिकल्पनाओं को सपोर्ट करता है | कमज़ोर गारंटी: एक अच्छे समाधान के बिना रुक सकता है |
| अलग विशेषज्ञ अलग तकनीकें उपयोग कर सकते हैं | समवर्तिता के तहत केंद्रीय डेटा स्टोर एक विवाद बिंदु बनता है |
| इसका एक ट्रेस बनाता है कि परिणाम तक कैसे पहुँचा गया | ब्लैकबोर्ड स्कीमा हर ज्ञान स्रोत को अपने से जोड़ता है |
| सुंदर “पर्याप्त अच्छा” रुकने को सपोर्ट करता है | अक्सर उसी समस्या के लिए एक समर्पित एल्गोरिदम से धीमा |

केंद्रीय तनाव लचीलेपन और पूर्वानुमेयता के बीच है। अवसरवादी नियंत्रण ही सिस्टम को उन समस्याओं को हल करने देता है जिन्हें कोई पहले से स्क्रिप्ट नहीं कर सकता था, और यही व्यवहार को अनुमान लगाने, टेस्ट करने और समझाने में कठिन बनाता है। आप एक जानबूझकर नियंत्रण रणनीति, एक चरण बजट, और इसके पूरे ट्रेस से कि किस ज्ञान स्रोत ने क्या पोस्ट किया, कुछ पूर्वानुमेयता वापस ख़रीदते हैं। अगर आप पाते हैं कि आप एक नियंत्रण रणनीति लिख रहे हैं जो हमेशा एक ही क्रम चुनती है, तो आपके पास भेष बदले एक पाइपलाइन है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **ब्लैकबोर्ड स्कीमा सावधानी से डिज़ाइन करें।** यह साझा अनुबंध है। इसे एब्स्ट्रैक्शन के स्तरों (कच्चा इनपुट, फ़ीचर, फ़ील्ड, समाधान) में व्यवस्थित करें और हर प्रविष्टि पर विश्वास और उद्गम शामिल करें।
- **ज्ञान स्रोतों को शुद्ध पाठक और पोस्टर बनाएँ।** सक्रियणों के बीच कोई छिपी स्टेट नहीं, एक-दूसरे को कोई कॉल नहीं। यह उन्हें टेस्ट योग्य रखता है: एक ब्लैकबोर्ड सेट करें, एक स्रोत चलाएँ, उसने जो पोस्ट किया उस पर assert करें।
- **नियंत्रण रणनीति को स्पष्ट और अदला-बदली योग्य रखें।** अनुमानित लाभ, लागत, या सबसे कमज़ोर फ़ील्ड के आधार पर रैंकिंग अलग [स्ट्रैटेजी](../स्ट्रैटेजी/) ऑब्जेक्ट हैं; उनके साथ प्रयोग करें।
- **लूप रोकें।** ट्रैक करें कि कौन-से स्रोत किस संशोधन के विरुद्ध चले, जैसा उदाहरण करता है, वरना कुछ पोस्ट न करने वाला स्रोत हमेशा चुना जाएगा।
- **बजट रखें और रुकें।** चरणों या समय को सीमित करें, और परिभाषित करें कि हर फ़ील्ड के लिए “पर्याप्त अच्छा” का क्या अर्थ है।
- **समवर्तिता को जानबूझकर संभालें।** ज्ञान स्रोतों को समानांतर चलाने के लिए वर्ज़न वाली प्रविष्टियाँ या आशावादी जाँचें चाहिए ताकि दो स्रोत अंधाधुंध एक-दूसरे का काम अधिलेखित न करें।
- **सब कुछ लॉग करें।** सक्रियणों और पोस्ट का अनुक्रम एक परिणाम की व्याख्या है, और आपके पास होने वाला सबसे उपयोगी डीबगिंग टूल।

## ज्ञात उपयोग

- Hearsay-II, 1970 के दशक में Carnegie Mellon University में विकसित वाक्-समझ सिस्टम, ने आर्किटेक्चर प्रस्तुत किया।
- HASP/SIAP, जिसका Nii ने वर्णन किया, ने परिकल्पनाओं के एक ब्लैकबोर्ड का उपयोग करके समुद्री जहाज़ों को ट्रैक करने के लिए सोनार सिग्नल की व्याख्या की।
- BB1 और समान फ़्रेमवर्क ने योजना और दूसरे AI कार्यों के लिए ब्लैकबोर्ड नियंत्रण को सामान्यीकृत किया।
- POSA1 पैटर्न के अपने कार्यशील उदाहरण के रूप में एक वाक् पहचान सिस्टम प्रस्तुत करती है।
- Linda और JavaSpaces जैसे tuple space केंद्रीय नियंत्रण कंपोनेंट के बिना एक संबंधित साझा-मेमोरी समन्वय मॉडल लागू करते हैं।

## संबंधित पैटर्न

- [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/): उन समस्याओं के लिए निश्चित-क्रम विकल्प जिनका प्रोसेसिंग अनुक्रम ज्ञात है।
- [मीडिएटर](../मीडिएटर/): कंपोनेंट के बीच बातचीत को केंद्रीकृत करता है, लेकिन साझा स्टेट पर विशेषज्ञों को शेड्यूल करने के बजाय कॉल रूट करता है।
- [ऑब्ज़र्वर](../ऑब्ज़र्वर/): ज्ञान स्रोत अक्सर इस तरह ब्लैकबोर्ड देखते हैं, लेकिन नियंत्रण कंपोनेंट तय करता है कि कौन-सी प्रतिक्रिया वास्तव में चलती है।
- [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/): केंद्रीय शेड्यूलिंग या साझा परिकल्पनाओं के बिना, घटनाओं पर अलग की गई प्रतिक्रिया।
- [रूल्स इंजन](../रूल्स-इंजन/): एक एजेंडा के साथ सूक्ष्म शर्त-क्रिया नियम; उसी विचार का एक विशेषीकृत रूप।
- [स्ट्रैटेजी](../स्ट्रैटेजी/): नियंत्रण कंपोनेंट की चयन नीति को अदला-बदली योग्य बनाने का एक साफ़ तरीका।
- [साझा डेटाबेस](../साझा-डेटाबेस/): इंटीग्रेशन के लिए साझा भंडारण, नियंत्रण लूप के बिना।
- [इवेंट-ड्रिवन आर्किटेक्चर](../इवेंट-ड्रिवन-आर्किटेक्चर/): कंपोनेंट बिना केंद्रीय शेड्यूलर के, स्वतंत्र रूप से घटनाओं पर प्रतिक्रिया करते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad और Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996। “Blackboard” पैटर्न। <https://www.wiley.com/en-us/Pattern-Oriented+Software+Architecture%2C+Volume+1%2C+A+System+of+Patterns-p-9780471958697>
- Lee D. Erman, Frederick Hayes-Roth, Victor R. Lesser और D. Raj Reddy, “The Hearsay-II Speech-Understanding System: Integrating Knowledge to Resolve Uncertainty”, *ACM Computing Surveys* 12(2), 1980। <https://doi.org/10.1145/356810.356816>
- H. Penny Nii, “Blackboard Systems, Part One: The Blackboard Model of Problem Solving and the Evolution of Blackboard Architectures”, *AI Magazine* 7(2), 1986।
- Robert Engelmore और Tony Morgan (संपादक), *Blackboard Systems*, Addison-Wesley, 1988।
- David Garlan और Mary Shaw, “An Introduction to Software Architecture”, Carnegie Mellon University तकनीकी रिपोर्ट CMU-CS-94-166, 1994। रिपॉज़िटरी और ब्लैकबोर्ड की एक आर्किटेक्चरल शैली के रूप में चर्चा करती है। <https://www.cs.cmu.edu/afs/cs/project/able/www/paper_abstracts/intro_softarch.html>
- Wikipedia, “Blackboard (design pattern)”। <https://en.wikipedia.org/wiki/Blackboard_(design_pattern)>
- Wikipedia, “Blackboard system”। <https://en.wikipedia.org/wiki/Blackboard_system>
