---
title: फ़्लाईवेट
slug: फ़्लाईवेट
category: object-oriented-design
kind: pattern
summary: हर जगह एक जैसी रहने वाली स्टेट को एक अपरिवर्तनीय ऑब्जेक्ट के भीतर रखकर और अलग-अलग होने वाली स्टेट को बाहर से पास करके, उस एक ऑब्जेक्ट को कई उपयोगों में साझा करें।
aliases:
  - फ़्लाईवेट
  - Flyweight
tags:
  - gof
  - structural
  - performance
  - memory
related:
  - ऑब्जेक्ट-पूल
  - अपरिवर्तनीय-ऑब्जेक्ट
  - वैल्यू-ऑब्जेक्ट
  - सिंगलटन
  - कंपोज़िट
  - मेमोइज़ेशन
  - आइडेंटिटी-मैप
  - फ़ैक्टरी-मेथड
---
# फ़्लाईवेट

## सारांश

फ़्लाईवेट तब मेमोरी का उपयोग घटाता है जब किसी प्रोग्राम को बहुत बड़ी संख्या में समान ऑब्जेक्ट चाहिए। आप हर ऑब्जेक्ट की स्टेट को *आंतरिक* (intrinsic) स्टेट में बाँटते हैं, जो कई ऑब्जेक्ट में एक जैसी होती है और साझा की जा सकती है, और *बाहरी* (extrinsic) स्टेट में, जो हर उपयोग के लिए अनूठी होती है। एक साझा, अपरिवर्तनीय फ़्लाईवेट आंतरिक हिस्सा रखता है; कॉलर बाहरी हिस्सा रखता है और फ़्लाईवेट को कॉल करते समय उसे पास करता है। एक फ़ैक्टरी यह सुनिश्चित करती है कि हर विशिष्ट फ़्लाईवेट केवल एक बार बने।

## उद्देश्य

बड़ी संख्या में बारीक ऑब्जेक्ट को कुशलता से समर्थन देने के लिए साझाकरण का उपयोग करना। ऑब्जेक्ट बारीक हैं (सीटें, वर्ण, मैप टाइल, कण), संख्याएँ बड़ी हैं (दसियों हज़ार से लाखों तक), और साझाकरण सुरक्षित है क्योंकि साझा हिस्सा कभी नहीं बदलता।

## समस्या

आपकी टिकटिंग साइट 60,000 सीटों वाले एक स्टेडियम के लिए एक इंटरैक्टिव सीट मैप दिखाती है। पहले संस्करण ने हर सीट के लिए एक `Seat` ऑब्जेक्ट बनाया, जिसमें उसे बनाने और उसकी क़ीमत तय करने के लिए ज़रूरी सब कुछ था: सेक्शन का नाम, टियर का लेबल, क़ीमत, भरने का रंग, किनारे का रंग, आइकन पाथ, सुगम्यता सुविधाएँ, और रिफ़ंड नीति का टेक्स्ट, साथ ही उसकी अपनी पंक्ति, नंबर, स्थिति और स्टेटस।

डेस्कटॉप ब्राउज़र पर यह सुस्त था। मध्यम श्रेणी के फ़ोन पर बड़ी बिक्री के दौरान बहुत अधिक मेमोरी उपयोग करने के कारण टैब बंद कर दिया जाता था, ठीक तब जब सबसे ज़्यादा ज़रूरत थी। एक हीप स्नैपशॉट ने समस्या दिखाई: हर सीट उन स्ट्रिंग और ऐरे की अपनी कॉपी रखती थी जो हज़ारों सीटों के लिए एक जैसी थीं। सीट के केवल लगभग एक दर्जन विशिष्ट प्रकार हैं (क्लब, लोअर बाउल, अपर बाउल, सुगम्य, साथी, सीमित दृश्य), फिर भी पेज उनके विवरणों की 60,000 कॉपी रखता था। स्क्रॉल करते समय गार्बेज कलेक्शन के ठहराव मैप को अटकाते थे।

