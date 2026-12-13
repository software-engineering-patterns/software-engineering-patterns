---
title: इनसाइडर ट्रेडिंग
slug: इनसाइडर-ट्रेडिंग
category: code-smells
kind: code-smell
summary: दो modules अपने सार्वजनिक interfaces के पीछे एक दूसरे के साथ निजी विवरणों का व्यापार करते हैं, इसलिए कोई भी दूसरे को तोड़े बिना बदल नहीं सकता।
aliases:
  - भेदिया कारोबार
  - इनसाइडर ट्रेडिंग
  - अनुचित घनिष्ठता
  - Insider Trading
  - Inappropriate Intimacy
tags:
  - coupling
  - encapsulation
  - refactoring
  - code-quality
related:
  - फ़ीचर-एनवी
  - मैसेज-चेन
  - मिडिल-मैन
  - डिमीटर-का-नियम
  - सूचना-छिपाना
  - लो-कपलिंग
  - फ़ंक्शन-स्थानांतरित-करें
  - डेलिगेट-छिपाएँ
---
# इनसाइडर ट्रेडिंग

## सारांश

Insider Trading वह है जो आप तब सूँघते हैं जब दो modules एक दूसरे के आंतरिक भागों के बारे में बहुत अधिक जानते हैं: एक दूसरे के fields को सीधे पढ़ता और लिखता है, इस पर निर्भर करता है कि यह अपना data कैसे संग्रहीत करता है, या चुपचाप ऐसी स्थिति के ज़रिए उसके साथ समन्वय करता है जिसका कोई भी पूरी तरह स्वामी नहीं है। Martin Fowler ने *Refactoring* (2018) के दूसरे संस्करण में smell का नाम बदला; पहले संस्करण (1999) ने इसे “Inappropriate Intimacy” कहा। modules के बीच data का कुछ आदान-प्रदान अपरिहार्य है। smell इस बारे में है कि कितना आदान-प्रदान होता है और किस चैनल से: जब व्यापार सार्वजनिक interface के ज़रिए के बजाय उसके पीछे होता है, [coupling](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) चुपचाप बढ़ता है जब तक आप एक module को अपने आप नहीं बदल सकते।

## लक्षण

- class A class B के fields को सीधे पढ़ती या असाइन करती है, और B A के साथ वही करती है। निर्भरता दोनों दिशाओं में चलती है।
- एक module एक type export करता है जिसके सभी fields public और परिवर्तनशील हैं “क्योंकि दूसरे module को उनकी ज़रूरत है”, और दूसरे module को वास्तव में उनमें से लगभग सभी की ज़रूरत है।
- एक module कुछ कैसे संग्रहीत करता है इसमें बदलाव (एक array एक map बन जाता है, cents एक `Money` object बन जाते हैं) एक दूसरे module में कोड तोड़ता है जिसे कभी परवाह नहीं करनी थी।
- invariants दो modules द्वारा मिलकर बनाए रखे जाते हैं। उदाहरण के लिए, order module एक छूट set करता है और customer module उन्हीं संख्याओं से loyalty points की फिर से गणना करता है, और दोनों को सहमत होना चाहिए।
- एक module के परीक्षणों को दूसरे की आंतरिक स्थिति बनानी और निरीक्षण करनी पड़ती है।
- एक subclass अपने parent के protected members को उन तरीकों से override करता या पढ़ता है जिनकी parent के लेखक ने कभी योजना नहीं बनाई, और parent में हर बदलाव को उस subclass के विरुद्ध जाँचना पड़ता है।
- import graphs दो packages के बीच एक चक्र दिखाते हैं जिन्हें अलग होना चाहिए ([सर्कुलर डिपेंडेंसी](../सर्कुलर-डिपेंडेंसी/) देखें)।

## यह नुकसानदेह क्यों है

