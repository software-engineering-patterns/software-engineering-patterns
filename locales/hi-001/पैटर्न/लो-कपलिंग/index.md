---
title: लो कपलिंग
slug: लो-कपलिंग
category: grasp
kind: pattern
summary: ज़िम्मेदारियाँ इस तरह सौंपें कि क्लासें डिज़ाइन की अनुमति के अनुसार जितनी हो सके उतनी कम दूसरी क्लासों पर, और उनके बारे में जितना हो सके उतना कम, निर्भर हों।
aliases:
  - लो कपलिंग
  - कम कपलिंग
  - Low Coupling
tags:
  - grasp
  - coupling
  - modularity
  - dependency-management
related:
  - हाई-कोहेज़न
  - इन्फ़ॉर्मेशन-एक्सपर्ट
  - इनडायरेक्शन
  - प्रोटेक्टेड-वेरिएशन
  - डिमीटर-का-नियम
  - डिपेंडेंसी-इनवर्ज़न-सिद्धांत
  - सूचना-छिपाना
  - शॉटगन-सर्जरी
---
# लो कपलिंग

## सारांश

लो कपलिंग वह GRASP (General Responsibility Assignment Software Patterns) सिद्धांत है जो आपसे एक ज़िम्मेदारी सौंपने के संभावित तरीकों में से वह चुनने को कहता है जो क्लासों के बीच सबसे कम और सबसे कमज़ोर निर्भरताएँ बनाता है। [कपलिंग](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) मापती है कि एक तत्व दूसरों से कितनी मज़बूती से जुड़ा है, उनके बारे में कितना जानता है, या उन पर कितना निर्भर है। इसकी कमी का मतलब है कि बदलाव स्थानीय रहते हैं, क्लासें अकेले समझने में आसान हैं, और हिस्सों को बाकी सिस्टम को साथ घसीटे बिना पुनः उपयोग और टेस्ट किया जा सकता है।

## उद्देश्य

डिज़ाइन तत्वों के बीच निर्भरताओं की संख्या और मज़बूती कम रखना, ताकि एक तत्व में बदलाव कहीं और जितने संभव हो उतने कम बदलावों को मजबूर करे। Larman इसे एक मूल्यांकनात्मक सिद्धांत मानते हैं: आप इसे वैकल्पिक डिज़ाइनों की तुलना के लिए लागू करते हैं, एक ऐसी विधि के रूप में नहीं जो एक डिज़ाइन पैदा करे।

## समस्या

हार्डवेयर दुकानों की एक श्रृंखला के लिए एक इन्वेंटरी सिस्टम में एक रात्रिकालीन जॉब है जो स्टॉक फिर से ऑर्डर करता है। उसकी `ReorderJob` क्लास ऐसी दिखती है:

```typescript
class ReorderJob {
  async run() {
    const pg = new PgClient(process.env.DATABASE_URL!);
    const rows = await pg.query("SELECT * FROM stock s JOIN products p ON p.sku = s.sku WHERE s.on_hand < p.reorder_point");
    for (const row of rows) {
      const qty = row.reorder_point * 2 - row.on_hand;
      if (row.supplier_code === "ACME") await new AcmeSoapClient().placeOrder(row.sku, qty);
      else await new FastenCoRestClient(process.env.FASTENCO_KEY!).order({ item: row.sku, count: qty });
      await new SmtpMailer("smtp.internal").send("purchasing@example.com", `Reordered ${qty} of ${row.sku}`);
    }
  }
}
```

यह एक क्लास डेटाबेस ड्राइवर, दो टेबल का SQL स्कीमा, पुनः ऑर्डर फ़ॉर्मूला, दो सप्लायर प्रोटोकॉल, मेल सर्वर और ख़रीद टीम का पता जानती है। जब डेटाबेस स्कीमा बदलता है, यह टूटती है। जब एक सप्लायर अपना API बदलता है, यह टूटती है। जब ख़रीद टीम ईमेल के बजाय एक Slack संदेश चाहती है, यह टूटती है। आप एक डेटाबेस और दो सप्लायर सैंडबॉक्स के बिना पुनः ऑर्डर फ़ॉर्मूला टेस्ट नहीं कर सकते। उनमें से हर बदलाव उसी शैली में लिखी हर दूसरी क्लास में भी फैलता है: [शॉटगन सर्जरी](../शॉटगन-सर्जरी/) गंध, और ऊँची कपलिंग का परिभाषित लक्षण।

