---
title: करीइंग
slug: करीइंग
category: functional
kind: pattern
summary: कई arguments लेने वाले एक फ़ंक्शन को ऐसे फ़ंक्शनों की एक श्रृंखला में बदलें जो हर एक एक argument लेता है, ताकि arguments का कोई भी prefix जल्दी दिया जा सके।
aliases:
  - करीइंग
  - करी करना
  - शॉनफ़िंकेलीकरण
  - Currying
  - Schönfinkelization
tags:
  - functional-programming
  - arity
  - specialization
  - composition
related:
  - पार्शियल-एप्लिकेशन
  - क्लोज़र
  - हायर-ऑर्डर-फ़ंक्शन
  - फ़ंक्शन-कंपोज़िशन
  - पॉइंट-फ़्री-स्टाइल
  - डिपेंडेंसी-इंजेक्शन
---
# करीइंग

## सारांश

करीइंग कई arguments के एक फ़ंक्शन, `f(a, b, c)`, को एक-argument फ़ंक्शनों के एक अनुक्रम, `f(a)(b)(c)`, में बदलती है। हर कॉल अगले argument की प्रतीक्षा करता एक नया फ़ंक्शन लौटाता है जब तक अंतिम न आ जाए और परिणाम की गणना न हो। लाभ यह है कि आप श्रृंखला में किसी भी बिंदु पर रुक सकते हैं और मुफ़्त में एक विशेषीकृत फ़ंक्शन पा सकते हैं, जो `map`, `filter`, और संयोजन pipelines में साफ़ फ़िट होता है जो एक-argument फ़ंक्शनों की अपेक्षा करती हैं।

## अन्य नाम

शॉनफ़िंकेलीकरण (Schönfinkelization), मोसेस शॉनफ़िंकेल के नाम पर, जिन्होंने 1924 में तकनीक का उपयोग किया, इससे पहले कि हैस्केल करी ने इसे combinatory logic में आगे विकसित किया। “करीइंग” नाम का श्रेय आमतौर पर क्रिस्टोफ़र स्ट्रैची को दिया जाता है।

## उद्देश्य

हर बहु-argument फ़ंक्शन को एक एक-argument फ़ंक्शन के रूप में उपयोग योग्य बनाएँ, ताकि कॉन्फ़िगरेशन-जैसे arguments जल्दी तय किए जा सकें, शेष फ़ंक्शन को उच्च-क्रम फ़ंक्शनों को पास और दूसरों के साथ संयोजित किया जा सके, और विशेषीकरण को किसी अतिरिक्त सहायक की ज़रूरत न हो।

## समस्या

एक क्लिनिक की scheduling सर्विस में एक फ़ंक्शन है जो जाँचता है कि क्या एक appointment एक चिकित्सक के calendar पर फ़िट होता है:

```typescript
function fitsCalendar(calendar: Calendar, durationMinutes: number, start: Date): boolean {
  /* checks working hours, existing bookings, and buffers */
}
```

booking पृष्ठ को आज डॉ. ओकाफ़ोर के लिए हर ख़ाली 30-मिनट slot दिखाना है, और rescheduling job को कई चिकित्सकों के लिए एक सप्ताह में हर ख़ाली 60-मिनट slot चाहिए। दोनों उम्मीदवार प्रारंभ समयों की एक सूची से शुरू करते हैं और उसे छानते हैं। क्योंकि `fitsCalendar` तीन arguments लेता है और `filter` एक पास करता है, हर कॉल स्थल एक adapter लिखता है:

```typescript
const free30 = candidates.filter((start) => fitsCalendar(okafor, 30, start));
const free60 = candidates.filter((start) => fitsCalendar(calendar, 60, start));
```

यह एक बार सहनीय है। ऐसे दर्जनों फ़ंक्शनों (`formatMoney(locale, currency, cents)`, `hasPermission(policy, role, action)`, `priceFor(rateTable, zone, weight)`) वाले एक codebase में, arrow-फ़ंक्शन adapters गुणा होते हैं, और वही “पहले arguments तय करें” चरण हर जगह हाथ से लिखा जाता है। adapters इरादे को भी धुंधला करते हैं: पाठक को जाँचना पड़ता है कि lambda का parameter किस argument में जाता है।

