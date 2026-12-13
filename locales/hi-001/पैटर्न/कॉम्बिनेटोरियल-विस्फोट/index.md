---
title: कॉम्बिनेटोरियल विस्फोट
slug: कॉम्बिनेटोरियल-विस्फोट
category: code-smells
kind: code-smell
summary: कई लगभग समान methods या classes, कुछ स्वतंत्र options के हर संयोजन के लिए एक, इसलिए हर बार एक option जोड़े जाने पर कोड गुणात्मक रूप से बढ़ता है।
aliases:
  - संयोजन विस्फोट
  - कॉम्बिनेटोरियल विस्फोट
  - क्लास विस्फोट
  - मेथड विस्फोट
  - Combinatorial Explosion
  - Class Explosion
  - Method Explosion
tags:
  - maintainability
  - duplication
  - refactoring
  - object-oriented-design
related:
  - स्पेसिफ़िकेशन
  - डेकोरेटर
  - ब्रिज
  - इंटरप्रेटर
  - स्ट्रैटेजी
  - फ़्लैग-आर्गुमेंट
  - समानांतर-इनहेरिटेंस-पदानुक्रम
  - डुप्लिकेट-कोड
---
# कॉम्बिनेटोरियल विस्फोट

## सारांश

Combinatorial explosion उस कोड की smell है जिसमें कुछ स्वतंत्र विकल्पों के हर संयोजन के लिए एक method या class है: `findByCategory`, `findByCategoryAndBrand`, `findByCategoryAndBrandUnderPrice`, और इसी तरह, या `CsvExporter`, `GzipCsvExporter`, `EncryptedGzipCsvExporter`। William C. Wake अपनी *Refactoring Workbook* में इसे नाम देते हैं, और Joshua Kerievsky की *Refactoring to Patterns* भी इसे सूचीबद्ध करती है। नाम गणित से उधार लिया गया है, जहाँ [combinatorial explosion](https://en.wikipedia.org/wiki/Combinatorial_explosion) वर्णन करता है कि संयोजनों की संख्या कितनी तेज़ी से बढ़ती है। कोड में, तीन हाँ-या-नहीं options पहले से आठ variants का मतलब हैं। इलाज हर option को एक composable टुकड़ा बनाना और run time पर टुकड़ों को मिलाना है।

## लक्षण

- एक साझा मूल और `And`, `With`, या `By` से जुड़े qualifiers की एक बढ़ती पूँछ से बने method नाम।
- class नाम जो features को जोड़ते हैं: `RetryingAuditedSmsNotifier`।
- bodies जो 90 प्रतिशत समान हैं, केवल इसमें भिन्न कि वे कौन से filters, चरण, या wrappers शामिल करती हैं।
- “हमारे पास अभी उस संयोजन के लिए कोई method नहीं है” से उत्तर दिए गए feature अनुरोध, जिसके बाद एक नया method।
- grid में छेद: कुछ संयोजन मौजूद हैं, अन्य नहीं, और कोई नहीं जानता कि लापता वाले निषिद्ध हैं या बस कभी लिखे नहीं गए।
- कई [फ़्लैग आर्गुमेंट](../फ़्लैग-आर्गुमेंट/) वाला एक function जिसकी body उनके संयोजनों पर शर्तों की एक उलझन है। यह एक signature के अंदर छिपी वही smell है।

## यह नुकसानदेह क्यों है

**वृद्धि गुणात्मक है।** N, M, और K आकार के options के साथ, पूर्ण coverage को N गुणा M गुणा K variants चाहिए। एक और हाँ-या-नहीं option जोड़ना गिनती को दोगुना करता है। कोई टीम उन सभी को नहीं लिखती, इसलिए codebase एक मनमाने subset के साथ समाप्त होता है जो इससे निर्धारित होता है कि कौन से अनुरोध संयोग से आए।

**दोहराव अंतर्निहित है।** हर variant साझा तर्क दोहराता है। price filter में एक bug को कीमत द्वारा filter करने वाले हर method में ठीक करना होगा, और एक छूट जाएगा। [डुप्लिकेट कोड](../डुप्लिकेट-कोड/) देखें।

**API अप्रत्याशित है।** callers अनुमान नहीं लगा सकते कि क्या एक संयोजन मौजूद है। वे methods की सूची पढ़ते हैं, निकटतम मेल पाते हैं, और फिर बाक़ी को memory में filter करते हैं, अक्सर जितने data की ज़रूरत है उससे कहीं अधिक लोड करते हुए।

**परीक्षण समाप्त करना असंभव है।** परीक्षण या तो हर variant को कवर करते हैं (महँगा और दोहरावदार) या एक नमूना (अधिकांश variants को बिना परीक्षण छोड़ते हुए)। कोई भी आपको नहीं बताता कि हर option अपने आप काम करता है और दूसरों के साथ सही ढंग से compose होता है, जो आप वास्तव में जानना चाहते हैं।

**यह नए आयामों को रोकता है।** “रंग द्वारा भी filter करें” जैसा एक अनुरोध अब एक feature नहीं है; यह method गिनती को दोगुना करने का एक project है। टीमें कोड के आकार के कारण उचित अनुरोधों को ना कहना शुरू करती हैं।

## कारण

- **ठीक वही जोड़ना जो माँगा गया।** हर नई आवश्यकता “category और brand द्वारा खोजें” के रूप में आती है, और सबसे तेज़ उत्तर उस नाम वाला एक method है।
- **भिन्नता के लिए एकमात्र उपकरण के रूप में inheritance।** हर feature subclassing द्वारा जोड़ा गया, और features की हर जोड़ी को अपने subclass की ज़रूरत।
- **user interface screens को प्रतिबिंबित करने वाले query methods।** हर screen को एक समर्पित repository method मिलता है।
- **लापता अमूर्तन।** codebase में “एक filter” या “एक चरण” की एक मान के रूप में कोई अवधारणा नहीं है, इसलिए संयोजन को data के रूप में दर्शाया नहीं जा सकता; इसे कोड के रूप में दर्शाना पड़ता है।

## उदाहरण

एक online store की product repository प्रति screen एक method बढ़ी है।

```typescript
interface Product {
  sku: string;
  category: string;
  brand: string;
  priceCents: number;
  stock: number;
  rating: number;
}

class ProductRepository {
  constructor(private readonly products: readonly Product[]) {}

  findByCategory(category: string): Product[] {
    return this.products.filter((p) => p.category === category);
  }
  findByCategoryUnderPrice(category: string, maxCents: number): Product[] {
    return this.products.filter((p) => p.category === category && p.priceCents <= maxCents);
  }
  findInStockByCategory(category: string): Product[] {
    return this.products.filter((p) => p.category === category && p.stock > 0);
  }
  findInStockByCategoryAndBrand(category: string, brand: string): Product[] {
    return this.products.filter((p) => p.category === category && p.brand === brand && p.stock > 0);
  }
  findInStockByCategoryUnderPrice(category: string, maxCents: number): Product[] {
    return this.products.filter((p) => p.category === category && p.priceCents < maxCents && p.stock > 0);
  }
  findTopRatedInStockByCategory(category: string, minRating: number): Product[] {
    return this.products.filter((p) => p.category === category && p.stock > 0 && p.rating >= minRating);
  }
}
```

छह methods category के ऊपर चार वैकल्पिक filters के 16 संयोजनों में से कुछ को कवर करते हैं। `findInStockByCategoryUnderPrice` को ध्यान से देखें: यह `<` का उपयोग करता है जहाँ `findByCategoryUnderPrice` `<=` का उपयोग करता है, इसलिए एक $50.00 product एक screen पर दिखता है और दूसरे पर नहीं। किसी ने जानबूझकर ऐसा नहीं किया। और जब mobile टीम “stock में, brand द्वारा, एक कीमत से कम, शीर्ष rated” माँगती है, एकमात्र उत्तर एक सातवाँ method है।

हर filter दूसरों से स्वतंत्र है, इसलिए हर एक को एक मान बनाएँ और उन्हें compose करें। यह [स्पेसिफ़िकेशन](../स्पेसिफ़िकेशन/) pattern है:

```typescript
type Spec<T> = (item: T) => boolean;

const all = <T>(...specs: Spec<T>[]): Spec<T> => (item) => specs.every((s) => s(item));
const any = <T>(...specs: Spec<T>[]): Spec<T> => (item) => specs.some((s) => s(item));
const not = <T>(spec: Spec<T>): Spec<T> => (item) => !spec(item);

const inCategory = (category: string): Spec<Product> => (p) => p.category === category;
const ofBrand = (brand: string): Spec<Product> => (p) => p.brand === brand;
const pricedAtMost = (maxCents: number): Spec<Product> => (p) => p.priceCents <= maxCents;
const inStock: Spec<Product> = (p) => p.stock > 0;
const ratedAtLeast = (min: number): Spec<Product> => (p) => p.rating >= min;

class ProductRepository {
  constructor(private readonly products: readonly Product[]) {}

  find(spec: Spec<Product>): Product[] {
    return this.products.filter(spec);
  }
}

// Usage: any combination, no new repository methods
declare const catalog: readonly Product[];
const repo = new ProductRepository(catalog);

const budgetRunningShoes = repo.find(all(inCategory("running-shoes"), pricedAtMost(5_000), inStock));
const mobileQuery = repo.find(
  all(inCategory("running-shoes"), ofBrand("Stride"), pricedAtMost(12_000), ratedAtLeast(4.5), inStock),
);
const clearance = repo.find(all(inCategory("jackets"), not(inStock)));
const giftIdeas = repo.find(all(any(inCategory("socks"), inCategory("insoles")), pricedAtMost(1_500)));
```

repository में एक method है। हर filter एक बार लिखा जाता है, इसलिए “एक कीमत से कम” की एक परिभाषा है और `<` बनाम `<=` bug नहीं हो सकता। हर filter का अपने आप एक बार परीक्षण होता है, और कुछ परीक्षण combinators की जाँच करते हैं। एक रंग filter जोड़ना एक पंक्ति है, दोगुना नहीं। Kerievsky इस चाल को Replace Implicit Language with [इंटरप्रेटर](../इंटरप्रेटर/) के रूप में वर्णित करते हैं: method नाम एक अंतर्निहित query भाषा थे, और अब भाषा स्पष्ट है।

परीक्षण भी आकार बदलता है। प्रति repository method एक परीक्षण के बजाय, आप प्रति specification एक छोटा परीक्षण लिखते हैं (`pricedAtMost(5_000)` ठीक 5,000 cents पर एक product स्वीकार करता है और 5,001 पर एक अस्वीकार करता है) और combinators के लिए कुछ (बिना arguments के `all()` सब कुछ मेल करता है, `not` उलटता है)। वे परीक्षण, साथ में एक integration परीक्षण कि repository जो भी specification दिया जाए लागू करती है, हर संयोजन को कवर करते हैं, उन सहित जो किसी ने अभी तक नहीं माँगे।

एक वास्तविक सिस्टम में repository एक database से बात करती है, और memory में filter करना एक विकल्प नहीं है। वही विचार अभी भी लागू होता है: हर specification को एक query fragment (एक `WHERE` clause और parameters, या एक query builder call) उत्पन्न करवाएँ, एक in-memory predicate के अलावा या उसके बजाय। कई query builders और object-relational mappers पहले से इस तरह काम करते हैं।

smell के class रूप का वही आकार और एक अलग इलाज है। `EmailNotifier`, `SmsNotifier`, `RetryingEmailNotifier`, `RetryingSmsNotifier`, `AuditedRetryingEmailNotifier` वाला एक notification module channels को cross-cutting features से गुणा करता है। लपेटना हर feature को एक परत बनाता है, जो [डेकोरेटर](../डेकोरेटर/) pattern है:

```typescript
interface Notifier { send(to: string, message: string): Promise<void> }

class EmailNotifier implements Notifier {
  async send(to: string, message: string) { /* call email provider */ }
}
class SmsNotifier implements Notifier {
  async send(to: string, message: string) { /* call SMS provider */ }
}

class Retrying implements Notifier {
  constructor(private readonly inner: Notifier, private readonly attempts: number) {}
  async send(to: string, message: string) {
    for (let i = 1; ; i++) {
      try { return await this.inner.send(to, message); }
      catch (error) { if (i >= this.attempts) throw error; }
    }
  }
}

class Audited implements Notifier {
  constructor(private readonly inner: Notifier, private readonly log: (entry: string) => void) {}
  async send(to: string, message: string) {
    await this.inner.send(to, message);
    this.log(`notified ${to}`);
  }
}

const orderShipped: Notifier = new Audited(new Retrying(new SmsNotifier(), 3), console.log);
await orderShipped.send("+15555550100", "Your order has shipped.");
```

दो channels और दो features को आठ नहीं, चार classes चाहिए, और एक तीसरा feature गिनती को दोगुना करने के बजाय एक class जोड़ता है। जब दोनों आयाम एक core और वैकल्पिक परतों के बजाय दोनों “चीज़ों के प्रकार” हैं (उदाहरण के लिए, report formats गुणा delivery channels), [ब्रिज](../ब्रिज/) उन्हें composition से जुड़ी दो hierarchies में विभाजित करता है।

## मददगार रीफ़ैक्टरिंग

- [फ़ंक्शन को पैरामीटराइज़ करें](../फ़ंक्शन-को-पैरामीटराइज़-करें/): पहला कदम जब variants केवल एक मान से भिन्न होते हैं, जैसे `findCheapShoes` और `findCheapJackets` को एक category parameter वाले एक function में मिलाना।
- [कंडीशनल लॉजिक को स्ट्रैटेजी से बदलें](../कंडीशनल-लॉजिक-को-स्ट्रैटेजी-से-बदलें/): जब variants एक algorithm द्वारा भिन्न होते हैं, तो algorithm को एक [स्ट्रैटेजी](../स्ट्रैटेजी/) के रूप में अंदर पास करें।
- [पैरामीटर ऑब्जेक्ट लाएँ](../पैरामीटर-ऑब्जेक्ट-लाएँ/): जब कई वैकल्पिक मानदंड एक साथ पास किए जाते हैं, वैकल्पिक fields वाला एक criteria object पूर्ण specifications का एक सरल विकल्प है।
- [सबक्लास को डेलिगेट से बदलें](../सबक्लास-को-डेलिगेट-से-बदलें/): जब एक class hierarchy features को गुणा करती है, तो हर feature को एक delegate में ले जाएँ जिसे compose किया जा सके।
- [फ़्लैग आर्गुमेंट हटाएँ](../फ़्लैग-आर्गुमेंट-हटाएँ/) और [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): जब विस्फोट एक function के अंदर है, तो पहले हर option के योगदान को अलग करें।

## कब उपयोग करें

कुछ संयोजन methods के साथ जीना उचित है जब:

- **केवल दो या तीन वेरिएंट हैं** और और अधिक का कोई संकेत नहीं। नामित क्वेरी का एक छोटा निश्चित सेट एक स्पेसिफ़िकेशन फ़्रेमवर्क से पढ़ने में आसान है।
- **हर संयोजन एक नामित व्यावसायिक अवधारणा है** अपने अर्थ के साथ, जैसे `findReorderCandidates`, फ़िल्टरों के एक मनमाने ढेर के बजाय। व्यवसाय के लिए कुछ अर्थ रखने वाले नाम रखने लायक हैं, और उन्हें आंतरिक रूप से स्पेसिफ़िकेशन के साथ लागू किया जा सकता है।
- **प्रदर्शन के लिए कुछ गर्म संयोजनों के लिए हाथ से ट्यून की गई क्वेरी चाहिए**, हर एक एक विशिष्ट इंडेक्स द्वारा समर्थित। उन्हें नामित रखें और बाक़ी के लिए कंपोज़ेबल क्वेरी।
- **विकल्प स्वतंत्र नहीं हैं।** अगर कुछ संयोजन अवैध हैं, तो समर्थित वेरिएंट की एक स्पष्ट सूची नियमों को एक कॉम्बिनेटर से बेहतर प्रलेखित करती है जो कुछ भी अनुमति देता है।

## कब उपयोग न करें

refactor करें जब:

- method या class नाम स्वतंत्र options के संयोजन हैं।
- एक ही filter या feature के variants अलग बह गए हैं, जैसे `<` और `<=` bug के साथ।
- हर नई आवश्यकता टुकड़ों का पुन: उपयोग करने के बजाय एक variant जोड़ती है।
- callers व्यापक परिणाम लोड करते हैं और memory में filter करते हैं क्योंकि उन्हें जिस संयोजन की ज़रूरत है वह मौजूद नहीं है।
- एक option जोड़ना methods या classes की संख्या को दोगुना कर देगा।

## संबंधित पैटर्न

- [स्पेसिफ़िकेशन](../स्पेसिफ़िकेशन/): query विस्फोटों का मुख्य इलाज; हर मानदंड एक object या function है जो दूसरों के साथ compose होता है।
- [डेकोरेटर](../डेकोरेटर/): class hierarchies में feature विस्फोटों का मुख्य इलाज।
- [ब्रिज](../ब्रिज/): दो स्वतंत्र आयामों को अलग करता है ताकि वे गुणा होने के बजाय मिलें।
- [इंटरप्रेटर](../इंटरप्रेटर/): जिसकी Kerievsky सिफ़ारिश करते हैं जब संयोजन एक अंतर्निहित query भाषा के बराबर होते हैं।
- [स्ट्रैटेजी](../स्ट्रैटेजी/): भिन्नता के एक आयाम को pluggable बनाता है।
- [फ़्लैग आर्गुमेंट](../फ़्लैग-आर्गुमेंट/): एक function signature के अंदर वही विस्फोट, हर संयोजन के लिए एक branch के साथ।
- [समानांतर इनहेरिटेंस पदानुक्रम](../समानांतर-इनहेरिटेंस-पदानुक्रम/): एक संबंधित लेकिन योगात्मक समस्या; दो hierarchies जोड़ियों में बढ़ती हैं। combinatorial explosion गुणात्मक है; प्रति संयोजन एक class।
- [डुप्लिकेट कोड](../डुप्लिकेट-कोड/): variants एक दूसरे की लगभग-प्रतियाँ हैं।

## संदर्भ और आगे पढ़ने के लिए

- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003। Combinatorial Explosion का एक smell के रूप में वर्णन करता है।
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। Combinatorial Explosion को अपनी smells में सूचीबद्ध करता है और Replace Implicit Language with Interpreter का वर्णन करता है। <https://www.industriallogic.com/refactoring-to-patterns/>
- Eric Evans और Martin Fowler, “Specifications”, martinfowler.com। <https://martinfowler.com/apsupp/spec.pdf>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। Specification pattern का वर्णन करता है।
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Decorator, Bridge, Strategy, और Interpreter का वर्णन करता है, और Decorator और Bridge के लिए एक प्रेरणा के रूप में subclass विस्फोट पर चर्चा करता है।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। <https://martinfowler.com/books/refactoring.html>
- Wikipedia, “Combinatorial explosion”। <https://en.wikipedia.org/wiki/Combinatorial_explosion>
- Wikipedia, “Decorator pattern”। <https://en.wikipedia.org/wiki/Decorator_pattern>
