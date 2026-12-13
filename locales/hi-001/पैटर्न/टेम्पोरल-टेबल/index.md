---
title: टेम्पोरल टेबल
slug: टेम्पोरल-टेबल
category: data
kind: pattern
summary: डेटाबेस को हर पंक्ति का हर पिछला version उस समय अवधि के साथ रखने दें जब वह वर्तमान था, ताकि आप table को किसी भी क्षण वह जैसी थी वैसी query कर सकें।
aliases:
  - टेम्पोरल टेबल
  - कालिक तालिका
  - सिस्टम-संस्करणित तालिका
  - इतिहास तालिका
  - लेनदेन-समय तालिका
  - Temporal Table
  - System-Versioned Table
  - History Table
  - Transaction-Time Table
tags:
  - databases
  - auditing
  - history
  - sql
related:
  - बाइटेम्पोरल-डेटा
  - सॉफ़्ट-डिलीट
  - ऑडिट-ट्रेल
  - स्लोली-चेंजिंग-डाइमेंशन
  - इवेंट-सोर्सिंग
  - चेंज-डेटा-कैप्चर
  - वर्ज़न्ड-वैल्यू
---
# टेम्पोरल टेबल

## सारांश

एक temporal table हर पंक्ति को एक अवधि के साथ जोड़ती है जो बताती है कि वह पंक्ति version डेटाबेस में कब वर्तमान था। जब एक पंक्ति update या delete होती है, तो पुराना version खोता नहीं; यह अपनी अवधि बंद करके इतिहास में चला जाता है। फिर आप table से पूछ सकते हैं कि किसी भी पिछले क्षण पर उसमें क्या था, या एक अंतराल में एक पंक्ति कैसे बदली, साधारण SQL के साथ। SQL:2011 मानक इसे एक system-versioned table कहता है, और कई प्रमुख डेटाबेस इसका मूल रूप से समर्थन करते हैं।

## अन्य नाम