हर सीट का जो डेटा वास्तव में अलग है वह छोटा है: स्थिति, पंक्ति, नंबर, वह किस प्रकार की सीट है, और वह उपलब्ध है या नहीं। बाकी सब साझा है, लेकिन ऑब्जेक्ट मॉडल यह नहीं जानता।

## संदर्भ और प्रभावी कारक

- **ऑब्जेक्ट की संख्या बड़ी है।** दसियों हज़ार या अधिक इंस्टेंस, अक्सर एक साथ बनाए जाते हैं।
- **अधिकांश स्टेट दोहराई गई है।** हर ऑब्जेक्ट के बड़े हिस्से कई इंस्टेंस में एक जैसे होते हैं।
- **दोहराई गई स्टेट को अपरिवर्तनीय बनाया जा सकता है।** बदलने वाली साझा स्टेट हर उपयोगकर्ता तक बदलावों को लीक कर देगी।
- **अनूठी स्टेट कहीं और रह सकती है।** कॉलर अलग होने वाले हिस्से की गणना या भंडारण कर सकता है और उसे पास कर सकता है।
- **पहचान मायने नहीं रखती।** कोड इस पर निर्भर नहीं है कि हर सीट अपनी `===` पहचान वाला एक अलग ऑब्जेक्ट हो।
- **स्पष्टता की क़ीमत होती है।** स्टेट को बाँटना और हर कॉल में बाहरी डेटा पास करना कोड को हर चीज़ के लिए एक सादे ऑब्जेक्ट की तुलना में कम स्पष्ट बनाता है।

## समाधान

उस आंतरिक स्टेट को पहचानें जिसे कई ऑब्जेक्ट साझा करते हैं और उसे एक अपरिवर्तनीय फ़्लाईवेट क्लास में ले जाएँ। उस क्लास से बाहरी स्टेट हटा दें और फ़्लाईवेट के मेथड को उसके लिए पैरामीटर दें। सारे निर्माण को एक फ़्लाईवेट फ़ैक्टरी से होकर भेजें जो इंस्टेंस को उनकी आंतरिक कुंजी से कैश करती है, ताकि एक ही प्रकार को दो बार माँगने पर वही ऑब्जेक्ट लौटे। क्लाइंट बाहरी स्टेट को संक्षिप्त रूप से (अक्सर ऐरे में) फ़्लाईवेट के रेफ़रेंस या इंडेक्स के साथ संग्रहीत करते हैं।

प्रतिभागी हैं:

- **फ़्लाईवेट**: वह इंटरफ़ेस जिसके ऑपरेशन बाहरी स्टेट स्वीकार करते हैं, उदाहरण के लिए `SeatType.draw(surface, x, y, status)`।
- **कंक्रीट फ़्लाईवेट**: आंतरिक स्टेट रखने वाला एक अपरिवर्तनीय ऑब्जेक्ट, जैसे “Lower Bowl, सुगम्य” के लिए एक `SeatType`।
- **फ़्लाईवेट फ़ैक्टरी**: कुंजी द्वारा फ़्लाईवेट बनाती और कैश करती है, यहाँ `SeatTypeRegistry`। क्लाइंट कभी सीधे कंस्ट्रक्टर को कॉल नहीं करते।
- **क्लाइंट**: बाहरी स्टेट (पंक्ति, नंबर, स्थिति, स्टेटस) और फ़्लाईवेट रेफ़रेंस संग्रहीत करता है, और हर कॉल पर बाहरी स्टेट देता है। यहाँ, `SeatMap`।

चूँकि फ़्लाईवेट साझा होते हैं, इसलिए उन्हें [अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/) होना चाहिए। यही एक नियम है जिसे आप मोड़ नहीं सकते।

