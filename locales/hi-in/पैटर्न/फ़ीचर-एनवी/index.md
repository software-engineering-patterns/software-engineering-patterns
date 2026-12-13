---
title: फ़ीचर एनवी
slug: फ़ीचर-एनवी
category: code-smells
kind: code-smell
summary: एक function अपने data की तुलना में दूसरे module के data के साथ अधिक समय बिताता है, इसलिए यह संभवतः ग़लत स्थान पर रहता है।
aliases:
  - फ़ीचर ईर्ष्या
  - फ़ीचर एन्वी
  - Feature Envy
tags:
  - refactoring
  - coupling
  - encapsulation
  - object-oriented-design
related:
  - फ़ंक्शन-स्थानांतरित-करें
  - डेटा-क्लास
  - एनीमिक-डोमेन-मॉडल
  - बताएँ-पूछें-नहीं
  - इन्फ़ॉर्मेशन-एक्सपर्ट
  - इनसाइडर-ट्रेडिंग
  - मैसेज-चेन
  - डिमीटर-का-नियम
---
# फ़ीचर एनवी

## सारांश

Feature Envy एक ऐसे function की smell है जो उस module की तुलना में किसी अन्य module में अधिक रुचि रखता है जिसमें यह रहता है। यह किसी अन्य object से पाँच fields पढ़ता है, इसके तीन getters call करता है, उनसे एक परिणाम की गणना करता है, और अपनी class को मुश्किल से छूता है। function उस data के साथ रहना चाहता है जिसका यह उपयोग करता है। सामान्य इलाज सरल है: इसे वहाँ ले जाएँ, या ईर्ष्यालु भाग निकालें और उसे ले जाएँ।

## लक्षण

- एक method `this` का उपयोग करने की तुलना में एक अन्य object पर getters को कहीं अधिक बार call करता है। `item.onHand - item.reserved` और `item.supplier.leadTimeDays` जैसी पंक्तियाँ body पर हावी हैं।
- method एक पंक्ति बदले बिना static, या एक free function, हो सकता है, क्योंकि यह कभी अपने fields नहीं पढ़ता।
- किसी अन्य object के data पर वही गणना कई callers में दिखती है, हर एक थोड़ा अलग, क्योंकि स्वामी object ने इसे कभी पेश नहीं किया।
- अन्य class getters और setters वाले fields से थोड़ी अधिक है, जबकि उन fields के बारे में तर्क services और controllers में फैला है। वह class एक [डेटा क्लास](../डेटा-क्लास/) है, और Feature Envy इसका स्वाभाविक साथी है।
- जब अन्य class एक field बदलती है, आपको उन classes में methods update करने होते हैं जिन्हें परवाह नहीं होनी चाहिए।
- method के परीक्षण अन्य class का एक विस्तृत instance बनाते हैं और परीक्षणाधीन class का लगभग कुछ नहीं।

tools इसे माप सकते हैं। JDeodorant जैसे शोध tools, हर method के लिए, गणना करते हैं कि यह हर class के कितने members तक पहुँचता है और जब एक विदेशी class जीतती है तो एक Move Method का सुझाव देते हैं। आप आँख से वही गिनती लागू कर सकते हैं।

## यह नुकसानदेह क्यों है

एक module का बिंदु data और उस पर निर्भर व्यवहार को एक सीमा के पीछे एक साथ रखना है, ताकि एक स्थान पर बदलाव कहीं और न लहराए। Feature Envy उस सीमा को तोड़ता है।