## संदर्भ और प्रभावी कारक

- **निर्भरताएँ अपरिहार्य हैं।** ऑब्जेक्ट एक-दूसरे को जानकर सहयोग करते हैं। शून्य कपलिंग वाला डिज़ाइन कुछ उपयोगी नहीं करता।
- **कुछ निर्भरताएँ स्थिर हैं, दूसरी अस्थिर।** भाषा की स्टैंडर्ड लाइब्रेरी पर निर्भर होना सस्ता है। एक वेंडर के SDK, एक डेटाबेस स्कीमा, या दूसरी टीम की आंतरिक क्लास पर निर्भर होना महँगा है।
- **कपलिंग के प्रकार मज़बूती में अलग हैं।** एक टाइप का नाम जानना उसके मेथड कॉल करने से कमज़ोर है, जो उसके फ़ील्ड पढ़ने से कमज़ोर है, जो उसे सबक्लास करने या उसके साथ ग्लोबल परिवर्तनशील स्टेट साझा करने से कमज़ोर है।
- **अलगाव की एक लागत है।** इंटरफ़ेस, इवेंट और एडैप्टर अप्रत्यक्षता, फ़ाइलें और अवधारणाएँ जोड़ते हैं। इसकी अधिकता कोड को समझना कठिन बनाती है।
- **दूसरे सिद्धांत दूसरी ओर खींचते हैं।** व्यवहार को डेटा के साथ रखना ([इन्फ़ॉर्मेशन एक्सपर्ट](../इन्फ़ॉर्मेशन-एक्सपर्ट/)) आमतौर पर कपलिंग घटाता है, लेकिन ध्यान के लिए क्लासें बाँटना ([हाई कोहेज़न](../हाई-कोहेज़न/)) कनेक्शन की संख्या बढ़ा सकता है।

## समाधान

जब आप एक ज़िम्मेदारी सौंपें, तो विकल्पों की तुलना इस आधार पर करें कि वे कितनी कपलिंग करते हैं, और उसे प्राथमिकता दें जो सबसे कम और सबसे कमज़ोर निर्भरताएँ जोड़ता है, विशेषकर उन चीज़ों पर जिनके बदलने की संभावना है। व्यवहार में:

- **काम उस क्लास को दें जो पहले से डेटा जानती है**, ताकि किसी और को उसके लिए भीतर न पहुँचना पड़े। Expert और लो कपलिंग आमतौर पर सहमत होते हैं।
- **अपने स्वामित्व वाले संकीर्ण इंटरफ़ेस पर निर्भर हों**, कंक्रीट इन्फ्रास्ट्रक्चर क्लासों के बजाय, ताकि अस्थिर विवरण एक स्थिर सीमा के पीछे रहें ([डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/))।
- **वह डेटा पास करें जिसकी एक फ़ंक्शन को ज़रूरत है**, न कि पूरा ऑब्जेक्ट ग्राफ़ जिसमें वह संयोग से है।
- **केवल तत्काल सहयोगियों से बात करें**, [डिमीटर का नियम](../डिमीटर-का-नियम/) का पालन करते हुए, दूसरे ऑब्जेक्ट के आंतरिक हिस्सों की श्रृंखलाओं में घूमने के बजाय।
- **डिज़ाइन निर्णय छिपाएँ** उन्हें लेने वाले मॉड्यूल के भीतर, Parnas की [सूचना छिपाव](https://en.wikipedia.org/wiki/Information_hiding) के अनुसार।
- **ऑब्जेक्ट वहाँ बनाएँ जहाँ कपलिंग पहले से मौजूद है** (देखें [क्रिएटर](../क्रिएटर/)) और बाकी इंजेक्ट करें।

पारंपरिक संरचित डिज़ाइन साहित्य मज़बूती के लिए एक शब्दावली देता है। सबसे मज़बूत (सबसे खराब) से सबसे कमज़ोर तक: सामग्री कपलिंग (दूसरे मॉड्यूल के आंतरिक हिस्सों में पहुँचना), साझा कपलिंग (साझा ग्लोबल डेटा), नियंत्रण कपलिंग (ऐसे फ़्लैग पास करना जो दूसरे मॉड्यूल का लॉजिक चलाते हैं), स्टैम्प कपलिंग (एक हिस्से की ज़रूरत पर पूरा रिकॉर्ड पास करना), और डेटा कपलिंग (केवल ज़रूरी वैल्यू पास करना)। बाद के काम ने बारीक अंतर जोड़े, विशेषकर [connascence](https://en.wikipedia.org/wiki/Connascence), 1990 के दशक में Meilir Page-Jones द्वारा प्रस्तुत कपलिंग के प्रकारों की एक शब्दावली।

## संरचना

```mermaid
classDiagram
    class ReorderJob {
        +run() Promise~ReorderSummary~
    }
    class StockLevels {
        <<interface>>
        +belowReorderPoint() Promise~StockItem[]~
    }
    class SupplierOrders {
        <<interface>>
        +place(supplierCode, sku, quantity) Promise~string~
    }
    class Notifier {
        <<interface>>
        +notify(summary) Promise~void~
    }
    class ReorderPolicy {
        +quantityFor(item) number
    }
    ReorderJob --> StockLevels
    ReorderJob --> SupplierOrders
    ReorderJob --> Notifier
    ReorderJob --> ReorderPolicy
    StockLevels <|.. PostgresStockLevels
    SupplierOrders <|.. SupplierRouter
    Notifier <|.. EmailNotifier
```

`ReorderJob` अब तीन छोटे इंटरफ़ेस और एक सादी नीति क्लास पर निर्भर है, सभी स्वयं इन्वेंटरी मॉड्यूल द्वारा परिभाषित। कंक्रीट कार्यान्वयन इंटरफ़ेस पर निर्भर हैं, उल्टा नहीं। एक स्कीमा बदलाव `PostgresStockLevels` को छूता है; एक सप्लायर बदलाव राउटर या एक एडैप्टर को छूता है; एक नया सूचना चैनल एक नया `Notifier` है।

## उदाहरण

```typescript
interface StockItem { sku: string; supplierCode: string; onHand: number; reorderPoint: number }

interface StockLevels { belowReorderPoint(): Promise<StockItem[]> }
interface SupplierOrders { place(supplierCode: string, sku: string, quantity: number): Promise<string> }
interface Notifier { notify(summary: ReorderSummary): Promise<void> }

interface ReorderSummary { placed: { sku: string; quantity: number; reference: string }[]; failed: string[] }

// Pure rule: data coupling only. Takes the values it needs, returns a number.
class ReorderPolicy {
  constructor(private readonly targetMultiplier = 2) {}

  quantityFor(item: Pick<StockItem, "onHand" | "reorderPoint">): number {
    return Math.max(0, item.reorderPoint * this.targetMultiplier - item.onHand);
  }
}

class ReorderJob {
  constructor(
    private readonly stock: StockLevels,
    private readonly suppliers: SupplierOrders,
    private readonly notifier: Notifier,
    private readonly policy: ReorderPolicy,
  ) {}

  async run(): Promise<ReorderSummary> {
    const summary: ReorderSummary = { placed: [], failed: [] };
    for (const item of await this.stock.belowReorderPoint()) {
      const quantity = this.policy.quantityFor(item);
      if (quantity === 0) continue;
      try {
        const reference = await this.suppliers.place(item.supplierCode, item.sku, quantity);
        summary.placed.push({ sku: item.sku, quantity, reference });
      } catch {
        summary.failed.push(item.sku);
      }
    }
    await this.notifier.notify(summary);
    return summary;
  }
}
```

सप्लायर अंतर एक राउटर में सीमित हैं जो एक सप्लायर कोड को एक एडैप्टर से मैप करता है। केवल एडैप्टर हर वेंडर का प्रोटोकॉल जानते हैं:

```typescript
interface SupplierAdapter { order(sku: string, quantity: number): Promise<string> }

class SupplierRouter implements SupplierOrders {
  constructor(private readonly adapters: ReadonlyMap<string, SupplierAdapter>) {}

  place(supplierCode: string, sku: string, quantity: number): Promise<string> {
    const adapter = this.adapters.get(supplierCode);
    if (!adapter) return Promise.reject(new Error(`no adapter for supplier ${supplierCode}`));
    return adapter.order(sku, quantity);
  }
}
```

कंपोज़िशन रूट एकमात्र जगह है जो हर कंक्रीट क्लास जानती है:

```typescript
const job = new ReorderJob(
  new PostgresStockLevels(pool),
  new SupplierRouter(new Map([["ACME", new AcmeAdapter(acmeConfig)], ["FASTENCO", new FastenCoAdapter(fastenCoKey)]])),
  new EmailNotifier(mailer, "purchasing@example.com"),
  new ReorderPolicy(2),
);
await job.run();
```

और एक टेस्ट को किसी डेटाबेस, सप्लायर या मेल सर्वर की ज़रूरत नहीं:

```typescript
const sent: ReorderSummary[] = [];
const testJob = new ReorderJob(
  { belowReorderPoint: async () => [{ sku: "BOLT-M8", supplierCode: "ACME", onHand: 30, reorderPoint: 100 }] },
  { place: async (_code, sku, qty) => `PO-${sku}-${qty}` },
  { notify: async (s) => { sent.push(s); } },
  new ReorderPolicy(2),
);
const result = await testJob.run();
// result.placed[0] => { sku: "BOLT-M8", quantity: 170, reference: "PO-BOLT-M8-170" }
```

गिनें कि अब हर क्लास क्या जानती है। `ReorderPolicy` दो संख्याएँ जानती है। `ReorderJob` अपने स्वामित्व वाले चार एब्स्ट्रैक्शन जानती है। हर एडैप्टर एक बाहरी सिस्टम जानता है। मूल क्लास सब कुछ जानती थी।

## कब उपयोग करें

- हमेशा, एक ज़िम्मेदारी सौंपने के दो तरीकों की तुलना करते समय एक दृष्टि के रूप में। यह एक टाई-ब्रेकर है जिसे लागू करने से शायद ही नुक़सान होता है।
- एक क्षेत्र में एक बदलाव असंबंधित क्लासों में संपादन को मजबूर करता रहता है।
- क्लासों को असली डेटाबेस, नेटवर्क या घड़ियों के बिना यूनिट-टेस्ट नहीं किया जा सकता।
- कोड ऑब्जेक्ट की श्रृंखलाओं (`a.b().c().d`) से होकर पहुँचता है या निर्णय लेने के लिए दूसरी क्लासों के फ़ील्ड पढ़ता है।
- साझा ग्लोबल या मॉड्यूल-स्तरीय परिवर्तनशील स्टेट कई जगहों से पढ़ी और लिखी जाती है।
- अलग टीमों के स्वामित्व वाले मॉड्यूल एक-दूसरे के आंतरिक हिस्सों पर निर्भर हैं, इसलिए टीमें स्वतंत्र रूप से रिलीज़ नहीं कर सकतीं।

## कब उपयोग न करें

- निर्भरता किसी स्थिर और बुनियादी चीज़ पर है: भाषा की स्टैंडर्ड लाइब्रेरी, एक परिपक्व कलेक्शन टाइप, एक सुस्थापित फ़्रेमवर्क जिसके लिए आप प्रतिबद्ध हैं। `Array` या `Date` को इंटरफ़ेस के पीछे छिपाना लागत जोड़ता है और कोई लाभ नहीं।
- दो क्लासें हमेशा साथ बदलती हैं और एक ही अवधारणा से संबंधित हैं। उनके बीच एक इंटरफ़ेस थोपना उनके असली संबंध को छिपाता है; उन्हें मिला दें या एक मॉड्यूल में रखें।
- कोड एक अल्पजीवी स्क्रिप्ट, एक प्रोटोटाइप, या एक बार का माइग्रेशन है जहाँ बदलाव की अपेक्षा नहीं है।
- अलगाव के लिए ऐसी भिन्नता के लिए अनुमानित इंटरफ़ेस चाहिए होंगे जिसे किसी ने नहीं माँगा। वह [अनुमानित सामान्यता](../अनुमानित-सामान्यता/) है।
- प्रदर्शन-महत्वपूर्ण आंतरिक लूप जहाँ इंटरफ़ेस या इवेंट की अप्रत्यक्षता की एक मापी गई लागत है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| बदलाव स्थानीय रहते हैं; कम लहर प्रभाव | अधिक इंटरफ़ेस, एडैप्टर और जोड़ने वाला कोड |
| क्लासें अकेले समझने में आसान हैं | एक रिक्वेस्ट को शुरू से अंत तक फ़ॉलो करने का मतलब है अधिक फ़ाइलों में कूदना |
| इकाइयों को सरल नकली ऑब्जेक्ट से टेस्ट किया जा सकता है | अत्यधिक एब्स्ट्रैक्ट डिज़ाइन छिपाते हैं कि सिस्टम वास्तव में क्या करता है |
| हिस्सों को स्वतंत्र रूप से पुनः उपयोग और बदला जा सकता है | अप्रत्यक्षता प्रदर्शन विशेषताओं को धुँधला कर सकती है |
| टीमें अधिक स्वतंत्र रूप से काम और रिलीज़ कर सकती हैं | कपलिंग को नीचे धकेलना कभी-कभी उसे केवल कॉन्फ़िगरेशन या रनटाइम जोड़ने तक ले जाता है |

केंद्रीय तनाव यह है कि कपलिंग ख़त्म की जाने वाली एक बुराई नहीं बल्कि समझदारी से ख़र्च की जाने वाली एक लागत है। कुछ कपलिंग डिज़ाइन का उद्देश्य है: एक ऑर्डर को अपनी पंक्तियाँ जाननी चाहिए। लो कपलिंग आपसे वह बजट स्थिर चीज़ों पर और डोमेन को दर्शाने वाले संबंधों पर ख़र्च करने, और उसे अस्थिर विवरणों या आकस्मिक ज्ञान पर ख़र्च करने से बचने को कहता है। इसे High Cohesion के साथ जोड़ें: दोनों मिलकर ऐसे मॉड्यूल का वर्णन करते हैं जो भीतर मज़बूत और बीच में ढीले हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **केवल क्लासें नहीं, निर्भरताएँ मापें।** स्टैटिक विश्लेषण टूल अभिवाही और अपवाही कपलिंग रिपोर्ट करते हैं (कितने एक मॉड्यूल पर निर्भर हैं, और वह कितनों पर निर्भर है)। दोनों पर ऊँचे मान वाला मॉड्यूल नाज़ुक और केंद्रीय है।
- **केवल गिनती नहीं, मज़बूती पर नज़र रखें।** एक संकीर्ण इंटरफ़ेस के ज़रिए पाँच कॉल दूसरे मॉड्यूल के आंतरिक हिस्सों में एक सीधे फ़ील्ड एक्सेस से बेहतर हैं।
- **जिन इंटरफ़ेस पर आप निर्भर हैं उनके मालिक बनें।** `StockLevels` को डेटाबेस मॉड्यूल में नहीं, इन्वेंटरी मॉड्यूल में परिभाषित करें। यह निर्भरता तीर को स्थिर नीति की ओर रखता है।
- **इवेंट समय और कॉल कपलिंग घटाते हैं।** ख़रीद को सीधे कॉल करने के बजाय “स्टॉक फिर से ऑर्डर हुआ” प्रकाशित करना प्रकाशक को बदले बिना नए लिसनर दिखने देता है, कठिन ट्रेसिंग की क़ीमत पर।
- **कपलिंग को ग्लोबल में न छिपाएँ।** एक सर्विस लोकेटर या एक ग्लोबल रजिस्ट्री दिखाई देने वाले इम्पोर्ट हटाती है लेकिन कपलिंग रखती है, अब अदृश्य। स्पष्ट कंस्ट्रक्टर पैरामीटर को प्राथमिकता दें।
- **[इनडायरेक्शन](../इनडायरेक्शन/) और [प्रोटेक्टेड वेरिएशन](../प्रोटेक्टेड-वेरिएशन/) का जानबूझकर उपयोग करें।** वे बदलाव के एक विशिष्ट बिंदु पर कपलिंग घटाने के GRASP तंत्र हैं।

## ज्ञात उपयोग

- टेक्स्ट स्ट्रीम के ज़रिए संवाद करने वाले छोटे प्रोग्राम का Unix दर्शन डेटा कपलिंग में एक बड़े पैमाने का अभ्यास है।
- Visual Studio Code जैसे एडिटर में प्लगइन आर्किटेक्चर एक संकीर्ण एक्सटेंशन API उजागर करते हैं ताकि एक्सटेंशन एडिटर के आंतरिक हिस्सों पर निर्भर न हों।
- पोर्ट और एडैप्टर ([हेक्सागोनल आर्किटेक्चर](../हेक्सागोनल-आर्किटेक्चर/)) पूरे एप्लिकेशन को इस सिद्धांत के आसपास संरचित करता है कि डोमेन केवल अपने स्वामित्व वाले इंटरफ़ेस पर निर्भर है।

## संबंधित पैटर्न

- [हाई कोहेज़न](../हाई-कोहेज़न/): इसका साथी सिद्धांत; एक सुसंगत मॉड्यूल को कम बाहरी कनेक्शन की ज़रूरत होती है।
- [इन्फ़ॉर्मेशन एक्सपर्ट](../इन्फ़ॉर्मेशन-एक्सपर्ट/): व्यवहार को उसके डेटा के साथ रखना आमतौर पर कपलिंग घटाता है।
- [इनडायरेक्शन](../इनडायरेक्शन/): दो दूसरों को अलग करने के लिए एक मध्यवर्ती ऑब्जेक्ट लाता है।
- [प्रोटेक्टेड वेरिएशन](../प्रोटेक्टेड-वेरिएशन/): विशेष रूप से बदलाव के पूर्वानुमानित बिंदुओं पर कपलिंग घटाता है।
- [डिमीटर का नियम](../डिमीटर-का-नियम/): एक ठोस नियम जो ऑब्जेक्ट के बीच संरचनात्मक कपलिंग सीमित करता है।
- [डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/): उच्च-स्तरीय नीति को निम्न-स्तरीय विवरणों से स्वतंत्र बनाता है।
- [सूचना छिपाना](../सूचना-छिपाना/): Parnas का बुनियादी विचार; छिपे निर्णय दूसरे मॉड्यूल को अपने से नहीं बाँध सकते।
- [शॉटगन सर्जरी](../शॉटगन-सर्जरी/): वह कोड गंध जो ऊँची कपलिंग का संकेत देती है।

## संदर्भ और आगे पढ़ने के लिए

- Craig Larman, *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*, तीसरा संस्करण, Prentice Hall, 2004। एक GRASP मूल्यांकनात्मक सिद्धांत के रूप में Low Coupling।
- W. P. Stevens, G. J. Myers और L. L. Constantine, “Structured Design”, *IBM Systems Journal*, खंड 13, अंक 2, 1974। वह पेपर जिसने कपलिंग और संसक्ति को डिज़ाइन माप के रूप में प्रस्तुत किया।
- Edward Yourdon और Larry L. Constantine, *Structured Design: Fundamentals of a Discipline of Computer Program and Systems Design*, Prentice Hall, 1979। पुस्तक-लंबाई विवेचन, कपलिंग के स्तरों सहित।
- David L. Parnas, “On the Criteria To Be Used in Decomposing Systems into Modules”, *Communications of the ACM*, 1972। <https://doi.org/10.1145/361598.361623>
- Vlad Khononov, *Balancing Coupling in Software Design: Universal Design Principles for Architecting Modular Software Systems*, Addison-Wesley, 2024।
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002। डिपेंडेंसी इनवर्ज़न और पैकेज कपलिंग मेट्रिक्स।
- Wikipedia, “Coupling (computer programming)”। <https://en.wikipedia.org/wiki/Coupling_(computer_programming)>
- Wikipedia, “GRASP (object-oriented design)”। <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
