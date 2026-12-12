---
title: एकल उत्तरदायित्व सिद्धांत
slug: एकल-उत्तरदायित्व-सिद्धांत
category: principles
kind: principle
summary: एक ही कारण से बदलने वाले कोड को साथ इकट्ठा करें, और अलग कारणों से बदलने वाले कोड को अलग करें, ताकि हर मॉड्यूल हितधारकों के एक समूह को जवाब दे।
aliases:
  - एकल ज़िम्मेदारी सिद्धांत
  - SRP
tags:
  - solid
  - cohesion
  - object-oriented-design
  - modularity
related:
  - सरोकारों-का-पृथक्करण
  - हाई-कोहेज़न
  - इंटरफ़ेस-पृथक्करण-सिद्धांत
  - सामान्य-क्लोज़र-सिद्धांत
  - डाइवर्जेंट-चेंज
  - गॉड-ऑब्जेक्ट
  - क्लास-निकालें
  - शॉटगन-सर्जरी
---
# एकल उत्तरदायित्व सिद्धांत

## सारांश

एकल उत्तरदायित्व सिद्धांत (SRP) कहता है कि एक मॉड्यूल के बदलने का एक कारण होना चाहिए। व्यवहार में इसका मतलब है कि लोगों का एक समूह, ज़रूरतों के एक समूह के साथ, कोड के किसी दिए गए टुकड़े के लिए बदलाव अनुरोधों का स्रोत होना चाहिए। जब अलग प्राथमिकताओं वाले दो समूह एक क्लास साझा करते हैं, तो उनमें से एक के लिए किया गया बदलाव चुपचाप दूसरे को तोड़ सकता है, और SRP आपको उन हिस्सों को अलग करने को कहता है।

## कथन

*Agile Software Development: Principles, Patterns, and Practices* (2002) से Robert C. Martin का मूल शब्दांकन है:

> एक क्लास के बदलने का केवल एक कारण होना चाहिए।

क्योंकि “बदलने का कारण” फिसलन भरा साबित हुआ, Martin ने *Clean Architecture* (2017) में इसे लोगों के संदर्भ में फिर से कहा:

> एक मॉड्यूल एक, और केवल एक, एक्टर के प्रति ज़िम्मेदार होना चाहिए।

यहाँ एक एक्टर एक भूमिका है, उपयोगकर्ताओं या हितधारकों का एक समूह जो सिस्टम को एक ही तरह बदलना चाहता है: वित्त टीम, वेयरहाउस, अनुपालन कार्यालय, डेटाबेस प्रशासक। यह सिद्धांत SOLID संक्षिप्त नाम में “S” है।

## उत्पत्ति

यह विचार अपने नाम से पुराना है। 1970 के दशक में, Larry Constantine, Edward Yourdon, Tom DeMarco और Meilir Page-Jones ने [संसक्ति](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) को एक मॉड्यूल के भीतर के तत्वों की कार्यात्मक संबद्धता के रूप में वर्णित किया, और तर्क दिया कि अत्यधिक सुसंगत मॉड्यूल समझने और बदलने में आसान हैं। David Parnas ने अपने 1972 के पेपर “On the Criteria To Be Used in Decomposing Systems into Modules” में एक संबंधित तर्क दिया: एक सिस्टम को बदलने की संभावना वाले डिज़ाइन निर्णयों के आसपास विघटित करें, और हर निर्णय को एक मॉड्यूल के भीतर छिपाएँ।

Martin ने विचारों के इस समूह को एक नाम और एक तीक्ष्ण टेस्ट दिया, और इसे ऑब्जेक्ट-ओरिएंटेड डिज़ाइन के अपने सिद्धांतों में से एक के रूप में प्रकाशित किया, सबसे पूर्ण रूप से 2002 में *Agile Software Development* में। Martin स्पष्ट रूप से DeMarco और Page-Jones को श्रेय देते हैं और SRP को उन शक्तियों के संदर्भ में संसक्ति के अपने पुनर्कथन के रूप में वर्णित करते हैं जो एक मॉड्यूल को बदलने का कारण बनती हैं। लगभग 2004 में, Michael Feathers ने देखा कि Martin के पाँच सिद्धांत SOLID बनाते हैं, और संक्षिप्त नाम चल पड़ा। 2014 की एक ब्लॉग पोस्ट, “The Single Responsibility Principle”, में Martin ने आम व्याख्या “एक क्लास को एक काम करना चाहिए” का विरोध किया और सिद्धांत को बदलाव माँगने वाले लोगों से जोड़ा, जिससे *Clean Architecture* में एक्टर-आधारित शब्दांकन आया।