## संदर्भ और प्रभावी कारक

- **उच्च-क्रम फ़ंक्शन एकल-argument फ़ंक्शनों की अपेक्षा करते हैं।** `map`, `filter`, `then`, और `pipe` अपने फ़ंक्शन argument को एक मान के साथ कॉल करते हैं।
- **arguments के अलग जीवनकाल हैं।** एक calendar या एक मुद्रा जल्दी ज्ञात होती है और शायद ही बदलती है; एक प्रारंभ समय या एक राशि हर कॉल पर बदलती है।
- **विशेषीकरण सस्ता होना चाहिए।** “डॉ. ओकाफ़ोर के लिए 30-मिनट जाँचक” निकालने के लिए हर बार एक नए नामित फ़ंक्शन की ज़रूरत नहीं होनी चाहिए।
- **argument क्रम एक डिज़ाइन निर्णय बनता है।** करीइंग केवल तब मदद करती है जब तय होने की सबसे अधिक संभावना वाले arguments पहले आएँ।
- **TypeScript और JavaScript डिफ़ॉल्ट रूप से curried नहीं हैं।** Haskell या F# के विपरीत, हर फ़ंक्शन अपने सभी arguments एक साथ लेता है, इसलिए करीइंग एक शैली है जिसे आप चुनते हैं, और इसे साधारण कोड के साथ सह-अस्तित्व में रहना होगा।
- **पठनीयता टीम के अनुसार भिन्न होती है।** `f(a)(b)(c)` Haskell लिखने वाले को स्वाभाविक और न लिखने वाले को अजीब दिखता है।

## समाधान

फ़ंक्शन को ऐसे लिखें (या बदलें) कि वह अपना पहला argument ले और एक फ़ंक्शन लौटाए जो अगला ले, और इसी तरह:

```typescript
const fitsCalendar = (calendar: Calendar) => (durationMinutes: number) => (start: Date): boolean => { /* ... */ };
```

हर मध्यवर्ती फ़ंक्शन अब तक दिए arguments को एक [क्लोज़र](../क्लोज़र/) के ज़रिए याद रखता है। इसे सभी arguments के साथ कॉल करना, `fitsCalendar(cal)(30)(start)`, uncurried version जैसा ही परिणाम देता है। इसे कुछ arguments के साथ कॉल करना एक विशेषीकृत फ़ंक्शन देता है जिसका आप नाम रख, संग्रहीत, या आगे पास कर सकते हैं।

parameters को सबसे स्थिर से सबसे कम स्थिर तक क्रमबद्ध करें: कॉन्फ़िगरेशन और निर्भरताएँ पहले, डेटा अंत में। यह “डेटा-अंत में” परिपाटी वह है जो curried फ़ंक्शनों को संयोजन योग्य बनाती है: अंतिम, बदलने वाला argument वह है जो एक pipeline से बहता है।

प्रतिभागी हैं:

- **Curried फ़ंक्शन**: एक-argument फ़ंक्शनों की एक श्रृंखला।
- **विशेषीकृत फ़ंक्शन**: arguments का कोई prefix लागू करने का परिणाम।
- **Curry सहायक** (वैकल्पिक): `curry3` जैसा एक [हायर-ऑर्डर फ़ंक्शन](../हायर-ऑर्डर-फ़ंक्शन/) जो एक मौजूदा बहु-argument फ़ंक्शन को curried रूप में बदलता है।
- **उपभोक्ता**: एक उच्च-क्रम फ़ंक्शन या pipeline जो विशेषीकृत फ़ंक्शन को अंतिम argument के साथ कॉल करती है।

### करीइंग बनाम आंशिक अनुप्रयोग

