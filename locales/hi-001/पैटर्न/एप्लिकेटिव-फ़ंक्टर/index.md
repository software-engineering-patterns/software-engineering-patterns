---
title: एप्लिकेटिव फ़ंक्टर
slug: एप्लिकेटिव-फ़ंक्टर
category: functional
kind: pattern
summary: एक फ़ंक्टर जो सादे मानों को उठा भी सकता है और कई स्वतंत्र लिपटे मानों को एक फ़ंक्शन से संयोजित कर सकता है, ताकि आप एक साथ कई fields मान्य कर सकें और हर त्रुटि एकत्र कर सकें, या स्वतंत्र प्रभावों को साथ-साथ चला सकें।
aliases:
  - एप्लिकेटिव फ़ंक्टर
  - अनुप्रयोगी फ़ंक्टर
  - एप्लिकेटिव
  - मुहावरा
  - Applicative Functor
  - Applicative
  - Idiom
tags:
  - functional-programming
  - type-classes
  - validation
  - composition
related:
  - फ़ंक्टर
  - मोनाड
  - मोनॉइड
  - रिज़ल्ट-टाइप
  - ऑप्शन-टाइप
  - पार्स-करें-वैलिडेट-नहीं
  - रेलवे-ओरिएंटेड-प्रोग्रामिंग
  - फ़्यूचर-और-प्रॉमिस
---
# एप्लिकेटिव फ़ंक्टर

## सारांश

एक applicative फ़ंक्टर दो अतिरिक्त शक्तियों वाला एक [फ़ंक्टर](../फ़ंक्टर/) है: यह एक सादे मान को अपने संदर्भ में रख सकता है (`of`, जिसे `pure` भी कहा जाता है), और यह एक फ़ंक्शन को एक साथ कई लिपटे मानों पर लागू कर सकता है (`ap`, या उसके अधिक अनुकूल रूप `map2` और “एक record संयोजित करें”)। क्योंकि लिपटे मान एक-दूसरे से स्वतंत्र हैं, एक applicative परिणाम तय करने से पहले उन सबको देख सकता है। यही एक form validator को एक pass में हर अमान्य field की रिपोर्ट करने देता है, और `Promise.all` को हर request एक ही समय पर शुरू करने देता है।

## अन्य नाम

एप्लिकेटिव (applicative); मुहावरा (idiom; वह नाम जो कॉनर मैकब्राइड और रॉस पैटरसन ने अपने मूल शोध-पत्र में उपयोग किया)। मुख्य ऑपरेशन को library के आधार पर `ap`, `<*>`, `zip`, `product`, `map2`, या `liftA2` कहा जाता है।

## उद्देश्य

किसी भी संख्या में स्वतंत्र गणनाओं को, जो हर एक एक संदर्भ में रहती है (विफल हो सकती है, अनुपस्थित हो सकती है, asynchronously चलती है, कॉन्फ़िगरेशन चाहिए), एक साधारण फ़ंक्शन का उपयोग करके संयोजित करें, गणनाओं को एक-दूसरे के बारे में जाने बिना और उन्हें एक अनुक्रम में मजबूर किए बिना।

## समस्या

एक business-to-business software product के signup endpoint पर विचार करें। एक नया ग्राहक एक email पता, एक कंपनी नाम, एक कर पहचानकर्ता, और seats की एक संख्या के साथ एक form जमा करता है। हर field के अपने parsing नियम हैं। पहला कार्यान्वयन उन्हें एक के बाद एक मान्य करता है और पहली समस्या पर लौट जाता है:

```typescript
function parseSignup(form: Record<string, string>) {
  const email = parseEmail(form.email);
  if (!email.ok) return email;
  const company = parseCompanyName(form.companyName);
  if (!company.ok) return company;
  const seats = parseSeats(form.seats);
  if (!seats.ok) return seats;
  // ...
}
```