## व्याख्या

सबसे आम गलत व्याख्या है “हर क्लास को केवल एक काम करना चाहिए।” वह व्याख्या इतनी छोटी क्लासों की ओर ले जाती है कि हर एक लगभग कुछ नहीं करती, और ऐसे डिज़ाइनों की ओर जहाँ एक फ़ीचर फ़ॉलो करने के लिए आपको बारह फ़ाइलें खोलनी पड़ती हैं। “एक काम करो” फ़ंक्शन के लिए अच्छी सलाह है, और यह एक अलग नियम है।

SRP बदलाव के बारे में है, और बदलाव लोगों से आता है। पूछें: कौन मुझसे इस कोड को बदलने को कहेगा? अगर उत्तर है “टैक्स नियम बदलने पर वित्त टीम” और साथ ही “इनवॉइस ईमेल को फिर से ब्रांड करने पर मार्केटिंग” और साथ ही “डेटाबेस माइग्रेट करने पर ऑपरेशंस”, तो इस मॉड्यूल के बदलने के तीन कारण हैं। उनमें से हर समूह अपनी समय-सारणी पर, अपनी प्राथमिकताओं के साथ काम करता है, और उनमें से कोई दूसरों के बारे में नहीं जानता।

ख़तरा आकस्मिक कपलिंग है। मान लीजिए एक `Invoice` क्लास वित्त के लिए कुल की गणना करती है और मार्केटिंग के लिए HTML ईमेल भी रेंडर करती है, और दोनों राशियों को राउंड करने वाला एक private हेल्पर साझा करते हैं। मार्केटिंग माँगती है कि राशियाँ पिछले शून्यों के बिना दिखें, एक डेवलपर साझा हेल्पर में बदलाव करता है, और अब अकाउंटिंग सिस्टम को भेजे गए कुल अलग तरह से राउंड होते हैं। वित्त में किसी ने कुछ नहीं माँगा, और वित्त में किसी ने बदलाव की समीक्षा नहीं की। SRP यही विफलता रोकता है।

दूसरी लागत मर्ज दबाव है। जब दो टीमें असंबंधित कारणों से एक ही फ़ाइल संपादित करती हैं, तो वे वर्ज़न कंट्रोल में, कोड समीक्षा में और डिप्लॉयमेंट में टकराती हैं। अलग कारणों से बदलने वाला कोड अलग जगहों पर रहना चाहिए ताकि वे बदलाव स्वतंत्र रहें।

इस तरह देखें तो, SRP एक ऐसे पैटर्न का मॉड्यूल-स्तरीय रूप है जो हर पैमाने पर दिखता है। फ़ंक्शन स्तर पर यह “एक काम करो” है। क्लास स्तर पर यह SRP है। पैकेज स्तर पर यह [सामान्य क्लोज़र सिद्धांत](../सामान्य-क्लोज़र-सिद्धांत/) है: साथ बदलने वाली क्लासें साथ होनी चाहिए। आर्किटेक्चर स्तर पर यह बिज़नेस क्षमताओं के आसपास सर्विस और [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) सीमाएँ खींचने की प्रेरणा है।

## उदाहरण

यह रही एक ऑनलाइन दुकान की एक ऑर्डर इनवॉइसिंग क्लास। यह साफ़-सुथरी दिखती है, और हर मेथड इनवॉइस के बारे में है।

