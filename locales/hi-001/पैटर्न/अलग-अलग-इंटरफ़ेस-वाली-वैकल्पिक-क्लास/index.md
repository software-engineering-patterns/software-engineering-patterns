---
title: अलग-अलग इंटरफ़ेस वाली वैकल्पिक क्लास
slug: अलग-अलग-इंटरफ़ेस-वाली-वैकल्पिक-क्लास
category: code-smells
kind: code-smell
summary: दो classes एक ही काम करती हैं लेकिन अलग method नाम और signatures उजागर करती हैं, इसलिए callers एक को दूसरे से बदल नहीं सकते और हर एक के लिए विशेष मामला बनाना पड़ता है।
aliases:
  - अलग इंटरफ़ेस वाली वैकल्पिक क्लास
  - भिन्न इंटरफ़ेस वाली वैकल्पिक कक्षाएँ
  - Alternative Classes with Different Interfaces
tags:
  - polymorphism
  - interfaces
  - refactoring
  - code-quality
related:
  - डुप्लिकेट-कोड
  - अडैप्टर
  - फ़ंक्शन-डिक्लेरेशन-बदलें
  - सुपरक्लास-निकालें
  - फ़ंक्शन-स्थानांतरित-करें
  - दोहराए-गए-स्विच
  - लिस्कोव-प्रतिस्थापन-सिद्धांत
  - स्ट्रैटेजी
---
# अलग-अलग इंटरफ़ेस वाली वैकल्पिक क्लास

## सारांश

यह smell तब दिखता है जब दो (या अधिक) classes आपके सिस्टम में एक ही भूमिका निभाती हैं, फिर भी हर एक अपनी बोली बोलती है: एक के पास `getRate(parcel)` है, दूसरी के पास `quote(weightKg, dims)`; एक cents लौटाती है, दूसरी एक decimal string। क्योंकि interfaces भिन्न हैं, callers classes को परस्पर बदलने योग्य नहीं मान सकते, और classes का बड़ा लाभ, [substitution](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)), खो जाता है। Fowler और Beck इसे *Refactoring* में एक सरल उपाय के साथ सूचीबद्ध करते हैं: method नामों और signatures को सहमत बनाएँ, व्यवहार को तब तक ले जाएँ जब तक protocols मेल न खाएँ, और अगर दोहराव बचा रहे तो एक साझा parent या interface निकालें।

## लक्षण

- समान ज़िम्मेदारियों वाली दो classes, अक्सर नामों के साथ जो इसका संकेत देते हैं: `CardBilling` और `InvoiceBilling`, `ObjectStorageUploader` और `LocalDiskStore`, `EmailNotifier` और `SmsSender`।
- callers इस पर branch करते हैं कि उनके पास कौन सी है: `if (carrier === "fast") ... else ...`, अलग method नामों का उपयोग करके दो बार लिखे गए समान चरणों के साथ।
- अलग नामों के अंतर्गत (`send` बनाम `dispatch`, `fetch` बनाम `load`) या अलग इकाइयों में (cents बनाम decimal, milliseconds बनाम seconds) वही अवधारणा।
- तार्किक रूप से एक ही operation के लिए एक अलग क्रम या आकार में parameters।
- एक तीसरा implementation जोड़ने का मतलब एक नई class लिखने के बजाय हर caller को संपादित करना है।
- callers के परीक्षणों में दो लगभग समान suites हैं, प्रति implementation एक।

## यह नुकसानदेह क्यों है

एक ही काम करने वाली दो classes होने का पूरा बिंदु यह है कि बाक़ी सिस्टम को परवाह नहीं होनी चाहिए कि यह किससे बात कर रहा है। जब उनके interfaces भिन्न होते हैं, अंतर हर caller में लीक होता है। हर caller को दोनों की विचित्रताएँ जाननी होती हैं, इसलिए आपको codebase में बिखरे implementation type पर [दोहराए गए स्विच](../दोहराए-गए-स्विच/) मिलते हैं।

इसकी परिचित लागतें हैं। एक तीसरा implementation जोड़ना हर switch को छूता है। bugs एक branch में ठीक होते हैं और दूसरी में नहीं। पाठकों को एक अवधारणा के लिए दो शब्दावलियों के बीच अनुवाद करना पड़ता है, जो धीमा है और ग़लतियों को आमंत्रित करता है: क्या यहाँ `rate.amount` cents में है या dollars में?