ग्राहक एक ग़लत email और शून्य की seat गिनती type करता है, जमा करता है, “Enter a valid email address” देखता है, उसे ठीक करता है, फिर से जमा करता है, और केवल तब seat गिनती के बारे में जानता है। support tickets और छोड़े गए signups आते हैं। जल्दी-लौटने वाली श्रृंखला उन चरणों को क्रमबद्ध कर रही है जो एक-दूसरे पर निर्भर नहीं हैं: seat गिनती जाँचने को email की ज़रूरत नहीं। फिर भी एक short-circuiting [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/) श्रृंखला, या सामान्य रूप से एक [मोनाड](../मोनाड/), को पहली विफलता पर रुकना होगा, क्योंकि अगले चरण को पिछले मान की ज़रूरत हो सकती है।

वही ग़लती async कोड के साथ दिखती है। एक checkout पृष्ठ cart, फिर ग्राहक profile, फिर shipping विकल्पों का एक के बाद एक await करता है, भले ही उनमें से किसी request को दूसरों के उत्तरों की ज़रूरत नहीं। latency बिना कारण जुड़ती है।

## संदर्भ और प्रभावी कारक

- **कई इनपुट, एक आउटपुट।** एक signup, एक ऑर्डर, या एक कॉन्फ़िगरेशन object कई हिस्सों से बनता है, हर एक एक संदर्भ में उत्पन्न।
- **हिस्से स्वतंत्र हैं।** किसी हिस्से की गणना के लिए दूसरे हिस्से के मान की ज़रूरत नहीं।
- **उपयोगकर्ता सारी प्रतिक्रिया एक साथ चाहते हैं।** प्रति round trip एक त्रुटि रिपोर्ट करना धीमा और निराशाजनक है।
- **स्वतंत्र प्रभाव ओवरलैप कर सकते हैं।** स्वतंत्र requests समवर्ती रूप से चल सकते हैं; स्वतंत्र सत्यापन सभी चल सकते हैं।
- **short-circuiting अभी भी कभी-कभी सही है।** जब दूसरे चरण को पहले चरण का मान चाहिए, तो आपको क्रमबद्ध करना होगा, और वह एक monad का काम है।
- **त्रुटियाँ संयोजन योग्य होनी चाहिए।** कई विफलताएँ एकत्र करने के लिए, आपको उन्हें मिलाने का एक तरीक़ा चाहिए, आमतौर पर सूचियाँ जोड़ना, जो एक [मोनॉइड](../मोनॉइड/) (सख़्ती से, एक semigroup) है।

## समाधान

एक फ़ंक्टर को दो ऑपरेशनों से विस्तारित करें:

- `of<A>(a: A): F<A>` एक सादे मान को बिना किसी प्रभाव के संदर्भ में रखता है: एक सफल सत्यापन, एक resolved promise, एक उपस्थित optional।
- `ap<A, B>(ff: F<(a: A) => B>, fa: F<A>): F<B>` एक लिपटे फ़ंक्शन को एक लिपटे मान पर लागू करता है। महत्वपूर्ण रूप से, `ap` चलने से पहले दोनों arguments पहले से गणना हो चुके हैं, इसलिए `ap` दोनों को जाँच सकता है। दो विफलताएँ देखने वाला एक सत्यापन `ap` दोनों रख सकता है।

इनसे आप सुविधाजनक रूप निकालते हैं। `map2(fa, fb, f)` दो मान संयोजित करता है; एक “record संयोजित करें” सहायक (अक्सर `sequenceS`, `zipOrAccumulate`, या `mapN` कहा जाता है) लिपटे fields के एक object को एक लिपटे object में बदलता है। `Promise.all` promises के लिए यह सहायक है।

नियम (identity, संयोजन, homomorphism, interchange) एक व्यावहारिक वादे तक सिमटते हैं: `of` कोई प्रभाव नहीं जोड़ता, और संयोजन associative है, इसलिए आपके fields का समूहन परिणाम नहीं बदलता।

प्रतिभागी हैं:

- **applicative type** `F<A>`, उदाहरण के लिए `Validation<A>` या `Promise<A>`।
- **`of`**, जो एक सादे मान को उठाता है।
- **`ap`** या **`map2`**, जो स्वतंत्र लिपटे मानों को संयोजित करता है।
- **संयोजक फ़ंक्शन**, अक्सर एक सादा constructor, जो खोले गए हिस्सों से परिणाम बनाता है।
- **एक त्रुटि semigroup** (सत्यापन के लिए), जो बताता है कि दो विफलताएँ कैसे मिलती हैं।

