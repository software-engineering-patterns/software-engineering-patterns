---
title: टेम्प को क्वेरी से बदलें
slug: टेम्प-को-क्वेरी-से-बदलें
category: refactorings
kind: refactoring
summary: एक गणना का परिणाम रखने वाले एक स्थानीय variable को एक function (आमतौर पर एक method या getter) में बदलें जो इसकी गणना करता है, ताकि अन्य कोड गणना का उपयोग कर सके और लंबे functions को विभाजित करना आसान हो।
aliases:
  - अस्थायी को क्वेरी से बदलें
  - Replace Temp with Query
tags:
  - refactoring
  - functions
  - local-variables
  - decomposition
related:
  - फ़ंक्शन-निकालें
  - वेरिएबल-निकालें
  - वेरिएबल-इनलाइन-करें
  - व्युत्पन्न-वेरिएबल-को-क्वेरी-से-बदलें
  - वेरिएबल-विभाजित-करें
  - लंबा-फ़ंक्शन
  - कमांड-क्वेरी-पृथक्करण
  - फ़ंक्शन-को-कमांड-से-बदलें
---
# टेम्प को क्वेरी से बदलें

## सारांश

Replace Temp with Query एक अस्थायी स्थानीय variable लेता है जो एक अभिव्यक्ति के परिणाम को पकड़ता है, उस अभिव्यक्ति को एक function में ले जाता है, और variable के हर उपयोग को function की एक call से बदलता है। function एक query है: यह एक मान return करता है और इसके कोई side effects नहीं हैं। refactoring मुख्य रूप से अन्य refactorings को संभव बनाने के लिए मौजूद है, विशेष रूप से [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/), क्योंकि स्थानीय variables वह चीज़ हैं जो एक लंबे function को अलग करना कठिन बनाती हैं। यह एक class के अंदर सबसे अच्छा काम करती है, जहाँ query parameters लेने के बजाय object के fields पढ़ सकती है।

## प्रेरणा

अस्थायी variables हानिरहित लगते हैं, और कई हैं। एक method के शीर्ष पर एक `const basePrice = this.quantity * this.itemPrice` एक विचार को नाम देता है और अंकगणित दोहराने से बचाता है। समस्या तब दिखती है जब आप method को विभाजित करने की कोशिश करते हैं।

हर स्थानीय variable जिसे एक टुकड़ा पढ़ता है एक parameter बन जाता है जब आप उस टुकड़े को निकालते हैं, और हर local जिसे टुकड़ा लिखता है एक return मान बन जाता है। छह temps वाला एक चालीस-पंक्ति method हर निकासी को पाँच parameters वाले एक function में बदल सकता है, जो अक्सर आपने जिससे शुरू किया उससे बदतर है। *Refactoring* में Fowler का अवलोकन यह है कि temps मुख्य कारण हैं कि लंबे methods विघटन का विरोध करते हैं, और उन्हें queries में बदलना उस प्रतिरोध को हटाता है। एक बार `basePrice` object पर एक method है, कोई भी निकाला गया टुकड़ा स्वयं `this.basePrice` को call कर सकता है; कुछ भी इधर-उधर पास करने की ज़रूरत नहीं है।

एक दूसरा लाभ है: पुन: उपयोग। एक temp केवल उस function के अंदर दिखता है जिसने इसे घोषित किया। अगर class के तीन methods में वही गणना की ज़रूरत है, तो हर एक इसे inline पुनः गणना करता है, अक्सर छोटे अंतरों के साथ। एक query method एक अकेली परिभाषा है जिसका class का हर method उपयोग कर सकता है, और अगर नियम बदलता है तो इसे बदलने के लिए एक स्थान है।