एक सूक्ष्म लागत भी है। एक भूमिका के लिए दो interfaces का आमतौर पर मतलब है कि किसी ने तय नहीं किया कि भूमिका क्या है। इसका अनुबंध (विफलता पर क्या होता है, यह किन इकाइयों का उपयोग करता है, क्या यह synchronous है) दो अलग classes द्वारा अंतर्निहित रूप से परिभाषित है, और वे संभवतः किनारे के मामलों पर असहमत हैं। जब तक आप एक interface नहीं लिखते, आप परीक्षणों का एक set नहीं लिख सकते जिसे हर implementation को पास करना होगा।

## कारण

- **स्वतंत्र लेखन।** दो developers, या दो टीमों, ने एक दूसरे का काम देखे बिना अलग समय पर एक ही समस्या हल की।
- **लपेटे गए third-party APIs।** हर vendor SDK का अपना नामकरण है, और पतले wrappers ने आपके domain के बजाय vendor की शब्दावली रखी।
- **दूसरा implementation देर से आया।** पहली class एक बार के रूप में लिखी गई, बिना किसी interface को ध्यान में रखे; जब एक दूसरा प्रदाता आया, किसी ने पहली class के बजाय उसके SDK का आकार कॉपी किया।
- **एक काम करने वाली class को बदलने की अनिच्छा।** कई callers वाली एक class पर methods का नाम बदलना जोखिम भरा लगता है, इसलिए नई class को पुरानी को छूने से बचने के लिए अपने नाम मिलते हैं।

## उदाहरण

एक e-commerce back end दो shipping carriers का समर्थन करता है। हर एक के पास एक अलग developer द्वारा लिखी एक client class है।

```typescript
interface Parcel { weightGrams: number; lengthCm: number; widthCm: number; heightCm: number }
interface Address { name: string; line1: string; city: string; postalCode: string; country: string }

class ParcelFastClient {
  async getRate(parcel: Parcel, to: Address): Promise<{ priceCents: number; days: number }> {
    const res = await fetch("https://api.parcelfast.example/rates", {
      method: "POST",
      body: JSON.stringify({ parcel, destination: to }),
    });
    return (await res.json()) as { priceCents: number; days: number };
  }

  async createLabel(parcel: Parcel, to: Address): Promise<string> {
    const res = await fetch("https://api.parcelfast.example/labels", {
      method: "POST",
      body: JSON.stringify({ parcel, destination: to }),
    });
    const body = (await res.json()) as { trackingNumber: string };
    return body.trackingNumber;
  }
}

class SwiftShipApi {
  async quote(weightKg: number, dims: [number, number, number], postalCode: string, country: string) {
    const res = await fetch(`https://swiftship.example/v2/quote?w=${weightKg}&d=${dims.join("x")}&pc=${postalCode}&c=${country}`);
    return (await res.json()) as { total: string; transitDays: number }; // total like "12.40"
  }

  async ship(to: Address, weightKg: number, dims: [number, number, number]) {
    const res = await fetch("https://swiftship.example/v2/shipments", {
      method: "POST",
      body: JSON.stringify({ to, weightKg, dims }),
    });
    return (await res.json()) as { tracking: { id: string } };
  }
}

// The caller has to know both dialects.
async function cheapestQuote(parcel: Parcel, to: Address, fast: ParcelFastClient, swift: SwiftShipApi) {
  const a = await fast.getRate(parcel, to);
  const b = await swift.quote(
    parcel.weightGrams / 1000,
    [parcel.lengthCm, parcel.widthCm, parcel.heightCm],
    to.postalCode,
    to.country,
  );
  const bCents = Math.round(Number(b.total) * 100);
  return a.priceCents <= bCents
    ? { carrier: "parcelfast", priceCents: a.priceCents, days: a.days }
    : { carrier: "swiftship", priceCents: bCents, days: b.transitDays };
}
```

label ख़रीदने वाला हर स्थान वही इकाई रूपांतरण और वही branching दोहराता है। जब एक तीसरा carrier आता है, `cheapestQuote` और उसके भाई-बहन सभी को एक तीसरी branch चाहिए।

सुधार यह तय करने से शुरू होता है कि भूमिका क्या है, आपके domain के शब्दों में, और इसे एक interface के रूप में लिखना। फिर आप [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/) का उपयोग करके मेल खाने के लिए हर class का नाम और आकार बदलते हैं, और [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) के साथ इकाई रूपांतरणों को callers से classes में ले जाते हैं।

```typescript
interface Parcel { weightGrams: number; lengthCm: number; widthCm: number; heightCm: number }
interface Address { name: string; line1: string; city: string; postalCode: string; country: string }

