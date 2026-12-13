---
title: मिडिल मैन
slug: मिडिल-मैन
category: code-smells
kind: code-smell
summary: एक class जिसके methods ज़्यादातर calls को किसी अन्य object को आगे भेजते हैं, व्यवहार जोड़े बिना पढ़ने और बनाए रखने के लिए एक परत जोड़ते हुए।
aliases:
  - बिचौलिया
  - मिडिल मैन
  - Middle Man
tags:
  - refactoring
  - delegation
  - encapsulation
  - indirection
related:
  - मिडिल-मैन-हटाएँ
  - डेलिगेट-छिपाएँ
  - मैसेज-चेन
  - आलसी-एलिमेंट
  - फ़साड
  - प्रॉक्सी
  - डेलिगेशन
  - फ़ंक्शन-इनलाइन-करें
---
# मिडिल मैन

## सारांश

[Encapsulation](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) में अक्सर प्रत्यायोजन शामिल होता है: एक object अपने सहयोगियों को छिपाता है और उनकी ओर से अनुरोध संभालता है। Middle Man वह है जो तब होता है जब यह बहुत आगे चला जाता है, और एक class का interface ज़्यादातर उन methods से बना होता है जो call को सीधे किसी अन्य object को पास करते हैं। Martin Fowler और Kent Beck *Refactoring* में smell का वर्णन करते हैं: अगर एक class के आधे methods प्रत्यायोजन करते हैं, तो उस object से बात करने का समय है जो वास्तव में जानता है कि क्या हो रहा है। सामान्य सुधार [मिडिल मैन हटाएँ](../मिडिल-मैन-हटाएँ/) है, clients को delegate को सीधे call करने देना, और किसी भी वास्तविक व्यवहार को वहाँ ले जाना जहाँ वह होना चाहिए।

## लक्षण

- एक class के अधिकांश public methods `return this.delegate.sameName(...args)` के रूप की एक-पंक्तियाँ हैं, समान या लगभग समान signatures के साथ।
- delegate में एक feature जोड़ने के लिए हमेशा wrapper में एक मेल खाता forwarding method जोड़ना होता है, उसी pull request में।
- wrapper की अपने delegate के reference के अलावा अपनी कोई स्थिति नहीं है।
- wrapper के परीक्षण delegate को mock करते हैं और assert करते हैं कि हर call आगे भेजी गई, जो किसी व्यवहार के बजाय plumbing का परीक्षण करता है।
- “यह किस परत में जाना चाहिए” के बारे में code review चर्चाएँ नियमित रूप से होती हैं, और उत्तर आमतौर पर “नीचे वाली” होता है।
- एक class पर `Manager`, `Handler`, या `Service` जैसे नाम जो स्वयं कुछ भी manage, handle, या serve नहीं करती।

## यह नुकसानदेह क्यों है

**हर feature की दो बार लागत।** वास्तविक object की हर नई क्षमता को middle man पर एक मेल खाता method चाहिए, साथ में इसका परीक्षण, साथ में इसका प्रलेखन। forwarding परत हर बदलाव पर एक toll booth और [शॉटगन सर्जरी](../शॉटगन-सर्जरी/) का एक बार-बार स्रोत बन जाती है।

**यह छिपाता है कि व्यवहार कहाँ रहता है।** एक पाठक जो जानना चाहता है कि `inventory.reserve()` क्या करता है wrapper खोलता है, एक forward पाता है, और अगली file खोलता है। John Ousterhout *A Philosophy of Software Design* में इन्हें “pass-through methods” कहते हैं: वे classes को उथला बनाते हैं, क्योंकि वे कार्यक्षमता जोड़े बिना interface जोड़ते हैं।

**यह sync से बाहर बहता है।** forwarding methods शायद ही कभी delegate के साथ पूरी तरह संरेखित रहते हैं। एक को एक default argument मिलता है जो दूसरे में नहीं है, या एक error निगल जाता है जिसकी delegate रिपोर्ट करता है, और दोनों interfaces उन तरीकों से अलग होते हैं जिनका किसी ने इरादा नहीं किया।

