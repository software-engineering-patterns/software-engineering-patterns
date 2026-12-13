---
title: टिप्पणियाँ
slug: टिप्पणियाँ
category: code-smells
kind: code-smell
summary: अस्पष्ट कोड क्या करता है यह समझाने के लिए उपयोग की गई टिप्पणियाँ, उस कोड पर दुर्गंधनाशक की तरह काम करते हुए जो अधिक स्पष्ट होता अगर इसे वही बात स्वयं कहने के लिए refactor किया जाता।
aliases:
  - टिप्पणियाँ
  - दुर्गंधनाशक टिप्पणियाँ
  - अत्यधिक टिप्पणियाँ
  - Comments
  - Deodorant Comments
  - Excessive Comments
tags:
  - readability
  - naming
  - refactoring
  - code-quality
related:
  - रहस्यमय-नाम
  - लंबा-फ़ंक्शन
  - फ़ंक्शन-निकालें
  - फ़ंक्शन-डिक्लेरेशन-बदलें
  - असर्शन-लाएँ
  - इरादा-प्रकट-करने-वाला-इंटरफ़ेस
  - आर्किटेक्चर-डिसीज़न-रिकॉर्ड
  - डेड-कोड
---
# टिप्पणियाँ

## सारांश

टिप्पणियाँ बुरी नहीं हैं। smell उनका एक विशेष उपयोग है: एक [comment](https://en.wikipedia.org/wiki/Comment_(computer_programming)) जो समझाती है कि कोड का एक block *क्या* करता है, क्योंकि कोड स्वयं ऐसा कहने के लिए बहुत अस्पष्ट है। *Refactoring* में, Fowler और Beck टिप्पणियों को एक मीठी गंध कहते हैं, और इंगित करते हैं कि उनका अक्सर दुर्गंधनाशक के रूप में उपयोग होता है: एक मोटी टिप्पणी उस स्थान को चिह्नित करती है जहाँ कोड को काम की ज़रूरत है। उनकी सलाह पहले refactoring का प्रयास करना है, ताकि टिप्पणी अनावश्यक हो जाए, और टिप्पणियों को उसके लिए रखें जो कोड व्यक्त नहीं कर सकता: एक चुनाव क्यों किया गया, आप किस बारे में अनिश्चित हैं, और एक पाठक को क्या नहीं करना चाहिए।

## लक्षण

- टिप्पणियों द्वारा खंडों में विभाजित एक लंबा function (`// validate input`, `// compute discount`, `// save`)। हर टिप्पणी एक function नाम है जो होने की प्रतीक्षा कर रहा है।
- टिप्पणियाँ जो कोड को फिर से बताती हैं: `retries++` के ऊपर `// increment retry count`।
- टिप्पणियाँ जो समझाती हैं कि एक गूढ़ variable का क्या मतलब है: `const t = 86400; // seconds in a day`।
- टिप्पणियाँ जो उन धारणाओं का वर्णन करती हैं जिन पर कोड चुपचाप भरोसा करता है: `// items must be sorted by date here`।
- टिप्पणियाँ जो कोड का खंडन करती हैं, क्योंकि कोड बदला और टिप्पणी नहीं।
- “बस मामले में” रखा गया comment किया गया कोड, अक्सर बिना किसी स्पष्टीकरण के कि क्यों।
- files के शीर्ष पर change logs, लेखक नाम, और तिथियाँ, version control को दोहराते हुए।
- हर तुच्छ getter पर प्रलेखन टिप्पणियाँ (`/** Gets the name. */`), आदत या एक linter नियम द्वारा उत्पन्न।

## यह नुकसानदेह क्यों है

एक टिप्पणी जो समझाती है कि कोड क्या करता है उसी ज्ञान की एक दूसरी प्रति है, एक ऐसी भाषा में जिसे compiler नहीं जाँचता। जब कोड बदलता है, कुछ भी टिप्पणी को बदलने के लिए मजबूर नहीं करता। समय के साथ दोनों बहते हैं, और एक बासी टिप्पणी किसी से भी बदतर है: पाठक इस पर भरोसा करते हैं, और यह उन्हें कुछ झूठ बताती है। यह वही विचलन समस्या है जो [डुप्लिकेट कोड](../डुप्लिकेट-कोड/) को महँगा बनाती है।

व्याख्यात्मक टिप्पणियाँ **लापता design भी छिपाती हैं**। अगर आपको यह कहने के लिए एक टिप्पणी चाहिए कि “यह block loyalty छूट की गणना करता है”, तो कोड आपको बता रहा है कि loyalty छूट नामक एक अवधारणा है जिसका program में कोई नाम नहीं। इसे एक नाम दें (एक function, एक variable, एक type) और अवधारणा कुछ ऐसी बन जाती है जिसे आप call, परीक्षण, खोज, और पुन: उपयोग कर सकते हैं। एक टिप्पणी इसे केवल उस एक स्थान पर मानव पाठकों के लिए एक नाम देती है।

अंत में, शोर ध्यान की लागत लेता है। एक file जहाँ हर पंक्ति वर्णित है पाठकों को टिप्पणियाँ छोड़ना सिखाती है, इसलिए वह एक टिप्पणी जो मायने रखती है (“इन calls को फिर से क्रमित न करें; payment प्रदाता को settle के बाद capture चाहिए”) बाक़ी के साथ छोड़ दी जाती है।

## कारण

- **पहले काम करने के लिए लिखा कोड, फिर साफ़ करने के बजाय समझाया गया।** टिप्पणी करना refactoring से तेज़ है, इसलिए स्पष्टीकरण जोड़ा जाता है।
- **लंबे functions और ख़राब नाम।** टिप्पणियाँ [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/) और [रहस्यमय नाम](../रहस्यमय-नाम/) की भरपाई करती हैं।
- **नियम जो हर जगह टिप्पणियों की माँग करते हैं।** coding मानक या linters जो हर member पर एक doc टिप्पणी की माँग करते हैं boilerplate उत्पन्न करते हैं जो कुछ नहीं कहता।
- **शिक्षण आदतें।** tutorials शुरुआती लोगों के लिए हर पंक्ति पर टिप्पणी करते हैं, और वह शैली production कोड में चली जाती है।
- **हटाने का डर।** comment किया गया कोड और पुराने नोट्स रहते हैं क्योंकि कोई निश्चित नहीं है कि उन्हें हटाना सुरक्षित है।

## उदाहरण

एक warehouse सर्विस तय करती है कि क्या एक order आज ship हो सकता है। function पर भारी टिप्पणी है, और हर टिप्पणी वास्तविक काम कर रही है, जो समस्या है।

```typescript
interface OrderLine { sku: string; quantity: number }
interface Order { id: string; lines: OrderLine[]; placedAt: Date; express: boolean; country: string }

export function canShipToday(order: Order, stock: Map<string, number>, now: Date): boolean {
  // check every line is in stock
  for (const l of order.lines) {
    const q = stock.get(l.sku) ?? 0;
    if (q < l.quantity) return false;
  }

  // cutoff is 14:00 local warehouse time (UTC+1), express gets until 16:00
  const h = (now.getUTCHours() + 1) % 24;
  const c = order.express ? 16 : 14;
  if (h >= c) return false;

  // no shipping on weekends (0 = Sunday, 6 = Saturday)
  const d = new Date(now.getTime() + 3_600_000).getUTCDay();
  if (d === 0 || d === 6) return false;

  // international orders need customs paperwork, which takes until the next day
  // if (order.country !== "DE") return order.placedAt < startOfDay(now);
  if (order.country !== "DE") {
    const start = new Date(now);
    start.setUTCHours(0, 0, 0, 0);
    start.setTime(start.getTime() - 3_600_000); // midnight local = 23:00 UTC the day before
    return order.placedAt < start;
  }

  return true;
}
```

हर टिप्पणी एक अनाम विचार के लिए एक label है: “हर पंक्ति stock में है”, “cutoff से पहले”, “एक कार्य दिवस”, “customs कागज़ात तैयार हैं”। एक comment की गई पंक्ति है जिसे कोई हटाने की हिम्मत नहीं करता, और समय क्षेत्र अंकगणित एक निश्चित एक-घंटे के offset के साथ तीन बार दोहराया गया है जो साल के आधे समय ग़लत है, क्योंकि Central European Time daylight saving time पर स्विच करता है। UTC+1 के बारे में टिप्पणी ने उस bug को जानबूझकर दिखाया।

[फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) और [वेरिएबल निकालें](../वेरिएबल-निकालें/) के साथ refactoring हर टिप्पणी को एक नाम में बदलती है। समय क्षेत्र संभालना एक स्थान पर चला जाता है, जहाँ इसे ठीक से किया जा सकता है। जो एक टिप्पणी बचती है वह एक business कारण समझाती है जो कोड नहीं कर सकता।

```typescript
interface OrderLine { sku: string; quantity: number }
interface Order { id: string; lines: OrderLine[]; placedAt: Date; express: boolean; country: string }

const WAREHOUSE_TIME_ZONE = "Europe/Berlin";
const WAREHOUSE_COUNTRY = "DE";
const STANDARD_CUTOFF_HOUR = 14;
const EXPRESS_CUTOFF_HOUR = 16;

function warehouseClock(at: Date): { hour: number; weekday: string; date: string } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: WAREHOUSE_TIME_ZONE, hour: "numeric", hourCycle: "h23", weekday: "short",
    year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(at);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  return { hour: Number(get("hour")), weekday: get("weekday"), date: `${get("year")}-${get("month")}-${get("day")}` };
}

function allLinesInStock(order: Order, stock: ReadonlyMap<string, number>): boolean {
  return order.lines.every((line) => (stock.get(line.sku) ?? 0) >= line.quantity);
}

function isBeforeCutoff(order: Order, now: Date): boolean {
  const cutoff = order.express ? EXPRESS_CUTOFF_HOUR : STANDARD_CUTOFF_HOUR;
  return warehouseClock(now).hour < cutoff;
}

function isWarehouseWorkingDay(now: Date): boolean {
  const { weekday } = warehouseClock(now);
  return weekday !== "Sat" && weekday !== "Sun";
}

function customsPaperworkReady(order: Order, now: Date): boolean {
  if (order.country === WAREHOUSE_COUNTRY) return true;
  // The customs broker only processes orders received before the start of the
  // warehouse day, so international orders placed today ship tomorrow.
  return warehouseClock(order.placedAt).date < warehouseClock(now).date;
}

export function canShipToday(order: Order, stock: ReadonlyMap<string, number>, now: Date): boolean {
  return allLinesInStock(order, stock)
    && isWarehouseWorkingDay(now)
    && isBeforeCutoff(order, now)
    && customsPaperworkReady(order, now);
}

// Usage
const stock = new Map([["MUG-BLUE", 40], ["TEA-SENCHA", 3]]);
const order: Order = {
  id: "SO-88213",
  lines: [{ sku: "MUG-BLUE", quantity: 2 }, { sku: "TEA-SENCHA", quantity: 1 }],
  placedAt: new Date("2026-06-09T07:15:00Z"),
  express: false,
  country: "DE",
};
console.log(canShipToday(order, stock, new Date("2026-06-09T10:30:00Z")));
```

शीर्ष-स्तरीय function अब business नियम की तरह पढ़ता है, और हर टुकड़े का अपने आप परीक्षण किया जा सकता है। comment की गई पंक्ति चली गई; अगर किसी को ज़रूरत हो तो version control इसे याद रखता है। बची हुई टिप्पणी एक *क्यों* टिप्पणी है: यह कोड के बाहर से एक बाधा (customs broker की प्रक्रिया) दर्ज करती है जिसे कोई भी नाम बदलना व्यक्त नहीं कर सकता। ISO तिथि strings की तुलना काम करती है क्योंकि `YYYY-MM-DD` तिथि क्रम में lexically क्रमित होता है, जो उस प्रकार का सूक्ष्म बिंदु है जो एक छोटी टिप्पणी का भी हक़दार हो सकता है।

जहाँ एक टिप्पणी एक धारणा बताती है (“items यहाँ क्रमित होने चाहिए”), बेहतर चाल अक्सर [असर्शन लाएँ](../असर्शन-लाएँ/) है, ताकि धारणा केवल बताई जाने के बजाय जाँची जाए।

## मददगार रीफ़ैक्टरिंग

- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): एक टिप्पणी वाले block को टिप्पणी के नाम पर एक function में बदलें।
- [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/): एक function का नाम बदलें जिसकी टिप्पणी समझाती है कि यह वास्तव में क्या करता है, ताकि नाम यह कहे।
- [वेरिएबल निकालें](../वेरिएबल-निकालें/): एक अभिव्यक्ति समझाने वाली टिप्पणी को एक अच्छी तरह नामित variable से बदलें।
- [वेरिएबल का नाम बदलें](../वेरिएबल-का-नाम-बदलें/): `t` और एक टिप्पणी को `secondsPerDay` से बदलें।
- [असर्शन लाएँ](../असर्शन-लाएँ/): एक धारणा बताने वाली टिप्पणी को उस कोड से बदलें जो इसे जाँचता है।
- [मैजिक लिटरल बदलें](../मैजिक-लिटरल-बदलें/): एक टिप्पणी वाली संख्या को एक नामित स्थिरांक से बदलें।
- [डेड कोड हटाएँ](../डेड-कोड-हटाएँ/): comment किया गया कोड हटाएँ; version control इतिहास रखता है।