export interface RateQuote { carrier: string; priceCents: number; transitDays: number }

export interface Carrier {
  readonly name: string;
  quote(parcel: Parcel, to: Address): Promise<RateQuote>;
  createLabel(parcel: Parcel, to: Address): Promise<{ trackingNumber: string }>;
}

class ParcelFastCarrier implements Carrier {
  readonly name = "parcelfast";

  async quote(parcel: Parcel, to: Address): Promise<RateQuote> {
    const res = await fetch("https://api.parcelfast.example/rates", {
      method: "POST",
      body: JSON.stringify({ parcel, destination: to }),
    });
    const body = (await res.json()) as { priceCents: number; days: number };
    return { carrier: this.name, priceCents: body.priceCents, transitDays: body.days };
  }

  async createLabel(parcel: Parcel, to: Address) {
    const res = await fetch("https://api.parcelfast.example/labels", {
      method: "POST",
      body: JSON.stringify({ parcel, destination: to }),
    });
    return (await res.json()) as { trackingNumber: string };
  }
}

class SwiftShipCarrier implements Carrier {
  readonly name = "swiftship";

  async quote(parcel: Parcel, to: Address): Promise<RateQuote> {
    const params = new URLSearchParams({
      w: String(parcel.weightGrams / 1000),
      d: SwiftShipCarrier.dims(parcel).join("x"),
      pc: to.postalCode,
      c: to.country,
    });
    const res = await fetch(`https://swiftship.example/v2/quote?${params}`);
    const body = (await res.json()) as { total: string; transitDays: number };
    return { carrier: this.name, priceCents: Math.round(Number(body.total) * 100), transitDays: body.transitDays };
  }

  async createLabel(parcel: Parcel, to: Address) {
    const res = await fetch("https://swiftship.example/v2/shipments", {
      method: "POST",
      body: JSON.stringify({ to, weightKg: parcel.weightGrams / 1000, dims: SwiftShipCarrier.dims(parcel) }),
    });
    const body = (await res.json()) as { tracking: { id: string } };
    return { trackingNumber: body.tracking.id };
  }

  private static dims(p: Parcel): [number, number, number] {
    return [p.lengthCm, p.widthCm, p.heightCm];
  }
}

// Callers now work with any number of carriers.
export async function cheapestQuote(parcel: Parcel, to: Address, carriers: readonly Carrier[]): Promise<RateQuote> {
  const quotes = await Promise.all(carriers.map((c) => c.quote(parcel, to)));
  return quotes.reduce((best, q) => (q.priceCents < best.priceCents ? q : best));
}

