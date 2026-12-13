---
title: क्लास इनलाइन करें
slug: क्लास-इनलाइन-करें
category: refactorings
kind: refactoring
summary: एक class जो अब ख़ुद को उचित ठहराने के लिए पर्याप्त नहीं करती उसे उस class में मोड़ें जो इसका उपयोग करती है, इसके fields और methods को पार ले जाते हुए और इसे हटाते हुए।
aliases:
  - क्लास इनलाइन करें
  - Inline Class
tags:
  - refactoring
  - classes
  - simplification
related:
  - क्लास-निकालें
  - आलसी-एलिमेंट
  - फ़ंक्शन-इनलाइन-करें
  - पदानुक्रम-को-समेटें
  - फ़ील्ड-स्थानांतरित-करें
  - फ़ंक्शन-स्थानांतरित-करें
  - मिडिल-मैन-हटाएँ
  - अनुमानित-सामान्यता
---
# क्लास इनलाइन करें

## सारांश

Inline Class एक छोटी class की हर विशेषता को दूसरी class में ले जाता है, आमतौर पर इसके एकमात्र client में, और फिर छोटी class को हटाता है। यह [क्लास निकालें](../क्लास-निकालें/) का उलटा है। आप इसका उपयोग तब करते हैं जब एक class इतनी सिकुड़ गई है कि अब एक उपयोगी अवधारणा का प्रतिनिधित्व नहीं करती, जब इसे एक ऐसे भविष्य के लिए बनाया गया जो कभी नहीं आया, या एक जानबूझकर मध्यवर्ती कदम के रूप में: दो बुरी तरह विभाजित classes को एक में मिलाएँ ताकि आप उन्हें एक बेहतर रेखा के साथ फिर से विभाजित कर सकें।

## प्रेरणा

classes मुफ़्त नहीं हैं। हर एक एक नाम है जिसे एक पाठक को सीखना पड़ता है, खोलने के लिए एक file, परीक्षणों में call करने के लिए एक constructor, और एक सीमा जिसे हर caller को नेविगेट करना पड़ता है। वह लागत चुकाने लायक है जब class अपने data और नियमों के साथ एक वास्तविक अवधारणा को पकड़ती है। यह चुकाने लायक नहीं रहती जब class एक खोल है।

classes कुछ सामान्य तरीकों से खोल बन जाती हैं:

- **ज़िम्मेदारियाँ बाहर चली गईं।** एक class पहले वास्तविक काम करती थी, लेकिन पिछले वर्ष की refactorings ने इसके तर्क को कहीं और ले जाया, और अब यह दो fields और एक getter रखती है।
- **इसे बहुत उत्सुकता से निकाला गया था।** किसी ने पुन: उपयोग या भिन्नता की प्रत्याशा में एक class को विभाजित किया जो कभी नहीं हुई। परिणाम [अनुमानित सामान्यता](../अनुमानित-सामान्यता/) है: ठीक एक उपयोगकर्ता और अमूर्त करने के लिए कुछ नहीं वाला एक abstraction।
- **यह एक शुद्ध pass-through है।** हर method स्वामी को या किसी अन्य object को आगे भेजता है। यह [मिडिल मैन](../मिडिल-मैन/) smell के क़रीब है, हालाँकि एक या दो प्रत्यायोजित methods के बजाय एक पूरी class के लिए।
- **दो classes वास्तव में एक अवधारणा हैं।** हर बदलाव दोनों को छूता है, एक का हर method दूसरे के fields पढ़ता है, और आप एक वाक्य में उनके बीच का अंतर नहीं समझा सकते।

Fowler की catalog पहले तीन के पीछे की smell को [आलसी एलिमेंट](../आलसी-एलिमेंट/) नाम देती है: एक program element जो अपना भार नहीं उठाता। Inline Class class-आकार का इलाज है, जैसे [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/) functions के लिए है और [पदानुक्रम को समेटें](../पदानुक्रम-को-समेटें/) उस subclass के लिए है जो अपने parent के लगभग समान हो गई है।