## कब उपयोग करें

टिप्पणियाँ सही उपकरण हैं, और बिल्कुल भी एक smell नहीं, जब वे कुछ ऐसा कहती हैं जो कोड नहीं कह सकता:

- एक चुनाव क्यों किया गया, विशेष रूप से एक आश्चर्यजनक: एक लाइब्रेरी बग के लिए एक वैकल्पिक उपाय (इश्यू के लिंक के साथ), एक नियामक आवश्यकता, एक प्रदर्शन माप।
- परिणामों के बारे में चेतावनियाँ: “इस क्रम को बदलना पुनःप्रयासों पर आइडेम्पोटेंसी तोड़ता है”।
- लाइब्रेरी के लिए सार्वजनिक एपीआई प्रलेखन (टीएसडॉक, जेएसडॉक), उन लोगों के लिए अनुबंधों, इकाइयों, और त्रुटि व्यवहार का वर्णन करते हुए जो कभी सोर्स नहीं पढ़ेंगे।
- एक वास्तव में जटिल एल्गोरिदम का सारांश, उस शोधपत्र या विनिर्देश के संदर्भ के साथ जिसे यह लागू करता है।
- एक `TODO` या `FIXME` जो ट्रैक किया गया, दिनांकित, या एक टिकट से लिंक है, ज्ञात ऋण को ईमानदारी से चिह्नित करते हुए।
- लाइसेंस हेडर जैसी क़ानूनी सूचनाएँ।