- **यह आंतरिक भागों का ज्ञान फैलाता है।** ईर्ष्यालु method जानता है कि एक अन्य object कैसे संरचित है: कौन से fields मौजूद हैं, वे कैसे मिलते हैं, उनका क्या मतलब है। हर ऐसा method एक और स्थान है जिसे update करना है जब वह संरचना बदलती है, जो सीधे [शॉटगन सर्जरी](../शॉटगन-सर्जरी/) की ओर ले जाता है।
- **यह तर्क को दोहराता है।** जब स्वामी “उपलब्ध मात्रा” को एक operation के रूप में पेश नहीं करता, तो हर client इसकी गणना करता है, और प्रतियाँ बहती हैं। एक आरक्षित stock घटाता है, दूसरा भूल जाता है।
- **यह [encapsulation](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) को कमज़ोर करता है।** ईर्ष्यालु clients का समर्थन करने के लिए, स्वामी को हर चीज़ के लिए getters उजागर करने पड़ते हैं, इसलिए यह invariants लागू नहीं कर सकता या स्वतंत्र रूप से प्रतिनिधित्व नहीं बदल सकता।
- **यह domain को छिपाता है।** “क्या इस item को फिर से order करने की ज़रूरत है?” item के बारे में एक प्रश्न है। जब उत्तर एक `ReorderService` में रहता है, `StockItem` पढ़ने वाला कोई नहीं देख सकता कि एक item क्या कर सकता है।
- **यह परीक्षण को नुकसान पहुँचाता है।** नियम का परीक्षण केवल उसे रखने वाली सर्विस के ज़रिए किया जा सकता है, अक्सर अतिरिक्त सहयोगियों के साथ wired, एक stock item बनाकर पूछने के बजाय।

मार्गदर्शक heuristic GRASP सिद्धांत [इन्फ़ॉर्मेशन एक्सपर्ट](../इन्फ़ॉर्मेशन-एक्सपर्ट/) है: एक ज़िम्मेदारी उस class को सौंपें जिसके पास इसे पूरा करने के लिए आवश्यक जानकारी है। एक मित्रवत वाक्यांश [बताएँ, पूछें नहीं](../बताएँ-पूछें-नहीं/) है: एक object से उसका data माँगने और उसके लिए निर्णय लेने के बजाय, उसे बताएँ कि आपको क्या चाहिए और उसे निर्णय लेने दें।

## कारण

- **एक object-oriented codebase में प्रक्रियात्मक आदतें।** data सादे records में रहता है, तर्क services में रहता है, और हर सर्विस records में पहुँचती है। यह बड़े पैमाने पर [एनीमिक डोमेन मॉडल](../एनीमिक-डोमेन-मॉडल/) है।
- **caller के दृष्टिकोण से लिखा कोड।** जब आप एक controller या सर्विस में एक feature लागू करते हैं, सबसे तेज़ रास्ता वहीं जो भी fields चाहिए उन्हें पढ़ना है। कोई यह पूछने के लिए नहीं रुकता कि यह किसका व्यवहार है।
- **स्वामित्व सीमाएँ।** developer अन्य class को संपादित नहीं कर सकता था या नहीं करना चाहता था, शायद क्योंकि यह किसी अन्य टीम की है या generated कोड है, इसलिए उन्होंने अपनी तरफ़ तर्क लिखा।
- **आंशिक रूप से ले जाया गया कोड।** एक refactoring ने data को एक नई class में ले जाया लेकिन इसका उपयोग करने वाले methods पीछे छोड़ दिए।
- **frameworks जो निष्क्रिय models को प्रोत्साहित करते हैं।** कुछ persistence और serialization tools सादे data objects के साथ सबसे अच्छा काम करते हैं, default रूप से तर्क को services में धकेलते हुए।

## उदाहरण

एक warehouse सिस्टम तय करता है कि stock कब फिर से order करना है। निर्णय एक सर्विस में लिया जाता है, लेकिन यह जो कुछ भी पढ़ती है लगभग सब stock item और उसके supplier का है।