```typescript
interface LineItem {
  sku: string;
  description: string;
  quantity: number;
  unitPriceCents: number;
  taxRate: number; // for example 0.2 for 20%
}

interface Order {
  id: string;
  customerEmail: string;
  customerName: string;
  items: LineItem[];
  placedAt: Date;
}

interface SqlClient {
  query(sql: string, params: unknown[]): Promise<void>;
}

// Before: one class, three actors.
export class InvoiceService {
  constructor(private readonly db: SqlClient) {}

  // Finance: tax and totals.
  totalCents(order: Order): number {
    return order.items.reduce((sum, item) => {
      const net = item.quantity * item.unitPriceCents;
      return sum + this.round(net * (1 + item.taxRate));
    }, 0);
  }

  // Marketing: the customer-facing email.
  renderEmail(order: Order): string {
    const rows = order.items
      .map((i) => `<tr><td>${i.description}</td><td>${this.round(i.unitPriceCents) / 100}</td></tr>`)
      .join("");
    return `<h1>Thanks, ${order.customerName}!</h1><table>${rows}</table>
      <p>Total: ${this.totalCents(order) / 100}</p>`;
  }

  // Operations: storage layout.
  async save(order: Order): Promise<void> {
    await this.db.query(
      "INSERT INTO invoices (order_id, total_cents, issued_at) VALUES ($1, $2, $3)",
      [order.id, this.totalCents(order), order.placedAt],
    );
  }

  // Shared by all three. A change for one actor affects the others.
  private round(cents: number): number {
    return Math.round(cents);
  }
}
```

तीन समूह यहाँ बदलाव माँग सकते हैं: वित्त (टैक्स नियम, राउंडिंग मोड), मार्केटिंग (ईमेल लेआउट, शब्दावली), और ऑपरेशंस (स्कीमा, स्टोरेज इंजन)। साझा `round` हेल्पर जाल है।

SRP लागू करने के बाद, हर एक्टर को अपना मॉड्यूल मिलता है, और एक पतला समन्वयक उन्हें जोड़ता है।

```typescript
// Finance owns this. Rounding rules live here and nowhere else.
export class InvoiceCalculator {
  lineTotalCents(item: LineItem): number {
    const net = item.quantity * item.unitPriceCents;
    return Math.round(net * (1 + item.taxRate)); // round half up, per line
  }

  totalCents(order: Order): number {
    return order.items.reduce((sum, item) => sum + this.lineTotalCents(item), 0);
  }
}

// Marketing owns this. It formats numbers it is given and computes nothing.
export class InvoiceEmailRenderer {
  private readonly money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

  render(order: Order, totalCents: number): { subject: string; html: string } {
    const rows = order.items
      .map((i) => `<tr><td>${i.description}</td><td>${this.money.format(i.unitPriceCents / 100)}</td></tr>`)
      .join("");
    return {
      subject: `Your order ${order.id}`,
      html: `<h1>Thanks, ${order.customerName}!</h1><table>${rows}</table>
        <p>Total: ${this.money.format(totalCents / 100)}</p>`,
    };
  }
}

// Operations owns this. Schema changes stop here.
export class InvoiceRepository {
  constructor(private readonly db: SqlClient) {}

  async save(orderId: string, totalCents: number, issuedAt: Date): Promise<void> {
    await this.db.query(
      "INSERT INTO invoices (order_id, total_cents, issued_at) VALUES ($1, $2, $3)",
      [orderId, totalCents, issuedAt],
    );
  }
}

interface Mailer {
  send(to: string, subject: string, html: string): Promise<void>;
}

// The use case: coordinates, owns no business rule of its own.
export class IssueInvoice {
  constructor(
    private readonly calculator: InvoiceCalculator,
    private readonly renderer: InvoiceEmailRenderer,
    private readonly repository: InvoiceRepository,
    private readonly mailer: Mailer,
  ) {}

  async execute(order: Order): Promise<void> {
    const total = this.calculator.totalCents(order);
    await this.repository.save(order.id, total, order.placedAt);
    const email = this.renderer.render(order, total);
    await this.mailer.send(order.customerEmail, email.subject, email.html);
  }
}
```

और उपयोग में:

```typescript
declare const db: SqlClient;
declare const mailer: Mailer;
declare const order: Order;

const issueInvoice = new IssueInvoice(
  new InvoiceCalculator(),
  new InvoiceEmailRenderer(),
  new InvoiceRepository(db),
  mailer,
);
await issueInvoice.execute(order);
```