## कब उपयोग न करें

टिप्पणी करने के बजाय refactor करें जब:

- टिप्पणी वर्णन करती है कि एक block क्या करता है; इसे निकालें और टिप्पणी को नाम के रूप में उपयोग करें।
- टिप्पणी समझाती है कि एक variable या parameter का क्या मतलब है; इसका नाम बदलें।
- टिप्पणी एक धारणा बताती है जिसे कोड जाँच सकता है।
- टिप्पणी स्पष्ट कोड को पंक्ति दर पंक्ति वर्णित करती है।
- टिप्पणी comment किया गया कोड, एक change log, या attribution है जिसे version control पहले से दर्ज करता है।
- टिप्पणी कोड से बह गई है; इसे अभी ठीक करें या हटाएँ, क्योंकि एक झूठी टिप्पणी सक्रिय रूप से गुमराह करती है।

## संबंधित पैटर्न

- [रहस्यमय नाम](../रहस्यमय-नाम/): कई व्याख्यात्मक टिप्पणियाँ केवल इसलिए मौजूद हैं क्योंकि एक नाम अस्पष्ट है; नाम ठीक करें और टिप्पणी चली जाती है।
- [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/): एक function के अंदर खंड टिप्पणियाँ क्लासिक संकेत हैं कि इसे विभाजित किया जाना चाहिए।
- [इरादा प्रकट करने वाला इंटरफ़ेस](../इरादा-प्रकट-करने-वाला-इंटरफ़ेस/): ऐसे नामों का design लक्ष्य जो कहते हैं कि कोड क्या करता है, ताकि पाठकों को कैसे पढ़ने की ज़रूरत न हो।
- [डेड कोड](../डेड-कोड/): comment किया गया कोड अतिरिक्त शोर के साथ dead code है।
- [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/): एक से अधिक function तक फैले “क्यों” के लिए स्थान, जहाँ एक कोड टिप्पणी खो जाएगी।
- [डॉक्स ऐज़ कोड](../डॉक्स-ऐज़-कोड/): गद्य प्रलेखन को कोड के बगल में version control में रखना, कोड की तरह समीक्षित।
- [डिज़ाइन बाय कॉन्ट्रैक्ट](../डिज़ाइन-बाय-कॉन्ट्रैक्ट/): preconditions और postconditions के बारे में टिप्पणियों को जाँचे गए assertions में बदलता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018, अध्याय 3, “Bad Smells in Code” (Kent Beck के साथ लिखा)। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “CodeSmell”, martinfowler.com, 2006। <https://martinfowler.com/bliki/CodeSmell.html>
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, अध्याय 4, “Comments”।
- Steve McConnell, *Code Complete*, दूसरा संस्करण, Microsoft Press, 2004, अध्याय 32, “Self-Documenting Code”।
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018। उन टिप्पणियों के पक्ष में तर्क देता है जो वर्णन करती हैं कि कोड से क्या स्पष्ट नहीं है।
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007।
- TSDoc, TypeScript के लिए प्रलेखन टिप्पणी मानक। <https://tsdoc.org/>
- Wikipedia, “Comment (computer programming)”। <https://en.wikipedia.org/wiki/Comment_(computer_programming)>
- Wikipedia, “Self-documenting code”। <https://en.wikipedia.org/wiki/Self-documenting_code>