एक monad से मुख्य अंतर यह है कि गणना की संरचना किसी भी मान के ज्ञात होने से पहले तय होती है। वह एक सीमा है (कोई चरण एक पहले के परिणाम पर निर्भर नहीं हो सकता) और हर लाभ का स्रोत भी: त्रुटि संचय, समानांतरता, और एक गणना क्या करेगी उसका स्थिर विश्लेषण।

## संरचना

```mermaid
flowchart LR
    E["parseEmail(raw)"] --> C{"combine"}
    N["parseCompanyName(raw)"] --> C
    T["parseTaxId(raw)"] --> C
    S["parseSeats(raw)"] --> C
    C -- "all valid" --> OK["Validation of Signup: valid"]
    C -- "any invalid" --> ERR["Validation of Signup: every error, merged"]
```

हर parser अपने इनपुट पर चलता है और एक लिपटा परिणाम उत्पन्न करता है। कोई तीर एक parser को दूसरे से नहीं जोड़ता। संयोजन चरण चारों परिणाम एक साथ प्राप्त करता है; अगर हर एक सफल हुआ तो यह constructor को चार मानों पर लागू करता है, और अगर कोई विफल हुआ तो यह सभी विफलताओं को मिलाता है। इसकी तुलना एक monadic श्रृंखला से करें, जो boxes की एक अकेली पंक्ति होगी जहाँ हर box पिछले की प्रतीक्षा करता है।

## उदाहरण

त्रुटियाँ संचित करने वाले एक applicative `ap` के साथ एक `Validation` type:

```typescript
interface FieldError {
  field: string;
  message: string;
}

type Validation<A> =
  | { readonly ok: true; readonly value: A }
  | { readonly ok: false; readonly errors: readonly FieldError[] };

const valid = <A>(value: A): Validation<A> => ({ ok: true, value });
const invalid = (field: string, message: string): Validation<never> => ({
  ok: false,
  errors: [{ field, message }],
});

const map = <A, B>(va: Validation<A>, f: (a: A) => B): Validation<B> =>
  va.ok ? valid(f(va.value)) : va;

// Both arguments are already evaluated, so ap can keep both sets of errors.
const ap = <A, B>(vf: Validation<(a: A) => B>, va: Validation<A>): Validation<B> => {
  if (vf.ok && va.ok) return valid(vf.value(va.value));
  return { ok: false, errors: [...(vf.ok ? [] : vf.errors), ...(va.ok ? [] : va.errors)] };
};
```

`ap` primitive है, लेकिन application कोड शायद ही इसे सीधे कॉल करता है। उसी विचार पर बना एक record combinator कहीं अधिक अनुकूल है:

```typescript
type Validated<R> = { [K in keyof R]: Validation<R[K]> };

function combine<R extends object>(fields: Validated<R>): Validation<R> {
  const errors: FieldError[] = [];
  const out: Partial<R> = {};
  for (const key of Object.keys(fields) as (keyof R)[]) {
    const field = fields[key];
    if (field.ok) out[key] = field.value;
    else errors.push(...field.errors);
  }
  return errors.length > 0 ? { ok: false, errors } : valid(out as R);
}
```

अब field parsers। हर एक छोटा, स्वतंत्र, और अकेले परीक्षण योग्य है, [पार्स करें, वैलिडेट नहीं](../पार्स-करें-वैलिडेट-नहीं/) की भावना में:

```typescript
interface Signup {
  email: string;
  companyName: string;
  taxId: string;
  seats: number;
}

const parseEmail = (raw: string): Validation<string> => {
  const email = raw.trim().toLowerCase();
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? valid(email) : invalid("email", "Enter a valid email address");
};

const parseCompanyName = (raw: string): Validation<string> => {
  const name = raw.trim();
  return name.length >= 2 && name.length <= 120 ? valid(name) : invalid("companyName", "Company name must be 2 to 120 characters");
};

const parseTaxId = (raw: string): Validation<string> => {
  const id = raw.replace(/[\s-]/g, "").toUpperCase();
  return /^[A-Z0-9]{8,15}$/.test(id) ? valid(id) : invalid("taxId", "Tax ID must be 8 to 15 letters or digits");
};

const parseSeats = (raw: string): Validation<number> => {
  const seats = Number(raw);
  return Number.isInteger(seats) && seats >= 1 && seats <= 500
    ? valid(seats)
    : invalid("seats", "Seats must be a whole number from 1 to 500");
};

function parseSignup(form: Record<string, string | undefined>): Validation<Signup> {
  return combine<Signup>({
    email: parseEmail(form.email ?? ""),
    companyName: parseCompanyName(form.companyName ?? ""),
    taxId: parseTaxId(form.taxId ?? ""),
    seats: parseSeats(form.seats ?? ""),
  });
}

const result = parseSignup({ email: "ana@", companyName: "Northwind Traders", taxId: "DE 123456789", seats: "0" });
// { ok: false, errors: [
//   { field: "email", message: "Enter a valid email address" },
//   { field: "seats", message: "Seats must be a whole number from 1 to 500" } ] }
```

ग्राहक दोनों समस्याएँ एक साथ देखता है। तुलना के लिए, यहाँ `ap` और एक curried constructor के साथ वही संयोजन है, जो यह है कि पैटर्न `<*>` ऑपरेटर वाली भाषाओं में कैसा दिखता है:

```typescript
const makeSignup = (email: string) => (companyName: string) => (taxId: string) => (seats: number): Signup =>
  ({ email, companyName, taxId, seats });

const viaAp = ap(ap(ap(map(parseEmail("ana@northwind.example"), makeSignup), parseCompanyName("Northwind")), parseTaxId("DE123456789")), parseSeats("25"));
```

promises का वही आकार है। `Promise.all` async मानों के लिए record combinator है: हर request तुरंत शुरू होता है, और constructor एक बार चलता है जब सभी आ जाएँ।

```typescript
interface CheckoutPage {
  cart: { lines: number };
  profile: { name: string };
  shippingOptions: string[];
}

declare function fetchCart(id: string): Promise<CheckoutPage["cart"]>;
declare function fetchProfile(id: string): Promise<CheckoutPage["profile"]>;
declare function fetchShippingOptions(country: string): Promise<string[]>;

async function loadCheckout(cartId: string, customerId: string, country: string): Promise<CheckoutPage> {
  const [cart, profile, shippingOptions] = await Promise.all([
    fetchCart(cartId),
    fetchProfile(customerId),
    fetchShippingOptions(country),
  ]);
  return { cart, profile, shippingOptions };
}
```

## कब उपयोग करें

- आप कई स्वतंत्र fields या दस्तावेज़ मान्य करते हैं और हर त्रुटि एक साथ रिपोर्ट करना चाहते हैं (forms, CSV imports, कॉन्फ़िगरेशन files, API request bodies)।
- आपको कई स्वतंत्र async मान चाहिए और उन्हें एक के बाद एक के बजाय समवर्ती रूप से लाना चाहते हैं।
- आप ऐसे हिस्सों से एक मान बनाना चाहते हैं जिनमें से हर एक अनुपस्थित हो सकता है, और परिणाम केवल तब उपस्थित होना चाहिए जब हर हिस्सा हो।
- आप एक ऐसी गणना चाहते हैं जिसका आकार पहले से ज्ञात हो ताकि एक library उसका विश्लेषण, batch, या उसके लिए सहायता print कर सके, जैसा command-line parsers और data loaders करते हैं।
- आपके पास पहले से एक [फ़ंक्टर](../फ़ंक्टर/) है और आपको उसके दो या अधिक मान संयोजित करने हैं, केवल एक को रूपांतरित नहीं।

## कब उपयोग न करें

