---
title: पैरामीटर को क्वेरी से बदलें
slug: पैरामीटर-को-क्वेरी-से-बदलें
category: refactorings
kind: refactoring
summary: जब एक function एक parameter का मान स्वयं निकाल सकता है, तो parameter हटाएँ और function को मान की गणना करने या उसे खोजने दें।
aliases:
  - पैरामीटर को क्वेरी से बदलें
  - पैरामीटर को मेथड से बदलें
  - Replace Parameter with Query
  - Replace Parameter with Method
tags:
  - refactoring
  - parameters
  - functions
related:
  - क्वेरी-को-पैरामीटर-से-बदलें
  - लंबी-पैरामीटर-सूची
  - पूरा-ऑब्जेक्ट-बनाए-रखें
  - टेम्प-को-क्वेरी-से-बदलें
  - फ़ंक्शन-डिक्लेरेशन-बदलें
  - फ़्लैग-आर्गुमेंट-हटाएँ
  - फ़ंक्शन-निकालें
---
# पैरामीटर को क्वेरी से बदलें

## सारांश

Replace Parameter with Query एक parameter हटाता है जिसका मान function स्वयं निर्धारित कर सकता था, किसी अन्य parameter से या उस state से जिस तक यह पहले से पहुँच सकता है, और इसे एक query (एक function जो side effects के बिना मान की गणना करता है) की call से बदलता है। caller को अब कुछ ऐसा निकालकर पास नहीं करना पड़ता जो callee स्वयं खोज सकता था। Martin Fowler की *Refactoring* के पहले संस्करण में इसे Replace Parameter with Method कहा गया था। इसका ठीक उलटा [क्वेरी को पैरामीटर से बदलें](../क्वेरी-को-पैरामीटर-से-बदलें/) है, और यह जानना कि किस तरफ़ कब जाना है अधिकांश कौशल है।

## प्रेरणा

एक parameter सूची इस बारे में एक कथन है कि एक function को अपने caller से क्या चाहिए। हर parameter एक छोटा काम है जो आप हर caller को सौंपते हैं: यह मान खोजें, इसकी सही गणना करें, इसे सही स्थिति में पास करें। जब function वह काम स्वयं कर सकता था, तो parameter दोहराव है। caller और callee दोनों “जानते” हैं कि मान कैसे निकालना है, और वे अलग बह सकते हैं।

विशिष्ट संकेत:

- **caller argument को किसी अन्य argument से निकालता है।** `price(order, tierFor(order))`: function order प्राप्त करता है, इसलिए यह स्वयं `tierFor` को call कर सकता है।
- **caller उस object का एक field पास करता है जिस पर method है।** एक class के अंदर `this.feeFor(this.plan)`, जहाँ `feeFor` सीधे `this.plan` पढ़ सकता था।
- **हर caller argument की गणना एक ही तरह करता है।** अगर सभी पाँच call sites `rateFor(date, isWeekend(date))` call करने से पहले `isWeekend(date)` लिखती हैं, तो दूसरा argument callers में फैला एक [डुप्लिकेट कोड](../डुप्लिकेट-कोड/) टुकड़ा है।
- **callers असंगत मान पास कर सकते हैं।** अगर `nights` और `checkIn`/`checkOut` दोनों parameters हैं, तो एक caller दो-रात के प्रवास के लिए `nights = 3` पास कर सकता है। निकालने योग्य parameter को हटाना उस bug को असंभव बनाता है।

परिणाम एक छोटा signature है (कम [लंबी पैरामीटर सूची](../लंबी-पैरामीटर-सूची/)), एक अकेला स्थान जो परिभाषित करता है कि मान की गणना कैसे होती है, और callers जो लिखने में सरल और ग़लत करने में कठिन हैं। Fowler सिद्धांत को स्पष्ट रूप से रखते हैं: अगर एक call एक मान पास करती है जिसे function उतनी ही आसानी से स्वयं निर्धारित कर सकता था, तो यह दोहराव का एक रूप है, और आपको इसे हटाना चाहिए।

ज़िम्मेदारी caller से callee पर जाती है। यह आमतौर पर सही है जब मान किसी ऐसी चीज़ के बारे में एक तथ्य है जो function के पास पहले से है। यह ग़लत है जब मान एक निर्णय है जो caller को करना चाहिए, या जब इसकी गणना function को किसी ऐसी चीज़ तक पहुँचने के लिए मजबूर करेगी जिस पर इसे निर्भर नहीं होना चाहिए।