अब जब मार्केटिंग एक नया ईमेल लेआउट चाहती है, तो diff केवल `InvoiceEmailRenderer` को छूता है, वित्त को उसकी समीक्षा की ज़रूरत नहीं, और अकाउंटिंग कुल दुर्घटनावश नहीं बदल सकते। जब वित्त बैंकर राउंडिंग पर जाता है, तो ईमेल नया कुल अपने आप ले लेता है क्योंकि वह कुल की गणना करने के बजाय उसे पाता है। ध्यान दें कि परिणाम में चार छोटी क्लासें हैं, चौदह नहीं: विभाजन एक्टर का अनुसरण करता है, मूल की हर क्रिया का नहीं।

## कब उपयोग करें

- एक क्लास या मॉड्यूल अलग लोगों द्वारा असंबंधित कारणों से संपादित होता है, और वे संपादन समीक्षाओं या मर्ज में टकराते हैं।
- एक टीम द्वारा माँगे गए बदलाव ने उस व्यवहार को तोड़ा है जिस पर दूसरी टीम निर्भर है, विशेषकर एक साझा private हेल्पर के ज़रिए।
- एक क्लास बिज़नेस नियमों को प्रस्तुति, स्थायित्व या ट्रांसपोर्ट चिंताओं के साथ मिलाती है, इसलिए एक नियम टेस्ट करने के लिए एक डेटाबेस या एक HTTP सर्वर चाहिए।
- आप सप्ताह-दर-सप्ताह एक ही फ़ाइल के लिए “टैक्स राउंडिंग अपडेट करो और ईमेल टाइपो ठीक करो” जैसे कमिट संदेश लिखते पाते हैं।
- आप एक नया मॉड्यूल डिज़ाइन कर रहे हैं और पहले से अलग बदलाव समय-सारणी वाले दो एक्टर का नाम ले सकते हैं।

## कब उपयोग न करें

- कोड छोटा, स्थिर है, और बदलाव का एक यथार्थवादी स्रोत है। उसे बाँटना बिना लाभ के फ़ाइलें और अप्रत्यक्षता जोड़ता है।
- आप अभी एक्टर का नाम नहीं ले सकते, उदाहरण के लिए एक शुरुआती प्रोटोटाइप या एक [स्पाइक](../स्पाइक/) में। जोड़ों को प्रकट करने के लिए असली बदलाव अनुरोधों की प्रतीक्षा करें।
- जिन “ज़िम्मेदारियों” को आप अलग करना चाहते हैं वे हमेशा साथ बदलती हैं। उन्हें बाँटना [शॉटगन सर्जरी](../शॉटगन-सर्जरी/) पैदा करता है, जहाँ हर बदलाव कई फ़ाइलों को छूता है।
- विभाजन एक अकेले बिज़नेस नियम को केवल हर क्लास को छोटा करने के लिए मॉड्यूल में बिखेर देगा।
- स्क्रिप्ट, एक बार के माइग्रेशन, और उपयोग के बाद हटाया जाने वाला जोड़ कोड।

## सिद्धांत को लागू करना

1. **एक्टर सूचीबद्ध करें।** जिस मॉड्यूल पर आपको संदेह है, उसके लिए लिखें कि पिछले वर्ष किसने बदलाव माँगे, वर्ज़न कंट्रोल इतिहास या इश्यू ट्रैकर से। अनुरोधों को भूमिका के अनुसार समूहित करें।
2. **कोड को एक्टर से मैप करें।** हर मेथड या फ़ील्ड को उस एक्टर से चिह्नित करें जिसे उसकी परवाह है। एक से अधिक एक्टर द्वारा उपयोग किए जाने वाले साझा private हेल्पर ख़तरे के बिंदु हैं।
3. **ज़रूरत हो तो डेटा को व्यवहार से अलग करें।** एक आम आकार एक सादी डेटा संरचना (`Order`) है जो कई छोटी क्लासों को पास की जाती है, हर एक का मालिक एक एक्टर। Martin इन पर एक समन्वय क्लास को एक [फ़साड](../फ़साड/) कहते हैं; ऊपर की यूज़ केस क्लास वह भूमिका निभाती है।
4. **एक्टर अलग हों तो साझा हेल्पर दोहराएँ।** अगर वित्त और मार्केटिंग दोनों “राउंड” करते हैं, तो हर एक को उसकी अपनी राउंडिंग दें। यह [खुद को न दोहराएँ](../खुद-को-न-दोहराएँ/) का उल्लंघन दिखता है, और है नहीं: दोनों राउंडिंग अलग ज्ञान दर्शाती हैं जो आज संयोग से कोड की एक पंक्ति साझा करता है।
5. **फिर से लिखने के बजाय रीफ़ैक्टरिंग का उपयोग करें।** [क्लास निकालें](../क्लास-निकालें/), [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) और [चरण को विभाजित करें](../चरण-को-विभाजित-करें/) अधिकांश काम टेस्ट के तहत छोटे, सुरक्षित चरणों में करते हैं।
6. **लक्षणों पर नज़र रखें।** [डाइवर्जेंट चेंज](../डाइवर्जेंट-चेंज/) (एक मॉड्यूल कई कारणों से बदला गया) कहता है कि आपके पास बहुत कम अलगाव है। Shotgun Surgery (एक कारण कई मॉड्यूल बदलता है) कहता है कि आपने बहुत अधिक या गलत रेखा पर बाँटा।