चौथा मामला अधिक दिलचस्प है। कभी-कभी समस्या यह नहीं है कि एक class बहुत छोटी है, बल्कि यह है कि दो classes के बीच की रेखा ग़लत स्थान पर है। एक बुरी सीमा के पार features को एक-एक करके ले जाना धीमा है और कोड को अजीब मध्यवर्ती स्थितियों में छोड़ता है। अक्सर एक class को दूसरी में inline करना, एक अकेली संयुक्त class प्राप्त करना जो अस्थायी रूप से बड़ी है, और फिर इसे सही रेखा के साथ विभाजित करने के लिए Extract Class का उपयोग करना तेज़ है। Fowler इस दो-चरण चाल की स्पष्ट रूप से सिफ़ारिश करते हैं: एक बुरी सीमा हटाने के लिए inline करें, एक अच्छी बनाने के लिए extract करें।

## प्रक्रिया

1. **लक्ष्य class चुनें**, आमतौर पर वह जो उस class का एक संदर्भ रखती है जिसे आप हटाना चाहते हैं।
2. **लक्ष्य class में, source class के हर public function के लिए एक function बनाएँ।** हर एक, अभी के लिए, बस source object को प्रत्यायोजित करता है। callers जो source class से होकर जाते थे अब इसके बजाय लक्ष्य से होकर जा सकते हैं।
3. **एक source method के हर संदर्भ को बदलें ताकि यह लक्ष्य के प्रत्यायोजित method को call करे।** हर बदलाव के बाद, या एक छोटे batch के बाद परीक्षण करें।
4. **source class से हर function और field को लक्ष्य में ले जाएँ** [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) और [फ़ील्ड स्थानांतरित करें](../फ़ील्ड-स्थानांतरित-करें/) के साथ, चलते-चलते परीक्षण करते हुए। प्रत्यायोजित methods वास्तविक implementations बन जाते हैं।
5. **source class हटाएँ।** अगर आप चाहें तो एक छोटा समारोह करें; Fowler एक सरल अंतिम संस्कार का सुझाव देते हैं।

अगर source class कई स्थानों से उपयोग होती है, केवल लक्ष्य द्वारा नहीं, तो पहले हर client की जाँच करें। inline करना सबसे आसान है जब एक स्वामी हो। अगर कई classes इसका उपयोग करती हैं, तो उनमें से एक में inline करना दूसरों को उस class पर निर्भर होने के लिए मजबूर करता है, जो ऐसी coupling बना सकता है जो आप नहीं चाहते।

## उदाहरण

एक e-commerce fulfillment सर्विस में एक `Shipment` class और एक अलग `TrackingInformation` class है। मूल रूप से `TrackingInformation` carrier integration रखती थी: यह tracking URLs बनाती थी, carrier के API को poll करती थी, और status codes parse करती थी। पिछली तिमाही वह तर्क समर्पित carrier adapters में चला गया, प्रति carrier एक, और `TrackingInformation` के पास यह बचा:

```typescript
export class TrackingInformation {
  constructor(
    private _carrier: string,
    private _trackingNumber: string,
  ) {}

  get carrier(): string {
    return this._carrier;
  }
  set carrier(value: string) {
    this._carrier = value;
  }

  get trackingNumber(): string {
    return this._trackingNumber;
  }
  set trackingNumber(value: string) {
    this._trackingNumber = value;
  }

  get display(): string {
    return `${this.carrier}: ${this.trackingNumber}`;
  }
}

export class Shipment {
  constructor(
    readonly orderId: string,
    readonly packedAt: Date,
    public trackingInformation: TrackingInformation,
  ) {}

  get trackingInfo(): string {
    return this.trackingInformation.display;
  }
}

// label-printing.ts
export function attachTracking(shipment: Shipment, carrier: string, trackingNumber: string): void {
  shipment.trackingInformation.carrier = carrier;
  shipment.trackingInformation.trackingNumber = trackingNumber;
}
```

हर caller जो tracking data को छूता है `Shipment` के ज़रिए `TrackingInformation` तक पहुँचता है। codebase में कुछ भी `Shipment` बनाने वाले कोड के अलावा एक `TrackingInformation` नहीं बनाता। class के कोई नियम नहीं, कोई validation नहीं, और कोई स्वतंत्र जीवन नहीं। इसे inline करने का समय।

**चरण 2: लक्ष्य पर प्रत्यायोजित methods जोड़ें।**

```typescript
export class Shipment {
  // ...constructor and trackingInfo as before

  get carrier(): string {
    return this.trackingInformation.carrier;
  }
  set carrier(value: string) {
    this.trackingInformation.carrier = value;
  }

  get trackingNumber(): string {
    return this.trackingInformation.trackingNumber;
  }
  set trackingNumber(value: string) {
    this.trackingInformation.trackingNumber = value;
  }
}
```