**यह ग़लत स्थान पर तर्क को आमंत्रित करता है।** क्योंकि परत मौजूद है, लोग इसमें चीज़ें डालते हैं: यहाँ थोड़ा validation, वहाँ एक रूपांतरण। जल्द ही “वास्तविक” नियम दो classes में विभाजित हैं, और कोई भी पूर्ण नहीं है।

## कारण

- **Message Chains के लिए अति-सुधार।** हर श्रृंखला पर [डेलिगेट छिपाएँ](../डेलिगेट-छिपाएँ/) लागू करना हर बार एक forwarding method जोड़ता है। एक-एक करके हर एक उचित है; मिलकर वे server class को एक middle man बनाते हैं। Fowler ठीक इसी कारण से Hide Delegate और Remove Middle Man को उलटे के रूप में प्रस्तुत करते हैं: छिपाने की सही मात्रा एक सिस्टम के विकसित होने के साथ बदलती है।
- **परतदार-architecture templates।** एक नियम कि हर controller को एक सर्विस call करनी चाहिए, और हर सर्विस को एक repository call करनी चाहिए, बिना करने के काम वाली service classes बनाता है जब एक operation शुद्ध data पहुँच है।
- **व्यवहार बाहर ले जाया गया, खोल पीछे छोड़ा गया।** class में एक बार तर्क था; refactoring ने इसे delegate में ले जाया, और forwarding methods संगतता के लिए रह गए।
- **कल्पित भविष्य की ज़रूरतें।** “हम बाद में यहाँ caching या validation जोड़ना चाह सकते हैं।” जब बाद कभी नहीं आता, यह [अनुमानित सामान्यता](../अनुमानित-सामान्यता/) के साथ ओवरलैप होता है।
- **inheritance का अनुकरण करने के लिए उपयोग किया प्रत्यायोजन।** एक class दूसरे को उसके interface का पुन: उपयोग करने के लिए लपेटती है और लगभग सब कुछ आगे भेजती है, बिना wrapper के कभी व्यवहार जोड़े या बदले।

## उदाहरण

एक warehouse सिस्टम में एक `StockLedger` है जो stock स्तर और आरक्षण दर्ज करता है। एक `InventoryService` इसके सामने बैठती है, क्योंकि architecture template कहता है कि controllers services को call करते हैं।

```typescript
interface StockLevel {
  sku: string;
  warehouseId: string;
  onHand: number;
  reserved: number;
}

interface StockLedger {
  level(sku: string, warehouseId: string): Promise<StockLevel | undefined>;
  reserve(sku: string, warehouseId: string, quantity: number, orderId: string): Promise<void>;
  release(orderId: string): Promise<void>;
  receive(sku: string, warehouseId: string, quantity: number): Promise<void>;
}

class InventoryService {
  constructor(private readonly ledger: StockLedger) {}

  getLevel(sku: string, warehouseId: string): Promise<StockLevel | undefined> {
    return this.ledger.level(sku, warehouseId);
  }

  reserve(sku: string, warehouseId: string, quantity: number, orderId: string): Promise<void> {
    return this.ledger.reserve(sku, warehouseId, quantity, orderId);
  }

  release(orderId: string): Promise<void> {
    return this.ledger.release(orderId);
  }

  receive(sku: string, warehouseId: string, quantity: number): Promise<void> {
    return this.ledger.receive(sku, warehouseId, quantity);
  }

  // The only method with behavior of its own.
  async available(sku: string, warehouseId: string): Promise<number> {
    const level = await this.ledger.level(sku, warehouseId);
    return level ? level.onHand - level.reserved : 0;
  }
}
```

पाँच में से चार methods बिना बदलाव के आगे भेजते हैं। जब ledger अगले sprint में एक `transfer` operation पाता है, तो कोई `InventoryService.transfer` भी जोड़ेगा, एक परीक्षण के साथ जो जाँचता है कि forward हुआ।

