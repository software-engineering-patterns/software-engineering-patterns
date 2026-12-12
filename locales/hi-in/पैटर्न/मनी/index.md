---
title: मनी
slug: मनी
category: enterprise-application
kind: pattern
summary: एक मौद्रिक राशि को एक value object के रूप में दर्शाएँ जो एक सटीक राशि को उसकी मुद्रा के साथ जोड़ता है और उसके अंकगणित, rounding, आवंटन, और formatting नियमों का मालिक है।
aliases:
  - मनी
  - धन
  - मौद्रिक राशि
  - Money
  - Monetary Amount
tags:
  - poeaa
  - value-object
  - finance
  - precision
related:
  - वैल्यू-ऑब्जेक्ट
  - अपरिवर्तनीय-ऑब्जेक्ट
  - प्रिमिटिव-ऑब्सेशन
  - एम्बेडेड-वैल्यू
  - प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें
  - ब्रांडेड-टाइप
  - मोनॉइड
---
# मनी

## सारांश

Money एक [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) है जो एक सटीक राशि को उसकी मुद्रा के साथ रखता है और जानता है कि स्वयं को कैसे जोड़ना, घटाना, गुणा करना, round करना, विभाजित करना, और format करना है। यह उन floating-point संख्याओं और ढीली मुद्रा strings की जगह लेता है जो अधिकांश धन बग पैदा करती हैं। अलग मुद्राओं में दो राशियाँ जुड़ने से इनकार करती हैं, एक विभाजन कभी एक सेंट नहीं खोता, और rounding जानबूझकर, एक जगह, एक नामित नियम के साथ होती है।

## अन्य नाम

मौद्रिक राशि (Monetary Amount), Java Money and Currency API (JSR 354) द्वारा उपयोग किया नाम।

## उद्देश्य

धन के साथ आम ग़लत काम करना असंभव बनाएँ (मुद्राओं को मिलाना, परिशुद्धता खोना, असंगत rounding, एक विभाजन में पैसे गिराना), मौद्रिक राशियों को सही ऑपरेशन वाला उनका अपना अपरिवर्तनीय टाइप देकर।

## समस्या

एक ऑनलाइन स्टोर की कल्पना करें जो संयुक्त राज्य, यूरो क्षेत्र, और जापान में बेचता है। क़ीमतें `number` फ़ील्ड हैं, और मुद्रा ऑर्डर पर एक अलग `currency` फ़ील्ड में रहती है, जब किसी ने उसे सेट करना याद रखा।

ये बग एक वर्ष के भीतर production तक पहुँचते हैं:

- **Floating-point बहाव।** JavaScript में, `0.1 + 0.2` `0.30000000000000004` है। अधिकांश दशमलव भिन्न binary [floating-point अंकगणित](https://en.wikipedia.org/wiki/Floating-point_arithmetic) में ठीक संग्रहीत नहीं किए जा सकते, इसलिए कई पंक्तियों पर गणित किए योग कभी-कभी भुगतान प्रदाता से एक सेंट से असहमत होते हैं, और मिलान ऑर्डर को फ़्लैग करता है।
- **मिश्रित मुद्राएँ।** एक कार्ट जिसमें यूरो में ख़रीदा एक गिफ़्ट कार्ड और डॉलर में क़ीमत वाले आइटम हैं, दोनों संख्याओं को जोड़ता है। ग्राहक से 50 डॉलर और 20 यूरो के लिए 70 “डॉलर” लिए जाते हैं।
- **ग़लत लघु इकाइयाँ।** कोड मानता है कि हर मुद्रा में सेंट हैं। जापानी येन की कोई लघु इकाई नहीं, इसलिए ¥1,500 भुगतान प्रदाता को 150,000 के रूप में भेजा जाता है, और कुवैती दीनार के तीन दशमलव स्थान हैं, इसलिए उसकी क़ीमतें बहुत जल्दी round होती हैं।
- **खोए पैसे।** एक $100.00 प्रचार तीन ऑर्डर पंक्तियों में समान रूप से विभाजित होता है: हर एक को $33.33 मिलता है, और $0.01 लेखा से ग़ायब हो जाता है।
- **असंगत rounding।** कर कार्ट में half-up, इनवॉइस में half-even, और refund सर्विस में truncate होकर round होता है, इसलिए एक ही ऑर्डर के तीन योग हैं।

हर समाधान स्थानीय है और बग लौटते रहते हैं, क्योंकि संख्या टाइप को कोई अंदाज़ा नहीं कि वह धन है। यह अपने सबसे महँगे रूप में [प्रिमिटिव ऑब्सेशन](../प्रिमिटिव-ऑब्सेशन/) है।

## संदर्भ और प्रभावी कारक

- **धन सटीक होना चाहिए।** लेखा और भुगतान सिस्टम सबसे छोटी मुद्रा इकाई तक मिलान करते हैं, और लेखा परीक्षक एक लापता सेंट देख लेते हैं।
- **हर राशि की एक मुद्रा है।** बिना मुद्रा की एक राशि अर्थहीन है, और अलग मुद्राओं में राशियाँ एक स्पष्ट विनिमय दर के बिना जोड़ी नहीं जा सकतीं।
- **मुद्राएँ परिशुद्धता में भिन्न हैं।** [ISO 4217](https://en.wikipedia.org/wiki/ISO_4217) हर मुद्रा को लघु-इकाई अंकों की एक संख्या सौंपता है: US डॉलर और यूरो के लिए दो, येन के लिए शून्य, कुवैती दीनार के लिए तीन।
- **कुछ ऑपरेशन को round करना होगा।** 15% छूट या एक कर दर लागू करना एक सेंट के भिन्न पैदा करता है, और rounding नियम एक बिज़नेस या नियामक निर्णय है।
- **विभाजनों का योग मिलना चाहिए।** एक राशि को पंक्तियों, किस्तों, या पक्षों में आवंटित करना कुल को ठीक संरक्षित करना चाहिए।
- **डेवलपर संख्याओं की ओर हाथ बढ़ाते हैं।** सादी संख्याएँ सुविधाजनक और हर जगह सपोर्टेड हैं: JSON, डेटाबेस, charts।

## समाधान

दो फ़ील्ड वाला एक अपरिवर्तनीय `Money` टाइप बनाएँ: एक सटीक राशि और एक मुद्रा। इसे वे ऑपरेशन दें जिनकी डोमेन को ज़रूरत है और हर एक को सही बनाएँ:

- **सटीक प्रतिनिधित्व।** राशि को लघु इकाइयों (सेंट, पेंस, येन) की एक integer गिनती के रूप में या एक मनमानी-परिशुद्धता दशमलव के रूप में संग्रहीत करें। कभी एक binary floating-point संख्या के रूप में नहीं।
- **मुद्रा-सुरक्षित अंकगणित।** जोड़, घटाव, और तुलना जाँचते हैं कि दोनों operands एक मुद्रा साझा करते हैं और नहीं करते तो throw करते हैं।
- **स्पष्ट rounding।** एक गुणक (एक कर दर, एक छूट, एक विनिमय दर) से गुणा एक [rounding](https://en.wikipedia.org/wiki/Rounding) मोड लेता है, “round half to even” (banker's rounding) जैसे एक समझदार डिफ़ॉल्ट के साथ।
- **आवंटन।** अनुपातों से विभाजन बची लघु इकाइयों को वितरित करता है ताकि हिस्सों का योग हमेशा पूर्ण के बराबर हो।
- **किनारे पर formatting।** locale-जागरूक प्रदर्शन एक मेथड है, संग्रहीत राशि से अलग।

Fowler *Patterns of Enterprise Application Architecture* (PoEAA) में Money को आधार पैटर्न में से एक के रूप में प्रस्तुत करते हैं, और उनका विवेचन वही बिंदु रेखांकित करता है: मुद्रा को राशि के साथ रखें, rounding के बारे में सावधान रहें, और एक आवंटन मेथड दें जो पैसे न खोए। Money एक value object का सबसे व्यापक रूप से उपयोग किया उदाहरण है, इसलिए उस प्रविष्टि में सब कुछ (अपरिवर्तनीयता, मान समानता, निर्माण पर सत्यापन) यहाँ भी लागू होता है।

प्रतिभागी हैं:

- **Money**: राशि, मुद्रा, और ऑपरेशन वाला अपरिवर्तनीय मान।
- **Currency**: ISO 4217 कोड और उसके लघु-इकाई अंक।
- **Rounding मोड**: भिन्न पैदा कर सकने वाले ऑपरेशन को पास किया एक नामित नियम।
- **विनिमय दर स्रोत** (वैकल्पिक): एक बाहरी सर्विस जो मुद्राओं के बीच स्पष्ट रूप से बदलती है; Money स्वयं कभी अंतर्निहित रूप से नहीं बदलता।

## संरचना

```mermaid
classDiagram
    class Money {
        <<value object>>
        +minor: bigint
        +currency: Currency
        +of(amount, currency)$ Money
        +plus(other) Money
        +minus(other) Money
        +times(factor, rounding) Money
        +allocate(ratios) Money[]
        +equals(other) boolean
        +format(locale) string
    }
    class Currency {
        <<ISO 4217 code>>
        minor unit digits
    }
    class RoundingMode {
        <<enumeration>>
        half-even
        half-up
        floor
        ceiling
    }
    Money --> Currency
    Money ..> RoundingMode : uses when multiplying
```

एक `Money` मान लघु इकाइयों की एक `bigint` गिनती को एक `Currency` के साथ जोड़ता है। दो मानों को मिलाने वाले ऑपरेशन पहले मुद्राएँ जाँचते हैं। एक लघु इकाई के भिन्न पैदा कर सकने वाले ऑपरेशन एक `RoundingMode` लेते हैं। आवंटन और formatting मान पर मेथड हैं, इसलिए कॉलर कभी कच्चे integer को नहीं छूते।

## उदाहरण

यह कार्यान्वयन लघु इकाइयों को एक `bigint` में संग्रहीत करता है, इसलिए यह किसी भी राशि के लिए सटीक है, और दशमलव गुणकों को strings के रूप में स्वीकार करता है ताकि `"0.0825"` कभी एक असटीक binary भिन्न में न बदले।

```typescript
const MINOR_DIGITS = { USD: 2, EUR: 2, GBP: 2, JPY: 0, KWD: 3 } as const;
export type Currency = keyof typeof MINOR_DIGITS;
export type RoundingMode = "half-even" | "half-up" | "floor" | "ceiling";

export class CurrencyMismatchError extends Error {
  constructor(a: Currency, b: Currency) {
    super(`Cannot combine ${a} with ${b}`);
    this.name = "CurrencyMismatchError";
  }
}

// Parse a decimal string such as "0.0825" into an exact ratio [numerator, denominator].
function toRatio(value: string): [bigint, bigint] {
  const match = /^(-)?(\d+)(?:\.(\d+))?$/.exec(value.trim());
  if (!match) throw new RangeError(`Not a decimal number: "${value}"`);
  const [, minus, whole = "0", fraction = ""] = match;
  const numerator = BigInt(whole + fraction) * (minus ? -1n : 1n);
  return [numerator, 10n ** BigInt(fraction.length)];
}

// Integer division with an explicit rounding rule. "half-up" rounds ties away from zero.
function divide(n: bigint, d: bigint, mode: RoundingMode): bigint {
  if (d < 0n) [n, d] = [-n, -d];
  const q = n / d; // truncates toward zero
  const r = n % d;
  if (r === 0n) return q;
  const sign = n < 0n ? -1n : 1n;
  const twiceRemainder = (r < 0n ? -r : r) * 2n;
  switch (mode) {
    case "floor": return sign < 0n ? q - 1n : q;
    case "ceiling": return sign > 0n ? q + 1n : q;
    case "half-up": return twiceRemainder >= d ? q + sign : q;
    case "half-even":
      if (twiceRemainder !== d) return twiceRemainder > d ? q + sign : q;
      return q % 2n === 0n ? q : q + sign;
  }
}

export class Money {
  private constructor(readonly minor: bigint, readonly currency: Currency) {
    Object.freeze(this);
  }

  static of(amount: string, currency: Currency): Money {
    const [n, d] = toRatio(amount);
    const scaled = n * 10n ** BigInt(MINOR_DIGITS[currency]);
    if (scaled % d !== 0n) throw new RangeError(`${amount} is more precise than ${currency} allows`);
    return new Money(scaled / d, currency);
  }

  static ofMinor(minor: bigint, currency: Currency): Money {
    return new Money(minor, currency);
  }

  static zero(currency: Currency): Money {
    return new Money(0n, currency);
  }

  plus(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.minor + other.minor, this.currency);
  }

  minus(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.minor - other.minor, this.currency);
  }

  times(factor: string, rounding: RoundingMode = "half-even"): Money {
    const [n, d] = toRatio(factor);
    return new Money(divide(this.minor * n, d, rounding), this.currency);
  }

  // Split by integer ratios; leftover minor units go to the first parts, so the sum is exact.
  allocate(ratios: readonly number[]): Money[] {
    if (ratios.length === 0 || ratios.some((r) => !Number.isInteger(r) || r < 0)) {
      throw new RangeError("Ratios must be non-negative integers");
    }
    const total = ratios.reduce((sum, r) => sum + BigInt(r), 0n);
    if (total === 0n) throw new RangeError("Ratios must not all be zero");

    const parts = ratios.map((r) => (this.minor * BigInt(r)) / total);
    let remainder = this.minor - parts.reduce((sum, p) => sum + p, 0n);
    const step = remainder < 0n ? -1n : 1n;
    for (let i = 0; remainder !== 0n; i = (i + 1) % parts.length) {
      if (ratios[i] === 0) continue;
      parts[i] = (parts[i] ?? 0n) + step;
      remainder -= step;
    }
    return parts.map((p) => new Money(p, this.currency));
  }

  equals(other: Money): boolean {
    return this.currency === other.currency && this.minor === other.minor;
  }

  compareTo(other: Money): -1 | 0 | 1 {
    this.assertSameCurrency(other);
    return this.minor < other.minor ? -1 : this.minor > other.minor ? 1 : 0;
  }

  get isNegative(): boolean { return this.minor < 0n; }

  toDecimal(): string {
    const digits = MINOR_DIGITS[this.currency];
    const abs = (this.minor < 0n ? -this.minor : this.minor).toString().padStart(digits + 1, "0");
    const whole = digits ? abs.slice(0, -digits) : abs;
    const fraction = digits ? "." + abs.slice(-digits) : "";
    return (this.minor < 0n ? "-" : "") + whole + fraction;
  }

  // Display only: Number() is exact enough for formatting realistic amounts, never for arithmetic.
  format(locale = "en-US"): string {
    const digits = MINOR_DIGITS[this.currency];
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: this.currency,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(Number(this.toDecimal()));
  }

  toString(): string { return `${this.toDecimal()} ${this.currency}`; }
  toJSON(): { amount: string; currency: Currency } { return { amount: this.toDecimal(), currency: this.currency }; }

  private assertSameCurrency(other: Money): void {
    if (other.currency !== this.currency) throw new CurrencyMismatchError(this.currency, other.currency);
  }
}
```

अब इस प्रविष्टि की शुरुआत की समस्याएँ, एक-एक करके:

```typescript
// Exact sums: no floating-point drift.
const lines = [Money.of("0.10", "USD"), Money.of("0.20", "USD")];
const sum = lines.reduce((acc, m) => acc.plus(m), Money.zero("USD"));
console.log(sum.toString()); // "0.30 USD"

// Discounts and tax round once, by a named rule.
const subtotal = Money.of("19.99", "USD").times("3");       // 59.97 USD
const discount = subtotal.times("0.15");                      // 8.9955 -> 9.00 USD (half-even)
const taxed = subtotal.minus(discount).times("1.0825");       // 50.97 * 1.0825 = 55.175025 -> 55.18 USD
console.log(discount.toString(), taxed.format());             // "9.00 USD" "$55.18"

// Currencies with different minor units.
console.log(Money.of("1500", "JPY").minor);                   // 1500n, not 150000n
console.log(Money.of("12.345", "KWD").format("en-US"));       // "KWD 12.345"
// Money.of("12.345", "USD") throws: more precise than USD allows

// Splits never lose a cent.
const promo = Money.of("100.00", "USD").allocate([1, 1, 1]);
console.log(promo.map(String));                               // ["33.34 USD", "33.33 USD", "33.33 USD"]
const commission = Money.of("0.05", "USD").allocate([70, 30]);
console.log(commission.map(String));                          // ["0.04 USD", "0.01 USD"]

// Mixing currencies is an error, not a silent wrong total.
try {
  Money.of("50.00", "USD").plus(Money.of("20.00", "EUR"));
} catch (error) {
  console.log((error as Error).message);                      // "Cannot combine USD with EUR"
}
```

मुद्रा रूपांतरण जानबूझकर `Money` पर एक मेथड नहीं जो एक दर लाता है। यह एक अलग सर्विस है जो एक दर स्पष्ट रूप से लेती है, ताकि दर का स्रोत और टाइमस्टैम्प दर्ज किया जा सके:

```typescript
interface ExchangeRate { from: Currency; to: Currency; rate: string; asOf: Date }

// Lives in the same module as Money, so it can reuse toRatio and divide.
function convert(amount: Money, rate: ExchangeRate, rounding: RoundingMode = "half-even"): Money {
  if (amount.currency !== rate.from) throw new CurrencyMismatchError(amount.currency, rate.from);
  const [n, d] = toRatio(rate.rate);
  const digitsDelta = MINOR_DIGITS[rate.to] - MINOR_DIGITS[rate.from];
  const numerator = amount.minor * n * 10n ** BigInt(Math.max(digitsDelta, 0));
  const denominator = d * 10n ** BigInt(Math.max(-digitsDelta, 0));
  return Money.ofMinor(divide(numerator, denominator, rounding), rate.to); // one rounding step
}

const yen = convert(Money.of("25.00", "USD"), { from: "USD", to: "JPY", rate: "151.37", asOf: new Date() });
console.log(yen.toString()); // "3784 JPY" (25 * 151.37 = 3784.25, rounded)
```

## कब उपयोग करें

- आपका सिस्टम मौद्रिक राशियाँ संग्रहीत, गणित, या प्रदर्शित करता है: क़ीमतें, इनवॉइस, भुगतान, वेतन, बहीखाते, बजट।
- एक से अधिक मुद्रा में राशियाँ सिस्टम में कहीं भी दिख सकती हैं, भले ही शायद ही कभी।
- आप प्रतिशत, कर दरें, छूटें, या विनिमय दरें लागू करते हैं जो एक लघु इकाई के भिन्न पैदा करती हैं।
- आप राशियों को पंक्तियों, किस्तों, भागीदारों, या खातों में विभाजित करते हैं और कुल संरक्षित करना है।
- एक भुगतान प्रदाता, बैंक, या लेखा सिस्टम के साथ मिलान सेंट तक मेल खाना चाहिए।

## कब उपयोग न करें

- अपने नियमों वाली ग़ैर-मौद्रिक मात्राओं (वज़न, अवधियाँ, प्रतिशत) के लिए। हर एक के लिए एक समर्पित value object उपयोग करें, जैसे एक इकाई वाला एक मात्रा टाइप।
- उच्च-मात्रा संख्यात्मक विश्लेषण (जोखिम सिमुलेशन, मूल्य पूर्वानुमान) के लिए जहाँ अनुमानित floating-point परिणाम स्वीकार्य हैं और ऑब्जेक्ट आवंटित करना बहुत धीमा है। जब परिणाम ऐसी राशियाँ बनें जिन्हें कोई चुकाएगा तब Money में बदलें।
- मुद्रा की लघु इकाई से नीचे की भिन्नात्मक क़ीमतों के लिए, जैसे प्रति-इकाई cloud मूल्य निर्धारण या एक सेंट के दसवें हिस्से वाली ईंधन क़ीमतें। उनके लिए एक मनमानी-परिशुद्धता दशमलव “दर” टाइप उपयोग करें, और Money केवल तब बनाएँ जब आप एक देय राशि गणित करें।
- मुद्रा रूपांतरण छिपाने के एक तरीके के रूप में। अगर कोड को अलग मुद्राओं में राशियों की तुलना करनी है, तो उसे एक रूपांतरण सर्विस स्पष्ट रूप से कॉल करने दें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सटीक अंकगणित; कोई floating-point बहाव नहीं | हर अंकगणितीय ऑपरेशन एक नया ऑब्जेक्ट आवंटित करता है |
| मुद्रा बेमेल ग़लत योग पैदा करने के बजाय ज़ोर से विफल होते हैं | serialization, persistence, और API contracts को स्पष्ट मैपिंग चाहिए |
| rounding स्पष्ट, नामित, और सुसंगत है | डेवलपरों को सुविधा के लिए `number` में खोलना न सीखना होगा |
| आवंटन योग को ठीक संरक्षित करता है | मुद्रा metadata (लघु अंक) बनाए रखना और कभी-कभी अपडेट करना होगा |
| formatting और parsing लागू करने की एक जगह | `bigint` और दशमलव मान मौजूदा संख्यात्मक कोड और लाइब्रेरी के साथ स्वतंत्र रूप से नहीं मिलते |

केंद्रीय तनाव शुद्धता और सुविधा के बीच है। सादी संख्याएँ बिना घर्षण के हर जगह बहती हैं और चुपचाप विफल होती हैं, एक बार में एक सेंट। एक Money टाइप हर सीमा (JSON, डेटाबेस कॉलम, charting लाइब्रेरी) पर घर्षण जोड़ता है और बदले में बग के सबसे महँगे वर्गों को असंभव बनाता है। घर्षण सबसे कम तब है जब आप किनारों पर बदलते हैं, जैसे एक अनुरोध parse होता है और जैसे एक response लिखा जाता है, और बीच में हर जगह केवल Money उपयोग करते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **प्रतिनिधित्व चुनें।** integer लघु इकाइयाँ (जैसा उदाहरण में) सरल और तेज़ हैं; एक मनमानी-परिशुद्धता दशमलव (Java में `BigDecimal`, C# में `decimal`, Python में `decimal.Decimal`) मध्यवर्ती परिशुद्धता के लिए अधिक लचीला है। संग्रहण के लिए JavaScript `number` से बचें: यह केवल 2^53 − 1 तक के integers के लिए सटीक है, और अधिकांश दशमलव भिन्नों के लिए बिल्कुल नहीं।
- **दो कॉलम संग्रहीत करें।** एक राशि कॉलम (लघु इकाइयों का एक integer या एक `DECIMAL` टाइप) और एक मुद्रा कॉलम persist करें, [एम्बेडेड वैल्यू](../एम्बेडेड-वैल्यू/) से मैप किए। धन को कभी एक binary floating-point कॉलम में संग्रहीत न करें।
- **तार पर strings भेजें।** JSON में राशियों को दशमलव strings या integer लघु इकाइयों के रूप में एक स्पष्ट मुद्रा कोड के साथ दर्शाएँ, और प्रलेखित करें कि कौन सा। कई भुगतान APIs integer लघु इकाइयाँ उपयोग करती हैं; शून्य-दशमलव मुद्राओं के लिए हर प्रदाता के नियम जाँचें।
- **rounding पर बिज़नेस के साथ निर्णय लें।** कर प्राधिकरण और लेखा नीतियाँ rounding नियम निर्दिष्ट करती हैं, कभी प्रति पंक्ति और कभी प्रति इनवॉइस। मोड को एक parameter बनाएँ, एक छिपा constant नहीं।
- **देर से round करें।** मध्यवर्ती परिणामों को बिना round रखें (या एक उच्च-परिशुद्धता टाइप उपयोग करें) और उस बिंदु पर एक बार round करें जहाँ राशि देय बनती है, ताकि बार-बार rounding चक्रवृद्धि न हो।
- **आवंटन क्रम मायने रखता है।** उदाहरण बची इकाइयाँ पहले हिस्सों को देता है। अगर कई रन में निष्पक्षता मायने रखती है, तो शुरुआती स्थिति घुमाएँ या बचे हुए सबसे बड़े अनुपातों को दें।
- **मुद्रा metadata को डेटा मानें।** लघु-इकाई अंक ISO 4217 से आते हैं और कभी-कभी बदलते हैं; उन्हें constants बिखेरने के बजाय एक बनाए रखे स्रोत से लोड करें।
- **तार फ़ॉर्मेट के लिए branded types पर विचार करें।** `MinorUnits` जैसा एक [ब्रांडेड टाइप](../ब्रांडेड-टाइप/) कच्चे integers को Money बनने से पहले सीमाओं पर मिलने से रोक सकता है।
- **जोड़ के तहत Money प्रति मुद्रा एक monoid है।** शून्य identity है और जोड़ साहचर्य है, जो संग्रहों का योग और समानांतर समेकन सुरक्षित बनाता है। [मोनॉइड](../मोनॉइड/) देखें।

## ज्ञात उपयोग

- Java Money and Currency API, JSR 354, `MonetaryAmount` और `CurrencyUnit` परिभाषित करती है; Moneta इसका संदर्भ कार्यान्वयन है।
- Joda-Money Java के लिए अपरिवर्तनीय `Money` और `BigMoney` क्लास देता है।
- Dinero.js अपरिवर्तनीय money ऑब्जेक्ट बनाने, गणित करने, और format करने के लिए एक JavaScript और TypeScript लाइब्रेरी है।
- Ruby का Money gem, Rails एप्लिकेशन में व्यापक रूप से उपयोग होता है, लघु इकाइयों में एक integer राशि को एक मुद्रा के साथ जोड़ता है और आवंटन सपोर्ट करता है।
- Stripe जैसी भुगतान APIs राशियों को मुद्रा की सबसे छोटी इकाई में integers के रूप में लेती हैं और शून्य-दशमलव मुद्राओं को अलग से प्रलेखित करती हैं, जो एक सिस्टम सीमा पर Money प्रतिनिधित्व है।

## संबंधित पैटर्न

- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): Money मानक value object है; अपरिवर्तनीयता, मान समानता, और सत्यापन सभी वहीं से आते हैं।
- [अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/): Money मान कभी संशोधित नहीं होते, जो उन्हें साझा और कैश करने के लिए सुरक्षित बनाता है।
- [प्रिमिटिव ऑब्सेशन](../प्रिमिटिव-ऑब्सेशन/): वह गंध जिसे Money ठीक करता है, आमतौर पर उसके सबसे महँगे रूप में।
- [प्रिमिटिव को ऑब्जेक्ट से बदलें](../प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें/): वह refactoring जो संख्याओं की जगह Money लाती है।
- [एम्बेडेड वैल्यू](../एम्बेडेड-वैल्यू/): राशि और मुद्रा को स्वामी पंक्ति के कॉलम के रूप में संग्रहीत करता है।
- [ब्रांडेड टाइप](../ब्रांडेड-टाइप/): सीमाओं पर कच्ची राशियों के लिए एक हल्का, केवल-compile-time रक्षक।
- [मोनॉइड](../मोनॉइड/): वह बीजगणितीय संरचना जो समान-मुद्रा जोड़ बनाता है, समेकन के लिए उपयोगी।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। मूल कैटलॉग प्रविष्टि, “Money”, आवंटन सहित। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Money”, martinfowler.com पर कैटलॉग सारांश। <https://martinfowler.com/eaaCatalog/money.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। value objects, जिनका Money मानक उदाहरण है।
- Kent Beck, *Test-Driven Development: By Example*, Addison-Wesley, 2002। भाग I एक बहु-मुद्रा Money क्लास को टेस्ट दर टेस्ट विकसित करता है।
- JSR 354, “Money and Currency API”, Java Community Process। <https://jcp.org/en/jsr/detail?id=354>
- Joda-Money प्रोजेक्ट दस्तावेज़ीकरण। <https://www.joda.org/joda-money/>
- Python दस्तावेज़ीकरण, “decimal: Decimal fixed-point and floating-point arithmetic”। <https://docs.python.org/3/library/decimal.html>
- Stripe दस्तावेज़ीकरण, “Supported currencies”, शून्य-दशमलव मुद्राओं सहित। <https://docs.stripe.com/currencies>
- MDN Web Docs, “Intl.NumberFormat”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat>
- Wikipedia, “ISO 4217”। <https://en.wikipedia.org/wiki/ISO_4217>