```typescript
interface Supplier {
  name: string;
  leadTimeDays: number;
  minimumOrderQuantity: number;
}

class StockItem {
  constructor(
    public sku: string,
    public onHand: number,
    public reserved: number,
    public averageDailyDemand: number,
    public safetyStockDays: number,
    public supplier: Supplier,
  ) {}
}

class ReorderService {
  constructor(private readonly purchasing: PurchaseOrderGateway) {}

  async reviewStock(items: StockItem[]): Promise<void> {
    for (const item of items) {
      // Every line below is about the item, not about the service.
      const available = item.onHand - item.reserved;
      const coverDays = item.supplier.leadTimeDays + item.safetyStockDays;
      const reorderPoint = Math.ceil(item.averageDailyDemand * coverDays);
      if (available <= reorderPoint) {
        const shortfall = reorderPoint * 2 - available;
        const quantity = Math.max(shortfall, item.supplier.minimumOrderQuantity);
        await this.purchasing.submit({ sku: item.sku, supplier: item.supplier.name, quantity });
      }
    }
  }
}

interface PurchaseOrderGateway {
  submit(order: { sku: string; supplier: string; quantity: number }): Promise<void>;
}
```

references गिनें: loop body `item` और उसके supplier के आठ members पढ़ती है, और सर्विस की अपनी स्थिति को ठीक एक बार छूती है, `this.purchasing` call करने के लिए। वह एक पंक्ति सर्विस का वास्तविक काम है: एक order देने का निर्णय और इसे भेजना। बाक़ी item अंकगणित है जो थोड़े अलग रूपों में stock dashboard और low-stock alert job पर भी दिखता है।

refactoring ईर्ष्यालु गणनाओं को अलग करने के लिए [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) का उपयोग करती है, फिर उन्हें `StockItem` पर रखने के लिए [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/)। सर्विस वह भाग रखती है जो वास्तव में उसका अपना है।

```typescript
class StockItem {
  constructor(
    readonly sku: string,
    private onHand: number,
    private reserved: number,
    private readonly averageDailyDemand: number,
    private readonly safetyStockDays: number,
    readonly supplier: Supplier,
  ) {}

  get available(): number {
    return this.onHand - this.reserved;
  }

  get reorderPoint(): number {
    const coverDays = this.supplier.leadTimeDays + this.safetyStockDays;
    return Math.ceil(this.averageDailyDemand * coverDays);
  }

  needsReorder(): boolean {
    return this.available <= this.reorderPoint;
  }

  suggestedOrderQuantity(): number {
    const shortfall = this.reorderPoint * 2 - this.available;
    return Math.max(shortfall, this.supplier.minimumOrderQuantity);
  }

  reserve(quantity: number): void {
    if (quantity > this.available) throw new Error(`Only ${this.available} of ${this.sku} available`);
    this.reserved += quantity;
  }
}

class ReorderService {
  constructor(private readonly purchasing: PurchaseOrderGateway) {}

  async reviewStock(items: StockItem[]): Promise<number> {
    const due = items.filter((item) => item.needsReorder());
    for (const item of due) {
      await this.purchasing.submit({
        sku: item.sku,
        supplier: item.supplier.name,
        quantity: item.suggestedOrderQuantity(),
      });
    }
    return due.length;
  }
}

// Usage
const acme: Supplier = { name: "Acme Fasteners", leadTimeDays: 5, minimumOrderQuantity: 500 };
const bolts = new StockItem("BOLT-M8-40", 320, 60, 40, 2, acme);
console.log(bolts.available, bolts.reorderPoint, bolts.needsReorder()); // 260 280 true

declare const gateway: PurchaseOrderGateway;
const ordered = await new ReorderService(gateway).reviewStock([bolts]);
console.log(`Placed ${ordered} purchase order(s)`);
```

कई चीज़ें एक साथ सुधरीं। stock dashboard और alert job उनकी फिर से गणना करने के बजाय `item.available` और `item.needsReorder()` call कर सकते हैं। `onHand` और `reserved` अब private हैं, इसलिए `reserve` लागू कर सकता है कि आप कभी उपलब्ध से अधिक आरक्षित न करें, एक invariant जिसकी गारंटी देना असंभव था जब तक कोई भी सर्विस fields असाइन कर सकती थी। और reorder नियम का एक अकेले `StockItem` के साथ unit परीक्षण किया जा सकता है, कोई gateway आवश्यक नहीं।