- एक बाद के चरण को एक पहले के चरण का मान चाहिए: ग्राहक खोजें, फिर एक कर नियम चुनने के लिए ग्राहक का क्षेत्र उपयोग करें। वह क्रमबद्धता है; [मोनाड](../मोनाड/) (`flatMap`) या [रेलवे-ओरिएंटेड प्रोग्रामिंग](../रेलवे-ओरिएंटेड-प्रोग्रामिंग/) उपयोग करें।
- जल्दी विफल होना वांछित व्यवहार है, उदाहरण के लिए जब पहली त्रुटि शेष जाँचों को महँगा या अर्थहीन बनाती है (एक ग़ायब auth token का मतलब है payload मान्य करने का कोई मतलब नहीं)।
- “स्वतंत्र” async कॉल एक rate limit या एक connection pool साझा करते हैं जो उन्हें एक साथ नहीं ले सकता। `Promise.all` उन्हें एक साथ चलाएगा; आपको इसके बजाय एक समवर्तिता सीमा की ज़रूरत हो सकती है।
- केवल एक लिपटा मान है। एक सादा [फ़ंक्टर](../फ़ंक्टर/) `map` पर्याप्त है।
- त्रुटि type को सार्थक रूप से मिलाया नहीं जा सकता। संचय को दो विफलताओं को संयोजित करने का एक समझदार तरीक़ा चाहिए।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| पहली पर रुकने के बजाय एक pass में हर त्रुटि एकत्र करता है | पहले के परिणामों पर निर्भर चरण व्यक्त नहीं कर सकता |
| स्वतंत्र प्रभाव समवर्ती रूप से चल सकते हैं | curried `ap` शैली TypeScript में अपरिचित और पढ़ने में कठिन है |
| गणना का आकार स्थिर है, इसलिए उपकरण इसे जाँच, batch, या दस्तावेज़ित कर सकते हैं | त्रुटियाँ संयोजित करने का एक तरीक़ा चाहिए, जो डिज़ाइन काम जोड़ता है |
| parsers छोटे, स्वतंत्र, और पुनः उपयोग योग्य रहते हैं | संचयी और short-circuiting कोड मिलाना सीमाओं पर सावधानी लेता है |
| सादे constructors नए glue कोड के बिना लिपटे हिस्सों को संयोजित करते हैं | सत्यापन types में आमतौर पर एक नियमबद्ध `flatMap` नहीं होता जो उनके `ap` से सहमत हो |

केंद्रीय तनाव शक्ति बनाम अंतर्दृष्टि है। एक monad अधिक कर सकता है, क्योंकि हर चरण तय कर सकता है कि आगे क्या होता है। एक applicative कम कर सकता है, और ठीक यही कारण है कि वह अधिक वादा कर सकता है: हर हिस्सा चलता है, हर त्रुटि दृश्यमान है, हर स्वतंत्र request ओवरलैप कर सकता है। एक अच्छा नियम है फ़िट होने वाला सबसे कम शक्तिशाली abstraction उपयोग करना। जब हिस्से स्वतंत्र हों तो applicative की ओर बढ़ें, और ठीक उस बिंदु पर monad पर जाएँ जहाँ एक हिस्सा दूसरे पर निर्भर होना शुरू करता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **सत्यापन applicative है, monadic नहीं।** `ap` में त्रुटियाँ संचित करने वाले एक type का ऐसा `flatMap` नहीं हो सकता जो उससे सहमत हो, क्योंकि `flatMap` को रुकना होगा जब उसके पास आगे पास करने को कोई मान न हो। libraries इसे `Validation` और `Result` को अलग types के रूप में रखकर, या `Result` पर एक अलग संचयी combinator देकर संभालती हैं।
- **एक गैर-ख़ाली त्रुटि सूची उपयोग करें।** विफलताओं को एक गैर-ख़ाली array के रूप में type करना “शून्य त्रुटियों के साथ अमान्य” को अप्रदर्शनीय बनाता है। Cats इसे `ValidatedNel` कहता है।
- **शैलियों को जान-बूझकर मिलाएँ।** हर field को applicatively parse करें, फिर संयुक्त मान पर monadically cross-field नियम (password पुष्टि मेल खाती है, समाप्ति तारीख़ प्रारंभ तारीख़ के बाद) चलाएँ।
- **`Promise.all` पहले rejection पर जल्दी विफल होता है।** यह promises के लिए applicative है, लेकिन यह त्रुटियाँ संचित नहीं करता; अगर आपको हर विफलता चाहिए तो `Promise.allSettled` उपयोग करें और परिणामों को fold करें।
- **हर monad आपको मुफ़्त में एक applicative देता है**, लेकिन वह निकाला गया `ap` प्रभावों को क्रमबद्ध करता है और पहली विफलता पर रुकता है। त्रुटि संचय और समानांतरता एक जान-बूझकर अलग `ap` से आते हैं।
- **स्वतंत्रता टेस्ट करें।** एक उपयोगी टेस्ट हर field को एक अमान्य मान देता है और assert करता है कि त्रुटि सूची में प्रति field एक प्रविष्टि है।