## गलत उपयोग और सीमाएँ

सिद्धांत उद्धृत करना आसान और लागू करना कठिन है, क्योंकि “ज़िम्मेदारी” और “बदलने का कारण” भविष्य के बारे में निर्णय पर निर्भर करते हैं।

- **परमाणुकरण।** SRP को “हर क्लास में एक मेथड” मानना छोटी क्लासों और इंटरफ़ेस का एक जंगल बनाता है, हर एक तुच्छ रूप से सरल, जिनके बीच के जोड़ों में असली व्यवहार छिपा है। आप एक बड़ी चीज़ जिसे आप पढ़ सकते हैं, पचास छोटी चीज़ों से बदल देते हैं जिन्हें आप दिमाग़ में नहीं रख सकते।
- **केवल तकनीकी परत के अनुसार बाँटना।** हर SQL कथन को एक रिपॉज़िटरी में और हर स्ट्रिंग को एक फ़ॉर्मेटर में ले जाना कभी-कभी सही है, लेकिन यह अपने आप SRP नहीं है। अगर एकमात्र एक्टर एक प्रोडक्ट टीम है, तो एक सुव्यवस्थित मॉड्यूल बेहतर डिज़ाइन हो सकता है।
- **एक्टर का अनुमान लगाना।** कभी न आने वाले बदलाव के लिए अनुमानित अलगाव [अनुमानित सामान्यता](../अनुमानित-सामान्यता/) का एक रूप है। दूसरा एक्टर वास्तव में दिखने पर बाँटना पसंद करें।
- **एक ज़िम्मेदारी के भीतर संसक्ति को अनदेखा करना।** SRP आपको बताता है कि क्या अलग करना है। यह नहीं बताता कि हर टुकड़े को सुसंगत कैसे रखें; [हाई कोहेज़न](../हाई-कोहेज़न/) और [इन्फ़ॉर्मेशन एक्सपर्ट](../इन्फ़ॉर्मेशन-एक्सपर्ट/) वहाँ मदद करते हैं।
- **इसे दूसरे SOLID अक्षरों से भ्रमित करना।** SRP मॉड्यूल के बदलने के कारणों के बारे में है। [इंटरफ़ेस पृथक्करण सिद्धांत](../इंटरफ़ेस-पृथक्करण-सिद्धांत/) इस बारे में है कि क्लाइंट क्या देखते हैं; एक क्लास एक एक्टर की सेवा कर सकती है और फिर भी अपने कुछ क्लाइंट के लिए बहुत चौड़ा इंटरफ़ेस उजागर कर सकती है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एक हितधारक के लिए बदलाव चुपचाप दूसरे को नहीं तोड़ सकते | नेविगेट करने के लिए अधिक मॉड्यूल, फ़ाइलें और कंस्ट्रक्टर पैरामीटर |
| छोटी इकाइयाँ जिन्हें अलग से टेस्ट करना आसान है | व्यवहार फैला हुआ है; एक फ़ीचर फ़ॉलो करने का मतलब फ़ाइलों के बीच कूदना है |
| टीमों के बीच कम मर्ज टकराव | भविष्य के बदलाव के बारे में निर्णय चाहिए जो गलत हो सकता है |
| स्पष्ट स्वामित्व, जो टीम सीमाओं से अच्छी तरह मेल खाता है | अति-प्रयोग बिना लाभ के अप्रत्यक्षता बनाता है |
| I/O से अलग बिज़नेस नियम पुनः उपयोग योग्य और पोर्टेबल हैं | कभी-कभी जानबूझकर दोहराव चाहिए जो समीक्षकों को गलत दिखता है |