एक महत्वपूर्ण बाधा है। जिस query से आप parameter बदलते हैं वह [referentially transparent](https://en.wikipedia.org/wiki/Referential_transparency) होनी चाहिए: समान inputs दिए जाने पर, यह समान परिणाम return करती है, और इसे call करने के कोई [side effects](https://en.wikipedia.org/wiki/Side_effect_(computer_science)) नहीं हैं। एक parameter को `new Date()`, एक global configuration object, या एक परिवर्तनशील singleton की call से बदलना function को “अपने inputs से एक परिणाम की गणना करता है” से “अपने inputs और इस समय दुनिया जैसी दिखती है उससे एक परिणाम की गणना करता है” में बदलता है। यह इसे परीक्षण और तर्क करने में कठिन बनाता है। वह रुकने का क्षण है, और अक्सर उलटे को लागू करने का क्षण।

## प्रक्रिया

1. **ज़रूरत हो तो parameter की गणना पर [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) का उपयोग करें।** आप एक नामित query चाहते हैं जो callee के पास जो है उससे मान की गणना करे, उदाहरण के लिए `seasonFor(checkIn)` या `this.basePrice`। अगर गणना पहले से एक function या एक field है, तो यह कदम छोड़ें।
2. **function body में parameter के संदर्भों को query की calls से बदलें।** इस कदम के बाद परीक्षण चलाएँ। इस बिंदु पर parameter अभी भी घोषित और पास होता है, लेकिन body इसे अनदेखा करती है।
3. **parameter हटाएँ** [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/) के साथ। हर caller को इसे पास करना बंद करने के लिए update करें। परीक्षण फिर से चलाएँ।

`strict` mode के साथ TypeScript में, चरण 3 सुरक्षित और यांत्रिक है: एक अतिरिक्त argument वाली हर call site एक compile error बन जाती है, इसलिए आप एक भी नहीं छोड़ सकते। सादे JavaScript में एक अतिरिक्त argument चुपचाप अनदेखा होता है, इसलिए आप callers के arguments अपनी सुविधा से हटा सकते हैं, लेकिन उन्हें खोजने में आपको कोई मदद भी नहीं मिलती।

अगर callers सभी argument की गणना एक ही तरह नहीं करते, तो चरण 2 उनमें से कुछ के लिए व्यवहार बदलता है। शुरू करने से पहले हर call site की जाँच करें। एक caller जो जानबूझकर एक अलग मान पास करता है एक संकेत है कि parameter एक वास्तविक input है, एक व्युत्पन्न नहीं।

## उदाहरण

एक छोटी hotel श्रृंखला के लिए एक booking सिस्टम एक reservation की कीमत लगाता है। रात्रि दर मौसम पर निर्भर करती है, जो check-in तिथि द्वारा निर्धारित होता है।

```typescript
type Season = "low" | "shoulder" | "high";

const NIGHTLY_RATE_CENTS: Record<Season, number> = {
  low: 9_500,
  shoulder: 12_000,
  high: 16_500,
};

export function seasonFor(date: Date): Season {
  const month = date.getUTCMonth(); // 0-based
  if (month >= 5 && month <= 7) return "high";
  if (month === 3 || month === 4 || month === 8) return "shoulder";
  return "low";
}

export class Reservation {
  constructor(
    readonly guestId: string,
    readonly checkIn: Date,
    readonly checkOut: Date,
    readonly roomCount: number,
  ) {}

  get nights(): number {
    const ms = this.checkOut.getTime() - this.checkIn.getTime();
    return Math.round(ms / 86_400_000);
  }

  totalCents(): number {
    return this.priceFor(this.nights, seasonFor(this.checkIn));
  }

  priceFor(nights: number, season: Season): number {
    const base = NIGHTLY_RATE_CENTS[season] * nights * this.roomCount;
    const longStayDiscount = nights >= 7 ? 0.1 : 0;
    return Math.round(base * (1 - longStayDiscount));
  }
}
```

`priceFor` दो parameters लेता है, और दोनों ऐसी चीज़ें हैं जो reservation पहले से जानता है। caller स्वयं reservation है, अपना data वापस ख़ुद को पास करता हुआ। एक दूसरा caller कहीं और, cancellation प्रवाह में, घुस आया है, और यह वह मौसम पास करता है जो इसने एक पुराने cache से पढ़ा:

```typescript
// cancellation fee preview, elsewhere in the codebase
const fee = reservation.priceFor(reservation.nights, cachedSeason) * 0.2;
```

वह दूसरी call पहली से असहमत हो सकती है। अगर `cachedSeason` ग़लत है, तो cancellation शुल्क booking से एक अलग दर से गणना होता है। यह असंगति जोखिम है जो निकालने योग्य parameters बनाते हैं।

**चरण 1: queries मौजूद हैं।** `this.nights` पहले से एक getter है, और `seasonFor` पहले से एक function है। मौसम के लिए एक getter जोड़ें ताकि class स्वाभाविक रूप से पढ़े।

```typescript
get season(): Season {
  return seasonFor(this.checkIn);
}
```

**चरण 2: body के अंदर queries का उपयोग करें।** parameters अभी भी घोषित हैं, लेकिन अनदेखे।

```typescript
priceFor(_nights: number, _season: Season): number {
  const base = NIGHTLY_RATE_CENTS[this.season] * this.nights * this.roomCount;
  const longStayDiscount = this.nights >= 7 ? 0.1 : 0;
  return Math.round(base * (1 - longStayDiscount));
}
```

परीक्षण चलाएँ। अगर cancellation परीक्षण अब विफल होता है, तो आपने एक caller पाया है जो एक अलग मान पास कर रहा था। तय करें कि क्या वह एक bug था (यहाँ था) या एक इच्छित input (तब रुकें और parameter रखें)।

**चरण 3: parameters हटाएँ** और method का नाम बदलें, क्योंकि यह अब किसी “के लिए” कीमत नहीं लगाता।

```typescript
export class Reservation {
  constructor(
    readonly guestId: string,
    readonly checkIn: Date,
    readonly checkOut: Date,
    readonly roomCount: number,
  ) {}

  get nights(): number {
    const ms = this.checkOut.getTime() - this.checkIn.getTime();
    return Math.round(ms / 86_400_000);
  }

  get season(): Season {
    return seasonFor(this.checkIn);
  }

  totalCents(): number {
    const base = NIGHTLY_RATE_CENTS[this.season] * this.nights * this.roomCount;
    const longStayDiscount = this.nights >= 7 ? 0.1 : 0;
    return Math.round(base * (1 - longStayDiscount));
  }
}

const reservation = new Reservation(
  "guest-381",
  new Date("2026-07-02T15:00:00Z"),
  new Date("2026-07-09T11:00:00Z"),
  1,
);
const fee = Math.round(reservation.totalCents() * 0.2);
console.log(reservation.season, reservation.nights, fee);
```

cancellation प्रवाह और booking प्रवाह अब कीमत की एक परिभाषा साझा करते हैं। पुराना cache इस गणना से चला गया है, और कोई ऐसा मौसम पास नहीं कर सकता जो check-in तिथि का खंडन करे। दोनों queries शुद्ध हैं: वे केवल reservation के अपरिवर्तनीय fields पर निर्भर करती हैं, इसलिए parameters हटाने से method का परीक्षण कठिन नहीं हुआ।

इसकी तुलना एक लुभावनी लेकिन ग़लत भिन्नता से करें: `season` को एक admin screen द्वारा बनाए गए एक global `currentPricingSeason` variable में lookup से बदलना। वह भी parameter हटाएगा, लेकिन यह कीमत को परिवर्तनशील [ग्लोबल डेटा](../ग्लोबल-डेटा/) पर निर्भर बनाएगा। parameter उस query से बेहतर था।

## कब उपयोग करें

- **जब कैली अपने अन्य पैरामीटर्स से मान निकाल सकता है।** अगर आर्गुमेंट हमेशा एफ़(अन्य आर्गुमेंट) है, तो फ़ंक्शन को स्वयं एफ़ कॉल करने दें।
- **जब मान उस ऑब्जेक्ट की स्टेट है जिससे मेथड संबंधित है।** एक मेथड जो दिस.कुछ को एक आर्गुमेंट के रूप में प्राप्त करता है अपने कॉलर से अपना काम करने को कह रहा है।
- **जब कॉलर्स असंगत मान पास कर सकते हैं।** एक निकालने योग्य पैरामीटर को हटाना बग्स की एक पूरी श्रेणी हटाता है जहाँ आर्गुमेंट बाक़ी इनपुट का खंडन करता है।
- **जब हर कॉलर आर्गुमेंट की गणना एक ही तरह करता है।** वह दोहराई गणना दोहराव है; इसे कैली में केंद्रीकृत करें।
- **[पूरा ऑब्जेक्ट बनाए रखें](../पूरा-ऑब्जेक्ट-बनाए-रखें/) के बाद।** एक बार एक फ़ंक्शन एक ऑब्जेक्ट प्राप्त करता है, उस ऑब्जेक्ट से निकाले गए पैरामीटर अक्सर उस पर क्वेरी से बदले जा सकते हैं।

## कब उपयोग न करें

- **जब query एक अवांछित निर्भरता जोड़ेगी।** अगर मान की गणना का मतलब है कि function को एक repository, एक सर्विस, या एक module import करना होगा जिसके बारे में इसे नहीं जानना चाहिए, तो parameter रखें। parameters वह तरीका हैं जिससे आप एक function को अलग रखते हैं।
- **जब query referentially transparent नहीं है।** function के अंदर घड़ी, एक random number generator, एक global setting, या एक परिवर्तनशील singleton पढ़ना इसे nondeterministic बनाता है। उन्हें parameters के रूप में रखें, या [क्वेरी को पैरामीटर से बदलें](../क्वेरी-को-पैरामीटर-से-बदलें/) लागू करें अगर वे पहले से घुस आए हैं।
- **जब callers वैध रूप से अलग मान पास करते हैं।** एक “क्या-अगर” पूर्वावलोकन जो एक reservation की एक अलग मौसम में कीमत लगाता है, या एक परीक्षण जो एक मान को मजबूर करना चाहता है, parameter को एक वास्तविक input के रूप में उपयोग कर रहा है। यह व्युत्पन्न नहीं है; यह चुना गया है।
- **जब गणना महँगी है और caller के पास पहले से परिणाम है।** अगर caller ने मान की एक बार गणना की और इसे एक हज़ार calls के एक loop में पास करता है, तो हर call में इसकी पुनः गणना मायने रख सकती है। पहले मापें; query के अंदर memoization अक्सर parameter रखने से बेहतर सुधार है।
- **जब parameter व्यवहार चुनता है।** एक Boolean या enum जो modes बदलता है एक अलग समस्या है; [फ़्लैग आर्गुमेंट हटाएँ](../फ़्लैग-आर्गुमेंट-हटाएँ/) देखें।

## उलटी रीफ़ैक्टरिंग

[क्वेरी को पैरामीटर से बदलें](../क्वेरी-को-पैरामीटर-से-बदलें/) ठीक उलटा है। दोनों इस बारे में एक समझौता व्यक्त करते हैं कि एक मान प्रदान करने के लिए कौन ज़िम्मेदार है। Replace Parameter with Query callers को सरल बनाता है और दोहराव हटाता है। Replace Query with Parameter callee से अवांछित निर्भरताएँ हटाता है और इसे शुद्ध बनाता है। एक design के विकसित होने के साथ एक ही function एक तरफ़ और फिर दूसरी तरफ़ जा सकता है: एक function जो एक configuration object को query करता है बाद में उस मान को एक parameter के रूप में ले सकता है ताकि इसका परीक्षण किया जा सके, जबकि एक parameter जो हमेशा निकालने योग्य निकला हटाया जा सकता है। इस आधार पर चुनें कि आप किस निर्भरता के साथ रहना पसंद करेंगे।

## संबंधित पैटर्न

- [क्वेरी को पैरामीटर से बदलें](../क्वेरी-को-पैरामीटर-से-बदलें/): उलटा; function को शुद्ध या अलग बनाने के लिए एक मान को वापस caller पर धकेलें।
- [टेम्प को क्वेरी से बदलें](../टेम्प-को-क्वेरी-से-बदलें/): एक स्तर नीचे वही विचार, एक local variable को एक query function से बदलना।
- [पूरा ऑब्जेक्ट बनाए रखें](../पूरा-ऑब्जेक्ट-बनाए-रखें/): स्रोत object पास करें, फिर function के अंदर इससे मान निकालें।
- [लंबी पैरामीटर सूची](../लंबी-पैरामीटर-सूची/): वह code smell जिसे कम करने में यह refactoring मदद करती है।
- [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/): parameter हटाने और callers को update करने की प्रक्रिया।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): query बनाने के लिए उपयोग किया जाता है जब व्युत्पत्ति call sites पर inline है।
- [फ़्लैग आर्गुमेंट हटाएँ](../फ़्लैग-आर्गुमेंट-हटाएँ/): सही उपकरण जब parameter निकालने योग्य data ले जाने के बजाय व्यवहार नियंत्रित करता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 11, “Refactoring APIs”, इसके उलटे के साथ Replace Parameter with Query प्रस्तुत करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Replace Parameter with Query”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/replaceParameterWithQuery.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। मूल प्रविष्टि, Replace Parameter with Method नाम से।
- Alexander Shvets, “Replace Parameter with Method Call”, Refactoring.Guru। <https://refactoring.guru/replace-parameter-with-method-call>
- Steve McConnell, *Code Complete*, दूसरा संस्करण, Microsoft Press, 2004। उच्च-गुणवत्ता routines और उनके parameters पर अध्याय 7।
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, अध्याय 3, “Functions”, argument counts को कम रखने पर।
- Wikipedia, “Referential transparency”। <https://en.wikipedia.org/wiki/Referential_transparency>
