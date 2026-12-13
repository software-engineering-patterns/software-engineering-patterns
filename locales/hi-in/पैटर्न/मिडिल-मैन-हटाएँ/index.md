---
title: मिडिल मैन हटाएँ
slug: मिडिल-मैन-हटाएँ
category: refactorings
kind: refactoring
summary: जब एक class अपने interface का अधिकांश भाग किसी अन्य object को calls आगे भेजने में खर्च करती है, तो clients को delegate दें और उन्हें इसे सीधे call करने दें, forwarding methods को हटाते हुए।
aliases:
  - मिडिल मैन हटाएँ
  - बिचौलिया हटाएँ
  - Remove Middle Man
tags:
  - refactoring
  - encapsulation
  - delegation
  - simplification
related:
  - डेलिगेट-छिपाएँ
  - मिडिल-मैन
  - मैसेज-चेन
  - डिमीटर-का-नियम
  - क्लास-इनलाइन-करें
  - फ़ंक्शन-इनलाइन-करें
  - प्रॉक्सी
  - डेलिगेशन
---
# मिडिल मैन हटाएँ

## सारांश

Remove Middle Man एक class से प्रत्यायोजित methods हटाता है और उस object को उजागर करता है जिसे वे प्रत्यायोजित करते हैं, ताकि clients इसे सीधे call करें। यह [डेलिगेट छिपाएँ](../डेलिगेट-छिपाएँ/) का उलटा है। आप इस तक तब पहुँचते हैं जब delegate छिपाना बहुत आगे चला गया है: server class एक-पंक्ति forwarding methods की एक लंबी सूची में बदल गई है, delegate पर हर नए feature को server पर एक और forwarding method की आवश्यकता है, और server अपना कोई अर्थ नहीं जोड़ता। वह स्थिति [मिडिल मैन](../मिडिल-मैन/) code smell है।

## प्रेरणा

Hide Delegate एक अच्छी refactoring है जिसकी लागत चुपचाप बढ़ती है। हर प्रत्यायोजित method लिखने में सस्ता है। लेकिन हर बार जब delegate एक feature प्राप्त करता है जिसे clients चाहते हैं, किसी को server में एक मेल खाता method जोड़ना पड़ता है। एक वर्ष के बाद, server का interface delegate के interface की आधी प्रति है, और server की अपनी ज़िम्मेदारियाँ pass-throughs के बीच खोजना कठिन है।

यह तब है जब encapsulation अपनी क़ीमत चुकाना बंद कर देता है। एक delegate छिपाने का बिंदु clients को संरचना में बदलावों से बचाना था। लेकिन अगर clients को delegate द्वारा प्रदान की जाने वाली लगभग हर चीज़ की ज़रूरत है, तो वे पहले से इसके पूर्ण interface पर निर्भर हैं, केवल एक proxy के ज़रिए जिसे हाथ से sync में रखना पड़ता है। forwarding परत server की तरफ़ एक [आलसी एलिमेंट](../आलसी-एलिमेंट/) बन गई है: कोड जो मौजूद रहने के लिए मौजूद है।

Fowler आगे-पीछे के बारे में शांत हैं। *Refactoring* में वे नोट करते हैं कि पहले से जानना कठिन है कि कितना छिपाना सही मात्रा है, और कि आपको जानने की ज़रूरत नहीं है: Hide Delegate और Remove Middle Man आपको सिस्टम के बदलने पर समायोजित करने देते हैं। [डिमीटर का नियम](../डिमीटर-का-नियम/) एक उपयोगी मार्गदर्शक है, और Fowler ने कहा है कि वे पसंद करेंगे कि इसे “occasionally useful suggestion of Demeter” कहा जाए, क्योंकि इसे यांत्रिक रूप से लागू करना ठीक वही फूले हुए middle men उत्पन्न करता है जिन्हें यह refactoring हटाती है।

संकेत कि एक class एक middle man बन गई है:

- **इसके अधिकांश public methods एक ही field को एक-पंक्ति forwards हैं।**
- **delegate में एक feature जोड़ने का मतलब नियमित रूप से server में भी एक method जोड़ना है**, बिना किसी अन्य बदलाव के।
- **forwarding method नाम एक prefix ले जाते हैं** जो delegate को नाम देता है (`supplierEmail`, `supplierPhone`, `supplierLeadTimeDays`)। prefix delegate है, बाहर निकलने की कोशिश करता।
- **समीक्षक “यह class क्या करती है?” का उत्तर नहीं दे सकते** यह सूचीबद्ध किए बिना कि दूसरी class क्या करती है।