केंद्रीय तनाव स्थानीयता और अलगाव के बीच है। संबंधित कोड को एक जगह रखना उसे पढ़ना और बदलना आसान बनाता है जब एक व्यक्ति हर चीज़ का मालिक हो। उसे एक्टर के अनुसार अलग करना उसे बदलना सुरक्षित बनाता है जब अलग लक्ष्यों वाले कई लोग उसे छूते हैं। असली बदलाव इतिहास को तय करने दें: पहली बार जब दो एक्टर के अनुरोध एक क्लास में टकराएँ, तो उसे उस रेखा पर बाँटें, और बाकी को अकेला छोड़ दें।

## संबंधित पैटर्न

- [सरोकारों का पृथक्करण](../सरोकारों-का-पृथक्करण/): व्यापक विचार; SRP यह तय करने का एक विशिष्ट टेस्ट है कि रेखा कहाँ खींचें, इस आधार पर कि बदलाव कौन माँगता है।
- [हाई कोहेज़न](../हाई-कोहेज़न/): GRASP समकक्ष, संबंधित ज़िम्मेदारियों को साथ रखने पर केंद्रित।
- [इंटरफ़ेस पृथक्करण सिद्धांत](../इंटरफ़ेस-पृथक्करण-सिद्धांत/): क्लाइंट की ओर से, एक मॉड्यूल द्वारा उजागर इंटरफ़ेस पर, एक समान विभाजन लागू करता है।
- [सामान्य क्लोज़र सिद्धांत](../सामान्य-क्लोज़र-सिद्धांत/): पैकेज या कंपोनेंट स्तर पर SRP।
- [डाइवर्जेंट चेंज](../डाइवर्जेंट-चेंज/): वह कोड गंध जो SRP उल्लंघन का संकेत देती है।
- [शॉटगन सर्जरी](../शॉटगन-सर्जरी/): विपरीत गंध, अक्सर अति-विभाजन से उत्पन्न।
- [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/): SRP को अनदेखा करने के चरम छोर पर एंटी-पैटर्न।
- [क्लास निकालें](../क्लास-निकालें/): एक उल्लंघन ठीक करने की मुख्य रीफ़ैक्टरिंग।
- [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/): अच्छी तरह अलग की गई ज़िम्मेदारियाँ संशोधन के बिना विस्तारित करना आसान हैं।

## संदर्भ और आगे पढ़ने के लिए

- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002। SRP पर अध्याय मूल पुस्तक-लंबाई कथन है। <https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017, अध्याय 7, “SRP: The Single Responsibility Principle”। <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin, “The Single Responsibility Principle”, The Clean Code Blog, 2014। <https://blog.cleancoder.com/uncle-bob/2014/05/08/SingleReponsibilityPrinciple.html>
- Robert C. Martin, “The Principles of OOD”, butunclebob.com। <http://butunclebob.com/ArticleS.UncleBob.PrinciplesOfOod>
- David L. Parnas, “On the Criteria To Be Used in Decomposing Systems into Modules”, *Communications of the ACM* 15(12), 1972। <https://doi.org/10.1145/361598.361623>
- Tom DeMarco, *Structured Analysis and System Specification*, Yourdon Press, 1978।
- Meilir Page-Jones, *The Practical Guide to Structured Systems Design*, Yourdon Press, 1980।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Divergent Change, Shotgun Surgery और Extract Class को कवर करती है। <https://martinfowler.com/books/refactoring.html>
- Microsoft, “Architectural principles”, .NET आर्किटेक्चर मार्गदर्शिकाएँ। <https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/architectural-principles>
- Wikipedia, “Single-responsibility principle”। <https://en.wikipedia.org/wiki/Single-responsibility_principle>