ध्यान दें कि क्या नहीं हिला। `suggestedOrderQuantity` supplier की न्यूनतम order मात्रा का उपयोग करता है, इसलिए आप पूछ सकते हैं कि क्या यह `Supplier` से ईर्ष्या करता है। यह supplier की तुलना में item से अधिक पढ़ता है, इसलिए item बेहतर घर है। विभाजित निर्णयों के लिए Fowler का अंगूठे का नियम: function को उस module के साथ रखें जो इसके द्वारा उपयोग किए अधिकांश data को रखता है, और अगर यह अस्पष्ट है, तो छोटे functions तब तक निकालें जब तक हर एक का एक स्पष्ट घर न हो।

## मददगार रीफ़ैक्टरिंग

- [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/): प्राथमिक इलाज। ईर्ष्यालु function को उस class में ले जाएँ जिसके data का यह उपयोग करता है।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): जब एक function का केवल भाग ईर्ष्यालु है, तो पहले उस भाग को निकालें, फिर इसे ले जाएँ। यह व्यवहार में सबसे सामान्य मामला है।
- [फ़ील्ड स्थानांतरित करें](../फ़ील्ड-स्थानांतरित-करें/): कभी-कभी function के बजाय data ग़लत स्थान पर है। अगर एक field ज़्यादातर किसी अन्य class के methods द्वारा उपयोग किया जाता है, तो इसके बजाय field ले जाएँ।
- [डेलिगेट छिपाएँ](../डेलिगेट-छिपाएँ/): जब ईर्ष्या एक श्रृंखला के ज़रिए पहुँचती है (`item.supplier.leadTimeDays`), तो निकटतर object को उत्तर पेश करने दें ताकि callers इसकी संरचना में navigate करना बंद करें।
- [रिकॉर्ड एनकैप्सुलेट करें](../रिकॉर्ड-एनकैप्सुलेट-करें/): पहले एक ख़ाली data record को एक class में बदलें, ताकि इसके पास आपके द्वारा ले जाए व्यवहार को रखने के लिए कहीं हो।

## कब उपयोग करें

ये वे स्थितियाँ हैं जहाँ smell सहना एक उचित विकल्प है।

- आप जानबूझकर व्यवहार को डेटा से अलग कर रहे हैं ताकि व्यवहार स्वतंत्र रूप से भिन्न हो सके। [स्ट्रैटेजी](../स्ट्रैटेजी/) और [विज़िटर](../विज़िटर/) दोनों जानबूझकर तर्क को उन ऑब्जेक्ट के बाहर रखते हैं जिन पर यह काम करता है। फ़ाउलर इन्हें वैध अपवादों के रूप में नाम देते हैं: बिंदु उन चीज़ों को एक साथ रखना है जो एक साथ बदलती हैं, और कभी-कभी एल्गोरिदम डेटा से अधिक बार बदलता है।
- डेटा ऑब्जेक्ट एक [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/) या एक एपीआई पेलोड है जो एक सीमा पार करता है। ऐसे ऑब्जेक्ट व्यवहार से मुक्त रहने चाहिए; उन्हें पढ़ने वाले मैपिंग और वैलिडेशन कोड से उनसे “ईर्ष्या” की अपेक्षा है।
- डेटा एक ऐसे मॉड्यूल का है जिसे आप बदल नहीं सकते, जैसे एक तृतीय-पक्ष लाइब्रेरी या उत्पन्न कोड। आपकी तरफ़ एक एक्सटेंशन फ़ंक्शन या एक छोटा एडैप्टर व्यावहारिक उत्तर है।
- कोड जानबूझकर एक फ़ंक्शनल शैली का पालन करता है, अपरिवर्तनीय रिकॉर्ड और मॉड्यूल द्वारा समूहित शुद्ध फ़ंक्शन के साथ। यहाँ एक रिकॉर्ड के फ़ील्ड पढ़ने वाला फ़ंक्शन सामान्य है; प्रश्न यह बन जाता है कि क्या यह उस रिकॉर्ड के टाइप के बगल वाले मॉड्यूल में रहता है।
- रिपोर्टिंग या प्रस्तुति कोड जो कई फ़ील्ड को फ़ॉर्मेट करने के लिए पढ़ता है। फ़ॉर्मेटिंग प्रस्तुतकर्ता की चिंता है, और इसे डोमेन ऑब्जेक्ट में धकेलना [डाइवर्जेंट चेंज](../डाइवर्जेंट-चेंज/) बनाएगा।