middle man हटाने का मतलब सभी प्रत्यायोजन हटाना नहीं है। एक विशिष्ट परिणाम मिश्रित है: clients को इसकी सामान्य features के लिए delegate तक प्रत्यक्ष पहुँच मिलती है, जबकि server कुछ प्रत्यायोजित methods रखता है जहाँ यह एक नियम, एक default, या एक अनुवाद जोड़ता है। लक्ष्य यह है कि हर शेष forwarding method एक ऐसे कारण से वहाँ है जिसे आप बता सकते हैं।

## प्रक्रिया

1. **server पर delegate के लिए एक getter बनाएँ**, अगर एक पहले से मौजूद नहीं है।
2. **एक प्रत्यायोजित method के हर client उपयोग के लिए, इसे getter के ज़रिए एक call से बदलें** (`item.supplierEmail` `item.supplier.email` बन जाता है)। हर बदलाव के बाद, या एक module में एक batch के बाद परीक्षण करें।
3. **प्रत्यायोजित method हटाएँ जब कोई client इसका उपयोग नहीं करता।** TypeScript में, method हटाना और compile करना हर शेष caller को सूचीबद्ध करता है। methods के लिए “inline” समर्थन वाले editors चरण 2 और 3 एक साथ कर सकते हैं: यह हर forwarding method पर लागू [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/) है।
4. **उन प्रत्यायोजित methods को रखें जो व्यवहार जोड़ते हैं।** कुछ भी जो आगे भेजने से अधिक करता है, जैसे दो स्रोतों के बीच चुनना या एक default लागू करना, server पर रहता है, और अब जब यह अलग दिखता है तो एक बेहतर नाम का हक़दार हो सकता है।

## उदाहरण

एक warehouse management सिस्टम stocked items को track करता है। हर item का एक supplier है। वर्षों के Hide Delegate, कर्तव्यनिष्ठा से लागू, ने यह उत्पन्न किया:

```typescript
export class Supplier {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly email: string,
    readonly phone: string,
    readonly leadTimeDays: number,
    readonly minimumOrderUnits: number,
    readonly currency: string,
    readonly paymentTermsDays: number,
  ) {}
}

export class InventoryItem {
  constructor(
    readonly sku: string,
    readonly description: string,
    public onHand: number,
    readonly reorderPoint: number,
    private readonly supplier: Supplier,
    private readonly leadTimeOverrideDays?: number,
  ) {}

  get supplierId(): string { return this.supplier.id; }
  get supplierName(): string { return this.supplier.name; }
  get supplierEmail(): string { return this.supplier.email; }
  get supplierPhone(): string { return this.supplier.phone; }
  get supplierMinimumOrderUnits(): number { return this.supplier.minimumOrderUnits; }
  get supplierCurrency(): string { return this.supplier.currency; }
  get supplierPaymentTermsDays(): number { return this.supplier.paymentTermsDays; }

  get leadTimeDays(): number {
    return this.leadTimeOverrideDays ?? this.supplier.leadTimeDays;
  }

  needsReorder(): boolean {
    return this.onHand <= this.reorderPoint;
  }
}
```

purchasing module purchase orders बनाता है, इसलिए इसे supplier के बारे में लगभग सब कुछ चाहिए:

```typescript
// purchasing.ts
export interface PurchaseOrderDraft {
  supplierId: string;
  sendTo: string;
  currency: string;
  paymentTermsDays: number;
  lines: { sku: string; units: number }[];
  expectedBy: Date;
}

export function draftPurchaseOrder(item: InventoryItem, today: Date): PurchaseOrderDraft {
  const units = Math.max(item.reorderPoint * 2 - item.onHand, item.supplierMinimumOrderUnits);
  const expectedBy = new Date(today);
  expectedBy.setDate(expectedBy.getDate() + item.leadTimeDays);
  return {
    supplierId: item.supplierId,
    sendTo: item.supplierEmail,
    currency: item.supplierCurrency,
    paymentTermsDays: item.supplierPaymentTermsDays,
    lines: [{ sku: item.sku, units }],
    expectedBy,
  };
}
```

पिछले sprint एक developer ने `Supplier` में एक `preferredOrderingChannel` field जोड़ा और class में कोई अन्य बदलाव किए बिना `InventoryItem` में भी `supplierPreferredOrderingChannel` जोड़ना पड़ा। वह क्षण था यह नोटिस करने का कि `InventoryItem` supplier data के लिए एक middle man है।

**चरण 1: delegate को उजागर करें।** यहाँ इसके लिए केवल constructor parameter से `private` हटाना आवश्यक है। `Supplier` अपरिवर्तनीय है, इसलिए इसे बाँटना सुरक्षित है।

