---
title: फ़ंक्शनल डीकंपोज़िशन
slug: फ़ंक्शनल-डीकंपोज़िशन
category: anti-patterns
kind: anti-pattern
summary: एक main routine एकल-उद्देश्य “classes” के एक पेड़ को call करती है जो वास्तव में procedures हैं, इसलिए एक object-oriented codebase एक procedural program की संरचना, और लागतें, रखता है।
aliases:
  - फ़ंक्शनल विघटन
  - कार्यात्मक विघटन एंटी-पैटर्न
  - नो ऑब्जेक्ट-ओरिएंटेड
  - क्रिया क्लास
  - Functional Decomposition
  - No Object-Oriented
  - Procedural design in object clothing
  - Verb classes
tags:
  - object-oriented-design
  - procedural-programming
  - cohesion
  - domain-modeling
related:
  - गॉड-ऑब्जेक्ट
  - एनीमिक-डोमेन-मॉडल
  - पोल्टरगाइस्ट
  - ट्रांज़ैक्शन-स्क्रिप्ट
  - डोमेन-मॉडल
  - इन्फ़ॉर्मेशन-एक्सपर्ट
  - बताएँ-पूछें-नहीं
  - एकल-उत्तरदायित्व-सिद्धांत
---
# फ़ंक्शनल डीकंपोज़िशन

## सारांश

Functional Decomposition, एक anti-pattern के रूप में, वह है जो आपको तब मिलता है जब एक टीम एक object-oriented सिस्टम को वैसे डिज़ाइन करती है जैसे यह एक procedural को करती: एक main routine से शुरू करें, इसे चरणों में बाँटें, हर चरण को उप-चरणों में बाँटें, और हर चरण को एक class में बदलें। परिणाम में क्रियाओं के नाम वाली classes हैं (`CalculateInvoiceTotal`, `ApplyDiscounts`, `SendReminder`), हर एक एक method के साथ, सभी data का एक साझा record इधर-उधर पास करती हैं जिसका कोई class स्वामी नहीं। आप objects (constructors, interfaces, निर्भरता wiring) के लिए भुगतान करते हैं objects के लाभ (encapsulation, polymorphism, अपने data के बगल में व्यवहार) पाए बिना।