सिस्टम-संस्करणित तालिका (system-versioned table), इतिहास तालिका (history table), लेनदेन-समय तालिका (transaction-time table)। शोध साहित्य में अवधि को [transaction time](https://en.wikipedia.org/wiki/Transaction_time) कहा जाता है: वह समय जिसके दौरान एक तथ्य डेटाबेस में संग्रहीत था।

## उद्देश्य

एक table में हर बदलाव का एक पूर्ण, छेड़छाड़-प्रतिरोधी इतिहास रखें, स्वयं डेटाबेस द्वारा बनाए रखा गया, और उस इतिहास को वर्तमान डेटा जैसी ही भाषा और उपकरणों से query योग्य बनाएँ।

## समस्या

एक ऑनलाइन स्टोर product मूल्यों को प्रति product एक पंक्ति के साथ एक `product_prices` table में रखता है। merchandisers सप्ताह में कई बार मूल्य अपडेट करते हैं। एक ग्राहक एक शुल्क पर विवाद करती है: वह कहती है कि checkout पृष्ठ ने $49 दिखाया, लेकिन उससे $59 लिए गए। ऑर्डर पंक्ति लिया गया शुल्क संग्रहीत करती है, इसलिए आप $59 देख सकते हैं, लेकिन कुछ भी दर्ज नहीं करता कि catalog ने क्या कहा, और कब कहा। क्या मूल्य उसके cart में item जोड़ने और भुगतान करने के बीच बदला? वर्तमान पंक्ति केवल आज का मूल्य जानती है।

टीम एक `updated_at` column जोड़ती है। वह आपको बताता है कि मूल्य हाल में बदला, लेकिन किससे नहीं। अगला कोई एक हाथ से बनी `price_audit` table में लिखने वाला एक `AFTER UPDATE` trigger जोड़ता है। यह तब तक काम करता है जब तक एक migration मुख्य table में एक column नहीं जोड़ता और कोई trigger अपडेट नहीं करता, या एक bulk import गति के लिए triggers अक्षम करता है, और audit में चुपचाप अंतराल हैं। छह महीने बाद, finance “Black Friday पर सुबह 10:00 बजे लाइव हर मूल्य” माँगता है, और audit table के विरुद्ध query self-joins का एक जाल है जिस पर कोई भरोसा नहीं करता।

अंतर्निहित समस्या यह है कि एक साधारण table वर्तमान का एक snapshot है। हर update जानकारी नष्ट करता है, और इतिहास को ऐसे कोड द्वारा फिर से बनाना पड़ता है जिसे हर टीम लिखती है, थोड़ा अलग और थोड़ा ग़लत।

## संदर्भ और प्रभावी कारक

- **updates अधिलेखित करते हैं।** एक सादा `UPDATE` पिछले मान को त्यागता है; कोई भी इतिहास उसी क्षण, परमाणु रूप से, पकड़ना होगा।
- **इतिहास भरोसेमंद होना चाहिए।** audits और विवादों के लिए, application कोड जो इतिहास लिखना भूल या छोड़ सकता है एक कमज़ोर नींव है।
- **queries सरल रहनी चाहिए।** “as of” प्रश्न एक clause होने चाहिए, अंतराल columns पर एक हाथ से बना join नहीं।
- **भंडारण बढ़ता है।** बार-बार अपडेट होने वाली पंक्तियाँ कई versions उत्पन्न करती हैं; आपको एक retention कहानी चाहिए।
- **schema विकसित होता है।** columns जोड़ना या बदलना इतिहास को संगत रखना चाहिए।
- **हर समय एक जैसा नहीं।** जिस क्षण एक बदलाव दर्ज हुआ वह अक्सर उस क्षण से अलग होता है जब वह व्यवसाय में प्रभावी हुआ। एक temporal table केवल पहले को पकड़ती है।

## समाधान

दो timestamp columns जोड़ें जो हर पंक्ति version की अवधि के प्रारंभ और अंत को चिह्नित करते हैं, और डेटाबेस को उन्हें बनाए रखने दें। वर्तमान version का एक खुला अंत (एक दूर-भविष्य अधिकतम मान) है। `UPDATE` पर, डेटाबेस पुराने version की अवधि को transaction समय पर बंद करता है और तब से शुरू होने वाली अवधि के साथ नया version डालता है। `DELETE` पर, यह अवधि बंद करता है और कुछ नहीं डालता। पुराने versions एक इतिहास table में रहते हैं, या तो एक अलग table जिसे डेटाबेस प्रबंधित करता है या वही table, उत्पाद पर निर्भर करते हुए।

queries एक `FOR SYSTEM_TIME` clause पाती हैं:

- `AS OF t` पंक्तियाँ लौटाता है जैसी वे क्षण `t` पर थीं।
- `FROM t1 TO t2` और `BETWEEN t1 AND t2` हर वह version लौटाते हैं जो अंतराल में किसी बिंदु पर वर्तमान था।
- `CONTAINED IN (t1, t2)` (SQL Server में) वे versions लौटाता है जो अंतराल के भीतर खुले और बंद दोनों हुए।
- clause के बिना, query केवल वर्तमान पंक्तियाँ देखती है, इसलिए मौजूदा कोड काम करता रहता है।

प्रतिभागी हैं:

- **वर्तमान table**: वे पंक्तियाँ जो अभी डेटाबेस में सत्य हैं, खुले-अंत अवधियों के साथ।
- **इतिहास table**: बंद पंक्ति versions, application के दृष्टिकोण से append-only।
- **अवधि columns**: प्रारंभ और अंत timestamps, डेटाबेस द्वारा उत्पन्न और applications द्वारा लिखने योग्य नहीं।
- **Temporal query clause**: वह SQL syntax जो समय द्वारा versions चुनता है।

क्योंकि डेटाबेस अपनी transaction घड़ी से अवधि सेट करता है, application कोड इतिहास को पिछली तारीख़ नहीं दे सकता या जाली नहीं बना सकता। यह पैटर्न की ताक़त है, और उसकी सीमा भी। एक temporal table दर्ज करती है कि डेटाबेस ने कुछ कब सीखा, न कि वह दुनिया में कब सत्य था। जब वे भिन्न हों, और आपको दोनों चाहिए, तो आपको [बाइटेम्पोरल डेटा](../बाइटेम्पोरल-डेटा/) चाहिए। data warehouses में, इस पैटर्न का विश्लेषणात्मक चचेरा भाई Type 2 [स्लोली चेंजिंग डाइमेंशन](../स्लोली-चेंजिंग-डाइमेंशन/) है, जो load प्रक्रिया द्वारा चुनी प्रभावी तारीख़ों के साथ dimension पंक्तियों के versions रखता है।

## संरचना

```mermaid
flowchart LR
    App[Application] -->|INSERT / UPDATE / DELETE| Cur[(product_prices<br/>current rows)]
    Cur -->|old version moved on update or delete| Hist[(product_prices_history<br/>closed versions)]
    Q[Temporal query<br/>FOR SYSTEM_TIME AS OF t] --> Cur
    Q --> Hist
```

application वर्तमान table में ठीक पहले की तरह लिखता है। डेटाबेस engine, उसी transaction के अंदर, अधिक्रमित versions को उनकी अवधियाँ बंद करके इतिहास में ले जाता है। एक temporal query दोनों tables पढ़ती है, हर उस पंक्ति version को चुनते हुए जिसकी अवधि में अनुरोधित क्षण है, और एक परिणाम लौटाती है जैसे table उस क्षण पर जमी हो।

## उदाहरण

यह रही SQL Server syntax में मूल्य table। MariaDB और IBM Db2 बहुत समान SQL:2011 syntax उपयोग करते हैं।

```sql
CREATE TABLE dbo.ProductPrice (
  ProductId   int         NOT NULL PRIMARY KEY,
  PriceCents  int         NOT NULL,
  Currency    char(3)     NOT NULL,
  ChangedBy   nvarchar(100) NOT NULL,
  SysStart    datetime2   GENERATED ALWAYS AS ROW START NOT NULL,
  SysEnd      datetime2   GENERATED ALWAYS AS ROW END   NOT NULL,
  PERIOD FOR SYSTEM_TIME (SysStart, SysEnd)
)
WITH (SYSTEM_VERSIONING = ON (HISTORY_TABLE = dbo.ProductPriceHistory));
```

मूल्य बदलने वाला application कोड इतिहास का बिल्कुल उल्लेख नहीं करता। विवादों की जाँच करने वाला कोड temporal queries उपयोग करता है।

```typescript
interface Db {
  query<T>(sql: string, params: Record<string, unknown>): Promise<T[]>;
}

interface PriceVersion {
  productId: number;
  priceCents: number;
  currency: string;
  changedBy: string;
  sysStart: Date;
  sysEnd: Date;
}

const SELECT_PRICE = `
  SELECT ProductId AS productId, PriceCents AS priceCents, Currency AS currency,
         ChangedBy AS changedBy, SysStart AS sysStart, SysEnd AS sysEnd
  FROM dbo.ProductPrice`;

export class PriceCatalog {
  constructor(private readonly db: Db) {}

  async setPrice(productId: number, priceCents: number, currency: string, changedBy: string): Promise<void> {
    if (!Number.isInteger(priceCents) || priceCents < 0) throw new Error("Invalid price");
    await this.db.query(
      `UPDATE dbo.ProductPrice SET PriceCents = @priceCents, Currency = @currency, ChangedBy = @changedBy
       WHERE ProductId = @productId`,
      { productId, priceCents, currency, changedBy },
    );
  }

  /** The price the catalog held at an exact instant (database time, UTC). */
  async priceAsOf(productId: number, at: Date): Promise<PriceVersion | undefined> {
    const rows = await this.db.query<PriceVersion>(
      `${SELECT_PRICE} FOR SYSTEM_TIME AS OF @at WHERE ProductId = @productId`,
      { productId, at },
    );
    return rows[0];
  }

  /** Every version that was current at some point in [from, to). */
  async priceChangesBetween(productId: number, from: Date, to: Date): Promise<PriceVersion[]> {
    return this.db.query<PriceVersion>(
      `${SELECT_PRICE} FOR SYSTEM_TIME FROM @from TO @to
       WHERE ProductId = @productId ORDER BY SysStart`,
      { productId, from, to },
    );
  }
}
```

एक support उपकरण अब सीधे विवाद का उत्तर दे सकता है।

```typescript
interface DisputeFinding {
  priceAtCartAdd?: number;
  priceAtPayment?: number;
  changes: { priceCents: number; from: Date; by: string }[];
}

export async function investigatePriceDispute(
  catalog: PriceCatalog,
  productId: number,
  addedToCartAt: Date,
  paidAt: Date,
): Promise<DisputeFinding> {
  const [atAdd, atPay, changes] = await Promise.all([
    catalog.priceAsOf(productId, addedToCartAt),
    catalog.priceAsOf(productId, paidAt),
    catalog.priceChangesBetween(productId, addedToCartAt, paidAt),
  ]);
  return {
    priceAtCartAdd: atAdd?.priceCents,
    priceAtPayment: atPay?.priceCents,
    changes: changes.map((v) => ({ priceCents: v.priceCents, from: v.sysStart, by: v.changedBy })),
  };
}
```

अगर निष्कर्ष cart समय पर $49 और भुगतान पर $59 दिखाता है, बीच में एक merchandiser द्वारा एक बदलाव के साथ, तो विवाद समझाया गया है और स्टोर तय कर सकता है कि cart मूल्य का सम्मान करना है या नहीं। ध्यान दें कि timestamps Coordinated Universal Time (UTC) में डेटाबेस समय हैं: SQL Server अवधि columns UTC में दर्ज करता है, इसलिए query करने से पहले उपयोगकर्ता-सामने स्थानीय समय बदलें।

## कब उपयोग करें

- आपको audits, विवादों, या debugging के लिए “इस पंक्ति ने समय t पर क्या कहा?” का उत्तर देना है।
- नियम या आंतरिक नियंत्रण master डेटा जैसे मूल्य, सीमाएँ, अनुमतियाँ, या दरों में बदलावों का एक अपरिवर्तनीय record माँगते हैं।
- आप एक backup पुनर्स्थापित किए बिना, पिछला version पढ़कर ख़राब updates से उबरना चाहते हैं।
- आपका डेटाबेस system versioning का मूल रूप से समर्थन करता है, इसलिए इतिहास आपके लिखे triggers के बजाय engine में बनाए रखा जाता है।
- बदलाव तब प्रभावी होते हैं जब वे दर्ज होते हैं, इसलिए transaction समय एकमात्र समय है जो मायने रखता है।

## कब उपयोग न करें

- व्यावसायिक बदलाव अक्सर उनके दर्ज होने से अलग समय पर प्रभावी होते हैं, उदाहरण के लिए आज दर्ज एक वेतन बदलाव जो पिछले महीने से प्रभावी है। आपको valid time भी चाहिए; [बाइटेम्पोरल डेटा](../बाइटेम्पोरल-डेटा/) देखें।
- आपको केवल हटाई पंक्तियाँ छिपानी हैं और शायद उन्हें पुनर्स्थापित करना है। [सॉफ़्ट डिलीट](../सॉफ़्ट-डिलीट/) सरल है।
- आपको जानना है कि एक बदलाव क्यों हुआ और एक व्यावसायिक इवेंट के रूप में, केवल पहले और बाद की पंक्ति छवियाँ नहीं। [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/) या इरादे के साथ एक [ऑडिट ट्रेल](../ऑडिट-ट्रेल/) पर विचार करें।
- table अत्यधिक write-भारी है (counters, session स्थिति), इसलिए इतिहास थोड़े विश्लेषणात्मक मूल्य के साथ वर्तमान डेटा को बौना बना देगा।
- इतिहास को वास्तविक समय में दूसरे सिस्टमों तक बहना होगा। [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) बदलाव प्रकाशित करता है; एक temporal table केवल उन्हें संग्रहीत करती है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| इतिहास पूर्ण है और engine द्वारा परमाणु रूप से बनाए रखा जाता है | केवल transaction समय दर्ज करती है, न कि तथ्य व्यवसाय में कब सत्य थे |
| “as of” queries एक मानक clause हैं | भंडारण update आवृत्ति के साथ बढ़ता है; एक retention नीति चाहिए |
| applications अवधियों को जाली या पिछली तारीख़ नहीं दे सकते | versioned tables में schema बदलावों पर उत्पाद-विशिष्ट प्रतिबंध हैं |
| मौजूदा queries अपरिवर्तित काम करती रहती हैं | समर्थन भिन्न: SQL Server, MariaDB, और Db2 में मूल, core PostgreSQL में अनुपस्थित |
| त्रुटिपूर्ण updates से recovery सरल बनाती है | पंक्तियाँ बदले मान दर्ज करती हैं, इरादा या व्यावसायिक कारण नहीं |

केंद्रीय तनाव स्वचालित, भरोसेमंद इतिहास और अभिव्यंजक इतिहास के बीच है। क्योंकि डेटाबेस घड़ी का स्वामी है, कोई record फिर से नहीं लिख सकता, जो ठीक वही है जो auditors चाहते हैं। लेकिन उसी नियम का मतलब है कि जब आप इसे बुधवार को दर्ज करते हैं तो आप नहीं कह सकते “यह मूल्य वास्तव में सोमवार से वैध था”। अगर आपका domain केवल इसकी परवाह करता है कि सिस्टम ने कुछ कब जाना, तो एक temporal table लगभग मुफ़्त इतिहास है। अगर यह परवाह करता है कि चीज़ें दुनिया में कब सत्य थीं, तो एक temporal table उत्तर का आधा है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **संग्रहीत करें कि किसने बदला।** अवधि कब बताती है, कौन नहीं। एक `ChangedBy` या समान column जोड़ें जिसे application हमेशा सेट करता है, ताकि इतिहास versions actor ले जाएँ।
- **retention नियोजित करें।** SQL Server एक इतिहास retention अवधि का समर्थन करता है, और MariaDB समय द्वारा इतिहास partitioning का समर्थन करता है। तय करें कि table बड़ी होने से पहले इतिहास कितने समय रखा जाए।
- **इतिहास table को index करें।** temporal queries अवधि columns और key पर छानती हैं; `(SysEnd, SysStart)` पर या key प्लस अवधि पर एक clustered index सामान्य है।
- **transaction समय पर नज़र रखें।** कई engines में अवधि प्रारंभ transaction का प्रारंभ समय है, इसलिए एक लंबे transaction के भीतर कई updates एक timestamp साझा कर सकते हैं और कुछ मध्यवर्ती versions अलग इतिहास पंक्तियों के रूप में नहीं दिख सकते।
- **schema बदलाव।** कुछ engines को system versioning बंद करने, दोनों tables बदलने, और इसे वापस चालू करने की ज़रूरत है। इसे अपने [वर्ज़न्ड डेटाबेस माइग्रेशन](../वर्ज़न्ड-डेटाबेस-माइग्रेशन/) में script करें और टेस्ट करें।
- **मूल समर्थन के बिना।** PostgreSQL में, एक trigger-आधारित इतिहास table या `temporal_tables` जैसा एक extension समान प्रभाव देता है, हालाँकि application कोड या विशेषाधिकार प्राप्त उपयोगकर्ता इसे बायपास कर सकते हैं।
- **सस्ती point-in-time recovery।** एक ग़लत bulk update के लिए, ग़लती से ठीक पहले `AS OF` एक query आपको वापस रखने के लिए पंक्तियाँ देती है।

## ज्ञात उपयोग

- माइक्रोसॉफ़्ट SQL Server (2016 और बाद) और Azure SQL Database system-versioned temporal tables का समर्थन करते हैं।
- मारियाडीबी (10.3 और बाद) system-versioned tables का समर्थन करता है, इतिहास partitioning सहित।
- आईबीएम Db2 (version 10 और बाद) system-period temporal tables, साथ ही application-period और bitemporal tables का समर्थन करता है।
- स्नोफ़्लेक का Time Travel आपको एक retention खिड़की के भीतर एक पिछले समय बिंदु पर `AT` या `BEFORE` एक table query करने देता है, एक संबंधित, भंडारण-स्तरीय तंत्र।

## संबंधित पैटर्न

- [बाइटेम्पोरल डेटा](../बाइटेम्पोरल-डेटा/): valid time जोड़ता है, ताकि आप अलग कर सकें कि कुछ कब सत्य था और कब दर्ज हुआ।
- [सॉफ़्ट डिलीट](../सॉफ़्ट-डिलीट/): केवल दर्ज करता है कि एक पंक्ति हटाई गई है या नहीं, न कि वह कैसे बदली।
- [ऑडिट ट्रेल](../ऑडिट-ट्रेल/): actions और actors दर्ज करता है, अक्सर एक व्यावसायिक स्तर पर; एक temporal table पंक्ति छवियाँ दर्ज करती है।
- [स्लोली चेंजिंग डाइमेंशन](../स्लोली-चेंजिंग-डाइमेंशन/): Type 2 dimensions data warehouses में प्रभावी तारीख़ों के साथ पंक्ति versions रखते हैं।
- [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/): स्थिति संग्रहीत करने और बदलाव निकालने के बजाय, बदलावों को domain इवेंट्स के रूप में संग्रहीत करता है और स्थिति निकालता है।
- [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/): पंक्ति बदलावों को जगह पर रखने के बजाय दूसरे सिस्टमों तक stream करता है।
- [वर्ज़न्ड वैल्यू](../वर्ज़न्ड-वैल्यू/): एक वितरित भंडार में एक अकेली key के पैमाने पर वही विचार।

## संदर्भ और आगे पढ़ने के लिए

- Richard T. Snodgrass, *Developing Time-Oriented Database Applications in SQL*, Morgan Kaufmann, 2000। लेखक ने पुस्तक को एक मुफ़्त PDF के रूप में उपलब्ध कराया है। <https://www2.cs.arizona.edu/~rts/tdbbook.pdf>
- Krishna Kulkarni और Jan-Eike Michels, “Temporal features in SQL:2011”, *ACM SIGMOD Record*, खंड 41, अंक 3, 2012। <https://doi.org/10.1145/2380776.2380786>
- Microsoft, “Temporal tables”, SQL Server दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/sql/relational-databases/tables/temporal-tables>
- Microsoft, “Temporal table usage scenarios”, SQL Server दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/sql/relational-databases/tables/temporal-table-usage-scenarios>
- MariaDB दस्तावेज़ीकरण, “System-Versioned Tables”। <https://mariadb.com/kb/en/system-versioned-tables/>
- Tom Johnston और Randall Weis, *Managing Time in Relational Databases: How to Design, Update and Query Temporal Data*, Morgan Kaufmann, 2010।
- Martin Fowler, “Temporal Patterns”, martinfowler.com। <https://martinfowler.com/eaaDev/timeNarrative.html>
- Wikipedia, “Temporal database”। <https://en.wikipedia.org/wiki/Temporal_database>
- Wikipedia, “SQL:2011”। <https://en.wikipedia.org/wiki/SQL:2011>
