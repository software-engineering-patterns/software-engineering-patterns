---
title: एम्बेडेड वैल्यू
slug: एम्बेडेड-वैल्यू
category: enterprise-application
kind: pattern
summary: एक छोटे value object, जैसे एक पैसे की राशि या एक तिथि सीमा, को उसकी अपनी टेबल के बजाय उसके owner की टेबल में कॉलम के एक समूह के रूप में संग्रहीत करें।
aliases:
  - एम्बेडेड वैल्यू
  - अंतर्निहित मान
  - Aggregate Object Mapping
  - Component Mapping
  - Embeddable
tags:
  - object-relational-mapping
  - persistence
  - value-objects
  - relational-databases
related:
  - वैल्यू-ऑब्जेक्ट
  - मनी
  - डिपेंडेंट-मैपिंग
  - सीरियलाइज़्ड-lob
  - फ़ॉरेन-की-मैपिंग
  - डेटा-मैपर
  - प्रिमिटिव-ऑब्सेशन
  - डेटा-क्लम्प्स
---
# एम्बेडेड वैल्यू

## सारांश

Embedded Value एक छोटे ऑब्जेक्ट को उस टेबल के कई कॉलम में मैप करता है जो उसके owner को संग्रहीत करती है। एक आरक्षण की रात्रि दर `reservations` पंक्ति पर `rate_amount` और `rate_currency` बन जाती है, और उसका ठहराव `check_in` और `check_out` बन जाता है। मान को अपनी कोई टेबल, कोई key, और कोई mapper नहीं मिलता; owner का mapper उसे उन कॉलम से बनाता है और सहेजने पर उसे वापस समतल करता है।

## अन्य नाम

एग्रीगेट ऑब्जेक्ट मैपिंग, जैसा Oracle TopLink इसे कहता है (डोमेन-ड्रिवन डिज़ाइन के एग्रीगेट से इसका कोई संबंध नहीं)। इसके दूसरे नाम हैं: Hibernate में कंपोनेंट मैपिंग, Java Persistence API में `@Embeddable` और `@Embedded`, Entity Framework Core में स्वामित्व वाले टाइप और जटिल टाइप, और Rails में `composed_of`।

## उद्देश्य

