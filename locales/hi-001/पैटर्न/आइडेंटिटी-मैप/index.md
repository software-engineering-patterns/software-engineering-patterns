---
title: आइडेंटिटी मैप
slug: आइडेंटिटी-मैप
category: enterprise-application
kind: pattern
summary: डेटाबेस पहचान से लोड किए ऑब्जेक्ट तक एक हर-सत्र मैप रखें, ताकि हर पंक्ति ठीक एक ऑब्जेक्ट में लोड हो और हर लुकअप वही ऑब्जेक्ट लौटाए।
aliases:
  - आइडेंटिटी मैप
  - पहचान मैप
  - Identity Map
tags:
  - persistence
  - object-relational-mapping
  - consistency
  - orm
related:
  - यूनिट-ऑफ़-वर्क
  - डेटा-मैपर
  - आइडेंटिटी-फ़ील्ड
  - लेज़ी-लोड
  - रिपॉज़िटरी
  - कैश-असाइड
  - रजिस्ट्री
---
# आइडेंटिटी मैप

## सारांश

एक Identity Map एक सत्र के दौरान डेटाबेस से लोड हुए हर ऑब्जेक्ट को दर्ज करता है, उसके टाइप और primary key से keyed। एक पंक्ति से एक नया ऑब्जेक्ट बनाने से पहले, डेटा एक्सेस कोड मैप जाँचता है; अगर ऑब्जेक्ट पहले से वहाँ है, तो यह मौजूदा इंस्टेंस लौटाता है। परिणाम यह है कि, एक सत्र के भीतर, एक डेटाबेस पंक्ति मेमोरी में ठीक एक ऑब्जेक्ट से मेल खाती है, इसलिए एक रेफ़रेंस के ज़रिए किए गए बदलाव हर दूसरे के ज़रिए दिखते हैं।

## उद्देश्य

सुनिश्चित करें कि हर डेटाबेस रिकॉर्ड हर सत्र में केवल एक बार लोड हो, ताकि मेमोरी में ऑब्जेक्ट पहचान डेटाबेस में पंक्ति पहचान से मेल खाए और कोड के अलग हिस्से कभी एक ही डेटा की असंगत कॉपियों पर काम न करें।

## समस्या

एक ऑर्डर-स्वीकृति रिक्वेस्ट दो काम करती है। क्रेडिट सर्विस ग्राहक 17 को लोड करती है ताकि ऑर्डर कुल को उसकी क्रेडिट सीमा के विरुद्ध आरक्षित करे, और लॉयल्टी सर्विस, उसी रिक्वेस्ट से कॉल की गई, अंक जोड़ने के लिए ग्राहक 17 को लोड करती है। हर सर्विस `customerMapper.findById("17")` कॉल करती है और अपना ताज़ा `Customer` ऑब्जेक्ट वापस पाती है।

क्रेडिट सर्विस अपनी कॉपी पर `availableCreditCents` घटाती है। लॉयल्टी सर्विस अपनी कॉपी पर `loyaltyPoints` बढ़ाती है। दोनों कॉपियाँ रिक्वेस्ट के अंत में सहेजी जाती हैं। जो भी सहेजना दूसरे नंबर पर चलता है, वह दूसरे फ़ील्ड का अपना पुराना दृश्य लिखता है, और या तो क्रेडिट आरक्षण या लॉयल्टी अंक चुपचाप ग़ायब हो जाते हैं। किसी ने त्रुटि throw नहीं की; दो ऑब्जेक्ट ने एक ही ग्राहक होने का दावा किया और असहमत हुए।

उसी समस्या का एक शांत संस्करण है। क्रेडिट सर्विस ग्राहक को बदलती है, फिर एक सत्यापन रूटीन कॉल करती है जो एक नियम जाँचने के लिए ग्राहक को फिर से लोड करता है। सत्यापन डेटाबेस संस्करण देखता है, इन-मेमोरी बदलाव नहीं, और कुछ ऐसा स्वीकृत करता है जिसे उसे अस्वीकार करना चाहिए था। और एक लागत संस्करण है: 50 ऑर्डर सूचीबद्ध करने वाला एक पेज, सभी 3 ग्राहकों के लिए, उन्हीं 3 ग्राहकों को 50 बार लोड करता है।

## संदर्भ और प्रभावी कारक