[मिडिल मैन हटाएँ](../मिडिल-मैन-हटाएँ/) clients को ledger का सीधे उपयोग करने देता है। वास्तविक व्यवहार का एक टुकड़ा, उपलब्धता नियम, उस data के बगल में जाता है जिससे यह गणना करता है, यहाँ `StockLevel` पर एक function के रूप में (यह समान रूप से [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) के साथ एक ledger method बन सकता था):

```typescript
export function availableUnits(level: StockLevel | undefined): number {
  return level ? Math.max(0, level.onHand - level.reserved) : 0;
}

export class OutOfStockError extends Error {
  constructor(readonly sku: string, readonly requested: number, readonly available: number) {
    super(`Only ${available} of ${sku} available, ${requested} requested`);
    this.name = "OutOfStockError";
  }
}

interface OrderLine {
  sku: string;
  quantity: number;
}

interface Order {
  id: string;
  warehouseId: string;
  lines: OrderLine[];
}

export async function reserveStockForOrder(ledger: StockLedger, order: Order): Promise<void> {
  for (const line of order.lines) {
    const available = availableUnits(await ledger.level(line.sku, order.warehouseId));
    if (available < line.quantity) {
      throw new OutOfStockError(line.sku, line.quantity, available);
    }
  }
  for (const line of order.lines) {
    await ledger.reserve(line.sku, order.warehouseId, line.quantity, order.id);
  }
}
```

checkout कोड अब दो के बजाय एक interface पर निर्भर है, ledger में `transfer` जोड़ने के लिए किसी wrapper बदलाव की ज़रूरत नहीं, और `reserveStockForOrder` परीक्षण के लायक वास्तविक तर्क वाला एक function है। (एक production संस्करण जाँच और आरक्षण को ledger के अंदर परमाणु बनाएगा; यहाँ विभाजन उदाहरण को छोटा रखता है।)

अगर, बाद में, आपको हर ledger call के आसपास cross-cutting व्यवहार की ज़रूरत है, जैसे metrics या retries, तो *तब* एक wrapper जोड़ें, और यह एक middle man नहीं होगा: यह एक [डेकोरेटर](../डेकोरेटर/) या [प्रॉक्सी](../प्रॉक्सी/) होगा जो हर call पर कुछ करता है।

## मददगार रीफ़ैक्टरिंग

- [मिडिल मैन हटाएँ](../मिडिल-मैन-हटाएँ/): delegate को उजागर करें (या इसे सीधे clients को पास करें) और forwarding calls को प्रत्यक्ष calls से बदलें। यह [डेलिगेट छिपाएँ](../डेलिगेट-छिपाएँ/) का उलटा है।
- [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/): जब केवल कुछ methods शुद्ध forwards हैं, तो उन्हें उनके callers में inline करें और बाक़ी class रखें।
- [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/): wrapper हटाने से पहले वास्तविक व्यवहार वाले कुछ methods को delegate या उनके द्वारा उपयोग किए data पर स्थानांतरित करें।
- [सुपरक्लास को डेलिगेट से बदलें](../सुपरक्लास-को-डेलिगेट-से-बदलें/) और [सबक्लास को डेलिगेट से बदलें](../सबक्लास-को-डेलिगेट-से-बदलें/): Fowler इन्हें तब सुझाते हैं जब middle man कुछ व्यवहार भी ले जाता है, ताकि आप इसे वास्तविक object में साफ़ मोड़ सकें।
- [क्लास इनलाइन करें](../क्लास-इनलाइन-करें/): जब middle man और उसका delegate दोनों छोटे हैं, उन्हें एक class में मिलाएँ।

## कब उपयोग करें

एक forwarding परत एक उचित, जानबूझकर विकल्प है जब यह कुछ जोड़ती है, भले ही इसके कई methods सादे forwards जैसे दिखें:

- यह एक [फ़साड](../फ़साड/) है जो कई सहयोगियों पर एक सरल इंटरफ़ेस देता है, ताकि क्लाइंट को उनका समन्वय न करना पड़े।
- यह एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) या [अडैप्टर](../अडैप्टर/) है जो आपके मॉडल और एक बाहरी के बीच अनुवाद करता है; अनुवाद ही व्यवहार है।
- यह एक [प्रॉक्सी](../प्रॉक्सी/) या [डेकोरेटर](../डेकोरेटर/) है जो हर कॉल पर एक्सेस नियंत्रण, कैशिंग, लॉगिंग, पुनःप्रयास, या आलसी लोडिंग जोड़ता है।
- यह एक मॉड्यूल सीमा है जो डेलिगेट को जानबूझकर छिपाती है, ताकि एक अलग टीम या पैकेज आपको तोड़े बिना इसे बदल सके। यहाँ, फ़ॉरवर्डिंग [सूचना छिपाना](../सूचना-छिपाना/) की कीमत है।
- यह एक डेलिगेट छिपाती है जिसे आप सक्रिय रूप से बदल रहे हैं, जैसे एक माइग्रेशन के दौरान [ब्रांच बाय एब्स्ट्रैक्शन](../ब्रांच-बाय-एब्स्ट्रैक्शन/) के साथ।

## कब उपयोग न करें

middle man को सहने के बजाय हटाएँ जब:

- इसके आधे या अधिक methods अपरिवर्तित आगे भेजते हैं, और class कोई अनुवाद, नीति, या समन्वय नहीं जोड़ती।
- delegate में हर बदलाव को wrapper में एक मेल खाते बदलाव की ज़रूरत है।
- इसका अस्तित्व केवल एक परतीकरण नियम या “हम बाद में यहाँ कुछ जोड़ सकते हैं” द्वारा उचित ठहराया गया है।
- इसके परीक्षण केवल सत्यापित करते हैं कि calls आगे भेजी जाती हैं।
- इसमें तर्क लीक होना शुरू हो गया है, एक ज़िम्मेदारी को दो classes में विभाजित करते हुए।

## संबंधित पैटर्न

- [मिडिल मैन हटाएँ](../मिडिल-मैन-हटाएँ/): वह refactoring जो smell हटाती है।
- [डेलिगेट छिपाएँ](../डेलिगेट-छिपाएँ/) और [मैसेज चेन](../मैसेज-चेन/): विपरीत दबाव। बहुत कम छिपाना message chains देता है; बहुत अधिक एक middle man देता है। design बदलने के साथ उनके बीच चलें।
- [आलसी एलिमेंट](../आलसी-एलिमेंट/): एक middle man एक विशिष्ट प्रकार का lazy element है जिसका एकमात्र काम आगे भेजना है।
- [डेलिगेशन](../डेलिगेशन/): अच्छे wrappers और इस smell दोनों के पीछे का तंत्र; अंतर यह है कि क्या प्रत्यायोजन करने वाला object कुछ जोड़ता है।
- [फ़साड](../फ़साड/), [प्रॉक्सी](../प्रॉक्सी/), [डेकोरेटर](../डेकोरेटर/), [अडैप्टर](../अडैप्टर/): wrapper patterns जो middle men जैसे दिखते हैं लेकिन हर एक एक स्पष्ट ज़िम्मेदारी जोड़ता है।
- [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/): छोटे पैमाने का सुधार जब केवल कुछ forwards अर्थहीन हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018, अध्याय 3, “Bad Smells in Code” (Kent Beck के साथ)। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Remove Middle Man”, Refactoring catalog। <https://refactoring.com/catalog/removeMiddleMan.html>
- Martin Fowler, “Hide Delegate”, Refactoring catalog। <https://refactoring.com/catalog/hideDelegate.html>
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018, अध्याय 7, “Different Layer, Different Abstraction”, pass-through methods पर।
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Facade, Proxy, Decorator, और Adapter को परिभाषित करता है, वैध forwarding संरचनाएँ।
- Mika Mäntylä, Jari Vanhanen, और Casper Lassenius, “A Taxonomy and an Initial Empirical Study of Bad Smells in Code”, Proceedings of the International Conference on Software Maintenance (ICSM), IEEE, 2003। Middle Man को Message Chains के साथ “couplers” में समूहित करता है।
- Wikipedia, “Delegation pattern”। <https://en.wikipedia.org/wiki/Delegation_pattern>
- Wikipedia, “Code smell”। <https://en.wikipedia.org/wiki/Code_smell>