डोमेन मॉडल को समृद्ध [value objects](https://en.wikipedia.org/wiki/Value_object) का उपयोग करने दें, एक अलग टेबल, एक join, और एक ऐसी पहचान की क़ीमत चुकाए बिना जो मानों के पास नहीं।

## समस्या

एक होटल बुकिंग सिस्टम में एक रात्रि दर, एक वैकल्पिक छूट, और check-in से check-out तक एक ठहराव वाला एक `Reservation` है। डोमेन कोड एक `Money` टाइप के साथ कहीं अधिक साफ़ है, जो डॉलर में यूरो जोड़ने से इनकार करता है और rounding को एक जगह संभालता है, और एक `DateRange` टाइप के साथ, जो रातें गिनना और ओवरलैप जाँचना जानता है। उनके बिना, हर सर्विस `amount` और `currency` जोड़े और `start` और `end` जोड़े इधर-उधर पास करती है, और देर-सवेर कोई एक प्रारंभ तिथि की तुलना ग़लत अंत तिथि से करता है। उस गंध के नाम हैं: [प्रिमिटिव ऑब्सेशन](../प्रिमिटिव-ऑब्सेशन/) और [डेटा क्लम्प्स](../डेटा-क्लम्प्स/)।

value objects को भोलेपन से persist करना चीज़ों को बदतर बनाता है। एक ID कॉलम वाली एक `money` टेबल, `reservations` से foreign key द्वारा रेफ़र, हर पठन को एक join और हर लेखन को दो inserts में बदल देती है। इससे भी बुरा, यह पैसे की राशि को एक ऐसी पहचान देती है जो उसके पास नहीं होनी चाहिए: 180 USD प्रति रात के दो आरक्षण एक “money पंक्ति” साझा नहीं करते, और एक को अपडेट करने से दूसरा अपडेट नहीं होना चाहिए। टेबल संरचना डोमेन के बारे में कुछ असत्य मॉडल कर रही होगी।

आप जो चाहते हैं वह है मेमोरी में समृद्ध टाइप और डिस्क पर सादे कॉलम।

## संदर्भ और प्रभावी कारक

- **मानों की कोई पहचान नहीं।** दो `Money(180, "USD")` इंस्टेंस विनिमेय हैं। उन्हें एक primary key देना ऐसी पहचान गढ़ता है जो डोमेन में नहीं।
- **मान एक owner के हैं।** एक आरक्षण की दर कभी दूसरे आरक्षण के साथ साझा नहीं होती, इसलिए एक foreign key कुछ नहीं जोड़ती।
- **joins और अतिरिक्त टेबल लागत लेते हैं।** हर अलग टेबल पठन में एक join और लेखन में एक स्टेटमेंट जोड़ती है।
- **कॉलम को क्वेरी योग्य रहना होगा।** रिपोर्ट को “मुद्रा के अनुसार राजस्व” और “अगले सप्ताह से ओवरलैप होने वाले आरक्षण” चाहिए, जिन्हें वास्तविक, टाइप्ड, इंडेक्स योग्य कॉलम चाहिए।
- **वैकल्पिक मान समतलीकरण को जटिल बनाते हैं।** एक अनुपस्थित छूट को उस छूट से अलग पहचाना जाना चाहिए जिसके फ़ील्ड संयोग से null या शून्य हैं।
- **स्कीमा चौड़ा होता है।** हर embedded मान owner की टेबल में कॉलम जोड़ता है, और जब एक क्लास एक ही मान टाइप को दो बार एम्बेड करती है तो नाम टकराने नहीं चाहिए।

## समाधान

जब owner का mapper एक पंक्ति लोड करता है, तो वह मान के कॉलम पढ़ता है और value object बनाता है। जब वह owner सहेजता है, तो वह मान के फ़ील्ड पढ़ता है और उन्हें उसी पंक्ति में लिखता है। value object स्वयं डेटाबेस के बारे में कुछ नहीं जानता।

कॉलम नामों को अद्वितीय और पठनीय रखने के लिए एक prefix उपयोग करें: `rate_amount`, `rate_currency`, `discount_amount`, `discount_currency`। एक वैकल्पिक मान के लिए, अनुपस्थिति का एक नियम तय करें, आमतौर पर “मान ग़ायब है जब उसके सभी कॉलम null हैं”, और इसे एक check constraint से लागू करें ताकि आधी-भरी पंक्तियाँ मौजूद न हो सकें।

क्योंकि मान अपरिवर्तनीय और स्वामित्व वाला है, आप इसे कभी जगह पर अपडेट नहीं करते। डोमेन पूरे मान को प्रतिस्थापित करता है (`reservation.applyDiscount(new Money(...))`), owner dirty चिह्नित होता है, और अगला सहेजना नए मान का हर कॉलम लिखता है।

प्रतिभागी:

- **Owner** (`Reservation`), अपनी टेबल और पहचान वाली एक एंटिटी।
- **Embedded मान** (`Money`, `DateRange`), बिना persistence कोड का एक अपरिवर्तनीय [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/)।
- **Owner का mapper**, जो मानों को कॉलम में समतल करता है और लोड पर उन्हें फिर से बनाता है।

## संरचना

```mermaid
flowchart LR
  subgraph Memory["In memory"]
    R["Reservation<br/>id, guestId"]
    S["DateRange<br/>start, end"]
    M1["Money (rate)<br/>amount, currency"]
    M2["Money (discount)<br/>optional"]
    R --> S
    R --> M1
    R --> M2
  end
  subgraph Table["reservations table"]
    C["id | guest_id<br/>check_in | check_out<br/>rate_amount | rate_currency<br/>discount_amount | discount_currency"]
  end
  Mapper["ReservationMapper"] -- "flatten on save" --> Table
  Mapper -- "rebuild on load" --> Memory
```

मेमोरी में तीन value objects एक पंक्ति में छह कॉलम बन जाते हैं। mapper एकमात्र कोड है जो prefixes और null नियम जानता है। कोई join नहीं: पूरा आरक्षण, मानों सहित, एक-पंक्ति पठन से वापस आता है।

## उदाहरण

`Money` floating-point त्रुटियों से बचने के लिए छोटी इकाइयों (सेंट) को एक `bigint` कॉलम के रूप में संग्रहीत करता है। छूट वैकल्पिक है, और एक check constraint उसके दो कॉलम को या तो दोनों सेट या दोनों null रखता है।

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
}

class Money {
  constructor(readonly minorUnits: bigint, readonly currency: string) {
    if (!/^[A-Z]{3}$/.test(currency)) throw new RangeError(`bad currency ${currency}`);
  }
  times(n: number): Money {
    return new Money(this.minorUnits * BigInt(n), this.currency);
  }
  minus(other: Money): Money {
    if (other.currency !== this.currency) throw new Error("currency mismatch");
    return new Money(this.minorUnits - other.minorUnits, this.currency);
  }
  equals(other: Money): boolean {
    return this.minorUnits === other.minorUnits && this.currency === other.currency;
  }
}