- **ऑब्जेक्ट पहचान और पंक्ति पहचान भिन्न हैं।** मेमोरी में, दो ऑब्जेक्ट तभी एक हैं जब वे एक ही रेफ़रेंस हों। डेटाबेस में, दो पंक्तियाँ एक हैं अगर उनकी एक ही [primary key](https://en.wikipedia.org/wiki/Primary_key) हो। मैपिंग कोड को दोनों में सामंजस्य बिठाना होगा।
- **कोड मॉड्यूलर है।** अलग सर्विस और हेल्पर स्वतंत्र रूप से डेटा लोड करते हैं; उन्हें केवल सुसंगत रहने के लिए ऑब्जेक्ट को इधर-उधर पास नहीं करना चाहिए।
- **बदलाव सहेजे जाने से पहले मेमोरी में किए जाते हैं।** एक [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/) के साथ, लेखन टाले जाते हैं, इसलिए commit तक इन-मेमोरी स्टेट सत्य है।
- **बार-बार पठन समय बर्बाद करते हैं।** एक रिक्वेस्ट में एक ही पंक्ति को कई बार लोड करना round trips लेता है।
- **पुराना डेटा एक ख़तरा है।** बहुत देर तक जीवित रहने वाला एक मैप पुराने ऑब्जेक्ट परोसता है और बिना सीमा के बढ़ता है।
- **समवर्तिता सीमाएँ मायने रखती हैं।** रिक्वेस्ट या थ्रेड में साझा ऑब्जेक्ट को लॉकिंग चाहिए; एक सत्र तक सीमित ऑब्जेक्ट को नहीं।

## समाधान

हर सत्र (आमतौर पर एक रिक्वेस्ट, संदेश, या कमांड) को एक identity map दें। यह टाइप और primary key से keyed एक dictionary है, या dictionaries का एक समूह, हर टाइप के लिए एक। सारा डेटा एक्सेस कोड दो नियमों का पालन करता है:

1. **id से लुकअप पर**, पहले मैप जाँचें। अगर ऑब्जेक्ट वहाँ है, तो क्वेरी किए बिना उसे लौटाएँ।
2. **कोई भी पंक्ति लोड करने पर**, चाहे id से या एक व्यापक क्वेरी से, उस पंक्ति की key के लिए मैप जाँचें। अगर एक ऑब्जेक्ट मौजूद है, तो मौजूदा ऑब्जेक्ट लौटाएँ और ताज़ा पढ़ी पंक्ति को अनदेखा करें; वरना एक नया ऑब्जेक्ट बनाएँ, उसे मैप में जोड़ें, और लौटाएँ।

नियम 2 वह है जिसे लोग भूल जाते हैं। “क्षेत्र West में सभी ग्राहक” जैसी क्वेरी को फिर भी डेटाबेस तक जाना होगा, क्योंकि मैप नहीं जान सकता कि कौन सी पंक्तियाँ मेल खाती हैं, लेकिन इसके द्वारा लौटाई गई हर पंक्ति मैप के ज़रिए हल होती है, इसलिए आप कभी एक पंक्ति के लिए दो ऑब्जेक्ट के साथ नहीं पहुँचते।

प्रतिभागी ये हैं:

- **Identity map**: हर-सत्र dictionary।
- **Mappers या repositories**: वह डेटा एक्सेस कोड जो हर लोड पर मैप से परामर्श करता है।
- **Identity field**: key, आमतौर पर हर ऑब्जेक्ट पर संग्रहीत primary key ([आइडेंटिटी फ़ील्ड](../आइडेंटिटी-फ़ील्ड/) देखें)।
- **सत्र**: जो भी मैप का मालिक है और उसका जीवनकाल परिभाषित करता है, अक्सर unit of work वाला ही ऑब्जेक्ट।

Identity Map को एक कैश से भ्रमित करना आसान है, और अंतर महत्वपूर्ण है। एक कैश, जैसे [कैश-असाइड](../कैश-असाइड/), प्रदर्शन के लिए मौजूद है, आमतौर पर रिक्वेस्ट में साझा है, और कुछ पुरानेपन को सहन करता है। एक identity map सहीपन के लिए मौजूद है, एक सत्र तक सीमित है, और एक ही पंक्ति के लिए कभी एक अलग ऑब्जेक्ट नहीं लौटाना चाहिए। यह कुछ क्वेरी बचाता है, लेकिन वह एक साइड इफ़ेक्ट है। यह एक [रजिस्ट्री](../रजिस्ट्री/) या एक global keyed singleton से भी भिन्न है: वे प्रोसेस-व्यापी हैं, जबकि एक identity map जानबूझकर अपने सत्र के साथ मरता है।

## संरचना

```mermaid
flowchart TD
    A[findById type, id] --> B{In identity map?}
    B -- yes --> C[Return existing object]
    B -- no --> D[SELECT row from database]
    D --> E{Row found?}
    E -- no --> F[Return null]
    E -- yes --> G[Build object from row]
    G --> H[Add to identity map]
    H --> I[Return new object]
    Q[Query by criteria] --> R[SELECT rows]
    R --> S{For each row: in map?}
    S -- yes --> C2[Use existing object]
    S -- no --> G
```

id से एक लुकअप डेटाबेस को पूरी तरह छोड़ सकता है। मानदंड से एक लुकअप हमेशा क्वेरी करता है, फिर हर पंक्ति को मैप के ज़रिए हल करता है, इसलिए पहले से लोड ऑब्जेक्ट का पुनः उपयोग होता है और उनके इन-मेमोरी बदलाव संरक्षित रहते हैं।

## उदाहरण

क्लास और id से keyed एक छोटा, टाइप्ड identity map:

```typescript
type EntityClass<T> = abstract new (...args: never[]) => T;

export class IdentityMap {
  private readonly byType = new Map<EntityClass<unknown>, Map<string, unknown>>();

  get<T>(type: EntityClass<T>, id: string): T | undefined {
    return this.byType.get(type)?.get(id) as T | undefined;
  }

  add<T>(type: EntityClass<T>, id: string, entity: T): void {
    let objects = this.byType.get(type);
    if (!objects) {
      objects = new Map();
      this.byType.set(type, objects);
    }
    if (objects.has(id)) throw new Error(`${type.name} ${id} is already mapped`);
    objects.set(id, entity);
  }

  remove<T>(type: EntityClass<T>, id: string): void {
    this.byType.get(type)?.delete(id);
  }

  clear(): void {
    this.byType.clear();
  }
}
```

ग्राहक mapper हर लोड रास्ते पर मैप से परामर्श करता है:

```typescript
export interface Database {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
}

export class Customer {
  constructor(
    readonly id: string,
    public name: string,
    public availableCreditCents: number,
    public loyaltyPoints: number,
  ) {}

  reserveCredit(amountCents: number): void {
    if (amountCents > this.availableCreditCents) throw new Error("Credit limit exceeded");
    this.availableCreditCents -= amountCents;
  }

  addPoints(points: number): void {
    this.loyaltyPoints += points;
  }
}

interface CustomerRow {
  id: string;
  name: string;
  available_credit_cents: number;
  loyalty_points: number;
}

const COLUMNS = "id, name, available_credit_cents, loyalty_points";

export class CustomerMapper {
  constructor(private readonly db: Database, private readonly identityMap: IdentityMap) {}

  async findById(id: string): Promise<Customer | null> {
    const known = this.identityMap.get(Customer, id);
    if (known) return known; // no query at all

    const [row] = await this.db.query<CustomerRow>(`SELECT ${COLUMNS} FROM customers WHERE id = $1`, [id]);
    return row ? this.resolve(row) : null;
  }

  async findByRegion(region: string): Promise<Customer[]> {
    // Criteria queries always hit the database; each row is resolved through the map.
    const rows = await this.db.query<CustomerRow>(
      `SELECT ${COLUMNS} FROM customers WHERE region = $1 ORDER BY name`,
      [region],
    );
    return rows.map((row) => this.resolve(row));
  }

  private resolve(row: CustomerRow): Customer {
    const known = this.identityMap.get(Customer, row.id);
    if (known) return known; // keep in-memory changes; ignore the fresh row
    const customer = new Customer(row.id, row.name, row.available_credit_cents, row.loyalty_points);
    this.identityMap.add(Customer, row.id, customer);
    return customer;
  }
}
```

हर रिक्वेस्ट को एक ताज़ा मैप मिलता है, इसलिए दोनों सर्विस एक ही `Customer` ऑब्जेक्ट देखती हैं:

```typescript
async function approveOrder(db: Database, customerId: string, orderTotalCents: number) {
  const identityMap = new IdentityMap(); // one per request
  const customers = new CustomerMapper(db, identityMap);

  const forCredit = await customers.findById(customerId);
  const forLoyalty = await customers.findById(customerId);
  if (!forCredit || !forLoyalty) throw new Error("Unknown customer");

  console.assert(forCredit === forLoyalty); // same object, not just equal data

  forCredit.reserveCredit(orderTotalCents);
  forLoyalty.addPoints(Math.floor(orderTotalCents / 100));
  // Both changes live on one object; a unit of work saves it once.
}
```

मैप के बिना, `forCredit` और `forLoyalty` दो ऑब्जेक्ट होते, और दोनों को सहेजने से एक बदलाव खो जाता।

## कब उपयोग करें

- आप एक [डेटा मैपर](../डेटा-मैपर/) या एक हाथ से लिखी persistence परत का उपयोग करते हैं, और एक ऑपरेशन के दौरान एक ही पंक्तियाँ कई जगहों से लोड हो सकती हैं।
- आप एक [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/) के साथ लेखन टालते हैं, इसलिए commit तक इन-मेमोरी ऑब्जेक्ट आधिकारिक संस्करण है।
- ऑब्जेक्ट ग्राफ़ में साझा रेफ़रेंस हैं (कई ऑर्डर एक ग्राहक की ओर इशारा करते हैं) और आप चाहते हैं कि वे मेमोरी में भी साझा हों।
- डोमेन लॉजिक एंटिटी की तुलना रेफ़रेंस से करता है, या इस पर निर्भर है कि बदलाव एक रेफ़रेंस के हर धारक को दिखें।
- आप एक रिक्वेस्ट के भीतर एक ही पंक्ति के अनावश्यक लोड से बचना चाहते हैं।

## कब उपयोग न करें

- एक क्रॉस-रिक्वेस्ट प्रदर्शन कैश के रूप में। expiration और invalidation के साथ एक वास्तविक कैश उपयोग करें; एक identity map में दोनों में से कोई नहीं।
- लंबे चलने वाले प्रोसेस या बैच जॉब में जो लाखों पंक्तियाँ स्ट्रीम करते हैं। मैप बिना सीमा के बढ़ता है; इसे समय-समय पर साफ़ करें या ट्रैकिंग बंद करें।
- केवल-पठन क्वेरी के लिए जो view models या रिपोर्ट बनाती हैं। हर ऑब्जेक्ट को ट्रैक करना बिना लाभ के मेमोरी और समय लेता है; अधिकांश ORMs इसके लिए एक “no tracking” मोड देते हैं।
- अपरिवर्तनीय [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) के लिए, जिनकी संरक्षित करने के लिए कोई पहचान नहीं।
- [एक्टिव रिकॉर्ड](../एक्टिव-रिकॉर्ड/) कोड के साथ जो जानबूझकर हर लोड को एक स्वतंत्र स्नैपशॉट मानता है और [ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/) से टकराव हल करता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर सत्र में हर पंक्ति के लिए एक ऑब्जेक्ट, इसलिए कोई परस्पर विरोधी इन-मेमोरी कॉपियाँ नहीं | हर लोड रास्ते को मैप से होकर जाना होगा; एक बायपास गारंटी तोड़ देता है |
| इन-मेमोरी बदलाव सत्र में हर जगह दिखते हैं | अगर सत्र बहुत देर तक जीवित रहे तो पुराना डेटा परोस सकता है |
| id से लुकअप के लिए बार-बार क्वेरी बचाता है | मानदंड क्वेरी फिर भी डेटाबेस तक जाती हैं, जो लोगों को चौंकाता है |
| चक्रीय और साझा ऑब्जेक्ट ग्राफ़ लोड करना संभव बनाता है | सत्र में लोड हर ऑब्जेक्ट के साथ मेमोरी बढ़ती है |
| बदलावों को ट्रैक और सहेजने में unit of work का समर्थन करता है | सत्र के दौरान दूसरों द्वारा किए डेटाबेस बदलाव अनदेखे होते हैं |

केंद्रीय तनाव एक सत्र के अंदर संगति और उसके बाहर से ताज़गी के बीच है। identity map जानबूझकर अपनी कॉपी को प्राथमिकता देता है: एक बार एक पंक्ति लोड होने के बाद, उस पंक्ति का ताज़ा डेटा अनदेखा किया जाता है ताकि इन-मेमोरी बदलाव अधिलेखित न हों। एक छोटे सत्र के भीतर यह ठीक सही है। एक लंबे सत्र में इसका मतलब है कि आप उस डेटा पर कार्य करते हैं जिसे डेटाबेस ने तब से बदल दिया है। सत्र छोटे रखें, हर रिक्वेस्ट या कमांड के लिए एक मैप उपयोग करें, और उन मामलों को पकड़ने के लिए commit पर आशावादी लॉकिंग पर निर्भर रहें जहाँ किसी और ने इस बीच पंक्ति बदली।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हर सत्र तक सीमित करें।** मैप को unit of work के साथ बनाएँ, अंत में फेंक दें। इसे कभी global न बनाएँ या समवर्ती रिक्वेस्ट के बीच साझा न करें।
- **टाइप और id से key करें।** इनहेरिटेंस के साथ, root टाइप से key करें ताकि एक ही id वाले एक `Customer` और एक `PremiumCustomer` को लोड करना एक ऑब्जेक्ट में हल हो।
- **हर लोड रास्ते को हल करें।** id से finders, मानदंड क्वेरी, और [लेज़ी लोड](../लेज़ी-लोड/) के ज़रिए लोड संबंध सभी को मैप से होकर जाना होगा।
- **तय करें कि एक ताज़ा पंक्ति का क्या मतलब है।** मौजूदा ऑब्जेक्ट लौटाना सामान्य है। कुछ ORMs उसे डेटाबेस स्टेट से अधिलेखित करने के लिए एक स्पष्ट “refresh” देते हैं; इसे जानबूझकर उपयोग करें।
- **स्पष्ट keys उपयोग करें।** ऑब्जेक्ट जोड़ने से पहले id ज्ञात होनी चाहिए; [आइडेंटिटी फ़ील्ड](../आइडेंटिटी-फ़ील्ड/) key के चुनाव और उसके सौंपे जाने के समय को कवर करता है।
- **weak references की शायद ही कभी ज़रूरत होती है।** एक हर-रिक्वेस्ट मैप रिक्वेस्ट के साथ एकत्र हो जाता है। केवल लंबे सत्रों को `WeakRef` की ज़रूरत हो सकती है, और उन्हें आमतौर पर छोटे सत्रों में बाँटना बेहतर है।

## ज्ञात उपयोग

- Hibernate का persistence context (एक `Session` या `EntityManager` का first-level कैश) हर सत्र में हर पंक्ति के लिए एक इंस्टेंस की गारंटी देता है।
- Entity Framework Core का `DbContext` एंटिटी को ट्रैक करता है ताकि एक tracking क्वेरी एक ही key के लिए एक ही इंस्टेंस लौटाए; `AsNoTracking` इसे बंद करता है।
- SQLAlchemy का `Session` एक identity map रखता है, उसी नाम से प्रलेखित।
- TypeScript के लिए MikroORM में हर रिक्वेस्ट संदर्भ के लिए एक identity map है।
- Doctrine ORM अपने unit of work के अंदर एक identity map रखता है।

## संबंधित पैटर्न

- [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/): ट्रैक करता है कि क्या लिखना है; identity map सुनिश्चित करता है कि हर पंक्ति के लिए लिखने को केवल एक ऑब्जेक्ट हो। वे आमतौर पर एक ही सत्र में रहते हैं।
- [डेटा मैपर](../डेटा-मैपर/): वह डेटा एक्सेस कोड जो मैप से परामर्श करता है।
- [आइडेंटिटी फ़ील्ड](../आइडेंटिटी-फ़ील्ड/): वह key देता है जिससे मैप इंडेक्स होता है।
- [लेज़ी लोड](../लेज़ी-लोड/): माँग पर लोड संबंधों को भी मैप से होकर जाना होगा, वरना वे डुप्लिकेट बनाते हैं।
- [रिपॉज़िटरी](../रिपॉज़िटरी/): mappers पर बनी repositories मैप की गारंटी विरासत में पाती हैं।
- [कैश-असाइड](../कैश-असाइड/): एक साझा प्रदर्शन कैश, हर-सत्र पहचान गारंटी नहीं।
- [रजिस्ट्री](../रजिस्ट्री/): एक प्रोसेस-व्यापी लुकअप, सत्र-सीमित मैप के विपरीत।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। अध्याय 11 Identity Map को परिभाषित करता है। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Identity Map”, Catalog of Patterns of Enterprise Application Architecture। <https://martinfowler.com/eaaCatalog/identityMap.html>
- SQLAlchemy दस्तावेज़ीकरण, “Session Basics”, identity map क्या करता है और क्या नहीं सहित। <https://docs.sqlalchemy.org/en/20/orm/session_basics.html>
- Microsoft, “Tracking vs. No-Tracking Queries”, Entity Framework Core दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/ef/core/querying/tracking>
- MikroORM दस्तावेज़ीकरण, “Identity Map”। <https://mikro-orm.io/docs/identity-map>
- Doctrine ORM दस्तावेज़ीकरण, “Doctrine Internals explained”। <https://www.doctrine-project.org/projects/doctrine-orm/en/latest/reference/unitofwork.html>
- Hibernate ORM User Guide। <https://docs.hibernate.org/orm/current/userguide/html_single/>
- Wikipedia, “Identity map pattern”। <https://en.wikipedia.org/wiki/Identity_map_pattern>