**चरण 3: clients को प्रत्यायोजित methods पर ले जाएँ।**

```typescript
export function attachTracking(shipment: Shipment, carrier: string, trackingNumber: string): void {
  shipment.carrier = carrier;
  shipment.trackingNumber = trackingNumber;
}
```

परीक्षण चलाएँ। `Shipment` के बाहर किसी भी शेष `.trackingInformation.` को खोजें; TypeScript के साथ आप अस्थायी रूप से field को `private` भी बना सकते हैं और compiler को हर उल्लंघन सूचीबद्ध करने दे सकते हैं।

**चरण 4 और 5: data और व्यवहार ले जाएँ, फिर class हटाएँ।**

```typescript
export class Shipment {
  carrier: string | undefined;
  trackingNumber: string | undefined;

  constructor(
    readonly orderId: string,
    readonly packedAt: Date,
  ) {}

  get trackingInfo(): string {
    if (this.carrier === undefined || this.trackingNumber === undefined) {
      return "not yet shipped";
    }
    return `${this.carrier}: ${this.trackingNumber}`;
  }
}

// usage
const shipment = new Shipment("ORD-58213", new Date("2026-11-02T14:05:00Z"));
console.log(shipment.trackingInfo); // not yet shipped

attachTracking(shipment, "UPS", "1Z999AA10123456784");
console.log(shipment.trackingInfo); // UPS: 1Z999AA10123456784
```

चाल से परे दो चीज़ें बदलीं। getter-setter जोड़ियाँ सादे public fields बन गईं, क्योंकि उनमें कोई तर्क न होने से वे औपचारिकता थीं; अगर बाद में एक नियम दिखता है, तो TypeScript आपको callers बदले बिना एक field को वापस एक accessor में बदलने देता है। और चाल ने एक छिपा प्रश्न सामने लाया: पुराने कोड को निर्माण समय पर tracking data की आवश्यकता थी, जिसने packing station को placeholders के रूप में ख़ाली strings के साथ shipments बनाने के लिए मजबूर किया। अब जब data `Shipment` पर रहता है, तो “अभी ship नहीं हुआ” को `undefined` के साथ स्पष्ट रूप से model करना स्वाभाविक था। inline करना अक्सर उन अजीब निर्णयों को उजागर करता है जिन्हें एक अनावश्यक सीमा छिपा रही थी।

## कब उपयोग करें

- **जब एक क्लास के पास लगभग कोई व्यवहार नहीं बचा है** अन्य रीफ़ैक्टरिंग द्वारा इसकी ज़िम्मेदारियों को कहीं और ले जाने के बाद, और यह एक अन्य क्लास द्वारा उपयोग होती है।
- **जब एक क्लास केवल इसलिए मौजूद है क्योंकि किसी ने एक दूसरे कार्यान्वयन की अपेक्षा की** या एक पुन: उपयोग जो कभी नहीं आया। एक उपयोगकर्ता और कोई भिन्नता नहीं का मतलब है कि अमूर्तन अपनी जगह नहीं कमा रहा।
- **जब दो क्लास हमेशा एक साथ बदलती हैं** और आप उनकी ज़िम्मेदारियों के बीच का अंतर नहीं बता सकते। उन्हें मिलाना वास्तविक अवधारणा को दृश्य बनाता है।
- **एक पुनः-विभाजन के पहले आधे के रूप में।** जब दो क्लास के बीच की सीमा ग़लत है, तो एक को दूसरी में इनलाइन करें, फिर एक बेहतर रेखा के साथ [क्लास निकालें](../क्लास-निकालें/) लागू करें। यह अक्सर फ़ीचर को टुकड़ों में पार ले जाने से तेज़ है।
- **जब एक क्लास का हर मेथड कहीं और आगे भेजता है।** शुद्ध प्रत्यायोजन से बनी एक क्लास अर्थ जोड़े बिना एक छलांग जोड़ती है; इसे इसके क्लाइंट में मोड़ना या [मिडिल मैन हटाएँ](../मिडिल-मैन-हटाएँ/) के साथ हटाना पथ को छोटा करता है।

## कब उपयोग न करें