const carriers: Carrier[] = [new ParcelFastCarrier(), new SwiftShipCarrier()];
const best = await cheapestQuote(
  { weightGrams: 1200, lengthCm: 30, widthCm: 20, heightCm: 10 },
  { name: "Ada Lovelace", line1: "12 St James's Sq", city: "London", postalCode: "SW1Y 4JH", country: "GB" },
  carriers,
);
console.log(`Cheapest: ${best.carrier} at ${best.priceCents} cents`);
```

तीन चीज़ें बदलीं। method नाम सहमत हैं (`quote`, `createLabel`)। इकाइयाँ सहमत हैं (cents, दिन, grams), और हर class अपना रूपांतरण करती है। और एक घोषित `Carrier` interface है, इसलिए type checker सहमति लागू करता है और एक तीसरा carrier एक नई class है। अगर vendor clients उन SDKs से आए जिन्हें आप संपादित नहीं कर सकते, तो वही परिणाम हर SDK को एक [अडैप्टर](../अडैप्टर/) में लपेटने से आता है; ऊपर की classes, प्रभावी रूप से, adapters हैं।

TypeScript की [structural typing](https://en.wikipedia.org/wiki/Structural_type_system) यहाँ मदद करती है: एक बार आकार मेल खाते हैं, classes `implements Carrier` जोड़ने से पहले ही प्रतिस्थापन योग्य हैं। फिर भी `implements` clause जोड़ें, ताकि एक class में एक भविष्य का बदलाव जो साझा आकार को तोड़ता है class पर विफल हो, किसी दूर के caller पर नहीं।

## मददगार रीफ़ैक्टरिंग

- [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/): methods का नाम बदलें और parameters को फिर से क्रमित या आकार दें जब तक signatures मेल न खाएँ।
- [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/): व्यवहार (इकाई रूपांतरण, response mapping) को callers से classes में तब तक ले जाएँ जब तक protocols समान न हों।
- [सुपरक्लास निकालें](../सुपरक्लास-निकालें/): एक बार interfaces सहमत हों, वास्तव में साझा कोड को एक सामान्य parent में खींचें, या अगर केवल अनुबंध सामान्य है तो एक साझा interface निकालें।
- [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/): एक बार classes प्रतिस्थापन योग्य हों तो caller-side branching हटाएँ।
- [पैरामीटर ऑब्जेक्ट लाएँ](../पैरामीटर-ऑब्जेक्ट-लाएँ/): जब एक class ढीले मान लेती है और दूसरी एक object लेती है, तो object पर तय करें।

## कब उपयोग करें

अलग interfaces सहना उचित है जब:

- क्लास केवल एक जैसी दिखती हैं। एक `PaymentRefund` और एक `StoreCredit` दोनों “पैसा वापस देते हैं”, लेकिन अलग नियमों, समय-सीमाओं, और विफलता तरीक़ों के साथ। एक इंटरफ़ेस को ज़बरदस्ती लागू करना वैकल्पिक पैरामीटर और “समर्थित नहीं” त्रुटियों से भरा एक अनुबंध उत्पन्न करेगा।
- हर क्लास का उपयोग ठीक एक कॉलर द्वारा एक स्थान पर किया जाता है, और उन्हें बदलने की कोई यथार्थवादी संभावना नहीं।
- वे अलग [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) में रहती हैं जहाँ हर नाम जानबूझकर अपने संदर्भ की भाषा का पालन करता है।
- उनमें से एक हटाई जाने वाली है, उदाहरण के लिए एक पुराने प्रदाता से एक नए में माइग्रेशन के दौरान।

## कब उपयोग न करें

interfaces को एकीकृत करें जब:

- callers इस पर branch करते हैं कि उनके पास कौन सा implementation है, या वही branching एक से अधिक स्थान पर दिखती है।
- आप एक और implementation जोड़ने की उम्मीद करते हैं (एक और carrier, payment प्रदाता, storage back end)।
- आप callers का एक नकली के विरुद्ध परीक्षण करना चाहते हैं, या हर implementation के विरुद्ध एक अनुबंध परीक्षण suite चलाना चाहते हैं।
- classes के बीच अलग इकाइयों या परिपाटियों ने पहले ही एक bug पैदा किया है।

## संबंधित पैटर्न

- [डुप्लिकेट कोड](../डुप्लिकेट-कोड/): एक ही काम करने वाली दो classes आमतौर पर तर्क भी दोहराती हैं; interfaces को एकीकृत करना वह कदम है जो आपको इसे हटाने देता है।
- [अडैप्टर](../अडैप्टर/): एक मौजूदा class को वह interface देने का design pattern जिसकी clients अपेक्षा करते हैं, जब आप class को स्वयं नहीं बदल सकते।
- [स्ट्रैटेजी](../स्ट्रैटेजी/): जो एकीकृत classes बनती हैं जब callers run time पर एक चुनते हैं।
- [दोहराए गए स्विच](../दोहराए-गए-स्विच/): इस smell का caller-side लक्षण।
- [लिस्कोव प्रतिस्थापन सिद्धांत](../लिस्कोव-प्रतिस्थापन-सिद्धांत/): एक बार classes एक interface साझा करती हैं, हर एक को इसके अनुबंध का सम्मान करना होगा, केवल इसके signatures का नहीं।
- [अस्वीकृत विरासत](../अस्वीकृत-विरासत/): विपरीत विफलता, जहाँ classes एक interface साझा करती हैं जिसमें वे वास्तव में फ़िट नहीं होतीं।
- [इंटरफ़ेस पृथक्करण सिद्धांत](../इंटरफ़ेस-पृथक्करण-सिद्धांत/): साझा interface को उतना छोटा रखें जितना भूमिका को चाहिए।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018, अध्याय 3, “Bad Smells in Code” (Kent Beck के साथ लिखा)। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, refactorings का online catalog, “Change Function Declaration”। <https://refactoring.com/catalog/changeFunctionDeclaration.html>
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Adapter और Strategy।
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। “Unify Interfaces with Adapter” शामिल है।
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003।
- Barbara Liskov और Jeannette Wing, “A Behavioral Notion of Subtyping”, *ACM Transactions on Programming Languages and Systems*, 16(6), 1994। <https://doi.org/10.1145/197320.197383>
- TypeScript Handbook, “Type Compatibility”। <https://www.typescriptlang.org/docs/handbook/type-compatibility.html>
- Wikipedia, “Code smell”। <https://en.wikipedia.org/wiki/Code_smell>