नाम को सावधानी चाहिए। एक तकनीक के रूप में [functional decomposition](https://en.wikipedia.org/wiki/Functional_decomposition) पूरी तरह सम्मानजनक है: यह वह तरीका है जिससे आप एक बड़ी समस्या को छोटी समस्याओं में तोड़ते हैं, और यह [structured programming](https://en.wikipedia.org/wiki/Structured_programming) की रीढ़ है। anti-pattern इसे objects के आसपास बनी एक भाषा और codebase में *एकमात्र* संगठनात्मक सिद्धांत के रूप में लागू करना है, ताकि class संरचना domain में अवधारणाओं के बजाय एक call tree को प्रतिबिंबित करे।

## अन्य नाम

Brown, Malveau, McCormick, और Mowbray इसे *AntiPatterns* (1998) में Functional Decomposition नाम के तहत वर्णित करते हैं, “नो ऑब्जेक्ट-ओरिएंटेड” (No Object-Oriented, अक्सर “No OO” छोटा किया) एक वैकल्पिक नाम के रूप में। बातचीत में आप “क्रिया क्लास” (verb classes), “Java में Fortran”, “ऊपर classes वाला procedural कोड”, या “प्रति function एक class” सुनेंगे। यह [एनीमिक डोमेन मॉडल](../एनीमिक-डोमेन-मॉडल/) का एक निकट चचेरा भाई है, जो data पक्ष से उसी विभाजन का वर्णन करता है: objects fields के थैले हैं, और सारा तर्क कहीं और रहता है।

## लक्षण

- **class नाम क्रियाएँ या क्रियावाचक संज्ञाएँ हैं।** `ValidateOrder`, `ComputeShipping`, `InvoicePrinter`, `ReportGenerator`। एक domain class एक ऐसी चीज़ का नाम देती है जो व्यवसाय में मौजूद है; एक functionally decomposed class कुछ ऐसा नाम देती है जो आप करते हैं।
- **प्रति class एक public method।** अक्सर `run`, `execute`, `process`, या `handle` कहा जाता है। class के पास एक constructor केवल इसलिए है क्योंकि भाषा एक चाहती है।
- **कोई सार्थक स्थिति नहीं।** classes या तो कुछ नहीं रखतीं या injected सहयोगी रखती हैं। वास्तविक data तर्कों के रूप में यात्रा करता है, आमतौर पर एक बड़ा record या एक dictionary जिसे हर चरण पढ़ता और बदलता है।
- **एक main routine जो एक script की तरह पढ़ती है।** कहीं एक coordinator है जो चरण एक, फिर चरण दो, फिर चरण तीन call करता है, एक ही record आगे पास करते हुए। व्यावसायिक चरणों का क्रम बदलें और आप यह file संपादित करते हैं।
- **जहाँ आप अपेक्षा करेंगे वहाँ कोई inheritance या polymorphism नहीं।** विविधताएँ हर चरण के अंदर type codes पर `if` और `switch` से संभाली जाती हैं, इसलिए एक नए प्रकार का ग्राहक जोड़ने का मतलब हर उस चरण को छूना है जो ग्राहक प्रकार की परवाह करता है। यह codebase में [दोहराए गए स्विच](../दोहराए-गए-स्विच/) smell उत्पन्न करता है।
- **public fields वाली data classes।** क्योंकि हर चरण को साझा record पढ़ना और लिखना है, कुछ भी निजी नहीं हो सकता। invariants केवल लोगों के दिमाग़ में मौजूद हैं।
- **class diagrams जो कुछ नहीं कहते।** एक नवागंतुक को class diagram समझाने का प्रयास करें: classes के “calls” से आगे कोई संबंध नहीं। diagram एक समतल call graph है।

## कारण

- **procedural भाषाओं में पृष्ठभूमि।** C, COBOL, या Fortran में, या 1970 के दशक की top-down डिज़ाइन विधियों में प्रशिक्षित developers उस विघटन की ओर जाते हैं जिसे वे जानते हैं। Brown और अन्य object-oriented समझ की इस कमी को मुख्य मूल कारण के रूप में अलग करते हैं।
- **procedures के रूप में लिखी आवश्यकताएँ।** अगर विनिर्देश पढ़ता है “सिस्टम कुल गणना करेगा, फिर छूट लागू करेगा, फिर tax गणना करेगा”, तो एक शाब्दिक-सोच डिज़ाइन प्रति वाक्य एक class उत्पन्न करता है।
- **object-oriented अनुभव वाला कोई architect या वरिष्ठ समीक्षक नहीं।** कोई पहली क्रिया class को चुनौती नहीं देता, और आकार नक़ल से फैलता है।
- **ग़लत पढ़ी सलाह।** [एकल उत्तरदायित्व सिद्धांत](../एकल-उत्तरदायित्व-सिद्धांत/) कहता है कि एक class के पास बदलने का एक कारण होना चाहिए। यह नहीं कहता कि एक class के पास एक method होना चाहिए। जो टीमें इसे “प्रति class एक function” के रूप में पढ़ती हैं वे क्रिया द्वारा विघटित करती हैं।
- **handlers को प्रोत्साहित करने वाले frameworks।** command handlers, use-case interactors, और serverless functions वैध patterns हैं, लेकिन वे सारा व्यावसायिक तर्क handler में और domain में कुछ नहीं रखना आसान बनाते हैं।
- **जल्दबाज़ी।** एक procedure लिखना तेज़ है। एक व्यवहार का स्वामी होने के लिए सही object खोजने में domain के बारे में एक बातचीत लगती है, और समय-सीमा दबाव में वह बातचीत छोड़ दी जाती है।

## परिणाम

- **व्यवहार अपने data से दूर है।** यह समझने के लिए कि एक invoice कुल कैसे गणना होता है, आप तीन classes और वह साझा record पढ़ते हैं जिसे वे सभी बदलती हैं। यह [इन्फ़ॉर्मेशन एक्सपर्ट](../इन्फ़ॉर्मेशन-एक्सपर्ट/) का विपरीत है, जो कहता है कि एक ज़िम्मेदारी उस class को दें जिसके पास इसे पूरा करने की जानकारी है।
- **invariants लागू नहीं हैं।** जब कोई भी चरण `invoice.total` set कर सकता है, कुछ भी गारंटी नहीं देता कि कुल पंक्तियों से मेल खाता है। bugs उन्हें पैदा करने वाले चरण के बहुत बाद असंगत data के रूप में दिखते हैं।
- **बदलाव हर चरण से फैलते हैं।** एक field या एक नया प्रकार जोड़ने का मतलब हर उस class को छूना है जो record पढ़ती है। यह डिज़ाइन स्तर पर [शॉटगन सर्जरी](../शॉटगन-सर्जरी/) है।
- **पुन: उपयोग कम है।** `ApplyDiscounts` जैसा एक चरण सटीक record आकार और क्रम में सटीक बिंदु मानता है जहाँ यह चलता है। आप उस context को पुनरुत्पादित किए बिना इसे एक अलग प्रवाह से उपयोग नहीं कर सकते।
- **परीक्षण अटपटा है।** आप हर चरण का परीक्षण हाथ से एक पूरी तरह भरा record बनाकर करते हैं, अक्सर चरण के लिए अप्रासंगिक fields के साथ, और फिर उन fields पर assert करते हैं जिन्हें बाद के चरण overwrite करेंगे।
- **object-oriented overhead बना रहता है।** आपके पास अभी भी constructors, निर्भरता injection, interfaces, और mock objects हैं, इसलिए कोड एक ईमानदार procedural program से लंबा है जबकि उस encapsulation में से कुछ नहीं देता जो रस्म को उचित ठहराता है।
- **यह अन्य anti-patterns में बढ़ता है।** coordinator एक [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/) बन जाता है, और एक-method classes जो केवल data आगे पास करती हैं [पोल्टरगाइस्ट](../पोल्टरगाइस्ट/) classes बन जाती हैं।

## उदाहरण

यहाँ एक subscription व्यवसाय के लिए एक billing module है। हर चरण एक class है, और `InvoiceRecord` साझा, परिवर्तनशील, और किसी के स्वामित्व में नहीं है।

```typescript
type CustomerKind = "individual" | "business" | "nonprofit";

interface InvoiceRecord {
  customerId: string;
  customerKind: CustomerKind;
  country: string;
  lines: { description: string; quantity: number; unitPriceCents: number }[];
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  status: "draft" | "issued";
}

class CalculateSubtotal {
  execute(invoice: InvoiceRecord): void {
    invoice.subtotalCents = invoice.lines.reduce(
      (sum, line) => sum + line.quantity * line.unitPriceCents,
      0,
    );
  }
}

class ApplyDiscounts {
  execute(invoice: InvoiceRecord): void {
    switch (invoice.customerKind) {
      case "nonprofit":
        invoice.discountCents = Math.round(invoice.subtotalCents * 0.2);
        break;
      case "business":
        invoice.discountCents = invoice.subtotalCents > 100_000 ? 5_000 : 0;
        break;
      default:
        invoice.discountCents = 0;
    }
  }
}

class CalculateTax {
  private readonly vatRates: Record<string, number> = { DE: 0.19, FR: 0.2, NL: 0.21 };

  execute(invoice: InvoiceRecord): void {
    // Nonprofits are exempt; businesses self-assess under reverse charge.
    if (invoice.customerKind !== "individual") {
      invoice.taxCents = 0;
      return;
    }
    const rate = this.vatRates[invoice.country] ?? 0;
    invoice.taxCents = Math.round((invoice.subtotalCents - invoice.discountCents) * rate);
  }
}

class CalculateTotal {
  execute(invoice: InvoiceRecord): void {
    invoice.totalCents = invoice.subtotalCents - invoice.discountCents + invoice.taxCents;
  }
}

class IssueInvoice {
  execute(invoice: InvoiceRecord): void {
    invoice.status = "issued";
  }
}

// The "main program": the real design lives in this sequence.
export class BillingProcessor {
  private readonly steps = [
    new CalculateSubtotal(),
    new ApplyDiscounts(),
    new CalculateTax(),
    new CalculateTotal(),
    new IssueInvoice(),
  ];

  run(invoice: InvoiceRecord): InvoiceRecord {
    for (const step of this.steps) step.execute(invoice);
    return invoice;
  }
}
```

कोड साफ़-सुथरा दिखता है, और हर class छोटी है। समस्याएँ तब दिखती हैं जब आप इसे बदलते हैं:

- कोई `CalculateTax` के बाद रखे एक नए `ApplyCredits` चरण में `invoice.discountCents` set करके एक mid-cycle credit जोड़ता है। tax अब ग़लत आधार पर गणना होता है, और कुछ भी शिकायत नहीं करता।
- product एक चौथा ग्राहक प्रकार जोड़ता है, “शिक्षा”। दो files में दो `switch` statements बदलने होंगे, और compiler केवल तब मदद करता है जब कोई संपूर्णता जाँच जोड़ना याद रखे।
- कोई भी कोड एक invoice पर `status = "issued"` set कर सकता है जिसका कुल कभी गणना नहीं हुआ, या जारी होने के बाद पंक्तियाँ संपादित कर सकता है।
- हर परीक्षण नौ fields के साथ एक पूर्ण `InvoiceRecord` बनाता है, एक छूट नियम जाँचने के लिए भी।

## रीफ़ैक्टर किया गया समाधान

सुधार data में छिपी domain अवधारणाओं को खोजना और व्यवहार को उन पर ले जाना है। Brown और अन्य सुझाते हैं कि जब कोड बहुत आगे निकल गया हो तो आवश्यकताओं से डिज़ाइन फिर से बनाएँ, लेकिन व्यवहार में आप आमतौर पर क्रमिक रूप से refactor करते हैं: संज्ञाओं की पहचान करें, हर एक को वे चरण दें जो इसका data पढ़ते और लिखते हैं, और coordinator को सिकुड़ने दें। एक [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/) और एक [डोमेन मॉडल](../डोमेन-मॉडल/) के बीच Martin Fowler का अंतर यहाँ एक उपयोगी मार्गदर्शक है। एक transaction script एक वैध, ईमानदार procedure है; anti-pattern कई नक़ली objects में विभाजित एक transaction script है।

```typescript
type Money = number; // cents

interface InvoiceLine {
  readonly description: string;
  readonly quantity: number;
  readonly unitPriceCents: Money;
}

// Customer variation becomes polymorphism instead of switches.
interface BillingProfile {
  discountOn(subtotal: Money): Money;
  taxOn(taxableAmount: Money, country: string): Money;
}

const VAT_RATES: Readonly<Record<string, number>> = { DE: 0.19, FR: 0.2, NL: 0.21 };

export const individual: BillingProfile = {
  discountOn: () => 0,
  taxOn: (amount, country) => Math.round(amount * (VAT_RATES[country] ?? 0)),
};

export const business: BillingProfile = {
  discountOn: (subtotal) => (subtotal > 100_000 ? 5_000 : 0),
  taxOn: () => 0, // reverse charge
};

export const nonprofit: BillingProfile = {
  discountOn: (subtotal) => Math.round(subtotal * 0.2),
  taxOn: () => 0,
};

export class Invoice {
  private readonly lines: InvoiceLine[] = [];
  private credits: Money = 0;
  private issued = false;

  constructor(
    readonly customerId: string,
    private readonly profile: BillingProfile,
    private readonly country: string,
  ) {}

  addLine(line: InvoiceLine): void {
    this.assertDraft();
    if (line.quantity <= 0) throw new Error("Quantity must be positive");
    this.lines.push(line);
  }

  applyCredit(amount: Money): void {
    this.assertDraft();
    this.credits += amount;
  }

  get subtotal(): Money {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  get discount(): Money {
    return this.profile.discountOn(this.subtotal) + this.credits;
  }

  get tax(): Money {
    return this.profile.taxOn(Math.max(0, this.subtotal - this.discount), this.country);
  }

  get total(): Money {
    return Math.max(0, this.subtotal - this.discount + this.tax);
  }

  issue(): void {
    this.assertDraft();
    if (this.lines.length === 0) throw new Error("Cannot issue an empty invoice");
    this.issued = true;
  }

  get isIssued(): boolean {
    return this.issued;
  }

  private assertDraft(): void {
    if (this.issued) throw new Error("Invoice already issued");
  }
}

// Usage: the application service only coordinates; the rules live in the model.
const invoice = new Invoice("cus_4821", individual, "DE");
invoice.addLine({ description: "Pro plan, March", quantity: 1, unitPriceCents: 4_900 });
invoice.applyCredit(900);
invoice.issue();
console.log(invoice.total); // 4_000 net + 19% VAT = 4_760
```

ध्यान दें क्या बदला। कुल व्युत्पन्न हैं, इसलिए वे पंक्तियों से sync से बाहर नहीं जा सकते। credits निर्माण द्वारा tax से पहले लागू होते हैं, क्योंकि `tax` `discount` पढ़ता है। एक जारी invoice संपादनों से मना करता है। एक “शिक्षा” profile जोड़ना एक नया object है, और कुछ और नहीं बदलता। callers [invoice से इसका data माँगने के बजाय इसे बताते हैं कि क्या करना है](../बताएँ-पूछें-नहीं/)।

एक वास्तविक codebase के लिए एक व्यावहारिक क्रम:

1. **संज्ञाएँ सूचीबद्ध करें** जो आपकी क्रिया classes के तर्कों और fields में दिखती हैं। fields का हर आवर्ती समूह एक उम्मीदवार object है।
2. **सबसे शुद्ध चरण पहले ले जाएँ**, आमतौर पर एक गणना, उस object पर जो उस data का स्वामी है जिसे यह पढ़ता है, [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) का उपयोग करते हुए।
3. **fields को निजी बनाएँ** एक बार कोई बाहरी चरण उन्हें न लिखे, और setters को इरादा-प्रकट करने वाले methods से बदलें।
4. **type-code switches को polymorphism से बदलें** ([स्ट्रैटेजी](../स्ट्रैटेजी/) देखें) एक बार विविधता एक जगह दृश्य हो।
5. **ख़ाली चरण classes हटाएँ** और coordinator को सीधे domain call करने दें।

एक [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/) में अति-सुधार से बचें। लक्ष्य कई सुसंगत objects हैं, हर एक अपने data और नियमों का स्वामी, एक object नहीं जो हर पूर्व चरण को सोख ले।

## कब उपयोग करें

procedural संरचना एक पाप नहीं है। यह कई स्थितियों में सही चुनाव है, जब तक आप इसके बारे में ईमानदार हैं:

- **वास्तव में प्रोसीजरल समस्याएँ।** डेटा पाइपलाइनें, बैच जॉब, [extract, transform, load](https://en.wikipedia.org/wiki/Extract,_transform,_load) प्रक्रियाएँ, और कंपाइलर स्वाभाविक रूप से रूपांतरणों के क्रम हैं। उन पर ऑब्जेक्ट थोपने के बजाय उन्हें फ़ंक्शनों या [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/) के रूप में मॉडल करें।
- **सरल व्यावसायिक तर्क।** जब हर संचालन कम साझा नियम तर्क वाली एक छोटी स्क्रिप्ट है, तो एक [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/) एक डोमेन मॉडल से सरल है, और फ़ाउलर ठीक उसी मामले के लिए इसकी अनुशंसा करते हैं।
- **फ़ंक्शनल प्रोग्रामिंग शैली।** अपरिवर्तनीय डेटा प्रकारों पर शुद्ध फ़ंक्शन एक जानबूझकर डिज़ाइन हैं, यह एंटी-पैटर्न नहीं। अंतर यह है कि एक फ़ंक्शनल डिज़ाइन अवैध स्थितियों को अप्रस्तुत करने योग्य बनाने के लिए प्रकारों का उपयोग करता है, जबकि एंटी-पैटर्न परिवर्तनशील साझा रिकॉर्ड उपयोग करता है।
- **पतली एप्लिकेशन सेवाएँ।** एक कमांड हैंडलर जो एक एग्रीगेट लोड करता है, एक मेथड कॉल करता है, और इसे सहेजता है एक समन्वयक है, और वह इसका काम है। एंटी-पैटर्न तब शुरू होता है जब हैंडलर व्यावसायिक नियम भी रखता है।

## कब उपयोग न करें

- **जब domain में समृद्ध नियम और invariants हैं।** billing, बीमा, scheduling, और inventory के नियम हैं जो हमेशा लागू होने चाहिए। उन्हें ऐसे objects में रखें जो उन्हें लागू कर सकें।
- **जब प्रकार द्वारा विविधता फैल रही है।** अगर कई चरण classes एक ही type code पर `switch` करती हैं, तो polymorphism आपको हर नए मामले के लिए उन सभी को संपादित करने से बचाएगा।
- **जब कई प्रवाह एक ही data साझा करते हैं।** एक बार तीन या चार प्रक्रियाएँ एक ही record पढ़ें और बदलें, स्वामित्व स्पष्ट होना चाहिए वरना bugs क्रम से आएँगे।
- **जब आप पहले से object-oriented कर चुका रहे हैं।** अगर codebase में हर जगह निर्भरता injection, interfaces, और mocks हैं, तो या तो objects के लाभ पाएँ या रस्म छोड़ें और ईमानदार functions लिखें।

## संबंधित पैटर्न

- [एनीमिक डोमेन मॉडल](../एनीमिक-डोमेन-मॉडल/): उसी समस्या का data पक्ष; Functional Decomposition व्यवहार पक्ष है।
- [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/): एक विघटित डिज़ाइन में coordinator अक्सर एक में बढ़ता है, और एक god object को बुरी तरह refactor करना क्रिया classes उत्पन्न कर सकता है।
- [पोल्टरगाइस्ट](../पोल्टरगाइस्ट/): अल्पकालिक चरण classes जो केवल data आगे पास करती हैं poltergeists हैं।
- [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/): जब तर्क सरल हो तो ईमानदार, एकल-procedure विकल्प।
- [डोमेन मॉडल](../डोमेन-मॉडल/): जब तर्क सरल न हो तो लक्ष्य डिज़ाइन।
- [इन्फ़ॉर्मेशन एक्सपर्ट](../इन्फ़ॉर्मेशन-एक्सपर्ट/): GRASP (General Responsibility Assignment Software Patterns) सिद्धांत जो तय करता है कि हर व्यवहार कहाँ जाना चाहिए।
- [बताएँ, पूछें नहीं](../बताएँ-पूछें-नहीं/): वह शैली जो callers को इस पर गणना करने के लिए data बाहर खींचने से रोकती है।
- [एकल उत्तरदायित्व सिद्धांत](../एकल-उत्तरदायित्व-सिद्धांत/): अक्सर “प्रति class एक method” के रूप में ग़लत पढ़ा जाता है, जो इस anti-pattern को प्रोत्साहित करता है।

## संदर्भ और आगे पढ़ने के लिए

- William J. Brown, Raphael C. Malveau, Hays W. “Skip” McCormick III, और Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998। Functional Decomposition के लिए मूल सूची प्रविष्टि।
- David L. Parnas, “On the Criteria To Be Used in Decomposing Systems into Modules”, *Communications of the ACM* 15(12), 1972। दिखाता है कि प्रसंस्करण चरणों द्वारा विघटन डिज़ाइन निर्णयों द्वारा विघटन से बदतर modules क्यों उत्पन्न करता है। <https://doi.org/10.1145/361598.361623>
- Bertrand Meyer, *Object-Oriented Software Construction*, दूसरा संस्करण, Prentice Hall, 1997। software संरचना के आधार के रूप में top-down functional डिज़ाइन की एक निरंतर आलोचना।
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। Transaction Script और Domain Model परिभाषित करता है और कब किसे चुनना है। <https://martinfowler.com/eaaCatalog/>
- Martin Fowler, “AnemicDomainModel”, martinfowler.com, 2003। <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। ऊपर उपयोग किए Move Function और Replace Conditional with Polymorphism refactorings। <https://refactoring.com/>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। व्यवहार के स्वामी होने वाले domain objects कैसे खोजें।
- Craig Larman, *Applying UML and Patterns*, तीसरा संस्करण, Prentice Hall, 2004। GRASP सिद्धांत, Information Expert सहित।
- Wikipedia, “Functional decomposition”। <https://en.wikipedia.org/wiki/Functional_decomposition>