- **जब छोटी class एक वास्तविक domain अवधारणा का प्रतिनिधित्व करती है।** एक `Money`, `EmailAddress`, या `DateRange` class छोटी हो सकती है, लेकिन यह नियम ले जाती है और types को वह कहवाती है जो उनका मतलब है। छोटा ठीक है; अर्थहीन समस्या है। [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) देखें।
- **जब कई classes इसका उपयोग करती हैं।** एक client में inline करना दूसरों को उस client पर निर्भर होने के लिए मजबूर करता है। या तो class को अकेला छोड़ें या पहले एक साझा घर खोजें।
- **जब class एक जानबूझकर सीवन है।** एक third-party library के चारों ओर एक पतला wrapper, एक [हेक्सागोनल आर्किटेक्चर](../हेक्सागोनल-आर्किटेक्चर/) में एक port, या एक test seam ऐसा दिख सकता है जैसे यह कुछ नहीं करता, लेकिन इसका काम एक निर्भरता को अलग करना है। इसे inline करना निर्भरता को आपके core कोड में फैलाता है।
- **जब class एक module या package सीमा पर बैठती है।** इसे मिलाना modules के बीच एक निर्भरता बना सकता है जिन्हें architecture जानबूझकर अलग रखता है।
- **जब लक्ष्य class पहले से एक [बड़ी क्लास](../बड़ी-क्लास/) है।** एक अतिभारित class में और जोड़ना इसे बदतर बनाता है। विचार करें कि क्या छोटी class को इसके बजाय बड़ी से features अवशोषित करने चाहिए।

## उलटी रीफ़ैक्टरिंग

[क्लास निकालें](../क्लास-निकालें/) ठीक उलटा है: यह fields और methods के एक समूह से एक नई class बनाता है। Fowler दोनों को एक जोड़ी के रूप में प्रस्तुत करते हैं, और “inline फिर extract” संयोजन ज़िम्मेदारियों के एक ख़राब विभाजन को ठीक करने के सबसे प्रभावी तरीकों में से एक है।

## संबंधित पैटर्न

- [क्लास निकालें](../क्लास-निकालें/): उलटा, और ज़िम्मेदारियों को पुनः विभाजित करते समय सामान्य साथी।
- [आलसी एलिमेंट](../आलसी-एलिमेंट/): एक class या function की code smell जो अब अपना भार नहीं उठाती।
- [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/): एक अकेले function के पैमाने पर वही विचार।
- [पदानुक्रम को समेटें](../पदानुक्रम-को-समेटें/): एक subclass को उसके parent में मिलाता है जब वे अब पर्याप्त अलग नहीं हैं; Inline Class एक parent और child के बजाय दो सहयोगी classes को मिलाता है।
- [मिडिल मैन हटाएँ](../मिडिल-मैन-हटाएँ/): clients को एक delegate को सीधे call करने देता है जब एक class केवल calls आगे भेजती है; Inline Class इसके बजाय उस class को हटाता है जिसे प्रत्यायोजित किया जा रहा था।
- [फ़ील्ड स्थानांतरित करें](../फ़ील्ड-स्थानांतरित-करें/) और [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/): वे कदम जो features को पार ले जाते हैं।
- [अनुमानित सामान्यता](../अनुमानित-सामान्यता/): उन classes का एक सामान्य कारण जो inline होकर समाप्त होती हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 7, “Encapsulation”, Extract Class के साथ Inline Class प्रस्तुत करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Inline Class”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/inlineClass.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। मूल प्रविष्टि, “Moving Features Between Objects” अध्याय में, जहाँ smell को Lazy Class कहा गया था।
- Martin Fowler, “CodeSmell”, martinfowler.com। नियमों के बजाय संकेतों के रूप में smells की एक छोटी व्याख्या। <https://martinfowler.com/bliki/CodeSmell.html>
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007। हर class की लागत पर चर्चा करता है जिसे एक पाठक को सीखना पड़ता है और एक class कब अपनी जगह कमाती है।
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018। गहरे बनाम उथले modules पर अध्याय उन classes के विरुद्ध तर्क देते हैं जो कार्यक्षमता जोड़े बिना interface जोड़ती हैं।
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003। Lazy Class और Middle Man पर अभ्यास।
- Wikipedia, “Code refactoring”। <https://en.wikipedia.org/wiki/Code_refactoring>