**चरण 2 और 3: clients को delegate पर ले जाएँ और forwards हटाएँ।**

**चरण 4: उसे रखें जो अपनी जगह कमाता है।** `leadTimeDays` एक शुद्ध forward नहीं है: यह एक प्रति-item override लागू करता है। clients को उस नियम के बारे में नहीं जानना चाहिए, इसलिए यह `InventoryItem` पर रहता है, अब स्पष्ट रूप से वहाँ होने के कारण वाले एकमात्र supplier-संबंधित method के रूप में दिखता।

```typescript
export class InventoryItem {
  constructor(
    readonly sku: string,
    readonly description: string,
    public onHand: number,
    readonly reorderPoint: number,
    readonly supplier: Supplier,
    private readonly leadTimeOverrideDays?: number,
  ) {}

  get leadTimeDays(): number {
    return this.leadTimeOverrideDays ?? this.supplier.leadTimeDays;
  }

  needsReorder(): boolean {
    return this.onHand <= this.reorderPoint;
  }
}

// purchasing.ts
export function draftPurchaseOrder(item: InventoryItem, today: Date): PurchaseOrderDraft {
  const { supplier } = item;
  const units = Math.max(item.reorderPoint * 2 - item.onHand, supplier.minimumOrderUnits);
  const expectedBy = new Date(today);
  expectedBy.setDate(expectedBy.getDate() + item.leadTimeDays);
  return {
    supplierId: supplier.id,
    sendTo: supplier.email,
    currency: supplier.currency,
    paymentTermsDays: supplier.paymentTermsDays,
    lines: [{ sku: item.sku, units }],
    expectedBy,
  };
}

// usage
const acmePaper = new Supplier("SUP-17", "Acme Paper Co.", "orders@acmepaper.example",
  "+1-555-0142", 10, 500, "USD", 30);
const item = new InventoryItem("PAP-A4-80", "A4 copy paper, 80 gsm", 120, 400, acmePaper, 7);

if (item.needsReorder()) {
  const po = draftPurchaseOrder(item, new Date(2026, 11, 1));
  console.log(po.sendTo, po.lines[0].units, po.expectedBy.toDateString());
  // orders@acmepaper.example 680 Tue Dec 08 2026
}
```

`InventoryItem` ने सात methods खोए और अब वह पढ़ता है जो यह है: stock स्तर, पुनः order नियम, और एक supplier-व्युत्पन्न मान जो item पर निर्भर करता है। नए supplier fields inventory कोड को छुए बिना purchasing तक पहुँचते हैं। लागत यह है कि `purchasing.ts` अब जानता है कि items के suppliers हैं, जो यह हमेशा प्रभावी रूप से जानता था; श्रृंखला `item.supplier.email` domain में एक वास्तविक संबंध को दर्शाती है।

## कब उपयोग करें

- **जब एक क्लास का अधिकांश इंटरफ़ेस एक डेलिगेट को आगे भेजना है।** क्लास एक [मिडिल मैन](../मिडिल-मैन/) है, और क्लाइंट डेलिगेट से बात करते हुए सरल होंगे।
- **जब डेलिगेट में हर बदलाव सर्वर में एक मेल खाते बदलाव को मजबूर करता है।** वह सिंक्रनाइज़ेशन काम लाभ के बिना छिपाने की लागत है।
- **जब क्लाइंट को वैसे भी डेलिगेट के पूर्ण इंटरफ़ेस की ज़रूरत है।** अगर एक मॉड्यूल फ़ॉरवर्ड के ज़रिए आठ में से सात डेलिगेट फ़ीचर का उपयोग करता है, तो यह डेलिगेट पर निर्भर है; उस निर्भरता को ईमानदार बनाएँ।
- **जब फ़ॉरवर्डिंग सर्वर की अपनी ज़िम्मेदारियों को धुँधला करती है।** पास-थ्रू हटाना पाठकों को देखने देता है कि क्लास वास्तव में क्या करती है।
- **छिपाने का कारण चले जाने के बाद।** शायद डेलिगेट एक बार बदले जाने या पुनर्गठित होने की संभावना थी, और तब से यह स्थिर हो गया है। सुरक्षात्मक परत की अब ज़रूरत नहीं है।

## कब उपयोग न करें