class DateRange {
  constructor(readonly start: string, readonly end: string) {
    if (end <= start) throw new RangeError("end must be after start"); // ISO dates compare lexically
  }
  get nights(): number {
    return Math.round((Date.parse(this.end) - Date.parse(this.start)) / 86_400_000);
  }
  overlaps(other: DateRange): boolean {
    return this.start < other.end && other.start < this.end;
  }
}

class Reservation {
  constructor(
    readonly id: string,
    readonly guestId: string,
    public stay: DateRange,
    public nightlyRate: Money,
    public discount: Money | null = null,
  ) {}

  get total(): Money {
    const gross = this.nightlyRate.times(this.stay.nights);
    return this.discount ? gross.minus(this.discount) : gross;
  }
}

type ReservationRow = {
  id: string;
  guest_id: string;
  check_in: string;
  check_out: string;
  rate_amount: string; // bigint arrives as a string from most drivers
  rate_currency: string;
  discount_amount: string | null;
  discount_currency: string | null;
};

const COLUMNS =
  "id, guest_id, check_in::text, check_out::text, rate_amount, rate_currency, discount_amount, discount_currency";

class ReservationMapper {
  constructor(private readonly db: Sql) {}

  private static toMoney(amount: string | null, currency: string | null): Money | null {
    if (amount === null && currency === null) return null; // all-null means "no value"
    if (amount === null || currency === null) throw new Error("half-populated Money columns");
    return new Money(BigInt(amount), currency);
  }

  private static load(row: ReservationRow): Reservation {
    return new Reservation(
      row.id,
      row.guest_id,
      new DateRange(row.check_in, row.check_out),
      ReservationMapper.toMoney(row.rate_amount, row.rate_currency)!,
      ReservationMapper.toMoney(row.discount_amount, row.discount_currency),
    );
  }

  async find(id: string): Promise<Reservation | undefined> {
    const [row] = await this.db.query<ReservationRow>(`SELECT ${COLUMNS} FROM reservations WHERE id = $1`, [id]);
    return row && ReservationMapper.load(row);
  }

  // Embedded columns are ordinary columns, so the database can filter on them.
  async findOverlapping(roomId: string, stay: DateRange): Promise<Reservation[]> {
    const rows = await this.db.query<ReservationRow>(
      `SELECT ${COLUMNS} FROM reservations
        WHERE room_id = $1 AND check_in < $3 AND $2 < check_out`,
      [roomId, stay.start, stay.end],
    );
    return rows.map(ReservationMapper.load);
  }

  async save(r: Reservation): Promise<void> {
    await this.db.query(
      `UPDATE reservations
          SET check_in = $2, check_out = $3,
              rate_amount = $4, rate_currency = $5,
              discount_amount = $6, discount_currency = $7
        WHERE id = $1`,
      [
        r.id,
        r.stay.start,
        r.stay.end,
        r.nightlyRate.minorUnits.toString(),
        r.nightlyRate.currency,
        r.discount?.minorUnits.toString() ?? null,
        r.discount?.currency ?? null,
      ],
    );
  }
}

// Usage: extend a stay by one night and apply a loyalty discount.
export async function extendWithLoyalty(db: Sql, reservationId: string, roomId: string): Promise<Money> {
  const mapper = new ReservationMapper(db);
  const r = await mapper.find(reservationId);
  if (!r) throw new Error(`No reservation ${reservationId}`);

  const end = new Date(Date.parse(r.stay.end) + 86_400_000).toISOString().slice(0, 10);
  const longer = new DateRange(r.stay.start, end);
  const clashes = (await mapper.findOverlapping(roomId, longer)).filter((o) => o.id !== r.id);
  if (clashes.length > 0) throw new Error("room is booked for the extra night");

  r.stay = longer; // replace values, never mutate them
  r.discount = new Money(2_000n, r.nightlyRate.currency);
  await mapper.save(r);
  return r.total;
}
```

सहायक constraint वैकल्पिक मान को सुसंगत रखता है:

```sql
ALTER TABLE reservations ADD CONSTRAINT discount_all_or_nothing
  CHECK ((discount_amount IS NULL) = (discount_currency IS NULL));