दोनों को भ्रमित करना आसान है क्योंकि वे अक्सर एक साथ उपयोग होते हैं। करीइंग एक फ़ंक्शन के आकार का एक रूपांतरण है: यह एक `n`-argument फ़ंक्शन को `n` nested एक-argument फ़ंक्शनों में बदलती है, और कोई मान तय नहीं करती। [पार्शियल एप्लिकेशन](../पार्शियल-एप्लिकेशन/) एक फ़ंक्शन के कुछ arguments तय करके शेष का एक फ़ंक्शन उत्पन्न करने की क्रिया है। एक curried फ़ंक्शन को उसके पहले argument के साथ कॉल करना एक आंशिक अनुप्रयोग है, यही कारण है कि करीइंग आंशिक अनुप्रयोग को सहज बनाती है। फिर भी, आप एक uncurried फ़ंक्शन को सीधे, `bind` या एक `partial` सहायक के साथ, उसे कभी curry किए बिना आंशिक रूप से लागू कर सकते हैं।

## संरचना

```mermaid
flowchart LR
    F["fitsCalendar(calendar)(minutes)(start)"] --> C1["fitsCalendar(okafor)"]
    C1 -- "returns fn of minutes" --> C2["forOkafor(30)"]
    C2 -- "returns fn of start" --> C3["fits30(start)"]
    C3 -- "returns" --> R[boolean]
    C2 -. "passed to" .-> Filter["candidates.filter(fits30)"]
```

हर box एक कॉल है, और हर कॉल तब तक एक फ़ंक्शन लौटाता है जब तक अंतिम argument न आ जाए। बिंदीदार रेखा सामान्य उपयोग दिखाती है: एक चरण पहले रुकें और विशेषीकृत फ़ंक्शन `filter` को सौंपें, जो हर उम्मीदवार के लिए अंतिम argument देता है।

## उदाहरण

पहले, domain और एक curried उपलब्धता जाँच। arguments स्थिरता के अनुसार क्रमबद्ध हैं: calendar अवधि से अधिक जीता है, जो किसी एक प्रारंभ समय से अधिक जीती है।

```typescript
interface Booking { start: Date; end: Date }

interface Calendar {
  practitionerId: string;
  workdayStartHour: number; // local hour, 0..23
  workdayEndHour: number;
  bufferMinutes: number;
  bookings: readonly Booking[];
}

const MINUTE = 60_000;
const addMinutes = (date: Date, minutes: number) => new Date(date.getTime() + minutes * MINUTE);

export const fitsCalendar =
  (calendar: Calendar) =>
  (durationMinutes: number) =>
  (start: Date): boolean => {
    const end = addMinutes(start, durationMinutes);
    const closing = new Date(start);
    closing.setHours(calendar.workdayEndHour, 0, 0, 0);
    const withinHours = start.getHours() >= calendar.workdayStartHour && end <= closing;
    const clashes = calendar.bookings.some(
      (b) =>
        start < addMinutes(b.end, calendar.bufferMinutes) &&
        end > addMinutes(b.start, -calendar.bufferMinutes),
    );
    return withinHours && !clashes;
  };

export const candidateStarts = (day: Date, stepMinutes: number): Date[] => {
  const first = new Date(day);
  first.setHours(0, 0, 0, 0);
  return Array.from({ length: (24 * 60) / stepMinutes }, (_, i) => addMinutes(first, i * stepMinutes));
};
```

इसका उपयोग करते हुए, विशेषीकरण बस जल्दी रुककर होता है। कोई adapter lambdas नहीं, और नाम बताते हैं कि हर फ़ंक्शन किसके लिए है:

```typescript
const okafor: Calendar = {
  practitionerId: "pr-okafor",
  workdayStartHour: 9,
  workdayEndHour: 17,
  bufferMinutes: 10,
  bookings: [{ start: new Date("2026-12-14T10:00:00"), end: new Date("2026-12-14T11:00:00") }],
};

const forOkafor = fitsCalendar(okafor);
const okaforFits30 = forOkafor(30);
const okaforFits60 = forOkafor(60);

const day = new Date("2026-12-14T00:00:00");
const slots = candidateStarts(day, 15);

const free30 = slots.filter(okaforFits30);
const free60 = slots.filter(okaforFits60);
console.log(free30.map((d) => d.toTimeString().slice(0, 5)));
// ["09:00", "09:15", "11:15", "11:30", ..., "16:30"]
```