[Encapsulation](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) इसलिए मौजूद है ताकि एक module किसी को बताए बिना अपने आंतरिक भाग बदल सके। insider trading उस वादे को रद्द करता है। हर निजी विवरण जिस पर कोई अन्य module निर्भर है, प्रभावी रूप से, सार्वजनिक interface का हिस्सा बन जाता है, सिवाय इसके कि किसी ने इसे लिखा नहीं, कोई इसका interface के रूप में परीक्षण नहीं करता, और कोई नहीं जानता कि यह वहाँ है जब तक एक बदलाव इसे तोड़ न दे।

लागत तीन तरीकों से दिखती है। पहला, **बदलाव फैलते हैं**: आप order module में एक field का नाम बदलते हैं और आपको customer module, loyalty job, और दो report scripts ठीक करने पड़ते हैं। यह लीक हुए आंतरिक भागों के कारण [शॉटगन सर्जरी](../शॉटगन-सर्जरी/) है। दूसरा, **invariants का कोई एक स्वामी नहीं**। अगर दो modules दोनों एक order की छूट में लिखते हैं, तो कोई भी गारंटी नहीं दे सकता कि छूट मान्य है, और bugs उनके बीच के अंतराल में दिखते हैं। तीसरा, **modules अलग करने योग्य नहीं रहते**। आप दूसरे को साथ घसीटे बिना एक को उसके अपने package, सर्विस, या टीम में नहीं निकाल सकते, क्योंकि उनकी सीमा केवल folder संरचना पर मौजूद है, कोड में नहीं।

दो-तरफ़ा निर्भरताएँ विशेष रूप से महँगी हैं। एक एक-तरफ़ा निर्भरता आपको निचले module के बारे में अकेले तर्क करने देती है। एक दो-तरफ़ा निर्भरता का मतलब है कि किसी को भी अकेले समझा, परीक्षण, या deploy नहीं किया जा सकता।

## कारण

- **सुविधावाद।** दूसरे module के पास पहले से data है, और एक प्रत्यक्ष field पहुँच एक पंक्ति है, जबकि एक method जोड़ने का मतलब किसी और के कोड को छूना है।
- **ग़लत रेखा के साथ विभाजित modules।** एक साथ होने वाला व्यवहार दो classes में रखा गया, इसलिए हर एक को अपना काम करने के लिए दूसरे के data की ज़रूरत है।
- **बहा हुआ data।** एक field एक class में शुरू हुआ, एक दूसरी class ने धीरे-धीरे इसका उपयोग करने वाला सारा तर्क संभाल लिया, और field कभी नहीं हिला।
- **पुन: उपयोग के लिए उपयोग की गई inheritance।** subclasses सुविधा के लिए protected स्थिति में पहुँचती हैं। Fowler नोट करते हैं कि subclasses हमेशा अपने parents के बारे में उससे अधिक जानती हैं जितना parents चाहेंगे।
- **लापता अवधारणा।** दो modules एक चिंता साझा करते हैं (pricing, loyalty, scheduling नियम) जो अपने module की हक़दार है, लेकिन किसी ने इसे नाम नहीं दिया, इसलिए यह आधा-आधा हर एक में रहती है।

## उदाहरण

एक online store में एक `orders` module और एक `customers` module है। checkout कोड एक order देता है, एक gold-tier छूट लागू करता है, और loyalty points update करता है। देखें कि यह कितनी स्वतंत्रता से दोनों classes में पहुँचता है।