एक तीसरा, सूक्ष्म लाभ data प्रवाह की स्पष्टता है। `let` के साथ घोषित और कई स्थानों पर assign किया एक variable पाठक को function के ज़रिए इसके मान को track करने के लिए मजबूर करता है। एक query का कोई इतिहास नहीं है: इसका हमेशा एक ही मतलब है। temps को queries से बदलना कोड को [referential transparency](https://en.wikipedia.org/wiki/Referential_transparency) की शैली की ओर धकेलता है, जहाँ एक अभिव्यक्ति को व्यवहार बदले बिना उसके मान से बदला जा सकता है।

इस refactoring की सीमाएँ हैं जिनका आपको सम्मान करना होगा:

- **variable की एक बार गणना होनी चाहिए और कभी पुनः assign नहीं होना चाहिए।** अगर एक temp कई स्थानों पर assign होता है, तो यह वास्तव में एक नाम साझा करने वाले कई variables हैं; पहले [वेरिएबल विभाजित करें](../वेरिएबल-विभाजित-करें/) लागू करें।
- **गणना को हर बार call किए जाने पर वही उत्तर देना चाहिए** उस संदर्भ के भीतर जहाँ आप इसका उपयोग करते हैं। एक temp जो `Date.now()`, एक यादृच्छिक संख्या, या एक loop द्वारा इसे संशोधित करने से पहले एक परिवर्तनशील collection की वर्तमान स्थिति का snapshot लेता है बस एक query नहीं बन सकता, क्योंकि इसे बाद में call करना एक अलग परिणाम देगा।
- **query side effects से मुक्त होनी चाहिए।** यह क्रिया में [कमांड-क्वेरी पृथक्करण](../कमांड-क्वेरी-पृथक्करण/) है। अगर अभिव्यक्ति स्थिति बदलती है, तो पहले [क्वेरी को मॉडिफ़ायर से अलग करें](../क्वेरी-को-मॉडिफ़ायर-से-अलग-करें/) के साथ बदलाव को अलग करें।

सामान्य आपत्ति प्रदर्शन है: अब गणना एक बार के बजाय हर बार query call होने पर चलती है। लगभग सभी business कोड में यह मायने नहीं रखता, और Fowler स्पष्ट हैं कि आपको पहले स्पष्टता के लिए refactor करना चाहिए और बाद में profile। अगर profiler बाद में दिखाता है कि एक query hot है, तो आप इसे cache कर सकते हैं, और यह एक उलझे method की तुलना में एक अच्छी तरह factored class में बहुत आसान है।

## प्रक्रिया

1. **जाँचें कि variable उपयोग होने से पहले निर्धारित है, और कि इसकी गणना करने वाला कोड हर बार वही मान return करता है।** पुनः assignments, assignment और उपयोगों के बीच बदलने वाली परिवर्तनशील स्थिति के reads, और side effects वाली calls देखें।
2. **अगर variable पहले से केवल-पढ़ने योग्य नहीं है, तो इसे ऐसा बनाएँ** (TypeScript में `const`), और compile करें। compiler आपको किसी भी छिपे पुनः assignment के बारे में बताएगा।
3. **परीक्षण करें।**
4. **assignment के दाईं ओर के भाग को एक function में निकालें।** अगर आप एक class में हैं, तो इसे एक method या एक getter बनाएँ ताकि यह fields पढ़ सके। [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) का उपयोग करें, और अगर अभिव्यक्ति अन्य temps पढ़ती है, तो या तो उन्हें parameters के रूप में पास करें या पहले उन temps को queries से बदलें, सबसे भीतरी निर्भरता से बाहर की ओर काम करते हुए।
5. **परीक्षण करें।**
6. **temp हटाने के लिए [वेरिएबल इनलाइन करें](../वेरिएबल-इनलाइन-करें/) का उपयोग करें**, variable के हर read को नए function की एक call से बदलते हुए।
7. **परीक्षण करें, फिर commit करें।**

हर temp के लिए दोहराएँ जिसे आप हटाना चाहते हैं। क्रम मायने रखता है: उन temps से शुरू करें जो fields और parameters के अलावा किसी पर निर्भर नहीं हैं, फिर उन temps पर जाएँ जो उन पर निर्भर करते हैं।

## उदाहरण

एक coworking space सदस्यों को meeting-room bookings के लिए bill करता है। booking पर pricing method में कई temps उग आए हैं।

```typescript
type MembershipTier = "basic" | "pro" | "enterprise";

interface Room {
  name: string;
  hourlyRateCents: number;
  seats: number;
}

export class Booking {
  constructor(
    readonly room: Room,
    readonly start: Date,
    readonly end: Date,
    readonly tier: MembershipTier,
  ) {}

  priceCents(): number {
    const hours = (this.end.getTime() - this.start.getTime()) / 3_600_000;
    const basePrice = Math.round(hours * this.room.hourlyRateCents);
    let discountRate: number;
    if (this.tier === "enterprise") discountRate = 0.25;
    else if (this.tier === "pro") discountRate = 0.1;
    else discountRate = 0;
    const discount = Math.round(basePrice * discountRate);
    const peakSurcharge = this.start.getHours() >= 9 && this.start.getHours() < 17
      ? Math.round(basePrice * 0.15)
      : 0;
    return basePrice - discount + peakSurcharge;
  }
}
```

इस बीच, invoice module को line item पर दिखाने के लिए billable घंटों और छूट की ज़रूरत है, इसलिए इसने वही अंकगणित कॉपी किया है। वह दोहराव ट्रिगर है।

**चरण 1: hours।** यह केवल fields पर निर्भर करता है, एक बार assign होता है, और पहले से `const` है। इसे एक getter में निकालें और temp को inline करें।

```typescript
  get hours(): number {
    return (this.end.getTime() - this.start.getTime()) / 3_600_000;
  }
```

**चरण 2: basePrice।** अब यह केवल `this.hours` और एक field पर निर्भर करता है।

```typescript
  get basePriceCents(): number {
    return Math.round(this.hours * this.room.hourlyRateCents);
  }
```

**चरण 3: discountRate।** यह एक `let` है जो तीन branches में assign होता है, जो एक अयोग्यता जैसा दिखता है। ऐसा नहीं है: branches परस्पर अनन्य हैं, इसलिए variable को ठीक एक मान मिलता है। प्रक्रिया का चरण 2, इसे `const` बनाना, आपको इसे एक अकेली अभिव्यक्ति के रूप में फिर से लिखने के लिए मजबूर करता है, जो आप वैसे भी चाहेंगे।

```typescript
  get discountRate(): number {
    switch (this.tier) {
      case "enterprise":
        return 0.25;
      case "pro":
        return 0.1;
      case "basic":
        return 0;
    }
  }
```

क्योंकि `tier` एक union type है, TypeScript की संपूर्णता जाँच इस `switch` को एक default case के बिना स्वीकार करती है, और अगर एक नया tier एक दर के बिना जोड़ा जाता है तो यह compile में विफल होगा।

**चरण 4: छूट और peak अधिभार।**

```typescript
  get discountCents(): number {
    return Math.round(this.basePriceCents * this.discountRate);
  }

  get isPeak(): boolean {
    const hour = this.start.getHours();
    return hour >= 9 && hour < 17;
  }

  get peakSurchargeCents(): number {
    return this.isPeak ? Math.round(this.basePriceCents * 0.15) : 0;
  }
```

`isPeak` के अंदर `hour` temp रहता है। यह एक छोटे function के लिए स्थानीय है, दो बार उपयोग होता है, और कभी एक निकासी के रास्ते में नहीं आता। Replace Temp with Query विघटन को अनब्लॉक करने का एक उपकरण है, यह नियम नहीं कि सभी locals बुरे हैं।

**बाद में।** pricing method एक पंक्ति है, और invoice module अपनी प्रति के बजाय वही queries उपयोग करता है।

```typescript
  priceCents(): number {
    return this.basePriceCents - this.discountCents + this.peakSurchargeCents;
  }

// invoice.ts
export function invoiceLine(b: Booking): string {
  const money = (cents: number) => (cents / 100).toFixed(2);
  return [
    `${b.room.name}, ${b.hours.toFixed(1)} h`,
    `base ${money(b.basePriceCents)}`,
    b.discountCents > 0 ? `member discount -${money(b.discountCents)}` : "",
    b.peakSurchargeCents > 0 ? `peak +${money(b.peakSurchargeCents)}` : "",
    `total ${money(b.priceCents())}`,
  ].filter(Boolean).join(" | ");
}

const booking = new Booking(
  { name: "Harbor Room", hourlyRateCents: 4_000, seats: 8 },
  new Date(2026, 4, 12, 10, 0),
  new Date(2026, 4, 12, 12, 30),
  "pro",
);
console.log(invoiceLine(booking));
// Harbor Room, 2.5 h | base 100.00 | member discount -10.00 | peak +15.00 | total 105.00
```

`basePriceCents` की अब प्रति invoice पंक्ति कई बार गणना होती है। यह मुट्ठी भर गुणाएँ हैं। अगर यह कभी मायने रखता, तो आप constructor में मानों की एक बार गणना कर सकते थे, क्योंकि हर field `readonly` है और booking कभी नहीं बदलती; queries उस बदलाव को एक class तक स्थानीय बनाती हैं।

## कब उपयोग करें

- **जब एक टेम्प आपके और एक निकासी के बीच खड़ा है।** अगर एक टुकड़े को निकालने के लिए एक टेम्प को एक पैरामीटर के रूप में पास करना पड़ेगा, तो टेम्प को एक क्वेरी में बदलना निकाले गए फ़ंक्शन को इसके बजाय इसे कॉल करने देता है।
- **जब वही गणना एक क्लास के कई मेथड में दिखती है**, हर एक अपनी स्थानीय प्रति के साथ। एक क्वेरी उन सभी को बदलती है।
- **जब अन्य क्लास को मध्यवर्ती मान की ज़रूरत है।** एक सार्वजनिक गेटर `discountCents` को साफ़ तौर पर उजागर करता है, जहाँ पहले कॉलर्स को तर्क दोहराना पड़ता था या मेथड को एक टपल रिटर्न करना पड़ता था।
- **जब टेम्प ऑब्जेक्ट की स्थिति का एक अपरिवर्तनीय व्युत्पन्न है।** फ़ील्ड जो निर्माण के बाद कभी नहीं बदलते क्वेरी के लिए आदर्श इनपुट हैं।
- **जब आप तर्क को ले जाने की तैयारी कर रहे हैं।** एक क्वेरी मेथड को [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) के साथ किसी अन्य क्लास में ले जाया जा सकता है; एक मेथड के बीच में एक टेम्प नहीं।

## कब उपयोग न करें

- **जब variable एक snapshot है।** अगर temp उस स्थिति को पकड़ता है जो बाद में function में बदलती है, जैसे एक निकासी से पहले एक balance या एक अनुरोध की शुरुआत में `Date.now()`, तो temp जानबूझकर एक क्षण को जमा रहा है। एक query नया मान return करेगी और व्यवहार बदलेगी।
- **जब गणना महँगी है और एक loop में बार-बार call होती है।** एक query जो एक database, network पर जाती है, या एक बड़े collection को scan करती है उसे हज़ार बार call नहीं किया जाना चाहिए जहाँ एक temp ने इसका एक बार मूल्यांकन किया। temp रखें, या परिणाम को स्पष्ट रूप से cache करें।
- **जब गणना के side effects हैं।** `queue.pop()` या `counter.next()` का परिणाम रखने वाला एक temp side effect को फिर से call किए बिना एक query नहीं बन सकता।
- **जब function पहले से छोटा है।** एक temp वाले एक दस-पंक्ति function में, temp स्पष्ट विकल्प है। [वेरिएबल निकालें](../वेरिएबल-निकालें/) ठीक सहायक temps जोड़ने के लिए मौजूद है।
- **एक class के बाहर, जब query को कई parameters चाहिए।** सादे functions में, एक query fields नहीं पढ़ सकती, इसलिए हर input एक parameter बन जाता है। अगर प्रतिस्थापन को चार arguments चाहिए, तो लाभ छोटा है; एक object प्राप्त करने के लिए [फ़ंक्शन को क्लास में मिलाएँ](../फ़ंक्शन-को-क्लास-में-मिलाएँ/) या [फ़ंक्शन को कमांड से बदलें](../फ़ंक्शन-को-कमांड-से-बदलें/) पर विचार करें जिसके fields queries पढ़ सकें।

## उलटी रीफ़ैक्टरिंग

Fowler की catalog में कोई प्रत्यक्ष उलटा नहीं है। दूसरी दिशा में निकटतम चालें [वेरिएबल निकालें](../वेरिएबल-निकालें/) हैं, जो एक अभिव्यक्ति के लिए एक नामित temp प्रस्तुत करता है, और [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/), जो एक query को वापस उसके caller में मोड़ता है। साथ में वे इस refactoring को पूर्ववत करते हैं जब एक query अपने नाम के लायक नहीं निकलती।

## संबंधित पैटर्न

- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): वह refactoring जिसे यह आमतौर पर अनब्लॉक करती है, और वह तंत्र जिसका यह चरण 4 में उपयोग करती है।
- [वेरिएबल इनलाइन करें](../वेरिएबल-इनलाइन-करें/): अंतिम कदम, query मौजूद होने पर temp हटाना।
- [वेरिएबल निकालें](../वेरिएबल-निकालें/): उलटी दिशा, एक अभिव्यक्ति को स्थानीय रूप से नाम देना जब एक query अति होगी।
- [व्युत्पन्न वेरिएबल को क्वेरी से बदलें](../व्युत्पन्न-वेरिएबल-को-क्वेरी-से-बदलें/): locals के बजाय fields पर लागू वही विचार, एक गणना को दोहराने वाली परिवर्तनशील स्थिति हटाना।
- [वेरिएबल विभाजित करें](../वेरिएबल-विभाजित-करें/): पूर्वापेक्षा जब एक temp एक से अधिक उद्देश्य के लिए assign होता है।
- [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/): वह code smell जिसका इलाज करने में यह refactoring मदद करती है।
- [कमांड-क्वेरी पृथक्करण](../कमांड-क्वेरी-पृथक्करण/): वह सिद्धांत जो queries को जितनी बार चाहें call करने के लिए सुरक्षित बनाता है।
- [फ़ंक्शन को कमांड से बदलें](../फ़ंक्शन-को-कमांड-से-बदलें/): एक function के locals को fields में बदलता है जब queries के रहने के लिए कोई class नहीं है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 7, “Encapsulation”, Replace Temp with Query और इसकी प्रक्रिया प्रस्तुत करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Replace Temp with Query”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/replaceTempWithQuery.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। मूल प्रविष्टि, “Composing Methods” अध्याय में सूचीबद्ध।
- Kent Beck, *Smalltalk Best Practice Patterns*, Prentice Hall, 1997। Composed Method और Explaining Temporary Variable patterns बताते हैं कि temps कब मदद करते हैं और कब रास्ते में आते हैं।
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007। स्थानीय variables, fields, और मानों की गणना और संग्रहण के बीच समझौते की चर्चा।
- Bertrand Meyer, *Object-Oriented Software Construction*, दूसरा संस्करण, Prentice Hall, 1997। command-query separation सिद्धांत का स्रोत जो queries को side-effect मुक्त रखता है।
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। Compose Method निकासी को रोकने वाले temps हटाने पर निर्मित है।
- Wikipedia, “Referential transparency”। <https://en.wikipedia.org/wiki/Referential_transparency>
- Wikipedia, “Code refactoring”। <https://en.wikipedia.org/wiki/Code_refactoring>