10:00 booking के बाद पहला ख़ाली slot 11:15 है, क्योंकि 10-मिनट का buffer सबसे जल्दी प्रारंभ को 11:10 तक धकेलता है, और उम्मीदवार हर 15 मिनट पर हैं। 09:15 slot 09:45 पर समाप्त होता है, जो 09:50 buffer किनारे को पार करता है।

अक्सर आपके पास पहले से साधारण बहु-argument फ़ंक्शन होते हैं और आप उनके signatures नहीं बदल सकते। एक typed curry सहायक उन्हें बदलता है। निश्चित-arity सहायक एक पूरी तरह generic variadic `curry` की तुलना में type करने और पढ़ने में सरल हैं:

```typescript
export const curry2 =
  <A, B, R>(fn: (a: A, b: B) => R) =>
  (a: A) =>
  (b: B): R =>
    fn(a, b);

export const curry3 =
  <A, B, C, R>(fn: (a: A, b: B, c: C) => R) =>
  (a: A) =>
  (b: B) =>
  (c: C): R =>
    fn(a, b, c);

// An existing, uncurried helper from the billing module.
function formatMoney(locale: string, currency: string, cents: number): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(cents / 100);
}

const money = curry3(formatMoney);
const usd = money("en-US")("USD");
const eur = money("de-DE")("EUR");

const invoiceTotals = [12_500, 9_990, 450];
console.log(invoiceTotals.map(usd)); // ["$125.00", "$99.90", "$4.50"]
console.log(eur(12_500));            // "125,00 €"
```

`invoiceTotals.map(usd)` यहाँ सुरक्षित है क्योंकि `usd` ठीक एक parameter लेता है, इसलिए `map` द्वारा भी पास किए index और array अनदेखे होते हैं। अगर `usd` का एक वैकल्पिक दूसरा parameter होता, तो वे उसमें लीक हो जाते।

## कब उपयोग करें

- फ़ंक्शन जो कॉन्फ़िगरेशन या निर्भरताएँ और डेटा लेते हैं, जहाँ कॉन्फ़िगरेशन डेटा आने से बहुत पहले तय होता है: formatters, validators, मूल्य निर्धारण नियम, अनुमति जाँच।
- `map`, `filter`, `sort`, इवेंट handlers, या एक argument की अपेक्षा करने वाली संयोजन pipelines के लिए विशेषीकृत फ़ंक्शन बनाना।
- डेटा-अंत में argument क्रम के साथ एक सुसंगत फ़ंक्शनल शैली में लिखी libraries या modules, जहाँ करीइंग घर की परिपाटी है।
- कोड जो भारी रूप से संयोजित होता है, जहाँ curried, डेटा-अंत में फ़ंक्शन [फ़ंक्शन कंपोज़िशन](../फ़ंक्शन-कंपोज़िशन/) और [पॉइंट-फ़्री स्टाइल](../पॉइंट-फ़्री-स्टाइल/) को adapters के बिना काम करने देते हैं।

## कब उपयोग न करें

- एक सामान्य TypeScript codebase में अधिकांश फ़ंक्शन अपने सभी arguments के साथ एक बार में कॉल किए जाते हैं। उन्हें curry करना केवल कोष्ठक जोड़ता है।
- वैकल्पिक parameters, डिफ़ॉल्ट मानों, overloads, या rest parameters वाले फ़ंक्शन। करीइंग को यह जानने के लिए कि कब रुकना है arguments की एक निश्चित संख्या चाहिए, और ये सुविधाएँ उसे धुंधला करती हैं।
- सार्वजनिक APIs जिनका उपभोग साधारण signatures की अपेक्षा करने वाले developers करते हैं। curried exports कॉलरों को चौंकाते हैं और सामान्य तरीक़े से कॉल करने पर भ्रमित करने वाली त्रुटियाँ उत्पन्न करते हैं (`fitsCalendar(cal, 30, start)` चुपचाप एक फ़ंक्शन लौटाता है)।
- जब आपको बीच में या अंत में arguments तय करने हों। करीइंग केवल एक prefix तय करती है। एक सहायक या एक arrow फ़ंक्शन के साथ [पार्शियल एप्लिकेशन](../पार्शियल-एप्लिकेशन/) मनमानी स्थितियाँ संभालता है।
- जब पूरे module के लिए एक बार एक निर्भरता तय करना वास्तविक ज़रूरत हो। एक constructor या factory के ज़रिए [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/) लंबे समय तक जीवित सहयोगियों के लिए स्पष्ट है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| जल्दी रुककर विशेषीकरण, बिना अतिरिक्त सहायकों के | सभी arguments के साथ एक बार में कॉल करना एक त्रुटि के बजाय चुपचाप एक फ़ंक्शन लौटाता है |
| `map`, `filter`, और pipelines में स्वाभाविक रूप से फ़िट होता है | एक parameter क्रम के लिए मजबूर करता है; ग़लत क्रम करीइंग को बेकार बनाता है |
| अच्छी तरह संयोजित होने वाले डेटा-अंत में APIs को प्रोत्साहित करता है | stack traces अनाम nested फ़ंक्शनों से भरते हैं |
| सरल निश्चित-arity सहायकों के साथ types सटीक रहते हैं | generic variadic `curry` types जटिल हैं और type checker को धीमा करते हैं |
| एक फ़ंक्शन के आकार में कॉन्फ़िगरेशन को स्पष्ट बनाता है | कई TypeScript developers के लिए अपरिचित; समीक्षकों को `f(a)(b)(c)` अजीब लग सकता है |