## कब उपयोग न करें

ये वे स्थितियाँ हैं जहाँ आपको smell के साथ जीने के बजाय इसे ठीक करना चाहिए।

- किसी अन्य object के data पर वही गणना दो या अधिक स्थानों पर, भिन्नताओं के साथ, दिखती है।
- अन्य object के invariants हैं (stock ऋणात्मक नहीं हो सकता, एक order total को उसकी पंक्तियों से मेल खाना चाहिए) जिनका clients उल्लंघन कर सकते हैं क्योंकि वे इसके fields को सीधे हेरफेर करते हैं।
- अन्य class पर एक field बदलना असंबंधित services में संपादनों के लिए मजबूर करता है।
- ईर्ष्यालु तर्क एक मूल domain नियम है। domain नियम domain model में होने चाहिए, जहाँ पाठक उन्हें खोजते हैं।
- आप पहले से एक feature के लिए दोनों classes संपादित कर रहे हैं, इसलिए function को ले जाने की लागत कम है और परीक्षण ग़लतियाँ पकड़ेंगे।

## संबंधित पैटर्न

- [डेटा क्लास](../डेटा-क्लास/): निष्क्रिय class जिसके data से हर कोई ईर्ष्या करता है। दोनों smells आमतौर पर एक साथ दिखते हैं और एक साथ ठीक किए जाते हैं।
- [एनीमिक डोमेन मॉडल](../एनीमिक-डोमेन-मॉडल/): architecture-स्तरीय anti-pattern जहाँ Feature Envy एक पूरी domain परत में मानदंड है।
- [बताएँ, पूछें नहीं](../बताएँ-पूछें-नहीं/) और [इन्फ़ॉर्मेशन एक्सपर्ट](../इन्फ़ॉर्मेशन-एक्सपर्ट/): design मार्गदर्शन जो smell को रोकता है।
- [इनसाइडर ट्रेडिंग](../इनसाइडर-ट्रेडिंग/): दो modules दोनों दिशाओं में बहुत अधिक निजी ज्ञान का आदान-प्रदान करते हैं। Feature Envy एक-तरफ़ा रुचि है; Insider Trading पारस्परिक है।
- [मैसेज चेन](../मैसेज-चेन/) और [डिमीटर का नियम](../डिमीटर-का-नियम/): गहरे object graphs में navigate करना अक्सर कई hops दूर एक object के लिए ईर्ष्या का एक लक्षण है।
- [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/): वह refactoring जो अधिकांश मामलों को हल करती है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, Kent Beck के योगदान के साथ, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018, अध्याय 3, “Bad Smells in Code”। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ, *Refactoring: Improving the Design of Existing Code*, Addison-Wesley, 1999।
- Martin Fowler, “Move Function”, refactoring catalog। <https://refactoring.com/catalog/moveFunction.html>
- Martin Fowler, “TellDontAsk”, martinfowler.com। <https://martinfowler.com/bliki/TellDontAsk.html>
- Craig Larman, *Applying UML and Patterns*, तीसरा संस्करण, Prentice Hall, 2004। Information Expert सहित GRASP patterns प्रस्तुत करता है।
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Strategy और Visitor, जानबूझकर अपवाद।
- Nikolaos Tsantalis और Alexander Chatzigeorgiou, “Identification of Move Method Refactoring Opportunities”, *IEEE Transactions on Software Engineering*, 35(3), 2009। <https://doi.org/10.1109/TSE.2009.1> JDeodorant की Feature Envy पहचान के पीछे का शोध।
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003। <https://www.informit.com/store/refactoring-workbook-9780321109293>
- Wikipedia, “Code smell”। <https://en.wikipedia.org/wiki/Code_smell>