हर विशिष्ट वैल्यू की एक कॉपी रखने का यही विचार दूसरे नामों से भी दिखता है: स्ट्रिंग के लिए [स्ट्रिंग इंटर्निंग](https://en.wikipedia.org/wiki/String_interning) और फ़ंक्शनल भाषाओं में डेटा संरचनाओं के लिए [हैश कॉन्सिंग](https://en.wikipedia.org/wiki/Hash_consing)।

## संरचना

```mermaid
classDiagram
    class SeatMap {
        -xs: Float32Array
        -ys: Float32Array
        -typeIndex: Uint8Array
        -status: Uint8Array
        +render(surface)
        +quote(seatIds) number
    }
    class SeatTypeRegistry {
        -cache: Map~string, SeatType~
        +get(spec) SeatType
    }
    class SeatType {
        +tier: string
        +priceCents: number
        +fill: string
        +features: string[]
        +draw(surface, x, y, status)
        +label(section, row, seatNumber) string
    }
    SeatMap --> SeatTypeRegistry : asks for
    SeatTypeRegistry o--> "many" SeatType : caches
    SeatMap ..> SeatType : passes extrinsic state
```

`SeatMap` 60,000 सीटों को बाहरी स्टेट के समानांतर टाइप्ड ऐरे के रूप में रखता है, साथ ही कुछ गिने-चुने `SeatType` फ़्लाईवेट की एक छोटी टेबल। सीट *i* बनाने के लिए, वह इंडेक्स से फ़्लाईवेट खोजता है और उस सीट की स्थिति और स्टेटस के साथ `draw` को कॉल करता है। रजिस्ट्री गारंटी देती है कि समान विनिर्देश एक ही `SeatType` इंस्टेंस देते हैं।

## उदाहरण

फ़्लाईवेट केवल आंतरिक स्टेट रखता है और फ़्रीज़ किया गया है ताकि कुछ भी गलती से उसे बदल न सके:

```typescript
interface Surface {
  fillCircle(x: number, y: number, radius: number, color: string): void;
  strokeCircle(x: number, y: number, radius: number, color: string): void;
}

enum SeatStatus { Available = 0, Held = 1, Sold = 2 }

interface SeatTypeSpec {
  tier: "club" | "lower" | "upper";
  priceCents: number;
  accessible: boolean;
  restrictedView: boolean;
}

class SeatType {
  readonly fill: string;
  readonly features: readonly string[];

  constructor(readonly tier: SeatTypeSpec["tier"], readonly priceCents: number, accessible: boolean, restrictedView: boolean) {
    this.fill = { club: "#7c3aed", lower: "#2563eb", upper: "#0891b2" }[tier];
    this.features = Object.freeze([
      ...(accessible ? ["wheelchair space", "companion seat adjacent"] : []),
      ...(restrictedView ? ["restricted view"] : []),
    ]);
    Object.freeze(this);
  }

  draw(surface: Surface, x: number, y: number, status: SeatStatus): void {
    const color = status === SeatStatus.Available ? this.fill : "#9ca3af";
    surface.fillCircle(x, y, 4, color);
    if (this.features.length > 0) surface.strokeCircle(x, y, 5, "#f59e0b");
  }

  label(section: string, row: number, seatNumber: number): string {
    const price = (this.priceCents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
    const extras = this.features.length ? `, ${this.features.join(", ")}` : "";
    return `Section ${section}, row ${row}, seat ${seatNumber}: ${price}${extras}`;
  }
}

class SeatTypeRegistry {
  private readonly cache = new Map<string, SeatType>();
  private readonly list: SeatType[] = [];

  /** Returns the shared instance and its small integer index. */
  get(spec: SeatTypeSpec): { type: SeatType; index: number } {
    const key = `${spec.tier}|${spec.priceCents}|${spec.accessible}|${spec.restrictedView}`;
    let type = this.cache.get(key);
    if (!type) {
      if (this.list.length === 255) throw new RangeError("too many seat types for a Uint8Array index");
      type = new SeatType(spec.tier, spec.priceCents, spec.accessible, spec.restrictedView);
      this.cache.set(key, type);
      this.list.push(type);
    }
    return { type, index: this.list.indexOf(type) };
  }

  byIndex(index: number): SeatType {
    const type = this.list[index];
    if (!type) throw new RangeError(`unknown seat type ${index}`);
    return type;
  }

  get size() { return this.list.length; }
}
```

क्लाइंट बाहरी स्टेट को संक्षिप्त रूप से संग्रहीत करता है। टाइप्ड ऐरे 60,000 सीटों को 60,000 हीप ऑब्जेक्ट के बजाय कुछ सटे हुए बफ़र में रखते हैं:

```typescript
interface SeatRecord { section: string; row: number; seat: number; x: number; y: number; spec: SeatTypeSpec }

class SeatMap {
  private readonly xs: Float32Array;
  private readonly ys: Float32Array;
  private readonly rows: Uint16Array;
  private readonly numbers: Uint16Array;
  private readonly typeIndex: Uint8Array;
  private readonly status: Uint8Array;
  private readonly sectionIndex: Uint16Array;
  private readonly sectionNames: string[] = []; // each distinct name stored once (interned)

  constructor(records: readonly SeatRecord[], private readonly types: SeatTypeRegistry) {
    const n = records.length;
    this.xs = new Float32Array(n);
    this.ys = new Float32Array(n);
    this.rows = new Uint16Array(n);
    this.numbers = new Uint16Array(n);
    this.typeIndex = new Uint8Array(n);
    this.status = new Uint8Array(n); // all Available
    this.sectionIndex = new Uint16Array(n);
    const sectionIds = new Map<string, number>();
    records.forEach((r, i) => {
      this.xs[i] = r.x;
      this.ys[i] = r.y;
      this.rows[i] = r.row;
      this.numbers[i] = r.seat;
      let sectionId = sectionIds.get(r.section);
      if (sectionId === undefined) {
        sectionId = this.sectionNames.push(r.section) - 1;
        sectionIds.set(r.section, sectionId);
      }
      this.sectionIndex[i] = sectionId;
      this.typeIndex[i] = types.get(r.spec).index;
    });
  }

  render(surface: Surface): void {
    for (let i = 0; i < this.xs.length; i++) {
      this.types.byIndex(this.typeIndex[i]!).draw(surface, this.xs[i]!, this.ys[i]!, this.status[i]! as SeatStatus);
    }
  }

  markSold(seatId: number): void { this.status[seatId] = SeatStatus.Sold; }

  tooltip(seatId: number): string {
    return this.types.byIndex(this.typeIndex[seatId]!).label(this.sectionNames[this.sectionIndex[seatId]!]!, this.rows[seatId]!, this.numbers[seatId]!);
  }

  quote(seatIds: readonly number[]): number {
    return seatIds.reduce((sum, id) => sum + this.types.byIndex(this.typeIndex[id]!).priceCents, 0);
  }
}
```

उपयोग: वेन्यू को एक बार लोड करें, फिर हर सीट के लिए एलोकेशन किए बिना रेंडर करें और क़ीमत तय करें।

```typescript
const registry = new SeatTypeRegistry();

function* generateVenue(): Generator<SeatRecord> {
  for (let section = 101; section <= 140; section++) {
    for (let row = 1; row <= 30; row++) {
      for (let seat = 1; seat <= 50; seat++) {
        yield {
          section: String(section),
          row,
          seat,
          x: (section - 101) * 260 + seat * 5,
          y: row * 9,
          spec: { tier: row <= 10 ? "lower" : "upper", priceCents: row <= 10 ? 14_500 : 6_500, accessible: row === 1 && seat <= 4, restrictedView: seat > 47 },
        };
      }
    }
  }
}

const map = new SeatMap([...generateVenue()], registry);
console.log(registry.size); // a handful of shared SeatTypes for 60,000 seats
map.markSold(12);
console.log(map.tooltip(0)); // "Section 101, row 1, seat 1: $145.00, wheelchair space, companion seat adjacent"
console.log(map.quote([200, 201]));
```

सीट के प्रकार एक बार बनते हैं और मेल खाने वाली हर सीट द्वारा साझा किए जाते हैं। रेंडरिंग हर सीट के लिए कुछ भी एलोकेट नहीं करती, जिससे स्क्रॉल करते समय गार्बेज कलेक्शन का अधिकांश दबाव भी हट जाता है।

## कब उपयोग करें

- आपको बहुत सारे ऑब्जेक्ट (दसियों हज़ार या अधिक) चाहिए और मेमोरी या गार्बेज कलेक्शन एक मापी गई समस्या है, अनुमान नहीं।
- हर ऑब्जेक्ट की अधिकांश स्टेट को बाहरी बनाया जा सकता है, जिससे विशिष्ट आंतरिक संयोजनों की एक छोटी संख्या बचती है।
- साझा स्टेट अपरिवर्तनीय हो सकती है।
- आपका कोड बारीक ऑब्जेक्ट के लिए ऑब्जेक्ट की पहचान पर निर्भर नहीं है।
- विशिष्ट डोमेन: टेक्स्ट लेआउट में ग्लिफ़, मैप और गेम में टाइल और स्प्राइट, वेन्यू मैप में सीटें, स्प्रेडशीट में सेल, कण, बॉक्स किए गए पूर्णांक या इंटर्न की गई स्ट्रिंग जैसी कैश की गई छोटी वैल्यू।

## कब उपयोग न करें

- ऑब्जेक्ट की संख्या मामूली है। आधुनिक रनटाइम में कुछ हज़ार सादे ऑब्जेक्ट शायद ही कभी समस्या होते हैं, और बँटवारा कोड को पढ़ने में कठिन बनाता है।
- आंतरिक स्टेट वास्तव में साझा नहीं है: अगर लगभग हर ऑब्जेक्ट का एक अनूठा संयोजन है, तो फ़ैक्टरी कैश बस अतिरिक्त बोझ जोड़ता है।
- साझा स्टेट को हर ऑब्जेक्ट के लिए बदलना होता है। परिवर्तनशील साझा स्टेट बग की फ़ैक्टरी है; हर ऑब्जेक्ट को उसकी अपनी कॉपी दें।
- आपको महँगे ऑब्जेक्ट को एक समय में एक क्लाइंट के लिए पुनः उपयोग करना है (डेटाबेस कनेक्शन, बफ़र)। वह एक [ऑब्जेक्ट पूल](../ऑब्जेक्ट-पूल/) है: पूल किए गए ऑब्जेक्ट विशेष रूप से उधार लिए जाते हैं और परिवर्तनशील स्टेट रख सकते हैं, जबकि फ़्लाईवेट एक साथ साझा होते हैं और उन्हें अपरिवर्तनीय होना चाहिए।
- आपको हर डेटाबेस पंक्ति के लिए एक मानक ऑब्जेक्ट चाहिए ताकि अपडेट हर जगह दिखें। वह एक [आइडेंटिटी मैप](../आइडेंटिटी-मैप/) है, जो मेमोरी के बजाय संगति के बारे में है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| जब साझाकरण अधिक हो, तो मेमोरी और एलोकेशन में बड़ी कमी | कोड कम सीधा है: स्टेट बँटी हुई है और इधर-उधर पास होती है |
| कम ऑब्जेक्ट का मतलब है गार्बेज कलेक्शन का कम काम | कॉलर को बाहरी स्टेट सही ढंग से संग्रहीत करनी और देनी होती है |
| साझा अपरिवर्तनीय ऑब्जेक्ट निर्माण से ही थ्रेड-सुरक्षित होते हैं | अतिरिक्त लुकअप और पैरामीटर हर ऑपरेशन पर कुछ CPU खर्च करते हैं |
| साझा प्रस्तुति (किसी टियर का रंग) में बदलाव हर उपयोग को एक साथ अपडेट करते हैं | अगर कुंजियाँ नियंत्रित न हों तो फ़ैक्टरी कैश बिना सीमा के बढ़ सकता है |
| हर आइटम की स्टेट के संक्षिप्त, डेटा-उन्मुख भंडारण को प्रोत्साहित करता है | अलग-अलग आइटम के बारे में पहचान और `instanceof`-शैली का तर्क खो जाता है |

केंद्रीय तनाव मेमोरी और स्पष्टता के बीच है। हर आइटम के लिए एक सादा ऑब्जेक्ट पढ़ने और डीबग करने में सबसे आसान मॉडल है; फ़्लाईवेट उसके बदले एक ऐसा मॉडल देता है जहाँ एक “आइटम” आंशिक रूप से ऐरे में एक इंडेक्स है और आंशिक रूप से एक साझा ऑब्जेक्ट। यह सौदा तब करें जब कोई प्रोफ़ाइलर लागत दिखाए, फ़्लाईवेट को छोटा और फ़्रीज़ रखें, और बँटवारे को एक क्लाइंट क्लास (जैसे `SeatMap`) के पीछे छिपाएँ ताकि बाकी एप्लिकेशन अब भी सरल ऑपरेशन देखे।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पहले मापें।** हीप स्नैपशॉट या एलोकेशन प्रोफ़ाइल का उपयोग करके पुष्टि करें कि दोहराई गई स्टेट हावी है। कई मानी गई मेमोरी समस्याएँ लीक होती हैं, दोहराव नहीं।
- **फ़्लाईवेट को फ़्रीज़ करें।** TypeScript में, `readonly` फ़ील्ड कंपाइल के समय आकस्मिक लेखन को रोकते हैं और `Object.freeze` रन टाइम पर इसे लागू करता है। परिवर्तनशील फ़ील्ड वाला फ़्लाईवेट भेष बदले हुए एक साझा ग्लोबल वेरिएबल है।
- **कुंजी के दायरे को नियंत्रित करें।** कैश कुंजियाँ केवल आंतरिक फ़ील्ड से बनाएँ, और जब कुंजियाँ उपयोगकर्ता इनपुट से आएँ तो कैश को सीमित करें। एक `WeakRef`-आधारित कैश अप्रयुक्त फ़्लाईवेट को इकट्ठा होने दे सकता है।
- **बाहरी स्टेट को डेटा के रूप में संग्रहीत करें।** समानांतर टाइप्ड ऐरे (एक “structure of arrays”) स्वाभाविक रूप से उपयुक्त हैं और CPU कैश के अनुकूल हैं। यहीं फ़्लाईवेट डेटा-उन्मुख डिज़ाइन से मिलता है।
- **कंपोज़िट के साथ सावधानी से जोड़ें।** साझा लीफ़ वाले एक [कंपोज़िट](../कंपोज़िट/) में, एक लीफ़ अपना पैरेंट या स्थिति संग्रहीत नहीं कर सकता, क्योंकि उसके कई होते हैं। ट्रैवर्सल के दौरान उस संदर्भ को नीचे पास करें।
- **फ़ैक्टरी, कंस्ट्रक्टर नहीं।** कंस्ट्रक्टर को प्राइवेट या मॉड्यूल-आंतरिक बनाएँ ताकि सारा निर्माण फ़ैक्टरी से होकर जाए; अन्यथा दोहराव वापस घुस आते हैं। [फ़ैक्टरी मेथड](../फ़ैक्टरी-मेथड/) देखें।
- **फ़्लाईवेट सिंगलटन नहीं है।** एक [सिंगलटन](../सिंगलटन/) में किसी क्लास का ठीक एक इंस्टेंस होता है; एक फ़्लाईवेट फ़ैक्टरी में हर विशिष्ट कुंजी के लिए एक इंस्टेंस होता है, संभवतः हर क्लास के कई।
- **वैल्यू ऑब्जेक्ट और मेमोइज़ेशन से संबंधित।** फ़्लाईवेट आमतौर पर [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) होते हैं जो संयोग से साझा होते हैं। एक फ़्लाईवेट फ़ैक्टरी किसी कंस्ट्रक्टर के [मेमोइज़ेशन](../मेमोइज़ेशन/) जैसी दिखती है, लेकिन उसका लक्ष्य गणना बचाना नहीं, मेमोरी साझा करना है।

## ज्ञात उपयोग

- स्ट्रिंग इंटर्निंग: Java का `String.intern()`, Java वर्चुअल मशीन में स्ट्रिंग लिटरल, और कई भाषा रनटाइम में आइडेंटिफ़ायर हर विशिष्ट स्ट्रिंग की एक कॉपी साझा करते हैं।
- Java का `Integer.valueOf` कम से कम -128 से 127 की सीमा में बॉक्स की गई वैल्यू को कैश करता है, इसलिए समान छोटे पूर्णांक एक ऑब्जेक्ट साझा करते हैं। CPython छोटे पूर्णांकों के लिए यही करता है।
- InterViews टूलकिट में Paul Calder और Mark Linton का ग्लिफ़ पर काम, जिसे Design Patterns पुस्तक इस पैटर्न का मूल बताती है: किसी दस्तावेज़ में हर वर्ण एक साझा ग्लिफ़ ऑब्जेक्ट है जिसकी स्थिति उसके संदर्भ से तय होती है।
- Swing का `JTable` हर सेल को पेंट करने के लिए एक ही सेल रेंडरर कंपोनेंट का उपयोग करता है, हर कॉल पर हर सेल की वैल्यू और स्थिति पास करते हुए।
- गेम इंजन और मैप रेंडरर कई स्थानों के बीच एक टाइल या स्प्राइट परिभाषा साझा करते हैं; GPU इंस्टेंस्ड रेंडरिंग यही विचार ज्यामिति पर लागू करती है।

## संबंधित पैटर्न

- [ऑब्जेक्ट पूल](../ऑब्जेक्ट-पूल/): ऑब्जेक्ट को एक-एक करके उधार देकर उनका पुनः उपयोग करता है; फ़्लाईवेट एक साथ कई द्वारा साझा होते हैं और अपरिवर्तनीय होते हैं।
- [अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/): सुरक्षित साझाकरण के लिए एक पूर्व शर्त।
- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): फ़्लाईवेट आमतौर पर साझाकरण जोड़े गए वैल्यू ऑब्जेक्ट होते हैं।
- [सिंगलटन](../सिंगलटन/): हर क्लास का एक इंस्टेंस; एक फ़्लाईवेट फ़ैक्टरी हर कुंजी का एक इंस्टेंस रखती है।
- [कंपोज़िट](../कंपोज़िट/): फ़्लाईवेट अक्सर बड़े कंपोज़िट में साझा लीफ़ के रूप में दिखते हैं।
- [मेमोइज़ेशन](../मेमोइज़ेशन/): किसी गणना के परिणाम कैश करता है; एक फ़्लाईवेट फ़ैक्टरी इंस्टेंस को साझा करने के लिए कैश करती है।
- [आइडेंटिटी मैप](../आइडेंटिटी-मैप/): संगति के लिए हर डेटाबेस पहचान का एक ऑब्जेक्ट, मेमोरी बचाने के लिए नहीं।
- [फ़ैक्टरी मेथड](../फ़ैक्टरी-मेथड/): निर्माण को फ़्लाईवेट कैश से होकर भेजने का सामान्य तरीका।

## संदर्भ और आगे पढ़ने के लिए

- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Flyweight की मूल कैटलॉग प्रविष्टि, एक दस्तावेज़ एडिटर में ग्लिफ़ का उपयोग करते हुए।
- Paul R. Calder और Mark A. Linton, “Glyphs: Flyweight Objects for User Interfaces”, *Proceedings of the 3rd Annual ACM SIGGRAPH Symposium on User Interface Software and Technology (UIST)*, 1990।
- Eric Freeman और Elisabeth Robson, *Head First Design Patterns*, दूसरा संस्करण, O'Reilly Media, 2020। Flyweight बचे हुए पैटर्न वाले परिशिष्ट में आता है।
- Robert Nystrom, *Game Programming Patterns*, Genever Benning, 2014। “Flyweight” अध्याय इस पैटर्न को टेरेन टाइल और जंगलों पर लागू करता है। <https://gameprogrammingpatterns.com/flyweight.html>
- Oracle, `Integer.valueOf(int)` के लिए Java SE API दस्तावेज़। <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Integer.html>
- Refactoring.Guru, “Flyweight”। <https://refactoring.guru/design-patterns/flyweight>
- Wikipedia, “Flyweight pattern”। <https://en.wikipedia.org/wiki/Flyweight_pattern>