केंद्रीय तनाव संयोजनीयता और पारंपरिकता के बीच है। Haskell या F# में, हर फ़ंक्शन curried है और भाषा इसके चारों ओर बनी है, इसलिए कोई तनाव नहीं है। TypeScript में, करीइंग एक बोली है। यह उन modules के अंदर लाभ देती है जहाँ फ़ंक्शन नियमित रूप से विशेषीकृत और संयोजित होते हैं, और उन सीमाओं पर स्पष्टता की लागत रखती है जहाँ दूसरा कोड सामान्य signatures की अपेक्षा करता है। एक व्यावहारिक नियम: फ़ंक्शनल modules के अंदर, डेटा अंत में, जान-बूझकर curry करें; निर्यातित, व्यापक रूप से उपयोग किए फ़ंक्शनों को uncurried रखें, और कॉलरों को जब चाहें उन्हें आंशिक रूप से लागू करने दें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **arguments को स्थिरता के अनुसार क्रमबद्ध करें।** निर्भरताएँ और कॉन्फ़िगरेशन पहले, डेटा अंत में। अगर आप स्वयं को अंतिम argument तय करना चाहते पाते हैं, तो क्रम ग़लत है या आपको इसके बजाय आंशिक अनुप्रयोग चाहिए।
- **निश्चित-arity सहायकों को प्राथमिकता दें।** `curry2` और `curry3` type करने और समझने में आसान हैं। conditional types और tuple inference पर बने variadic curry types काम करते हैं, लेकिन ऐसे त्रुटि संदेश उत्पन्न करते हैं जिन्हें कुछ ही लोग पढ़ सकते हैं।
- **`Function.length` पर नज़र रखें।** Lodash और Ramda जैसी libraries में runtime curry सहायक फ़ंक्शन की घोषित parameter गिनती उपयोग करते हैं। डिफ़ॉल्ट और rest parameters नहीं गिने जाते, इसलिए ऐसे फ़ंक्शनों को curry करना बहुत जल्दी रुकता है।
- **ढीली करीइंग से सावधान रहें।** Ramda जैसी libraries `f(a)(b)(c)` के साथ `f(a, b)(c)` और `f(a)(b, c)` भी स्वीकार करती हैं। वह लचीलापन सुविधाजनक है लेकिन types को कठिन बनाता है और ग़लतियों को खिसकने देता है।
- **`this` उपयोग करने वाले curried methods से बचें।** हर nested arrow फ़ंक्शन `this` को lexically पकड़ता है, जो आमतौर पर आप चाहते हैं; एक nested `function` expression नहीं पकड़ता, जो आमतौर पर आप नहीं चाहते।
- **आंशिक परिणामों का नाम रखें।** `forOkafor` और `okaforFits30` नाम रखने योग्य हैं। हर कॉल स्थल पर inline `fitsCalendar(okafor)(30)(start)` जैसी श्रृंखला उद्देश्य को विफल करती है।
- **Testing।** पूरी तरह लागू फ़ंक्शन को साधारण इनपुट के साथ टेस्ट करें। करीइंग अपना कोई तर्क नहीं जोड़ती, इसलिए एक या दो विशेषीकरण जाँचों के अलावा टेस्ट करने को बहुत कम है।