```typescript
// customers/customer.ts
import type { Order } from "../orders/order";

export class Customer {
  tier: "standard" | "gold" = "standard";
  pointsBalance = 0;
  lifetimeSpendCents = 0;
  orders: Order[] = [];

  constructor(readonly id: string, readonly email: string) {}

  // Reads the order's internal line array to find favorite products.
  favoriteSkus(): string[] {
    const counts = new Map<string, number>();
    for (const order of this.orders) {
      for (const line of order.lines) counts.set(line.sku, (counts.get(line.sku) ?? 0) + line.quantity);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([sku]) => sku);
  }
}

// orders/order.ts
import type { Customer } from "../customers/customer";

export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

export class Order {
  lines: OrderLine[] = [];
  discountCents = 0;
  status: "open" | "placed" = "open";

  constructor(readonly id: string, readonly customer: Customer) {}
}

// checkout/place-order.ts
export function placeOrder(order: Order): void {
  const subtotal = order.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  if (order.customer.tier === "gold") order.discountCents = Math.round(subtotal * 0.05);

  const paid = subtotal - order.discountCents;
  order.customer.pointsBalance += Math.floor(paid / 100);
  order.customer.lifetimeSpendCents += paid;
  if (order.customer.lifetimeSpendCents >= 500_000) order.customer.tier = "gold";

  order.customer.orders.push(order);
  order.status = "placed";
}
```

एक अकेले run में यहाँ कुछ भी ग़लत नहीं है। परेशानी संरचनात्मक है। `Customer` `Order` को import करता है और इसकी पंक्तियों पर चलता है; `Order` `Customer` को import करता है; `placeOrder` दो classes में चार fields लिखता है और उस नियम का स्वामी है जो ख़र्च को gold स्थिति में बदलता है। अगर loyalty टीम points को प्रति सौ cents के बजाय प्रति मुद्रा इकाई अर्जित करने के लिए बदलती है, या order टीम `lines` को SKU द्वारा keyed एक map में स्विच करती है, तो बदलाव अन्य लोगों के स्वामित्व वाले modules में लहराता है।

refactored संस्करण हर module को एक छोटा सार्वजनिक interface देता है और हर एक को अपने invariants का स्वामी होने देता है। order अपने totals की गणना करता है और एक method के ज़रिए छूट लागू करता है। customer loyalty नियमों का स्वामी है और एक operation, `recordPurchase`, उजागर करता है। `Customer` को जिस purchase इतिहास की ज़रूरत थी वह एक जीवित `Order` के रूप में नहीं, एक संकीर्ण मान के रूप में पास किया जाता है।

```typescript
// customers/customer.ts
export interface PurchaseSummary { orderId: string; paidCents: number; skus: ReadonlyMap<string, number> }

export class Customer {
  #tier: "standard" | "gold" = "standard";
  #pointsBalance = 0;
  #lifetimeSpendCents = 0;
  readonly #purchases: PurchaseSummary[] = [];

  constructor(readonly id: string, readonly email: string) {}

  get isGold(): boolean { return this.#tier === "gold"; }
  get pointsBalance(): number { return this.#pointsBalance; }

  recordPurchase(purchase: PurchaseSummary): void {
    this.#purchases.push(purchase);
    this.#pointsBalance += Math.floor(purchase.paidCents / 100);
    this.#lifetimeSpendCents += purchase.paidCents;
    if (this.#lifetimeSpendCents >= 500_000) this.#tier = "gold";
  }

  favoriteSkus(limit = 5): string[] {
    const counts = new Map<string, number>();
    for (const p of this.#purchases) {
      for (const [sku, qty] of p.skus) counts.set(sku, (counts.get(sku) ?? 0) + qty);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([sku]) => sku);
  }
}

// orders/order.ts
import type { PurchaseSummary } from "../customers/customer";

export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

export class Order {
  readonly #lines: OrderLine[] = [];
  #discountRate = 0;
  #status: "open" | "placed" = "open";

  constructor(readonly id: string) {}

  addLine(line: OrderLine): void {
    if (this.#status !== "open") throw new Error(`Order ${this.id} is already placed`);
    this.#lines.push(line);
  }

  get subtotalCents(): number {
    return this.#lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  get totalCents(): number {
    return this.subtotalCents - Math.round(this.subtotalCents * this.#discountRate);
  }

  place(discountRate: number): PurchaseSummary {
    this.#discountRate = discountRate;
    this.#status = "placed";
    const skus = new Map<string, number>();
    for (const l of this.#lines) skus.set(l.sku, (skus.get(l.sku) ?? 0) + l.quantity);
    return { orderId: this.id, paidCents: this.totalCents, skus };
  }
}

// checkout/place-order.ts
import { Customer, type PurchaseSummary } from "../customers/customer";
import { Order } from "../orders/order";

export function placeOrder(order: Order, customer: Customer): PurchaseSummary {
  const summary = order.place(customer.isGold ? 0.05 : 0);
  customer.recordPurchase(summary);
  return summary;
}

const customer = new Customer("c-42", "ada@example.com");
const order = new Order("o-1001");
order.addLine({ sku: "TEA-EARLGREY", quantity: 3, unitPriceCents: 899 });
const result = placeOrder(order, customer);
console.log(result.paidCents, customer.pointsBalance, customer.favoriteSkus());
```