```

ओवरलैप क्वेरी मान को एक blob या JSON दस्तावेज़ के रूप में संग्रहीत करने पर मुख्य लाभ दिखाती है: `check_in` और `check_out` वास्तविक तिथि कॉलम हैं, इसलिए `(room_id, check_in)` पर एक इंडेक्स उपलब्धता जाँच की सेवा कर सकता है।

## कब उपयोग करें

- ऑब्जेक्ट एक [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) है: अपने गुणों से परिभाषित, अपरिवर्तनीय, और कभी पहचान से साझा नहीं। [मनी](../मनी/), तिथि सीमाएँ, पते, निर्देशांक, और माप क्लासिक मामले हैं।
- मान में मुट्ठी भर फ़ील्ड और एक निश्चित आकार है।
- हर owner के पास ऐसे हर मान में से अधिकतम एक है, या एक छोटी, निश्चित संख्या (बिलिंग और शिपिंग पता)।
- आपको मान के फ़ील्ड से क्वेरी, क्रमबद्ध, या इंडेक्स करना है।
- आप Primitive Obsession से दूर refactor कर रहे हैं और चाहते हैं कि डेटाबेस स्कीमा जैसा है वैसा रहे: कॉलम पहले से मौजूद हैं, और केवल इन-मेमोरी मॉडल बदलता है।

## कब उपयोग न करें

- owner के पास मानों की एक परिवर्तनीय संख्या है, जैसे फ़ोन नंबरों की एक सूची। कॉलम दोहराए नहीं जा सकते; [डिपेंडेंट मैपिंग](../डिपेंडेंट-मैपिंग/) के साथ एक child टेबल उपयोग करें।
- ऑब्जेक्ट की पहचान है या वह साझा है, जैसे कई ऑर्डर द्वारा रेफ़र एक ग्राहक। [फ़ॉरेन की मैपिंग](../फ़ॉरेन-की-मैपिंग/) उपयोग करें।
- मान एक गहरी या अनियमित संरचना है (नेस्टेड विकल्प, एक कॉन्फ़िगरेशन ट्री) जिससे आप कभी फ़ील्ड से क्वेरी नहीं करते। एक [सीरियलाइज़्ड LOB](../सीरियलाइज़्ड-lob/) दर्जनों विरल कॉलम से बचाता है।
- कई owners एक ही बड़ा मान एम्बेड करते हैं और टेबल की चौड़ाई पहले से एक समस्या है। बहुत चौड़ी पंक्तियाँ कैश दक्षता को चोट पहुँचाती हैं और स्कीमा को पढ़ना कठिन बनाती हैं।
- मान का आकार अक्सर बदलता है। हर नया फ़ील्ड उसे एम्बेड करने वाली हर owner टेबल पर एक स्कीमा migration है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| मेमोरी में समृद्ध मान टाइप, डिस्क पर सादे कॉलम। | हर embedded मान के साथ owner टेबल चौड़ी होती जाती हैं। |
| कोई join और कोई अतिरिक्त insert नहीं: मान अपने owner के साथ लोड और सहेजा जाता है। | वैकल्पिक मानों को अनुपस्थिति के लिए एक परिपाटी चाहिए, और उसे लागू करने के लिए एक constraint। |
| कॉलम टाइप्ड, इंडेक्स योग्य, और किसी भी SQL टूल से क्वेरी योग्य रहते हैं। | केवल अकेले मानों या उनकी एक निश्चित संख्या के लिए काम करता है, संग्रहों के लिए नहीं। |
| डोमेन को ईमानदारी से दर्शाता है: स्कीमा में भी मान की कोई पहचान नहीं। | मान टाइप के फ़ील्ड बदलने का मतलब उसे एम्बेड करने वाली हर टेबल को migrate करना है। |
| मौजूदा denormalized कॉलम को स्कीमा बदलाव के बिना value objects में लपेटा जा सकता है। | कॉलम prefixes और नामकरण को हाथ से या ORM कॉन्फ़िगरेशन से प्रबंधित करना होगा। |

केंद्रीय तनाव कोड में अभिव्यंजक टाइप और एक समतल, निश्चित रिलेशनल पंक्ति के बीच है। Embedded Value डेटाबेस को समतल रखकर और संरचना को mapper में ले जाकर इसे हल करता है, जो छोटे मानों के लिए लगभग हमेशा सही निर्णय है। यह तब काम करना बंद कर देता है जब “मान” छोटा और निश्चित नहीं रहता: एक बार आपको एक सूची, पहचान, या एक गहरी संरचना चाहिए, तो अधिक कॉलम जोड़ने के बजाय एक अलग मैपिंग की ओर बढ़ें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **null नियम लिख लें।** “सभी कॉलम null का मतलब अनुपस्थित” आम परिपाटी है। इसे एक check constraint से लागू करें, और mapper को अनुमान लगाने के बजाय आधी-भरी पंक्तियों पर ज़ोर से विफल होने दें।
- **“ख़ाली मान” जाल पर नज़र रखें।** कुछ ORMs एक अनुपस्थित embedded मान को उस मान से अलग नहीं कर सकते जिसके सभी फ़ील्ड null हैं, और दोनों तरह `null` लौटाते हैं। अगर आपके डोमेन में एक सर्व-null मान अर्थपूर्ण है, तो एक स्पष्ट उपस्थिति कॉलम जोड़ें।
- **सुसंगत रूप से prefix लगाएँ।** `<role>_<field>` (`rate_amount`, `discount_amount`) चुनें ताकि एक ही टाइप के दो embeddings टकरा न सकें।
- **पैसे को छोटी इकाइयों में संग्रहीत करें** integers या fixed-point decimals के रूप में, कभी floating point नहीं।
- **संयम से नेस्ट करें।** एक भू-निर्देशांक एम्बेड करने वाला एक पता काम करता है, लेकिन गहरी नेस्टिंग लंबे कॉलम नाम और जटिल mappers पैदा करती है।
- **मान से तुलना करें।** value objects को एक `equals` मेथड दें; रेफ़रेंस की तुलना करने वाली dirty जाँच सोचेगी कि एक ताज़ा लोड हुआ मान संग्रहीत वाले से भिन्न है।

## ज्ञात उपयोग

- Java Persistence API की `@Embeddable` क्लास, Hibernate (जो उन्हें components कहता है) और EclipseLink द्वारा लागू, मान टाइप को स्वामी एंटिटी की टेबल में मैप करती हैं, कॉलम नामों के लिए `@AttributeOverride` के साथ।
- Entity Framework Core `OwnsOne` वाले owned entity types को डिफ़ॉल्ट रूप से owner की टेबल के कॉलम से मैप करता है, और EF Core 8 ने मान-जैसे ऑब्जेक्ट के लिए complex types जोड़े।
- Ruby on Rails Active Record का `composed_of` एक model के कई कॉलम से value objects बनाता है।
- TypeORM embedded entities को सपोर्ट करता है जो embedded क्लास के कॉलम, एक prefix के साथ, parent टेबल में जोड़ती हैं।

## संबंधित पैटर्न

- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): उस प्रकार का ऑब्जेक्ट जिसे यह पैटर्न persist करता है।
- [मनी](../मनी/): सबसे आम embedded मान।
- [डिपेंडेंट मैपिंग](../डिपेंडेंट-मैपिंग/): उन स्वामित्व वाले मानों के लिए जो परिवर्तनीय-लंबाई संग्रहों में आते हैं और एक child टेबल चाहते हैं।
- [सीरियलाइज़्ड LOB](../सीरियलाइज़्ड-lob/): एक मान या ग्राफ़ को एक blob कॉलम के रूप में संग्रहीत करता है, लचीलेपन के लिए क्वेरी-योग्यता का सौदा करते हुए।
- [फ़ॉरेन की मैपिंग](../फ़ॉरेन-की-मैपिंग/): उन रेफ़र किए ऑब्जेक्ट के लिए जिनकी अपनी पहचान है।
- [डेटा मैपर](../डेटा-मैपर/): owner का data mapper समतलीकरण करता है।
- [प्रिमिटिव ऑब्सेशन](../प्रिमिटिव-ऑब्सेशन/) और [डेटा क्लम्प्स](../डेटा-क्लम्प्स/): वे कोड गंध जिन्हें embedded मान स्कीमा बदले बिना हटाने में मदद करते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। पैटर्न का स्रोत। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Embedded Value”, Catalog of Patterns of Enterprise Application Architecture। <https://martinfowler.com/eaaCatalog/embeddedValue.html>
- Martin Fowler, “ValueObject”, martinfowler.com bliki। <https://martinfowler.com/bliki/ValueObject.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। value objects पर अध्याय। <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Microsoft, “Owned Entity Types”, Entity Framework Core दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/ef/core/modeling/owned-entities>
- Microsoft, “What's New in EF Core 8” (complex types का उपयोग करते value objects)। <https://learn.microsoft.com/en-us/ef/core/what-is-new/ef-core-8.0/whatsnew>
- Ruby on Rails API, “ActiveRecord::Aggregations::ClassMethods” (`composed_of`)। <https://api.rubyonrails.org/classes/ActiveRecord/Aggregations/ClassMethods.html>
- TypeORM दस्तावेज़ीकरण, “Embedded Entities”। <https://typeorm.io/embedded-entities>
- Hibernate ORM User Guide, “Embeddable values”। <https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