## ज्ञात उपयोग

- हैस्केल का `base` में `Applicative` type class, साथ में `ApplicativeDo` भाषा विस्तार, जो चरण स्वतंत्र होने पर do-notation को applicative ऑपरेशनों में compile होने देता है।
- ऑप्टपार्स-एप्लिकेटिव, एक Haskell command-line parser जिसकी applicative संरचना उसे कुछ भी parse करने से पहले सहायता पाठ उत्पन्न करने देती है।
- कैट्स `Validated` और `ValidatedNel` Scala में, और Arrow का `zipOrAccumulate` Kotlin में, त्रुटि-संचयी सत्यापन के लिए।
- एफ़पी-टीएस `sequenceS` और `sequenceT` एक संचयी सत्यापन instance के साथ।
- फ़ेसबुक की Haxl library, जो data fetches की applicative संरचना का उपयोग उन्हें batch और समानांतर करने के लिए करती है।
- जावास्क्रिप्ट का `Promise.all`।

## संबंधित पैटर्न

- [फ़ंक्टर](../फ़ंक्टर/): नींव; एक applicative एक फ़ंक्टर है जो कई मानों को संयोजित भी कर सकता है।
- [मोनाड](../मोनाड/): अधिक शक्तिशाली क्रमबद्धता जहाँ हर चरण पिछले पर निर्भर हो सकता है, short-circuiting और क्रमिक निष्पादन की क़ीमत पर।
- [मोनॉइड](../मोनॉइड/): सत्यापन द्वारा त्रुटियाँ संचित करते समय उन्हें मिलाने के लिए उपयोग किया जाने वाला बीजगणित।
- [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/): सत्यापन का short-circuiting, monadic चचेरा भाई।
- [ऑप्शन टाइप](../ऑप्शन-टाइप/): कई optionals को applicatively संयोजित करना केवल तब एक मान देता है जब सभी उपस्थित हों।
- [पार्स करें, वैलिडेट नहीं](../पार्स-करें-वैलिडेट-नहीं/): वह डिज़ाइन रुख़ जो हर field parser को एक typed, स्वतंत्र इकाई में बदलता है।
- [रेलवे-ओरिएंटेड प्रोग्रामिंग](../रेलवे-ओरिएंटेड-प्रोग्रामिंग/): क्रमिक, जल्दी-विफल शैली जो applicative सत्यापन की पूरक है।
- [फ़्यूचर और प्रॉमिस](../फ़्यूचर-और-प्रॉमिस/): `Promise.all` futures के लिए applicative combinator है।

## संदर्भ और आगे पढ़ने के लिए

- Conor McBride और Ross Paterson, “Applicative programming with effects”, *Journal of Functional Programming*, 18(1), Cambridge University Press, 2008। वह शोध-पत्र जिसने abstraction पेश किया।
- Brent Yorgey, “The Typeclassopedia”, *The Monad.Reader*, अंक 13, 2009। <https://wiki.haskell.org/Typeclassopedia>
- Simon Marlow, Louis Brandy, Jonathan Coens, और Jon Purdy, “There is no fork: an abstraction for efficient, concurrent, and concise data access”, *Proceedings of ICFP 2014*, ACM, 2014। Haxl शोध-पत्र।
- Andrey Mokhov, Neil Mitchell, और Simon Peyton Jones, “Build systems à la carte”, *Proceedings of the ACM on Programming Languages*, 2(ICFP), 2018। applicative (स्थिर) और monadic (गतिशील) निर्भरताओं की तुलना करता है।
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018। <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Haskell `base` library दस्तावेज़ीकरण, “Control.Applicative”। <https://hackage.haskell.org/package/base/docs/Control-Applicative.html>
- Typelevel Cats दस्तावेज़ीकरण, “Validated”। <https://typelevel.org/cats/datatypes/validated.html>
- MDN Web Docs, “Promise.all()”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/all>
- Wikipedia, “Applicative functor”। <https://en.wikipedia.org/wiki/Applicative_functor>