निर्भरता अब एक तरफ़ चलती है: `orders` `customers` से एक type import करता है, और `customers` `Order` के बारे में कुछ नहीं जानता। हर class private class members के साथ अपने fields की रक्षा करती है, और सीमा पार करने वाली एकमात्र चीज़ें एक स्पष्ट मान (`PurchaseSummary`) और एक query (`isGold`) हैं। अगर आप उस type निर्भरता को भी तोड़ना चाहते हैं, तो `PurchaseSummary` को एक छोटे साझा module में ले जाएँ जिस पर दोनों निर्भर हैं, जो Fowler का “तीसरा module” उपाय है।

## मददगार रीफ़ैक्टरिंग

- [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) और [फ़ील्ड स्थानांतरित करें](../फ़ील्ड-स्थानांतरित-करें/): व्यवहार और data को सीमा के एक ही तरफ़ रखें। यह पहली चाल है, और अक्सर एकमात्र ज़रूरी।
- [डेलिगेट छिपाएँ](../डेलिगेट-छिपाएँ/): जब एक module को दूसरे के ज़रिए पहुँचना है, तो मध्य module को एक method दें ताकि callers इसके आंतरिक भागों पर निर्भर होना बंद करें।
- [क्लास निकालें](../क्लास-निकालें/): जब दो modules एक चिंता साझा करते हैं, तो इसे अपने स्पष्ट interface वाले एक तीसरे module में खींचें।
- [रिकॉर्ड एनकैप्सुलेट करें](../रिकॉर्ड-एनकैप्सुलेट-करें/) और [कलेक्शन एनकैप्सुलेट करें](../कलेक्शन-एनकैप्सुलेट-करें/): परिवर्तनशील fields और arrays को उजागर करना बंद करें जिन्हें दूसरे फिर से लिख सकते हैं।
- [सबक्लास को डेलिगेट से बदलें](../सबक्लास-को-डेलिगेट-से-बदलें/) और [सुपरक्लास को डेलिगेट से बदलें](../सुपरक्लास-को-डेलिगेट-से-बदलें/): जब घनिष्ठता एक parent और child class के बीच है, तो inheritance को composition से बदलें ताकि संबंध एक सार्वजनिक interface के ज़रिए जाए।
- [वैल्यू को रेफ़रेंस में बदलें](../वैल्यू-को-रेफ़रेंस-में-बदलें/) या इसका उलटा, [रेफ़रेंस को वैल्यू में बदलें](../रेफ़रेंस-को-वैल्यू-में-बदलें/): जब प्राप्तकर्ता को केवल पढ़ने की ज़रूरत है तो एक जीवित object के बजाय एक snapshot पास करें।

## कब उपयोग करें

निकट coupling सहना कुछ संकीर्ण मामलों में उचित है:

- दो क्लास वास्तव में पठनीयता के लिए विभाजित एक अवधारणा हैं, एक ही फ़ाइल या पैकेज में रहती हैं, और वैसे भी एक साथ बदलती हैं (उदाहरण के लिए एक पार्सर और उसका टोकन टाइप)।
- एक क्लास दूसरी का एक निजी सहायक या बिल्डर है, उसी मॉड्यूल में घोषित और कभी एक्सपोर्ट नहीं की गई।
- परीक्षण कोड जो जानबूझकर परीक्षणाधीन कोड के आंतरिक भागों का निरीक्षण करता है, जब तक प्रोडक्शन कोड ऐसा नहीं करता।
- प्रदर्शन-महत्वपूर्ण आंतरिक लूप जहाँ एक अतिरिक्त मेथड कॉल या कॉपी मापने योग्य रूप से बहुत महँगी है और कोड अच्छी तरह से अलग है।
- एक अल्पकालिक स्पाइक या माइग्रेशन स्क्रिप्ट जो हटा दी जाएगी।

## कब उपयोग न करें

smell को ठीक करें जब:

- दो modules अलग लोगों या टीमों के स्वामित्व में हैं, या अलग packages या services में विभाजित होने की उम्मीद है।
- invariants (totals, शेष, स्थितियाँ) एक से अधिक module से लिखे जाते हैं।
- modules के बीच निर्भरता चक्रीय है।
- एक module में बदलाव नियमित रूप से दूसरे के परीक्षण तोड़ते हैं।
- एक subclass protected स्थिति पर निर्भर है जिसे उसके parent का लेखक एक implementation विवरण मानता है।

## संबंधित पैटर्न

- [फ़ीचर एनवी](../फ़ीचर-एनवी/): एक अकेला function जो अपनी class की तुलना में किसी अन्य class में अधिक रुचि रखता है। Insider Trading उसी असंतुलन का module-स्तरीय, अक्सर दो-तरफ़ा संस्करण है।
- [मैसेज चेन](../मैसेज-चेन/): अन्य objects की संरचना के ज़रिए लंबी navigation श्रृंखलाएँ, एक सामान्य तरीका जिससे अंदरूनी ज्ञान लीक होता है।
- [मिडिल मैन](../मिडिल-मैन/): जब आप Hide Delegate का अति-उपयोग करते हैं तो विपरीत जोखिम; एक class जो केवल calls आगे भेजती है।
- [डेटा क्लास](../डेटा-क्लास/): निष्क्रिय data धारक अन्य modules को उनके fields में हेरफेर करने के लिए आमंत्रित करते हैं, जो यह है कि अधिकांश insider trading कैसे शुरू होता है।
- [डिमीटर का नियम](../डिमीटर-का-नियम/): केवल अपने तत्काल सहयोगियों से बात करने का दिशानिर्देश।
- [सूचना छिपाना](../सूचना-छिपाना/): वह सिद्धांत जिसका यह smell उल्लंघन करता है।
- [लो कपलिंग](../लो-कपलिंग/): design लक्ष्य जिसे refactorings बहाल करती हैं।
- [सर्कुलर डिपेंडेंसी](../सर्कुलर-डिपेंडेंसी/): package-स्तरीय लक्षण जो अक्सर दो-तरफ़ा घनिष्ठता के साथ होता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018, अध्याय 3, “Bad Smells in Code” (Kent Beck के साथ लिखा)। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण, Addison-Wesley, 1999, जहाँ smell “Inappropriate Intimacy” के रूप में दिखता है।
- Martin Fowler, refactorings का online catalog। <https://refactoring.com/catalog/>
- David L. Parnas, “On the Criteria to Be Used in Decomposing Systems into Modules”, *Communications of the ACM*, 15(12), 1972। <https://doi.org/10.1145/361598.361623>
- Karl J. Lieberherr और Ian M. Holland, “Assuring Good Style for Object-Oriented Programs”, *IEEE Software*, 6(5), 1989। वह शोधपत्र जिसने Law of Demeter प्रस्तुत किया।
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003।
- Wikipedia, “Code smell”। <https://en.wikipedia.org/wiki/Code_smell>
- Wikipedia, “Coupling (computer programming)”। <https://en.wikipedia.org/wiki/Coupling_(computer_programming)>