- **जब forwarding ही बिंदु है।** एक [प्रॉक्सी](../प्रॉक्सी/), [डेकोरेटर](../डेकोरेटर/), या [अडैप्टर](../अडैप्टर/) design द्वारा प्रत्यायोजित करता है: पहुँच नियंत्रित करने, व्यवहार जोड़ने, या एक interface का अनुवाद करने के लिए। हर forward कुछ करता है, भले ही यह केवल logging या lazy loading के लिए एक hook हो। यह एक middle man नहीं है।
- **जब forwarding methods एक नियम जोड़ते हैं।** एक method जो एक default चुनता है, एक override लागू करता है, या दो स्रोतों को मिलाता है वास्तविक व्यवहार है। इसे server पर रखें, जैसे ऊपर `leadTimeDays` के साथ।
- **जब delegate अस्थिर है।** अगर server के पीछे की संरचना बदलने वाली है, तो इसे उजागर करना बाद में [मैसेज चेन](../मैसेज-चेन/) और [शॉटगन सर्जरी](../शॉटगन-सर्जरी/) को आमंत्रित करता है। Hide Delegate उस मामले के लिए मौजूद है।
- **एक module या service सीमा पर।** अगर server एक package का public API है और delegate आंतरिक है, तो delegate को उजागर करना उन उपभोक्ताओं को implementation विवरण लीक करता है जिन्हें आप update नहीं कर सकते। एक subsystem पर एक [फ़साड](../फ़साड/) को अपने forwards रखने चाहिए।
- **जब केवल कुछ methods आगे भेजते हैं।** अपने भरपूर व्यवहार वाली एक class पर दो या तीन प्रत्यायोजित methods एक smell नहीं हैं। उन्हें छोड़ दें।

## उलटी रीफ़ैक्टरिंग

[डेलिगेट छिपाएँ](../डेलिगेट-छिपाएँ/) ठीक उलटा है। यह एक forwarding method जोड़ता है ताकि clients server के ज़रिए delegate तक नेविगेट करना बंद करें। एक codebase के जीवनकाल में दोनों दिशाओं में चलने की अपेक्षा करें, छिपाने की मात्रा को समायोजित करते हुए जैसे-जैसे आप सीखते हैं कि कौन सी संरचनाएँ स्थिर हैं और कौन सी नहीं। अगर, middle man हटाने के बाद, server के पास अपना लगभग कुछ नहीं बचता, तो इसे इसके delegate या इसके clients में पूरी तरह मोड़ने के लिए [क्लास इनलाइन करें](../क्लास-इनलाइन-करें/) पर विचार करें।

## संबंधित पैटर्न

- [डेलिगेट छिपाएँ](../डेलिगेट-छिपाएँ/): उलटा, जो वह forwarding जोड़ता है जिसे यह refactoring हटाती है।
- [मिडिल मैन](../मिडिल-मैन/): वह code smell जिसका यह refactoring इलाज करती है।
- [मैसेज चेन](../मैसेज-चेन/): उलटी smell; बहुत अधिक छिपाव हटाना इसे वापस लाता है।
- [डिमीटर का नियम](../डिमीटर-का-नियम/): delegates छिपाने के पीछे का सिद्धांत, यांत्रिक रूप से के बजाय विवेक के साथ सबसे अच्छा लागू।
- [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/): हर forwarding method पर लागू यांत्रिक कदम।
- [क्लास इनलाइन करें](../क्लास-इनलाइन-करें/): अगला कदम जब एक class एक middle man के अलावा कुछ नहीं है।
- [प्रॉक्सी](../प्रॉक्सी/): एक pattern जो जानबूझकर आगे भेजता है और इसे एक middle man नहीं समझा जाना चाहिए।
- [डेलिगेशन](../डेलिगेशन/): इस refactoring और इसके उलटे दोनों में काम करने वाला तंत्र।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 7, “Encapsulation”, Hide Delegate के तुरंत बाद Remove Middle Man प्रस्तुत करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Remove Middle Man”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/removeMiddleMan.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। मूल प्रविष्टि, “Moving Features Between Objects” अध्याय में, और अध्याय 3 में Middle Man smell।
- Karl J. Lieberherr और Ian M. Holland, “Assuring Good Style for Object-Oriented Programs”, *IEEE Software*, volume 6, issue 5, 1989। Law of Demeter, जिसका अति-उत्साही अनुप्रयोग middle men उत्पन्न करता है।
- Andrew Hunt और David Thomas, *The Pragmatic Programmer*, Addison-Wesley, 1999। Demeter-शैली decoupling और कई छोटे wrapper methods के overhead के बीच समझौते पर चर्चा करता है।
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Proxy, Decorator, और Adapter, वे patterns जहाँ forwarding जानबूझकर है।
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018। उथली, ख़राब विभाजित classes के संकेत के रूप में pass-through methods की चर्चा।
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003। Middle Man और Message Chains पर अभ्यास।
- Wikipedia, “Delegation pattern”। <https://en.wikipedia.org/wiki/Delegation_pattern>