## ज्ञात उपयोग

- हैस्केल, ML, OCaml, और F# डिफ़ॉल्ट रूप से हर फ़ंक्शन को curry करते हैं: “दो arguments का” एक फ़ंक्शन एक फ़ंक्शन लौटाने वाला फ़ंक्शन है।
- रैम्डा अपने सभी फ़ंक्शनों को स्वचालित रूप से curry करती है और डेटा अंत में रखती है, विशेष रूप से संयोजन का समर्थन करने के लिए।
- लोडैश `_.curry` देती है, और उसका `lodash/fp` build अपनी उपयोगिताओं के auto-curried, डेटा-अंत में versions देता है।
- [lambda calculus](https://en.wikipedia.org/wiki/Lambda_calculus), जहाँ हर फ़ंक्शन ठीक एक argument लेता है, कई arguments के फ़ंक्शन व्यक्त करने के लिए करीइंग पर निर्भर करता है।
- एफ़पी-टीएस और Effect अधिकांश operators के लिए डेटा-अंत में, curried signatures उपयोग करते हैं ताकि वे अपने `pipe` फ़ंक्शनों के साथ काम करें।

## संबंधित पैटर्न

- [पार्शियल एप्लिकेशन](../पार्शियल-एप्लिकेशन/): कम arguments का एक फ़ंक्शन पाने के लिए कुछ arguments तय करना; करीइंग इसे prefixes के लिए स्वचालित बनाती है।
- [क्लोज़र](../क्लोज़र/): वह तंत्र जो हर curried चरण को पहले के arguments याद रखने देता है।
- [हायर-ऑर्डर फ़ंक्शन](../हायर-ऑर्डर-फ़ंक्शन/): एक curried फ़ंक्शन एक फ़ंक्शन है जो फ़ंक्शन लौटाता है।
- [फ़ंक्शन कंपोज़िशन](../फ़ंक्शन-कंपोज़िशन/): curried, डेटा-अंत में फ़ंक्शन सीधे pipelines में फ़िट होते हैं।
- [पॉइंट-फ़्री स्टाइल](../पॉइंट-फ़्री-स्टाइल/): फ़ंक्शनों को उनके डेटा argument का नाम लिए बिना परिभाषित करना, जो करीइंग पर निर्भर करता है।
- [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/): लंबे समय तक जीवित निर्भरताओं को तय करने का object-oriented तरीक़ा, सर्विसों के लिए अक्सर curried parameters से स्पष्ट।

## संदर्भ और आगे पढ़ने के लिए

- Wikipedia, “Currying”। <https://en.wikipedia.org/wiki/Currying>
- Moses Schönfinkel, “Über die Bausteine der mathematischen Logik”, *Mathematische Annalen* 92, 1924। <https://en.wikipedia.org/wiki/Moses_Sch%C3%B6nfinkel>
- Haskell B. Curry और Robert Feys, *Combinatory Logic*, खंड 1, North-Holland, 1958।
- Christopher Strachey, “Fundamental Concepts in Programming Languages”, व्याख्यान नोट्स, 1967; *Higher-Order and Symbolic Computation* 13, 2000 में पुनः प्रकाशित।
- HaskellWiki, “Currying”। <https://wiki.haskell.org/Currying>
- Scott Wlaschin, “Currying”, F# for Fun and Profit। <https://fsharpforfunandprofit.com/posts/currying/>
- Brian Lonsdorf, *Professor Frisby's Mostly Adequate Guide to Functional Programming*, अध्याय 4, “Currying”। <https://github.com/MostlyAdequate/mostly-adequate-guide>
- Kyle Simpson, *Functional-Light JavaScript*, 2017, अध्याय 3, “Managing Function Inputs”। <https://github.com/getify/Functional-Light-JS>
- Ramda दस्तावेज़ीकरण। <https://ramdajs.com/docs/>
